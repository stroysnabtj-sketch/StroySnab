import { eq } from "drizzle-orm";
import { expect, it } from "vitest";
import { getDb } from "@/db";
import {
  categories,
  customers,
  orderItems,
  orders,
  products,
  supplierOffers,
  suppliers,
  users,
} from "@/db/schema";
import { fillCustomerCart, getCart } from "@/modules/cart/service";
import { referenceSavings } from "@/modules/orders/reference-savings";
import { createOrder, getOrder } from "@/modules/orders/service";
import { getEstimateReport, previewEstimate, saveEstimate } from "@/modules/procurement/estimates";
import { createProject, getProject, updateProject } from "@/modules/procurement/projects";

it("compares delivered quantities, guards ownership and snapshots the reference price", async () => {
  const db = await getDb();
  const tag = crypto.randomUUID();
  const [user, other] = await db
    .insert(users)
    .values([{ passwordHash: tag }, { passwordHash: tag }])
    .returning();
  await db.insert(customers).values({ userId: user.id, fullName: "Project buyer" });
  const created = await createProject(user.id, { name: "Project", address: "Address 1" });
  const project = {
    name: "Updated project",
    address: "Address 1",
    deadline: "2028-02-29",
    status: "COMPLETED",
    budget: "100",
  };
  await expect(updateProject(other.id, created.id, project)).rejects.toMatchObject({ status: 404 });
  await expect(
    updateProject(user.id, created.id, { ...project, deadline: "2027-02-29" }),
  ).rejects.toThrow();
  await updateProject(user.id, created.id, project);
  expect((await getProject(user.id, created.id))?.project).toMatchObject({
    status: "COMPLETED",
    deadline: "2028-02-29",
    budgetDirams: "10000",
  });

  const [category] = await db.insert(categories).values({ slug: tag, nameRu: tag }).returning();
  const [product] = await db
    .insert(products)
    .values({
      nameRu: "Cement",
      sku: tag,
      slug: tag,
      unit: "мешок",
      categoryId: category.id,
      status: "PUBLISHED",
      markupPercent: "0",
    })
    .returning();
  const [supplier] = await db
    .insert(suppliers)
    .values({ name: tag, phone: "+992900000000", status: "ACTIVE" })
    .returning();
  const [offer] = await db
    .insert(supplierOffers)
    .values({
      productId: product.id,
      supplierId: supplier.id,
      supplierPriceDirams: 1000n,
      referencePriceDirams: "2000",
      stockQty: "30",
      reservedQty: "0",
      minOrderQty: "1",
    })
    .returning();
  const file = new File(
    [`sku;name;quantity;unit;price\n${tag};Cement;5;мешок;15,00\n`],
    "estimate.csv",
  );
  const draft = await previewEstimate(user.id, created.id, file);
  await saveEstimate(user.id, created.id, draft);
  expect(await getEstimateReport(other.id, created.id)).toBeNull();
  expect((await getEstimateReport(user.id, created.id))?.lines[0]).toMatchObject({
    planned: 7500n,
    current: 5000n,
    actual: null,
    offerId: offer.id,
  });
  const selection = [{ offerId: offer.id, qty: "2" }];
  await fillCustomerCart(user.id, selection);
  await fillCustomerCart(user.id, selection);
  expect(Number((await getCart(user.id)).items[0].qty)).toBe(2);

  const result = await createOrder({
    userId: user.id,
    idempotencyKey: crypto.randomUUID(),
    projectId: created.id,
    customerName: "Project buyer",
    customerPhone: "+992900000000",
    fulfillment: "PICKUP",
    deliveryCity: "",
    deliveryAddress: "",
    paymentMethod: "CASH_ON_DELIVERY",
  });
  await db
    .update(supplierOffers)
    .set({ referencePriceDirams: "9000" })
    .where(eq(supplierOffers.id, offer.id));
  const [line] = await db.select().from(orderItems).where(eq(orderItems.orderId, result.id));
  expect(line.referencePriceDirams).toBe("2000");
  expect((await getEstimateReport(user.id, created.id))?.covered).toBe(0);
  await db.update(orders).set({ status: "DELIVERED" }).where(eq(orders.id, result.id));
  const delivered = await getOrder(result.id, { userId: user.id });
  expect(delivered && referenceSavings(delivered)).toMatchObject({
    covered: 1,
    reference: 4000n,
    actual: 2000n,
    difference: 2000n,
  });
  expect(await getEstimateReport(user.id, created.id)).toMatchObject({
    planned: 7500n,
    covered: 1,
    baseline: 3000n,
    actual: 2000n,
    difference: 1000n,
  });
});
