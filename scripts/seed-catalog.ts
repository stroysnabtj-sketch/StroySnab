import { eq, sql } from "drizzle-orm";
import { suppliers, supplierOffers, supplierUsers, products } from "../src/db/schema";
import type { AppDatabase } from "../src/db";
import { importJctopCatalog } from "./import-jctop-catalog";

const DEMO_SUPPLIERS = [
  {
    name: "Сомон Снаб",
    legalName: "ООО «Сомон Снаб»",
    phone: "+992900100001",
    email: "sales@somon.example",
    status: "ACTIVE",
  },
  {
    name: "Вахш Трейд",
    legalName: "ООО «Вахш Трейд»",
    phone: "+992900100002",
    email: "sales@vakhsh.example",
    status: "ACTIVE",
  },
  {
    name: "Памир Строй",
    legalName: "ООО «Памир Строй»",
    phone: "+992900100003",
    email: "sales@pamir.example",
    status: "ACTIVE",
  },
] as const;

export async function seedCatalog(db: AppDatabase, supplierUserIds: string[]) {
  const demoRows = [];
  for (let index = 0; index < DEMO_SUPPLIERS.length; index++) {
    const spec = DEMO_SUPPLIERS[index];
    let [supplier] = await db
      .select()
      .from(suppliers)
      .where(eq(suppliers.name, spec.name))
      .limit(1);
    if (!supplier) {
      [supplier] = await db.insert(suppliers).values(spec).returning();
    }
    demoRows.push(supplier);
    const userId = supplierUserIds[index];
    if (userId) {
      const [existingMember] = await db
        .select()
        .from(supplierUsers)
        .where(eq(supplierUsers.userId, userId))
        .limit(1);
      if (!existingMember) {
        await db.insert(supplierUsers).values({
          supplierId: supplier.id,
          userId,
          role: index === 0 ? "OWNER" : "STAFF",
        });
      }
    }
  }

  const [jctopCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(products)
    .where(sql`${products.brand} = 'JCTOP'`);
  if (jctopCount.count === 0) {
    await importJctopCatalog(db);
  }

  const sampleProducts = await db
    .select({ id: products.id })
    .from(products)
    .orderBy(products.createdAt, products.id)
    .limit(3);

  for (let i = 0; i < Math.min(demoRows.length, sampleProducts.length); i++) {
    const supplier = demoRows[i];
    const [hasOffer] = await db
      .select({ id: supplierOffers.id })
      .from(supplierOffers)
      .where(eq(supplierOffers.supplierId, supplier.id))
      .limit(1);
    if (!hasOffer) {
      await db
        .insert(supplierOffers)
        .values({
          productId: sampleProducts[i].id,
          supplierId: supplier.id,
          supplierPriceDirams: 100n,
          stockQty: "25",
          reservedQty: "0",
          minOrderQty: "1",
          leadTimeDays: 1,
          isActive: "true",
        })
        .onConflictDoNothing();
    }
  }
}
