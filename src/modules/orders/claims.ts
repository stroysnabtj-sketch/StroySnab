import { randomUUID } from "node:crypto";
import { and, count, desc, eq, inArray, isNull, type SQL } from "drizzle-orm";
import sharp from "sharp";
import { z } from "zod";
import { getDb } from "@/db";
import { auditLog, customers, orderItems, orders } from "@/db/schema";
import { orderClaimAttachments, orderClaims } from "@/db/schema/order-claims";
import type { SessionUser } from "@/modules/auth/session";
import { hasPermission } from "@/modules/rbac/permissions";
import { ApiError } from "@/server/api-error";
import { getStorage } from "@/server/storage";
import {
  MAX_CLAIM_PHOTO_BYTES,
  MAX_CLAIM_PHOTOS,
  MAX_CLAIM_TEXT_LENGTH,
  type OrderClaimStatus,
} from "./claim-status";

const uuid = z.uuid();
const activeStatuses = ["OPEN", "IN_REVIEW"] as const;
const createInput = z.object({
  orderItemId: uuid,
  description: z.string().trim().min(1).max(MAX_CLAIM_TEXT_LENGTH),
});
const updateInput = z.object({
  status: z.enum(["IN_REVIEW", "RESOLVED", "REJECTED"]),
  resolutionNotes: z.string().trim().max(MAX_CLAIM_TEXT_LENGTH).optional(),
});
const orderNotFound = () => new ApiError(404, "not_found", "Заказ не найден");
const orderNotDelivered = () =>
  new ApiError(409, "order_not_delivered", "Рекламацию можно подать после получения заказа");
const invalidClaimItem = () =>
  new ApiError(400, "invalid_order_item", "Выберите позицию из этого заказа");

async function normalizeClaimPhoto(file: File) {
  if (file.size < 1 || file.size > MAX_CLAIM_PHOTO_BYTES)
    throw new ApiError(400, "photo_size", "Размер фотографии должен быть от 1 байта до 5 МБ");
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40_000_000 });
    const { format } = await image.metadata();
    if (format === "jpeg" || format === "png" || format === "webp")
      return await image
        .rotate()
        .resize({ width: 1920, height: 1920, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 85 })
        .toBuffer();
  } catch {
    // Treat unreadable images as invalid uploads.
  }
  throw new ApiError(400, "invalid_photo", "Приложите корректные фотографии JPEG, PNG или WebP");
}

export async function createOrderClaim(actor: SessionUser, orderId: string, form: FormData) {
  if (actor.role !== "CUSTOMER")
    throw new ApiError(403, "forbidden", "Требуется аккаунт покупателя");
  if (!uuid.safeParse(orderId).success) throw orderNotFound();
  const input = createInput.parse({
    orderItemId: form.get("orderItemId"),
    description: form.get("description"),
  });
  const photos = form.getAll("photos");
  if (photos.length > MAX_CLAIM_PHOTOS)
    throw new ApiError(400, "photo_limit", "Можно приложить до пяти фотографий");

  const db = await getDb();
  const [order] = await db
    .select({ customerId: customers.id, status: orders.status, itemId: orderItems.id })
    .from(orders)
    .innerJoin(customers, eq(customers.id, orders.customerId))
    .leftJoin(orderItems, and(eq(orderItems.orderId, orders.id), eq(orderItems.id, input.orderItemId)))
    .where(and(eq(orders.id, orderId), eq(customers.userId, actor.id), isNull(customers.deletedAt)))
    .limit(1);
  if (!order) throw orderNotFound();
  if (order.status !== "DELIVERED") throw orderNotDelivered();
  if (!order.itemId) throw invalidClaimItem();

  const claimId = randomUUID();
  const attachments: Array<{ storageKey: string; bytes: Buffer }> = [];
  for (const photo of photos) {
    if (!(photo instanceof File))
      throw new ApiError(400, "invalid_photo", "Приложите фотографию");
    const bytes = await normalizeClaimPhoto(photo);
    attachments.push({ storageKey: `claims/${claimId}/${randomUUID()}.webp`, bytes });
  }

  const storage = attachments.length ? getStorage() : undefined;
  const attemptedKeys: string[] = [];
  try {
    for (const { storageKey, bytes } of attachments) {
      attemptedKeys.push(storageKey);
      await storage?.put(storageKey, bytes);
    }
    return await db.transaction(async (tx) => {
      const [locked] = await tx
        .select({ customerId: orders.customerId, status: orders.status })
        .from(orders)
        .where(eq(orders.id, orderId))
        .for("update");
      if (!locked || locked.customerId !== order.customerId) throw orderNotFound();
      if (locked.status !== "DELIVERED") throw orderNotDelivered();
      const [claim] = await tx
        .insert(orderClaims)
        .values({ id: claimId, orderId, customerId: order.customerId, ...input })
        .returning({ id: orderClaims.id, status: orderClaims.status });
      if (attachments.length)
        await tx.insert(orderClaimAttachments).values(
          attachments.map(({ bytes, storageKey }) => ({
            claimId,
            storageKey,
            fileSize: bytes.length,
          })),
        );
      return claim;
    });
  } catch (error) {
    if (storage) await Promise.allSettled(attemptedKeys.map((key) => storage.delete(key)));
    throw error;
  }
}

