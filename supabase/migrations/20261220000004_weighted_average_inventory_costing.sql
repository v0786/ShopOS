-- Phase 8: moving weighted-average inventory cost and sale COGS snapshots.
-- This is an operational costing method; landed costs and statutory adjustments remain separate.

ALTER TABLE public.store_inventory
  ADD COLUMN average_cost numeric(14,4) NOT NULL DEFAULT 0,
  ADD COLUMN average_cost_source text NOT NULL DEFAULT 'legacy_purchase_price'
    CHECK (average_cost_source IN ('legacy_purchase_price', 'receipt_weighted_average', 'manual_estimate'));

UPDATE public.store_inventory
SET average_cost = coalesce(purchase_price, 0),
    average_cost_source = 'legacy_purchase_price';

CREATE TABLE public.inventory_cost_receipts (
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  receipt_id uuid NOT NULL,
  product_id uuid NOT NULL,
  received_quantity integer NOT NULL CHECK (received_quantity > 0),
  received_value numeric(14,2) NOT NULL CHECK (received_value >= 0),
  applied_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, store_id, receipt_id, product_id),
  FOREIGN KEY (organization_id, store_id, receipt_id)
    REFERENCES public.stock_receipts(organization_id, store_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, product_id)
    REFERENCES public.products(organization_id, id) ON DELETE RESTRICT
);

REVOKE ALL ON TABLE public.inventory_cost_receipts FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.apply_weighted_average_receipt_cost()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_received_quantity integer;
  v_received_value numeric(14,2);
  v_current_quantity integer;
  v_previous_quantity integer;
  v_previous_average numeric(14,4);
  v_new_average numeric(14,4);
BEGIN
  IF NEW.movement_type <> 'receipt' OR NEW.source_type <> 'stock_receipt' THEN
    RETURN NEW;
  END IF;

  -- A receipt can contain repeated product lines. Process the receipt/product pair once,
  -- after all receipt lines and stock increments are committed in the transaction.
  INSERT INTO public.inventory_cost_receipts (
    organization_id, store_id, receipt_id, product_id, received_quantity, received_value
  )
  SELECT
    NEW.organization_id,
    NEW.store_id,
    NEW.source_id,
    NEW.product_id,
    sum(quantity)::integer,
    round(sum(quantity * unit_cost), 2)
  FROM public.stock_receipt_lines
  WHERE organization_id = NEW.organization_id
    AND store_id = NEW.store_id
    AND receipt_id = NEW.source_id
    AND product_id = NEW.product_id
  GROUP BY organization_id, store_id, receipt_id, product_id
  ON CONFLICT (organization_id, store_id, receipt_id, product_id) DO NOTHING
  RETURNING received_quantity, received_value
  INTO v_received_quantity, v_received_value;

  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  SELECT quantity_on_hand, average_cost
  INTO v_current_quantity, v_previous_average
  FROM public.store_inventory
  WHERE organization_id = NEW.organization_id
    AND store_id = NEW.store_id
    AND product_id = NEW.product_id
  FOR UPDATE;

  IF NOT FOUND OR v_current_quantity < v_received_quantity THEN
    RAISE EXCEPTION 'Inventory quantity does not reconcile with receipt cost for product %', NEW.product_id
      USING ERRCODE = '23514';
  END IF;

  v_previous_quantity := v_current_quantity - v_received_quantity;
  IF v_current_quantity = 0 THEN
    v_new_average := 0;
  ELSE
    v_new_average := round(
      ((v_previous_quantity * coalesce(v_previous_average, 0)) + v_received_value)
      / v_current_quantity,
      4
    );
  END IF;

  UPDATE public.store_inventory
  SET average_cost = v_new_average,
      average_cost_source = 'receipt_weighted_average',
      updated_at = now()
  WHERE organization_id = NEW.organization_id
    AND store_id = NEW.store_id
    AND product_id = NEW.product_id;

  RETURN NEW;
END;
$$;

CREATE CONSTRAINT TRIGGER stock_receipt_weighted_average_cost
AFTER INSERT ON public.stock_movements
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
WHEN (NEW.movement_type = 'receipt' AND NEW.source_type = 'stock_receipt')
EXECUTE FUNCTION public.apply_weighted_average_receipt_cost();

ALTER TABLE public.sale_lines
  ADD COLUMN unit_cost_snapshot numeric(14,4) NOT NULL DEFAULT 0,
  ADD COLUMN cost_source_snapshot text NOT NULL DEFAULT 'unknown'
    CHECK (cost_source_snapshot IN ('unknown', 'legacy_purchase_price', 'receipt_weighted_average', 'manual_estimate')),
  ADD COLUMN cogs_total numeric(14,2) NOT NULL DEFAULT 0;

ALTER TABLE public.sales
  ADD COLUMN cogs_total numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN returned_cogs_total numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN costing_status text NOT NULL DEFAULT 'unavailable'
    CHECK (costing_status IN ('unavailable', 'partial', 'calculated'));

