CREATE TYPE product_document_type AS ENUM ('certificate', 'quality_passport', 'technical');
--> statement-breakpoint
CREATE TABLE product_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  file_id uuid NOT NULL UNIQUE REFERENCES files(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  doc_type product_document_type NOT NULL,
  cert_number text,
  valid_from date,
  valid_until date,
  certifying_body text,
  CONSTRAINT product_documents_validity_check CHECK (valid_from <= valid_until)
);
--> statement-breakpoint
CREATE INDEX product_documents_product_idx ON product_documents (product_id);
--> statement-breakpoint
CREATE INDEX product_documents_expiry_idx ON product_documents (valid_until);
