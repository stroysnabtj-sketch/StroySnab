CREATE TABLE order_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  order_item_id uuid NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  description text NOT NULL,
  status text NOT NULL DEFAULT 'OPEN',
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  resolved_by uuid REFERENCES users(id) ON DELETE SET NULL,
  resolution_notes text,
  CONSTRAINT order_claims_status_check CHECK (status IN ('OPEN', 'IN_REVIEW', 'RESOLVED', 'REJECTED'))
);
--> statement-breakpoint
CREATE INDEX order_claims_order_idx ON order_claims(order_id);
--> statement-breakpoint
CREATE INDEX order_claims_item_idx ON order_claims(order_item_id);
--> statement-breakpoint
CREATE INDEX order_claims_customer_created_idx ON order_claims(customer_id, created_at);
--> statement-breakpoint
CREATE INDEX order_claims_status_created_idx ON order_claims(status, created_at);
--> statement-breakpoint
CREATE TABLE order_claim_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_id uuid NOT NULL REFERENCES order_claims(id) ON DELETE CASCADE,
  storage_key text NOT NULL UNIQUE,
  file_size integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX order_claim_attachments_claim_idx ON order_claim_attachments(claim_id);
