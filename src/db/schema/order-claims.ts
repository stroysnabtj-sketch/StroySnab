import { sql } from "drizzle-orm";
import { check, index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { customers, users } from "./auth";
import { orderItems, orders } from "./orders";

export const orderClaims = pgTable(
  "order_claims",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    orderItemId: uuid("order_item_id")
      .notNull()
      .references(() => orderItems.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    description: text("description").notNull(),
    status: text("status", { enum: ["OPEN", "IN_REVIEW", "RESOLVED", "REJECTED"] })
      .notNull()
      .default("OPEN"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    resolvedBy: uuid("resolved_by").references(() => users.id, { onDelete: "set null" }),
    resolutionNotes: text("resolution_notes"),
  },
  (table) => [
    index("order_claims_order_idx").on(table.orderId),
    index("order_claims_item_idx").on(table.orderItemId),
    index("order_claims_customer_created_idx").on(table.customerId, table.createdAt),
    index("order_claims_status_created_idx").on(table.status, table.createdAt),
    check(
      "order_claims_status_check",
      sql`${table.status} in ('OPEN', 'IN_REVIEW', 'RESOLVED', 'REJECTED')`,
    ),
  ],
);

export const orderClaimAttachments = pgTable(
  "order_claim_attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    claimId: uuid("claim_id")
      .notNull()
      .references(() => orderClaims.id, { onDelete: "cascade" }),
    storageKey: text("storage_key").notNull().unique(),
    fileSize: integer("file_size").notNull(),
  },
  (table) => [index("order_claim_attachments_claim_idx").on(table.claimId)],
);