CREATE OR REPLACE FUNCTION public.snapshot_sale_line_cost()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  SELECT coalesce(average_cost, 0), average_cost_source
  INTO NEW.unit_cost_snapshot, NEW.cost_source_snapshot
  FROM public.store_inventory
  WHERE organization_id = NEW.organization_id
    AND store_id = NEW.store_id
    AND product_id = NEW.product_id;

  NEW.unit_cost_snapshot := coalesce(NEW.unit_cost_snapshot, 0);
  NEW.cost_source_snapshot := coalesce(NEW.cost_source_snapshot, 'unknown');
  NEW.cogs_total := round(NEW.unit_cost_snapshot * NEW.quantity, 2);
  RETURN NEW;
END;
$$;

CREATE TRIGGER sale_line_cost_snapshot_before_insert
BEFORE INSERT ON public.sale_lines
FOR EACH ROW
EXECUTE FUNCTION public.snapshot_sale_line_cost();

CREATE OR REPLACE FUNCTION public.accumulate_sale_cogs()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.sales
  SET cogs_total = cogs_total + NEW.cogs_total,
      costing_status = CASE
        WHEN NEW.unit_cost_snapshot <= 0 OR NEW.cost_source_snapshot IN ('unknown', 'legacy_purchase_price', 'manual_estimate') THEN 'partial'
        WHEN costing_status = 'unavailable' THEN 'calculated'
        ELSE costing_status
      END
  WHERE organization_id = NEW.organization_id
    AND store_id = NEW.store_id
    AND id = NEW.sale_id;

  RETURN NEW;
END;
$$;

CREATE TRIGGER sale_line_cost_snapshot_after_insert
AFTER INSERT ON public.sale_lines
FOR EACH ROW
EXECUTE FUNCTION public.accumulate_sale_cogs();

CREATE OR REPLACE FUNCTION public.accumulate_returned_cogs()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_unit_cost numeric(14,4);
BEGIN
  IF NEW.movement_type <> 'return' OR NEW.source_type <> 'sale_return' THEN
    RETURN NEW;
  END IF;

  SELECT unit_cost_snapshot
  INTO v_unit_cost
  FROM public.sale_lines
  WHERE organization_id = NEW.organization_id
    AND store_id = NEW.store_id
    AND sale_id = NEW.source_id
    AND product_id = NEW.product_id
  LIMIT 1;

  IF FOUND THEN
    UPDATE public.sales
    SET returned_cogs_total = returned_cogs_total + round(v_unit_cost * NEW.quantity_delta, 2)
    WHERE organization_id = NEW.organization_id
      AND store_id = NEW.store_id
      AND id = NEW.source_id;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER sale_return_cogs_reversal
AFTER INSERT ON public.stock_movements
FOR EACH ROW
EXECUTE FUNCTION public.accumulate_returned_cogs();

CREATE OR REPLACE VIEW public.store_inventory_valuation WITH (security_invoker = true) AS
SELECT
  organization_id,
  store_id,
  product_id,
  quantity_on_hand,
  average_cost,
  round(quantity_on_hand * average_cost, 2) AS inventory_value,
  updated_at
FROM public.store_inventory;

CREATE OR REPLACE VIEW public.sales_cost_summary WITH (security_invoker = true) AS
SELECT
  id AS sale_id,
  organization_id,
  store_id,
  invoice_number,
  cogs_total,
  returned_cogs_total,
  greatest(cogs_total - returned_cogs_total, 0) AS net_cogs,
  costing_status
FROM public.sales;

GRANT SELECT ON public.store_inventory_valuation, public.sales_cost_summary TO authenticated;

REVOKE ALL ON FUNCTION public.apply_weighted_average_receipt_cost() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.snapshot_sale_line_cost() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.accumulate_sale_cogs() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.accumulate_returned_cogs() FROM PUBLIC, anon, authenticated;

COMMENT ON COLUMN public.store_inventory.average_cost IS
  'Moving weighted-average unit cost from posted supplier receipts; legacy rows are seeded from purchase_price and remain marked as estimates until receipts establish weighted cost.';
COMMENT ON COLUMN public.store_inventory.average_cost_source IS
  'Identifies whether cost comes from legacy purchase_price, posted receipt-weighted averaging, or a manual estimate.';
COMMENT ON COLUMN public.sale_lines.unit_cost_snapshot IS
  'Immutable moving weighted-average unit cost captured when the sale line was posted.';
COMMENT ON COLUMN public.sale_lines.cost_source_snapshot IS
  'Source quality of the cost snapshot; legacy/manual estimates are marked partial in sale costing.';
COMMENT ON COLUMN public.sales.costing_status IS
  'unavailable for historical/unpriced stock, partial when any line has no cost, calculated when line costs are known.';

NOTIFY pgrst, 'reload schema';
