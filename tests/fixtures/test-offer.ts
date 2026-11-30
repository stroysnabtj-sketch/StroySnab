import type { AppDatabase } from "@/db";
import { categories, products, supplierOffers, suppliers } from "@/db/schema";

export async function addTestOffer(db: AppDatabase) {
  const marker = crypto.randomUUID();
  const [category] = await db
    .insert(categories)
    .values({ slug: marker, nameRu: "Test materials" })
    .returning();
  const [product] = await db
    .insert(products)
    .values({
      sku: marker,
      slug: marker,
      nameRu: "Цемент",
      unit: "мешок",
      status: "PUBLISHED",
      markupPercent: "7",
      categoryId: category.id,
    })
    .returning();
  const [supplier] = await db
    .insert(suppliers)
    .values({ name: marker, phone: "+992900000000", status: "ACTIVE" })
    .returning();
  const [offer] = await db
    .insert(supplierOffers)
    .values({
      productId: product.id,
      supplierId: supplier.id,
      supplierPriceDirams: 10000n,
      stockQty: "20",
      minOrderQty: "1",
    })
    .returning();
  return offer;
}
