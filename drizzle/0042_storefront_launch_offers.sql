ALTER TABLE supplier_offers ADD COLUMN unlimited_stock boolean NOT NULL DEFAULT false;
--> statement-breakpoint
-- Every accepted cart line is at most 100,000 units. Keep that amount
-- available in addition to the recorded reservations for unlimited offers.
CREATE FUNCTION maintain_unlimited_offer_stock() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.unlimited_stock THEN
    NEW.stock_qty := (NEW.reserved_qty::numeric + 100000)::text;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER supplier_offers_unlimited_stock
BEFORE INSERT OR UPDATE OF stock_qty, reserved_qty, unlimited_stock ON supplier_offers
FOR EACH ROW EXECUTE FUNCTION maintain_unlimited_offer_stock();
--> statement-breakpoint
DO $$
DECLARE store_id uuid;
BEGIN
  SELECT id INTO store_id
  FROM suppliers
  WHERE status = 'ACTIVE'
    AND regexp_replace(lower(name), '[^a-zа-яё]', '', 'g') IN ('stroysnab', 'stroysnabtj', 'стройснаб', 'стройснабtj')
  ORDER BY created_at, id
  LIMIT 1;

  IF store_id IS NULL THEN
    INSERT INTO suppliers (name, phone, email, status)
    VALUES ('StroySnab', '+992178080505', 'office@stroysnab.tj', 'ACTIVE')
    RETURNING id INTO store_id;
  END IF;

  UPDATE products SET markup_percent = 0, updated_at = now()
  WHERE status = 'PUBLISHED' AND markup_percent <> 0;

  INSERT INTO supplier_offers (product_id, supplier_id, supplier_price_dirams, min_order_qty, unlimited_stock, is_active)
  SELECT id, store_id, 100, '1', true, 'true' FROM products WHERE status = 'PUBLISHED'
  ON CONFLICT (product_id, supplier_id) DO UPDATE SET
    supplier_price_dirams = EXCLUDED.supplier_price_dirams,
    min_order_qty = EXCLUDED.min_order_qty,
    unlimited_stock = true,
    is_active = 'true',
    updated_at = now();
END;
$$;
