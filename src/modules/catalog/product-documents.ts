import { randomUUID } from "node:crypto";
import { and, asc, eq, gte, isNull, lte, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { files, products } from "@/db/schema/catalog";
import { productDocuments, productDocumentType } from "@/db/schema/product-documents";
import { writeAudit } from "@/modules/audit/service";
import type { SessionUser } from "@/modules/auth/session";
import { hasPermission } from "@/modules/rbac/permissions";
import { ApiError } from "@/server/api-error";
import { log } from "@/server/logger";
import { getStorage } from "@/server/storage";
import { visibleCategoryIds } from "./category-visibility";

export const PRODUCT_DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;
const DAY_MS = 24 * 60 * 60 * 1000;
const dushanbeDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dushanbe" });
const optionalText = z.string().trim().max(200, "Не более 200 символов")
  .nullish().transform((value) => value || null);
const optionalDate = z.string().refine(
  (value) => value === "" || (!value.startsWith("0000-") && z.iso.date().safeParse(value).success),
  "Укажите корректную дату",
).nullish()
  .transform((value) => value || null);
const metadataSchema = z.object({
  type: z.enum(productDocumentType.enumValues),
  number: optionalText,
  validFrom: optionalDate,
  validUntil: optionalDate,
  certifyingBody: optionalText,
}).refine(
  ({ validFrom, validUntil }) => !validFrom || !validUntil || validFrom <= validUntil,
  { path: ["validUntil"], message: "Дата окончания должна быть не раньше даты выдачи" },
);

const metadata = {
  id: productDocuments.id,
  fileName: productDocuments.fileName,
  type: productDocuments.type,
  number: productDocuments.number,
  validFrom: productDocuments.validFrom,
  validUntil: productDocuments.validUntil,
  certifyingBody: productDocuments.certifyingBody,
};

function validateIds(productId: string, documentId?: string) {
  if (!z.uuid().safeParse(productId).success) throw new ApiError(404, "not_found", "Товар не найден");
  if (documentId !== undefined && !z.uuid().safeParse(documentId).success)
    throw new ApiError(404, "not_found", "Документ не найден");
}

function checkManager(actor: SessionUser) {
  if (!hasPermission(actor.role, "catalog:manage"))
    throw new ApiError(403, "forbidden", "Недостаточно прав");
}

function publishedAndCurrent(today: string) {
  return and(
    eq(products.status, "PUBLISHED"),
    sql`${products.categoryId} in (${visibleCategoryIds})`,
    or(isNull(productDocuments.validFrom), lte(productDocuments.validFrom, today)),
    or(isNull(productDocuments.validUntil), gte(productDocuments.validUntil, today)),
  );
}

export async function listPublicProductDocuments(productId: string, now = new Date()) {
  const db = await getDb();
  return db.select(metadata).from(productDocuments)
    .innerJoin(products, eq(products.id, productDocuments.productId))
    .where(and(eq(products.id, productId), publishedAndCurrent(dushanbeDate.format(now))))
    .orderBy(asc(productDocuments.type), asc(productDocuments.number));
}

export async function listExpiringProductDocuments(now = new Date()) {
  const today = dushanbeDate.format(now);
  const start = Date.parse(today);
  const cutoff = new Date(start + 30 * DAY_MS).toISOString().slice(0, 10);
  const db = await getDb();
  const rows = await db.select({
    ...metadata,
    productId: products.id,
    productName: products.nameRu,
    productSku: products.sku,
  })
    .from(productDocuments)
    .innerJoin(products, eq(products.id, productDocuments.productId))
    .where(and(gte(productDocuments.validUntil, today), lte(productDocuments.validUntil, cutoff)))
    .orderBy(asc(productDocuments.validUntil), asc(products.nameRu), asc(productDocuments.id));
  return rows.flatMap((document) => document.validUntil ? [{
    ...document,
    validUntil: document.validUntil,
    daysUntilExpiry: (Date.parse(document.validUntil) - start) / DAY_MS,
  }] : []);
}

export async function getProductDocumentManagement(productId: string) {
  if (!z.uuid().safeParse(productId).success) return null;
  const db = await getDb();
  const [product] = await db.select({ name: products.nameRu, sku: products.sku })
    .from(products).where(eq(products.id, productId));
  if (!product) return null;
  const documents = await db.select(metadata).from(productDocuments)
    .where(eq(productDocuments.productId, productId))
    .orderBy(asc(productDocuments.type), asc(productDocuments.number));
  return { product, documents };
}

async function readPdf(file: File) {
  if (file.size > PRODUCT_DOCUMENT_MAX_BYTES)
    throw new ApiError(413, "too_large", "Файл должен быть не больше 10 МБ");
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!/\.pdf$/i.test(file.name) || bytes.subarray(0, 5).toString() !== "%PDF-")
    throw new ApiError(400, "invalid_file", "Загрузите документ в формате PDF");
  const name = file.name.replace(/[^\p{L}\p{N}. _-]/gu, "_").slice(0, 196);
  return { bytes, name: /\.pdf$/i.test(name) ? name : `${name}.pdf` };
}

