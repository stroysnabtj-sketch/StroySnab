import { sql } from "drizzle-orm";
import { check, date, index, pgEnum, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { files, products } from "./catalog";

export const productDocumentType = pgEnum("product_document_type", [
  "certificate",
  "quality_passport",
  "technical",
]);

export const productDocuments = pgTable(
  "product_documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    fileId: uuid("file_id")
      .notNull()
      .unique()
      .references(() => files.id, { onDelete: "cascade" }),
    fileName: text("file_name").notNull(),
    type: productDocumentType("doc_type").notNull(),
    number: text("cert_number"),
    validFrom: date("valid_from"),
    validUntil: date("valid_until"),
    certifyingBody: text("certifying_body"),
  },
  (table) => [
    index("product_documents_product_idx").on(table.productId),
    index("product_documents_expiry_idx").on(table.validUntil),
    check("product_documents_validity_check", sql`${table.validFrom} <= ${table.validUntil}`),
  ],
);
