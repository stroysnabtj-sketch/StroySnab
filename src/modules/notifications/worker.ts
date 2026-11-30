import { quotationPdf } from "@/modules/procurement/pdf";
import { publicSiteOrigin } from "@/modules/system/site-url";
import { randomUUID } from "node:crypto";
import { and, eq, gte, inArray, isNull, lt, lte, ne, or, sql } from "drizzle-orm";
import type { AppDatabase, DbExecutor } from "@/db";
import { orders, procurementRequests, quotations } from "@/db/schema";
import { guestOrderLink } from "@/modules/orders/guest-link";
import {
  notificationAttempts,
  notificationDispatchBudget,
  notificationOutbox,
} from "@/db/schema/notifications";
import type { SmsTransport } from "./transport";
import { notificationStatusLabel } from "./events";
import { deliveryToday } from "@/modules/delivery/preferences";

type DispatchOptions = {
  batchSize?: number;
  dailyLimit?: number;
  now?: Date;
  onlyIds?: string[];
  channel?: "sms" | "email";
  createdSince?: Date;
};

export async function dispatchNotifications(
  db: AppDatabase,
  transport: SmsTransport | null,
  options: DispatchOptions = {},
) {
  if (!transport) return { connected: false, processed: 0 };
  const batchSize = Math.max(1, Math.min(100, options.batchSize ?? 20));
  const dailyLimit = Math.max(0, Math.min(10000, options.dailyLimit ?? 100));
  const channel = options.channel ?? "sms";
  let processed = 0;
  for (let n = 0; n < batchSize; n++) {
    const now = options.now ?? new Date();
    const claim = await db.transaction(async (tx) => {
      const due = and(
        eq(notificationOutbox.channel, channel),
        transport.supportedEvents
          ? inArray(notificationOutbox.event, transport.supportedEvents)
          : undefined,
        ne(notificationOutbox.audience, "shop"),
        options.createdSince ? gte(notificationOutbox.createdAt, options.createdSince) : undefined,
        eq(notificationOutbox.state, "queued"),
        lte(notificationOutbox.availableAt, now),
        or(isNull(notificationOutbox.leaseUntil), lte(notificationOutbox.leaseUntil, now)),
        options.onlyIds ? inArray(notificationOutbox.id, options.onlyIds) : undefined,
      );
      // A crashed final attempt must not leave an unclaimable row queued forever.
      const exhausted = await tx
        .update(notificationOutbox)
        .set({
          state: "failed",
          leaseUntil: null,
          claimToken: null,
          lastError: "attempt_limit_reached",
        })
        .where(
          and(due, sql`${notificationOutbox.attemptCount} >= ${notificationOutbox.maxAttempts}`),
        )
        .returning({ id: notificationOutbox.id });
      if (exhausted.length)
        await tx
          .update(notificationAttempts)
          .set({ state: "failed", error: "lease_expired", finishedAt: now })
          .where(
            and(
              inArray(
                notificationAttempts.notificationId,
                exhausted.map((row) => row.id),
              ),
              eq(notificationAttempts.state, "sending"),
            ),
          );
      const [row] = await tx
        .select()
        .from(notificationOutbox)
        .where(and(due, lt(notificationOutbox.attemptCount, notificationOutbox.maxAttempts)))
        .orderBy(notificationOutbox.availableAt, notificationOutbox.id)
        .limit(1)
        .for("update", { skipLocked: true });
      if (!row) return null;
      const day = now.toISOString().slice(0, 10);
      await tx
        .insert(notificationDispatchBudget)
        .values({ id: channel, day, used: 0 })
        .onConflictDoNothing();
      const [budget] = await tx
        .select()
        .from(notificationDispatchBudget)
        .where(eq(notificationDispatchBudget.id, channel))
        .for("update");
      const used = budget.day === day ? budget.used : 0;
      if (used >= dailyLimit) return null;
      await tx
        .update(notificationDispatchBudget)
        .set({ day, used: used + 1 })
        .where(eq(notificationDispatchBudget.id, channel));
      const claimToken = randomUUID();
      const [claimed] = await tx
        .update(notificationOutbox)
        .set({
          claimToken,
          leaseUntil: new Date(now.getTime() + 60000),
          attemptCount: row.attemptCount + 1,
          ...(transport.retrySafe === false ? { maxAttempts: row.attemptCount + 1 } : {}),
        })
        .where(eq(notificationOutbox.id, row.id))
        .returning();
      // An expired lease is indeterminate. Retries use the same provider idempotency key.
      await tx
        .update(notificationAttempts)
        .set({ state: "failed", error: "lease_expired", finishedAt: now })
        .where(
          and(
            eq(notificationAttempts.notificationId, row.id),
            eq(notificationAttempts.state, "sending"),
          ),
        );
      await tx
        .insert(notificationAttempts)
        .values({ notificationId: row.id, claimToken, state: "sending", createdAt: now });
      return claimed;
    });
    if (!claim) break;
    let providerMessageId: string | undefined;
    let failureCode = "provider_send_failed";
    try {
      let body = claim.body.replace(/https?:\/\/[^\s]+/g, "").trim();
      if (channel === "email" && claim.audience === "admin" && claim.event === "ORDER_CREATED")
        body += ` ${new URL(`/admin/orders/${claim.entityId}`, publicSiteOrigin()).href}`;
      const [order] = /^(ORDER_|PAYMENT_CONFIRMED$)/.test(claim.event)
        ? await db
            .select({
              accessHash: orders.guestAccessTokenHash,
              customerId: orders.customerId,
              orderNumber: orders.orderNumber,
              vehicleType: orders.vehicleType,
              confirmedDeliveryDate: orders.confirmedDeliveryDate,
              status: orders.status,
            })
            .from(orders)
            .where(eq(orders.id, claim.entityId))
        : [];
      if (
        claim.event === "ORDER_DELIVERY_REMINDER" &&
        (order?.confirmedDeliveryDate !== claim.version ||
          !["CONFIRMED", "DISPATCHED"].includes(order.status) ||
          claim.version <= deliveryToday(now))
      ) {
        await db.transaction(async (tx) => {
          await tx
            .update(notificationOutbox)
            .set({
              state: "cancelled",
              lastError: "delivery_changed",
              leaseUntil: null,
              claimToken: null,
            })
            .where(
              and(
                eq(notificationOutbox.id, claim.id),
                eq(notificationOutbox.claimToken, claim.claimToken!),
              ),
            );
          await tx
            .update(notificationAttempts)
            .set({ state: "cancelled", error: "delivery_changed", finishedAt: now })
            .where(eq(notificationAttempts.claimToken, claim.claimToken!));
        });
        processed++;
        continue;
      }
      if (
        channel === "email" &&
        claim.audience === "customer" &&
        /^(ORDER_|PAYMENT_CONFIRMED$)/.test(claim.event)
      ) {
        if (order?.accessHash && !order.customerId) {
          const link = guestOrderLink(claim.entityId, order.accessHash, claim.createdAt);
          if (!link) throw new Error("guest_link_unavailable");
          body += ` ${link}`;
        } else if (order?.customerId) {
          body += ` ${new URL(`/orders/${claim.entityId}`, publicSiteOrigin()).href}`;
        }
      }
      let quoteRequestNumber: string | undefined;
      if (channel === "sms" && ["QUOTE_READY", "REQUEST_RECEIVED"].includes(claim.event)) {
        const [request] = await db
          .select()
          .from(procurementRequests)
          .where(eq(procurementRequests.id, claim.entityId));
        if (!request) throw new Error("quote_request_unavailable");
        quoteRequestNumber = request.number;
      }
      let attachments: Array<{ filename: string; content: string }> | undefined;
      if (
        channel === "email" &&
        ["QUOTE_READY", "QUOTE_RESULT", "REQUEST_RECEIVED"].includes(claim.event)
      ) {
        const [request] = await db
          .select()
          .from(procurementRequests)
          .where(eq(procurementRequests.id, claim.entityId));
        if (!request || (!request.userId && claim.event !== "REQUEST_RECEIVED"))
          throw new Error("quote_owner_unavailable");
        if (claim.event === "QUOTE_READY") {
          const [quote] = await db
            .select()
            .from(quotations)
            .where(eq(quotations.requestId, claim.entityId));
          if (
            !quote ||
            quote.status !== "SENT" ||
            claim.version !== `${quote.id}:${quote.version}`
          ) {
            await db.transaction(async (tx) => {
              await tx
                .update(notificationOutbox)
                .set({
                  state: "cancelled",
                  lastError: "quote_superseded",
                  leaseUntil: null,
                  claimToken: null,
                })
                .where(
                  and(
                    eq(notificationOutbox.id, claim.id),
                    eq(notificationOutbox.claimToken, claim.claimToken!),
                  ),
                );
              await tx
                .update(notificationAttempts)
                .set({ state: "cancelled", error: "quote_superseded", finishedAt: new Date() })
                .where(eq(notificationAttempts.claimToken, claim.claimToken!));
            });
            processed++;
            continue;
          }
          const pdf = await quotationPdf(
            request.id,
            {
              id: request.userId!,
              role: "CUSTOMER",
              phone: request.contactPhone,
              email: request.contactEmail,
            },
            null,
          );
          if (pdf.version !== quote.version) throw new Error("quote_changed");
          attachments = [
            {
              filename: `KP-${pdf.number.replace(/[^a-zA-Z0-9-]/g, "_")}.pdf`,
              content: pdf.bytes.toString("base64"),
            },
          ];
        }
        if (request.userId)
          body += ` ${new URL(`/requests/${claim.entityId}`, publicSiteOrigin()).href}`;
      }
      const result = await transport.send({
        recipient: claim.recipient,
        body,
        attachments,
        idempotencyKey: claim.eventKey,
        event: claim.event,
        audience: claim.audience,
        orderNumber: quoteRequestNumber ?? order?.orderNumber,
        statusLabel:
          claim.event === "QUOTE_READY"
            ? "КП готово"
            : claim.event === "REQUEST_RECEIVED"
              ? "заявка принята"
              : notificationStatusLabel(claim.event, order?.vehicleType === "PICKUP"),
      });
      if (!result.providerMessageId) throw new Error("provider_send_failed");
      providerMessageId = result.providerMessageId;
    } catch (error) {
      // Only explicitly whitelisted codes are stored; provider responses can contain private data.
      if (error instanceof Error && error.message === "sms_template_variables_forbidden")
        failureCode = error.message;
    }
    await db.transaction(async (tx) => {
      const completedAt = options.now ?? new Date();
      const success = !!providerMessageId;
      const [updated] = await tx
        .update(notificationOutbox)
        .set({
          state: success
            ? "accepted"
            : claim.attemptCount >= claim.maxAttempts
              ? "failed"
              : "queued",
          providerMessageId: providerMessageId ?? null,
          acceptedAt: success ? completedAt : null,
          lastError: success ? null : failureCode,
          claimToken: null,
          leaseUntil: null,
          availableAt: new Date(
            completedAt.getTime() + Math.min(3600000, 30000 * 2 ** (claim.attemptCount - 1)),
          ),
        })
        .where(
          and(
            eq(notificationOutbox.id, claim.id),
            eq(notificationOutbox.claimToken, claim.claimToken!),
          ),
        )
        .returning({ id: notificationOutbox.id });
      if (updated)
        await tx
          .update(notificationAttempts)
          .set({
            state: success ? "accepted" : "failed",
            error: success ? null : failureCode,
            finishedAt: completedAt,
          })
          .where(eq(notificationAttempts.claimToken, claim.claimToken!));
    });
    processed++;
  }
  return { connected: true, processed };
}

/** Explicit staff retry preserves history and provider idempotency, respecting the daily cap. */
export async function retryNotification(db: DbExecutor, id: string) {
  const [row] = await db
    .update(notificationOutbox)
    .set({
      state: "queued",
      attemptCount: 0,
      lastError: null,
      availableAt: new Date(),
      leaseUntil: null,
      claimToken: null,
    })
    .where(and(eq(notificationOutbox.id, id), eq(notificationOutbox.state, "failed")))
    .returning({ id: notificationOutbox.id });
  return row ?? null;
}
