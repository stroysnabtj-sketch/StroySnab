import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { expect, it, vi } from "vitest";
import { getDb } from "@/db";
import { customers, orderItems, orders, users } from "@/db/schema";
import { orderClaimAttachments, orderClaims } from "@/db/schema/order-claims";
import {
  changeOrderClaim,
  countOpenOrderClaims,
  createOrderClaim,
  listCustomerOrderClaims,
  readOrderClaimPhoto,
} from "@/modules/orders/claims";

it("restricts claims to delivered order lines and protects photos and manager transitions", async () => {
  const db = await getDb();
  const storageDir = await mkdtemp(path.join(tmpdir(), "order-claims-"));
  vi.stubEnv("STORAGE_DIR", storageDir);
  vi.stubEnv("STORAGE_DRIVER", "local");
  const userIds: string[] = [];
  const orderIds: string[] = [];
  try {
    const [owner, other, manager] = await db
      .insert(users)
      .values(
        (["CUSTOMER", "CUSTOMER", "SALES_MANAGER"] as const).map((role) => ({
          phone: crypto.randomUUID(),
          passwordHash: "test",
          role,
        })),
      )
      .returning();
    userIds.push(owner.id, other.id, manager.id);
    const [customer, otherCustomer] = await db
      .insert(customers)
      .values([owner, other].map(({ id }) => ({ userId: id, fullName: "Покупатель" })))
      .returning();
    const [order, otherOrder] = await db
      .insert(orders)
      .values(
        [customer, otherCustomer].map(({ id }) => ({
          orderNumber: crypto.randomUUID(),
          customerId: id,
          customerPhone: "+992901234567",
          customerName: "Покупатель",
          deliveryAddress: "Адрес",
          status: "DISPATCHED",
        })),
      )
      .returning();
    orderIds.push(order.id, otherOrder.id);
    const [line, otherLine] = await db
      .insert(orderItems)
      .values(
        [order, otherOrder].map(({ id }) => ({
          orderId: id,
          productName: "Материал",
          sku: "TEST",
          qty: "1",
          priceDirams: "1",
          subtotalDirams: "1",
        })),
      )
      .returning();
    const customerActor = { ...owner, role: "CUSTOMER" as const };
    const otherActor = { ...other, role: "CUSTOMER" as const };
    const managerActor = { ...manager, role: "SALES_MANAGER" as const };
    const photo = new File(
      [new Uint8Array(await sharp({ create: { width: 2, height: 2, channels: 3, background: "white" } }).png().toBuffer())],
      "evidence.png",
      { type: "image/png" },
    );
    const request = (orderItemId = line.id, photos: File[] = []) => {
      const form = new FormData();
      form.set("orderItemId", orderItemId);
      form.set("description", "Повреждена упаковка");
      photos.forEach((file) => form.append("photos", file));
      return form;
    };
    await expect(createOrderClaim(customerActor, order.id, request())).rejects.toMatchObject({ status: 409 });
    await db.update(orders).set({ status: "DELIVERED" }).where(eq(orders.id, order.id));
    await expect(createOrderClaim(otherActor, order.id, request())).rejects.toMatchObject({ status: 404 });
    await expect(createOrderClaim(customerActor, order.id, request(otherLine.id))).rejects.toMatchObject({ status: 400 });
    await expect(createOrderClaim(customerActor, order.id, request(line.id, Array(6).fill(photo)))).rejects.toMatchObject({ status: 400 });
    await expect(createOrderClaim(customerActor, order.id, request(line.id, [new File(["fake"], "fake.png", { type: "image/png" })]))).rejects.toMatchObject({ status: 400 });

    const before = await countOpenOrderClaims();
    const claim = await createOrderClaim(customerActor, order.id, request(line.id, [photo]));
    const [attachment] = await db.select().from(orderClaimAttachments).where(eq(orderClaimAttachments.claimId, claim.id));
    expect(await countOpenOrderClaims()).toBe(before + 1);
    expect((await listCustomerOrderClaims(customerActor, 1)).rows).toEqual([expect.objectContaining({ id: claim.id, status: "OPEN" })]);
    expect((await listCustomerOrderClaims(otherActor, 1)).rows).toEqual([]);
    await expect(readOrderClaimPhoto(otherActor, attachment.id)).rejects.toMatchObject({ status: 404 });
    await expect(readOrderClaimPhoto(customerActor, attachment.id)).resolves.toBeInstanceOf(Buffer);
    await expect(readOrderClaimPhoto(managerActor, attachment.id)).resolves.toBeInstanceOf(Buffer);
    await expect(changeOrderClaim(customerActor, claim.id, { status: "IN_REVIEW" })).rejects.toMatchObject({ status: 403 });
    await expect(changeOrderClaim(managerActor, claim.id, { status: "RESOLVED", resolutionNotes: "Замена" })).rejects.toMatchObject({ status: 409 });
    await changeOrderClaim(managerActor, claim.id, { status: "IN_REVIEW" });
    expect(await countOpenOrderClaims()).toBe(before + 1);
    await changeOrderClaim(managerActor, claim.id, { status: "RESOLVED", resolutionNotes: "Замена" });
    expect(await countOpenOrderClaims()).toBe(before);
    const [stored] = await db.select().from(orderClaims).where(eq(orderClaims.id, claim.id));
    expect(stored).toMatchObject({ status: "RESOLVED", resolvedBy: manager.id, resolutionNotes: "Замена", resolvedAt: expect.any(Date) });
  } finally {
    for (const id of orderIds) await db.delete(orders).where(eq(orders.id, id));
    for (const id of userIds) await db.delete(users).where(eq(users.id, id));
    vi.unstubAllEnvs();
    await rm(storageDir, { recursive: true, force: true });
  }
});