export async function changeOrderClaim(actor: SessionUser, id: string, input: unknown) {
  if (!hasPermission(actor.role, "orders:manage"))
    throw new ApiError(403, "forbidden", "Недостаточно прав");
  if (!uuid.safeParse(id).success) throw new ApiError(404, "not_found", "Рекламация не найдена");
  const { status, resolutionNotes } = updateInput.parse(input);
  const terminal = status === "RESOLVED" || status === "REJECTED";
  if (terminal && !resolutionNotes)
    throw new ApiError(400, "resolution_required", "Укажите результат рассмотрения");
  const previous = terminal ? "IN_REVIEW" : "OPEN";
  const db = await getDb();
  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(orderClaims)
      .set({
        status,
        ...(terminal
          ? { resolvedAt: new Date(), resolvedBy: actor.id, resolutionNotes }
          : {}),
      })
      .where(and(eq(orderClaims.id, id), eq(orderClaims.status, previous)))
      .returning({ id: orderClaims.id, status: orderClaims.status });
    if (!updated) {
      const [existing] = await tx
        .select({ id: orderClaims.id })
        .from(orderClaims)
        .where(eq(orderClaims.id, id))
        .limit(1);
      if (!existing) throw new ApiError(404, "not_found", "Рекламация не найдена");
      throw new ApiError(409, "invalid_transition", "Статус изменился. Обновите страницу.");
    }
    await tx.insert(auditLog).values({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: "order_claim.status",
      entity: "order_claim",
      entityId: id,
      data: { previous, status },
    });
    return updated;
  });
}

export async function readOrderClaimPhoto(actor: SessionUser, attachmentId: string) {
  const notFound = () => new ApiError(404, "not_found", "Фото не найдено");
  const staff = hasPermission(actor.role, "orders:read");
  if (!uuid.safeParse(attachmentId).success || (!staff && actor.role !== "CUSTOMER"))
    throw notFound();
  const db = await getDb();
  const [attachment] = await db
    .select({ storageKey: orderClaimAttachments.storageKey })
    .from(orderClaimAttachments)
    .innerJoin(orderClaims, eq(orderClaims.id, orderClaimAttachments.claimId))
    .innerJoin(customers, eq(customers.id, orderClaims.customerId))
    .where(
      and(
        eq(orderClaimAttachments.id, attachmentId),
        staff ? undefined : and(eq(customers.userId, actor.id), isNull(customers.deletedAt)),
      ),
    )
    .limit(1);
  if (!attachment) throw notFound();
  return getStorage().get(attachment.storageKey);
}

export async function countOpenOrderClaims() {
  const db = await getDb();
  const [result] = await db
    .select({ count: count() })
    .from(orderClaims)
    .where(inArray(orderClaims.status, activeStatuses));
  return result.count;
}

const pageSize = 20;
async function listClaims(where: SQL | undefined, page: number) {
  const db = await getDb();
  const records = await db
    .select({
      id: orderClaims.id,
      orderId: orderClaims.orderId,
      orderNumber: orders.orderNumber,
      customerName: orders.customerName,
      productName: orderItems.productName,
      sku: orderItems.sku,
      description: orderClaims.description,
      status: orderClaims.status,
      createdAt: orderClaims.createdAt,
      resolvedAt: orderClaims.resolvedAt,
      resolutionNotes: orderClaims.resolutionNotes,
    })
    .from(orderClaims)
    .innerJoin(orders, eq(orders.id, orderClaims.orderId))
    .innerJoin(orderItems, eq(orderItems.id, orderClaims.orderItemId))
    .innerJoin(customers, eq(customers.id, orderClaims.customerId))
    .where(where)
    .orderBy(desc(orderClaims.createdAt), desc(orderClaims.id))
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize);
  const shown = records.slice(0, pageSize);
  const photos = shown.length
    ? await db
        .select({ claimId: orderClaimAttachments.claimId, id: orderClaimAttachments.id })
        .from(orderClaimAttachments)
        .where(inArray(orderClaimAttachments.claimId, shown.map(({ id }) => id)))
    : [];
  return {
    rows: shown.map((row) => ({
      ...row,
      photos: photos.filter(({ claimId }) => claimId === row.id).map(({ id }) => id),
    })),
    hasNext: records.length > pageSize,
  };
}

export async function listCustomerOrderClaims(actor: SessionUser, page: number) {
  if (actor.role !== "CUSTOMER")
    throw new ApiError(403, "forbidden", "Требуется аккаунт покупателя");
  return listClaims(and(eq(customers.userId, actor.id), isNull(customers.deletedAt)), page);
}

export async function listManagedOrderClaims(
  actor: SessionUser,
  page: number,
  status: OrderClaimStatus | "active" | "all",
) {
  if (!hasPermission(actor.role, "orders:read"))
    throw new ApiError(403, "forbidden", "Недостаточно прав");
  const where =
    status === "active"
      ? inArray(orderClaims.status, activeStatuses)
      : status === "all"
        ? undefined
        : eq(orderClaims.status, status);
  return listClaims(where, page);
}
