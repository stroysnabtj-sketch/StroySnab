import { eq } from "drizzle-orm";
import { expect, it, vi } from "vitest";
import { GET as download } from "@/app/api/catalog/products/[id]/documents/[documentId]/route";
import { getDb } from "@/db";
import { categories, products } from "@/db/schema/catalog";
import { requireUser, type SessionUser } from "@/modules/auth/session";
import {
  listExpiringProductDocuments,
  listPublicProductDocuments,
  saveProductDocument,
  removeProductDocument,
} from "@/modules/catalog/product-documents";
import { ApiError } from "@/server/api-error";

vi.mock("@/modules/auth/session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/modules/auth/session")>()),
  requireUser: vi.fn(),
}));

it("makes only current documents from visible products downloadable after sign-in", async () => {
  const db = await getDb();
  const [admin] = await db.query.users.findMany({ where: (users, { eq }) => eq(users.role, "SUPER_ADMIN"), limit: 1 });
  const actor: SessionUser = { id: admin.id, role: "SUPER_ADMIN", phone: null, email: null };
  const tag = crypto.randomUUID();
  const [category] = await db.insert(categories).values({ slug: tag, nameRu: tag }).returning();
  const [product] = await db.insert(products).values({
    nameRu: tag, sku: tag, slug: tag, unit: "шт.", categoryId: category.id, status: "PUBLISHED",
  }).returning();
  const documentIds: string[] = [];
  const pdf = new File(["%PDF-1.7\n"], "Сертификат.pdf", { type: "application/pdf" });
  const now = new Date("2026-11-29T20:00:00Z");
  try {
    for (const validUntil of ["2026-11-29", "2026-11-30", "2026-12-07", "2026-12-30", "2026-12-31", null]) {
      const document = await saveProductDocument(actor, product.id, null, { type: "certificate", validUntil }, pdf);
      documentIds.push(document.id);
    }
    const allListed = await listPublicProductDocuments(product.id, now);
    expect(allListed.map(({ id }) => id)).not.toContain(documentIds[0]);
    expect(allListed.map(({ id }) => id)).toContain(documentIds[1]);
    expect((await listExpiringProductDocuments(now)).filter((item) => item.productId === product.id).map((item) => item.daysUntilExpiry)).toEqual([0, 7, 30]);

    const request = () => download(new Request("http://localhost"), { params: Promise.resolve({ id: product.id, documentId: documentIds[5] }) });
    vi.mocked(requireUser).mockRejectedValueOnce(new ApiError(401, "unauthorized", "Требуется вход"));
    expect((await request()).status).toBe(401);
    vi.mocked(requireUser).mockResolvedValue({ ...actor, role: "CUSTOMER" });
    const response = await request();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.text()).toBe("%PDF-1.7\n");

    await db.update(categories).set({ isActive: "false" }).where(eq(categories.id, category.id));
    expect(await listPublicProductDocuments(product.id, now)).toEqual([]);
    expect((await request()).status).toBe(404);
  } finally {
    for (const id of documentIds) await removeProductDocument(actor, product.id, id);
    await db.delete(products).where(eq(products.id, product.id));
    await db.delete(categories).where(eq(categories.id, category.id));
  }
});
