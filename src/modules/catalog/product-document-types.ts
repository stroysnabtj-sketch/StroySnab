import type { productDocuments, productDocumentType } from "@/db/schema/product-documents";

export type ProductDocumentType = (typeof productDocumentType.enumValues)[number];
export type ProductDocument = Pick<
  typeof productDocuments.$inferSelect,
  "id" | "fileName" | "type" | "number" | "validFrom" | "validUntil" | "certifyingBody"
>;

export const productDocumentLabels: Record<ProductDocumentType, string> = {
  certificate: "Сертификат соответствия",
  quality_passport: "Паспорт качества",
  technical: "Технические условия (ТУ)",
};
