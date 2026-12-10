-- Reverting application code does not remove applied database triggers.
-- To undo these protections, use a forward migration that drops the six triggers, then the two functions.
CREATE FUNCTION protect_append_only_records() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  actor_column text := TG_ARGV[0];
  previous_actor uuid;
BEGIN
  IF TG_OP = 'UPDATE' AND pg_trigger_depth() > 1 THEN
    previous_actor := (to_jsonb(OLD) ->> actor_column)::uuid;
    -- Preserve ON DELETE SET NULL for actor accounts without allowing direct edits.
    IF previous_actor IS NOT NULL
       AND to_jsonb(NEW) ->> actor_column IS NULL
       AND (to_jsonb(OLD) - actor_column) = (to_jsonb(NEW) - actor_column)
       AND NOT EXISTS (SELECT 1 FROM public.users WHERE id = previous_actor) THEN
      RETURN NEW;
    END IF;
  END IF;

  RAISE EXCEPTION '% is append-only (% blocked)', TG_TABLE_NAME, TG_OP USING ERRCODE = '55000';
END
$$;
--> statement-breakpoint
CREATE TRIGGER audit_log_protect_rows BEFORE UPDATE OR DELETE ON audit_log
FOR EACH ROW EXECUTE FUNCTION protect_append_only_records('actor_user_id');
--> statement-breakpoint
CREATE TRIGGER audit_log_protect_truncate BEFORE TRUNCATE ON audit_log
FOR EACH STATEMENT EXECUTE FUNCTION protect_append_only_records();
--> statement-breakpoint
CREATE TRIGGER order_payments_protect_rows BEFORE UPDATE OR DELETE ON order_payments
FOR EACH ROW EXECUTE FUNCTION protect_append_only_records('actor_id');
--> statement-breakpoint
CREATE TRIGGER order_payments_protect_truncate BEFORE TRUNCATE ON order_payments
FOR EACH STATEMENT EXECUTE FUNCTION protect_append_only_records();
--> statement-breakpoint
CREATE FUNCTION protect_order_item_snapshots() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF (to_jsonb(OLD) - ARRAY['shop_status', 'shop_updated_at', 'product_id', 'offer_id', 'supplier_id'])
       = (to_jsonb(NEW) - ARRAY['shop_status', 'shop_updated_at', 'product_id', 'offer_id', 'supplier_id'])
       AND (NEW.product_id IS NOT DISTINCT FROM OLD.product_id OR
            (pg_trigger_depth() > 1 AND NEW.product_id IS NULL AND
             NOT EXISTS (SELECT 1 FROM public.products WHERE id = OLD.product_id)))
       AND (NEW.offer_id IS NOT DISTINCT FROM OLD.offer_id OR
            (pg_trigger_depth() > 1 AND NEW.offer_id IS NULL AND
             NOT EXISTS (SELECT 1 FROM public.supplier_offers WHERE id = OLD.offer_id)))
       AND (NEW.supplier_id IS NOT DISTINCT FROM OLD.supplier_id OR
            (pg_trigger_depth() > 1 AND NEW.supplier_id IS NULL AND
             NOT EXISTS (SELECT 1 FROM public.suppliers WHERE id = OLD.supplier_id))) THEN
      RETURN NEW;
    END IF;
  ELSIF TG_OP = 'DELETE' AND pg_trigger_depth() > 1 THEN
    -- Keep the existing order cascade. The payment ledger can still block parent deletion.
    IF NOT EXISTS (SELECT 1 FROM public.orders WHERE id = OLD.order_id) THEN
      RETURN OLD;
    END IF;
  END IF;

  RAISE EXCEPTION 'order_items snapshots are protected (% blocked)', TG_OP USING ERRCODE = '55000';
END
$$;
--> statement-breakpoint
CREATE TRIGGER order_items_protect_rows BEFORE UPDATE OR DELETE ON order_items
FOR EACH ROW EXECUTE FUNCTION protect_order_item_snapshots();
--> statement-breakpoint
CREATE TRIGGER order_items_protect_truncate BEFORE TRUNCATE ON order_items
FOR EACH STATEMENT EXECUTE FUNCTION protect_order_item_snapshots();