async function deleteStoredFile(storage: ReturnType<typeof getStorage>, key: string) {
  await storage.delete(key).catch((error) => log.error("product_document_storage_cleanup", error));
}

export async function saveProductDocument(
  actor: SessionUser,
  productId: string,
  documentId: string | null,
  input: unknown,
  file?: File,
  ip?: string,
) {
  checkManager(actor);
  validateIds(productId, documentId ?? undefined);
  const data = metadataSchema.parse(input);
  const upload = file ? await readPdf(file) : null;
  if (!documentId && !upload) throw new ApiError(400, "invalid_file", "Выберите PDF-файл");

  const db = await getDb();
  const storage = getStorage();
  const key = upload ? `product-documents/${productId}/${randomUUID()}.pdf` : null;
  let uploadAttempted = false;
  let oldKey: string | undefined;
  try {
    const document = await db.transaction(async (tx) => {
      const [product] = await tx.select({ id: products.id }).from(products)
        .where(eq(products.id, productId)).for("update");
      if (!product) throw new ApiError(404, "not_found", "Товар не найден");
      const [existing] = documentId ? await tx.select({ ...metadata, fileId: productDocuments.fileId })
        .from(productDocuments)
        .where(and(eq(productDocuments.id, documentId), eq(productDocuments.productId, productId)))
        .for("update") : [];
      if (documentId && !existing) throw new ApiError(404, "not_found", "Документ не найден");

      let fileId = existing?.fileId;
      let fileName = existing?.fileName;
      if (upload && key) {
        const [record] = await tx.insert(files).values({
          storageKey: key,
          mime: "application/pdf",
          size: upload.bytes.length,
          uploadedBy: actor.id,
        }).returning({ id: files.id });
        fileId = record.id;
        fileName = upload.name;
        uploadAttempted = true;
        await storage.put(key, upload.bytes);
      }
      if (!fileId || !fileName) throw new ApiError(400, "invalid_file", "Выберите PDF-файл");
      const values = { ...data, fileId, fileName };
      const [saved] = existing
        ? await tx.update(productDocuments).set(values).where(eq(productDocuments.id, existing.id))
            .returning(metadata)
        : await tx.insert(productDocuments).values({ ...values, productId }).returning(metadata);
      if (existing && existing.fileId !== fileId) {
        const [oldFile] = await tx.delete(files).where(eq(files.id, existing.fileId))
          .returning({ key: files.storageKey });
        oldKey = oldFile?.key;
      }
      await writeAudit(tx, {
        actorUserId: actor.id,
        actorRole: actor.role,
        action: existing ? "catalog.product.document.update" : "catalog.product.document.create",
        entity: "product_documents",
        entityId: saved.id,
        data: { productId, before: existing, after: saved },
        ip,
      });
      return saved;
    });
    if (oldKey) await deleteStoredFile(storage, oldKey);
    return document;
  } catch (error) {
    if (uploadAttempted && key) await deleteStoredFile(storage, key);
    throw error;
  }
}

export async function removeProductDocument(actor: SessionUser, productId: string, documentId: string, ip?: string) {
  checkManager(actor);
  validateIds(productId, documentId);
  const db = await getDb();
  const storage = getStorage();
  const removedFile = await db.transaction(async (tx) => {
    const [document] = await tx.delete(productDocuments)
      .where(and(eq(productDocuments.id, documentId), eq(productDocuments.productId, productId)))
      .returning();
    if (!document) throw new ApiError(404, "not_found", "Документ не найден");
    const [file] = await tx.delete(files).where(eq(files.id, document.fileId))
      .returning({ key: files.storageKey });
    await writeAudit(tx, {
      actorUserId: actor.id,
      actorRole: actor.role,
      action: "catalog.product.document.delete",
      entity: "product_documents",
      entityId: document.id,
      data: { before: document },
      ip,
    });
    return file;
  });
  if (removedFile) await deleteStoredFile(storage, removedFile.key);
}

export async function downloadProductDocument(actor: SessionUser, productId: string, documentId: string, preview: boolean) {
  validateIds(productId, documentId);
  if (preview) checkManager(actor);
  const db = await getDb();
  const [file] = await db.select({ name: productDocuments.fileName, key: files.storageKey })
    .from(productDocuments)
    .innerJoin(products, eq(products.id, productDocuments.productId))
    .innerJoin(files, eq(files.id, productDocuments.fileId))
    .where(and(
      eq(products.id, productId),
      eq(productDocuments.id, documentId),
      preview ? undefined : publishedAndCurrent(dushanbeDate.format(new Date())),
    ));
  if (!file) throw new ApiError(404, "not_found", "Документ не найден");
  return { name: file.name, bytes: await getStorage().get(file.key) };
}
