ALTER TABLE supplier_offers ADD COLUMN reference_price_dirams numeric(38,0)
  CHECK (reference_price_dirams > 0);
--> statement-breakpoint
ALTER TABLE order_items ADD COLUMN reference_price_dirams numeric(38,0)
  CHECK (reference_price_dirams > 0);
