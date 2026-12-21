-- Phase 4A: fractional stock quantities and auditable branch transfers.
-- Existing integer-based RPCs remain available for mobile retail. New *_quantity
-- RPCs accept decimal quantities for grocery, grain and other measured goods.

CREATE TABLE public.measurement_units (
  code text PRIMARY KEY,
  display_name text NOT NULL,
  dimension text NOT NULL CHECK (dimension IN ('count', 'mass', 'volume', 'length', 'time', 'other')),
  decimal_places smallint NOT NULL DEFAULT 3 CHECK (decimal_places BETWEEN 0 AND 6),
  is_active boolean NOT NULL DEFAULT true
);

INSERT INTO public.measurement_units (code, display_name, dimension, decimal_places) VALUES
  ('piece', 'Piece', 'count', 0), ('pack', 'Pack', 'count', 0),
  ('dozen', 'Dozen', 'count', 0), ('kg', 'Kilogram', 'mass', 3),
  ('g', 'Gram', 'mass', 0), ('quintal', 'Quintal', 'mass', 3),
  ('tonne', 'Metric tonne', 'mass', 3), ('litre', 'Litre', 'volume', 3),
  ('ml', 'Millilitre', 'volume', 0), ('metre', 'Metre', 'length', 3),
  ('hour', 'Hour', 'time', 2), ('service', 'Service', 'other', 2)
ON CONFLICT (code) DO NOTHING;

ALTER TABLE public.products
  ADD COLUMN unit_code text NOT NULL DEFAULT 'piece' REFERENCES public.measurement_units(code),
  ADD COLUMN quantity_decimal_places smallint NOT NULL DEFAULT 0
    CHECK (quantity_decimal_places BETWEEN 0 AND 6);

UPDATE public.products
SET unit_code = CASE lower(trim(unit))
  WHEN 'kg' THEN 'kg' WHEN 'kilogram' THEN 'kg'
  WHEN 'g' THEN 'g' WHEN 'gram' THEN 'g'
  WHEN 'quintal' THEN 'quintal' WHEN 'qtl' THEN 'quintal'
  WHEN 'litre' THEN 'litre' WHEN 'liter' THEN 'litre' WHEN 'l' THEN 'litre'
  WHEN 'ml' THEN 'ml' WHEN 'metre' THEN 'metre' WHEN 'meter' THEN 'metre'
  WHEN 'pack' THEN 'pack' WHEN 'dozen' THEN 'dozen' WHEN 'service' THEN 'service'
  ELSE 'piece'
END,
quantity_decimal_places = CASE
  WHEN lower(trim(unit)) IN ('piece', 'pcs', 'pc', 'pack', 'dozen', 'g', 'gram', 'ml') THEN 0
  ELSE 3
END;

-- The store_inventory_valuation view (created by the weighted-average costing
-- migration) depends on store_inventory.quantity_on_hand, so it must be dropped
-- before altering that column and recreated afterwards.
DROP VIEW IF EXISTS public.store_inventory_valuation;

ALTER TABLE public.store_inventory
  ALTER COLUMN quantity_on_hand TYPE numeric(14,3) USING quantity_on_hand::numeric,
  ALTER COLUMN reorder_level TYPE numeric(14,3) USING reorder_level::numeric;
ALTER TABLE public.stock_receipt_lines
  ALTER COLUMN quantity TYPE numeric(14,3) USING quantity::numeric;
ALTER TABLE public.stock_movements
  ALTER COLUMN quantity_delta TYPE numeric(14,3) USING quantity_delta::numeric;
ALTER TABLE public.sale_lines
  ALTER COLUMN quantity TYPE numeric(14,3) USING quantity::numeric;

-- Weighted-average costing must retain fractional received quantities too.
ALTER TABLE public.inventory_cost_receipts
  ALTER COLUMN received_quantity TYPE numeric(14,3) USING received_quantity::numeric;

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
GRANT SELECT ON public.store_inventory_valuation TO authenticated;


-- Replace the original integer-based receipt-cost trigger with decimal-safe arithmetic.
CREATE OR REPLACE FUNCTION public.apply_weighted_average_receipt_cost()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_received_quantity numeric;
  v_received_value numeric(14,2);
  v_current_quantity numeric;
  v_previous_quantity numeric;
  v_previous_average numeric(14,4);
  v_new_average numeric(14,4);
BEGIN
  IF NEW.movement_type <> 'receipt' OR NEW.source_type <> 'stock_receipt' THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.inventory_cost_receipts (
    organization_id, store_id, receipt_id, product_id, received_quantity, received_value
  )
  SELECT
    NEW.organization_id, NEW.store_id, NEW.source_id, NEW.product_id,
    sum(quantity), round(sum(quantity * unit_cost), 2)
  FROM public.stock_receipt_lines
  WHERE organization_id = NEW.organization_id
    AND store_id = NEW.store_id
    AND receipt_id = NEW.source_id
    AND product_id = NEW.product_id
  GROUP BY organization_id, store_id, receipt_id, product_id
  ON CONFLICT (organization_id, store_id, receipt_id, product_id) DO NOTHING
  RETURNING received_quantity, received_value INTO v_received_quantity, v_received_value;

  IF NOT FOUND THEN RETURN NEW; END IF;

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


ALTER TABLE public.stock_transfer_lines
  ALTER COLUMN quantity TYPE numeric(14,3) USING quantity::numeric;

CREATE OR REPLACE FUNCTION public.post_stock_receipt_quantity(
  p_organization_id uuid,
  p_store_id uuid,
  p_supplier_name text,
  p_supplier_id uuid,
  p_invoice_number text,
  p_invoice_date date,
  p_intake_method text,
  p_idempotency_key uuid,
  p_request_hash text,
  p_lines jsonb,
  p_original_source_rows jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_existing record;
  v_receipt_id uuid;
  v_receipt_line_id uuid;
  v_line jsonb;
  v_unit jsonb;
  v_product public.products%ROWTYPE;
  v_product_id uuid;
  v_qty numeric;
  v_unit_cost numeric(14,2);
  v_line_count integer := 0;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000'; END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner','admin']) THEN
    RAISE EXCEPTION 'Only owners or admins can post stock receipts' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_store_access(p_organization_id, p_store_id)
    OR NOT EXISTS (SELECT 1 FROM public.stores WHERE organization_id=p_organization_id AND id=p_store_id AND is_active) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_workspace_entitlement(p_organization_id, 'inventory') THEN
    RAISE EXCEPTION 'Workspace inventory entitlement is unavailable' USING ERRCODE = '42501';
  END IF;
  IF p_idempotency_key IS NULL OR coalesce(trim(p_request_hash), '') = ''
    OR coalesce(trim(p_supplier_name), '') = '' OR coalesce(trim(p_invoice_number), '') = ''
    OR p_invoice_date IS NULL OR p_intake_method IS NULL OR p_intake_method NOT IN ('manual','tally','scan')
    OR p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines)=0 THEN
    RAISE EXCEPTION 'Receipt header and non-empty lines are required' USING ERRCODE = '22023';
  END IF;
  IF p_supplier_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.suppliers WHERE organization_id=p_organization_id AND id=p_supplier_id
  ) THEN RAISE EXCEPTION 'Supplier not found in organization' USING ERRCODE = '23503'; END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(
    p_organization_id::text||':'||p_store_id::text||':'||p_idempotency_key::text,0
  ));
  SELECT id, request_hash INTO v_existing FROM public.stock_receipts
  WHERE organization_id=p_organization_id AND store_id=p_store_id AND idempotency_key=p_idempotency_key;
  IF FOUND THEN
    IF v_existing.request_hash=p_request_hash THEN
      RETURN jsonb_build_object('receipt_id',v_existing.id,'duplicate',true);
    END IF;
    RAISE EXCEPTION 'Idempotency key reused with a different payload' USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.stock_receipts (
    organization_id,store_id,supplier_id,supplier_name,invoice_number,invoice_date,
    intake_method,idempotency_key,request_hash,original_source_rows,posted_by
  ) VALUES (
    p_organization_id,p_store_id,p_supplier_id,trim(p_supplier_name),trim(p_invoice_number),
    p_invoice_date,p_intake_method,p_idempotency_key,p_request_hash,
    coalesce(p_original_source_rows,'[]'::jsonb),auth.uid()
  ) RETURNING id INTO v_receipt_id;

  FOR v_line IN
    SELECT value FROM jsonb_array_elements(p_lines)
    ORDER BY (value->>'product_id')::uuid
  LOOP
    v_product_id := (v_line->>'product_id')::uuid;
    v_qty := (v_line->>'quantity')::numeric;
    v_unit_cost := (v_line->>'unit_cost')::numeric;
    IF v_qty IS NULL OR v_qty<=0 OR v_unit_cost IS NULL OR v_unit_cost<=0 THEN
      RAISE EXCEPTION 'Receipt quantity and unit cost must be positive' USING ERRCODE = '22023';
    END IF;
    SELECT * INTO v_product FROM public.products
    WHERE organization_id=p_organization_id AND id=v_product_id AND is_active FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Active product not found in organization' USING ERRCODE = '23503'; END IF;
    IF round(v_qty,v_product.quantity_decimal_places)<>v_qty THEN
      RAISE EXCEPTION 'Quantity precision exceeds configured product unit precision' USING ERRCODE = '22023';
    END IF;
    IF v_product.tracks_imei OR v_product.tracks_serial THEN
      IF v_qty<>trunc(v_qty) OR jsonb_typeof(v_line->'units')<>'array'
        OR jsonb_array_length(v_line->'units')<>v_qty THEN
        RAISE EXCEPTION 'Tracked serial/IMEI quantities require one unit record per whole item' USING ERRCODE = '22023';
      END IF;
    END IF;

    INSERT INTO public.stock_receipt_lines (
      organization_id,store_id,receipt_id,product_id,product_name_snapshot,variant_snapshot,quantity,unit_cost
    ) VALUES (
      p_organization_id,p_store_id,v_receipt_id,v_product_id,v_product.name,v_product.variant,v_qty,v_unit_cost
    ) RETURNING id INTO v_receipt_line_id;

    IF jsonb_typeof(v_line->'units')='array' THEN
      FOR v_unit IN SELECT value FROM jsonb_array_elements(v_line->'units')
      LOOP
        INSERT INTO public.inventory_units (
          organization_id,store_id,product_id,receipt_line_id,imei,serial_number,status
        ) VALUES (
          p_organization_id,p_store_id,v_product_id,v_receipt_line_id,
          nullif(trim(v_unit->>'imei'),''),nullif(trim(v_unit->>'serial_number'),''),'in_stock'
        );
      END LOOP;
    END IF;

    INSERT INTO public.store_inventory (
      organization_id,store_id,product_id,quantity_on_hand,reorder_level,
      selling_price,purchase_price,is_available
    ) VALUES (
      p_organization_id,p_store_id,v_product_id,v_qty,0,
      v_product.default_selling_price,v_unit_cost,true
    )
    ON CONFLICT (organization_id,store_id,product_id) DO UPDATE
    SET quantity_on_hand=public.store_inventory.quantity_on_hand+EXCLUDED.quantity_on_hand,
        purchase_price=EXCLUDED.purchase_price,updated_at=now();

    INSERT INTO public.stock_movements (
      organization_id,store_id,product_id,quantity_delta,movement_type,source_type,source_id,reason,actor_id
    ) VALUES (
      p_organization_id,p_store_id,v_product_id,v_qty,'receipt','stock_receipt',
      v_receipt_id,'Stock receipt '||trim(p_invoice_number),auth.uid()
    );
    v_line_count:=v_line_count+1;
  END LOOP;

  RETURN jsonb_build_object('receipt_id',v_receipt_id,'duplicate',false,'line_count',v_line_count);
END;
$$;

CREATE OR REPLACE FUNCTION public.adjust_store_inventory_quantity(
  p_organization_id uuid,
  p_store_id uuid,
  p_product_id uuid,
  p_quantity_delta numeric,
  p_reason text
)
RETURNS public.store_inventory
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_product public.products%ROWTYPE;
  v_inventory public.store_inventory%ROWTYPE;
  v_current numeric;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000'; END IF;
  IF NOT public.has_org_role(p_organization_id,ARRAY['owner','admin'])
    OR NOT public.has_store_access(p_organization_id,p_store_id) THEN
    RAISE EXCEPTION 'Owner/admin and branch access required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_workspace_entitlement(p_organization_id,'inventory') THEN
    RAISE EXCEPTION 'Workspace inventory entitlement is unavailable' USING ERRCODE = '42501';
  END IF;
  IF p_quantity_delta IS NULL OR p_quantity_delta=0 OR p_reason IS NULL OR length(trim(p_reason))<3 THEN
    RAISE EXCEPTION 'Non-zero quantity and an adjustment reason are required' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_product FROM public.products
  WHERE organization_id=p_organization_id AND id=p_product_id AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'Active product not found' USING ERRCODE = '23503'; END IF;
  IF round(p_quantity_delta,v_product.quantity_decimal_places)<>p_quantity_delta THEN
    RAISE EXCEPTION 'Adjustment precision exceeds product unit precision' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.store_inventory (
    organization_id,store_id,product_id,quantity_on_hand,reorder_level,selling_price,purchase_price,is_available
  ) VALUES (
    p_organization_id,p_store_id,p_product_id,0,0,
    v_product.default_selling_price,v_product.default_purchase_price,true
  ) ON CONFLICT DO NOTHING;

  SELECT quantity_on_hand INTO v_current FROM public.store_inventory
  WHERE organization_id=p_organization_id AND store_id=p_store_id AND product_id=p_product_id FOR UPDATE;
  IF v_current+p_quantity_delta<0 THEN RAISE EXCEPTION 'Adjustment would make stock negative' USING ERRCODE = '23514'; END IF;

  UPDATE public.store_inventory SET quantity_on_hand=quantity_on_hand+p_quantity_delta,updated_at=now()
  WHERE organization_id=p_organization_id AND store_id=p_store_id AND product_id=p_product_id
  RETURNING * INTO v_inventory;

  INSERT INTO public.stock_movements (
    organization_id,store_id,product_id,quantity_delta,movement_type,source_type,source_id,reason,actor_id
  ) VALUES (
    p_organization_id,p_store_id,p_product_id,p_quantity_delta,'adjustment',
    'inventory_adjustment',gen_random_uuid(),trim(p_reason),auth.uid()
  );
  RETURN v_inventory;
END;
$$;

CREATE OR REPLACE FUNCTION public.transfer_store_stock_quantity(
  p_organization_id uuid,
  p_source_store_id uuid,
  p_destination_store_id uuid,
  p_idempotency_key uuid,
  p_reason text,
  p_lines jsonb
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_transfer_id uuid;
  v_existing record;
  v_line record;
  v_product public.products%ROWTYPE;
  v_qty numeric;
  v_source_qty numeric;
  v_source_cost numeric(14,4);
  v_destination_qty numeric;
  v_destination_cost numeric(14,4);
  v_new_qty numeric;
  v_hash text;
  v_line_count integer := 0;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000'; END IF;
  IF p_source_store_id IS NULL OR p_destination_store_id IS NULL
    OR p_source_store_id=p_destination_store_id
    OR NOT public.is_active_member(p_organization_id)
    OR NOT public.has_store_access(p_organization_id,p_source_store_id)
    OR NOT public.has_store_access(p_organization_id,p_destination_store_id) THEN
    RAISE EXCEPTION 'Access to both different branches is required' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.stores
    WHERE organization_id=p_organization_id
      AND id IN (p_source_store_id,p_destination_store_id)
      AND is_active GROUP BY organization_id HAVING count(*)=2
  ) THEN RAISE EXCEPTION 'Both branches must be active in this organization' USING ERRCODE = '42501'; END IF;
  IF NOT public.has_workspace_entitlement(p_organization_id,'inventory') THEN
    RAISE EXCEPTION 'Workspace inventory entitlement is unavailable' USING ERRCODE = '42501';
  END IF;
  IF p_idempotency_key IS NULL OR p_reason IS NULL OR length(trim(p_reason))<3
    OR p_lines IS NULL OR jsonb_typeof(p_lines)<>'array' OR jsonb_array_length(p_lines)=0 THEN
    RAISE EXCEPTION 'Transfer key, reason and non-empty lines are required' USING ERRCODE = '22023';
  END IF;

  v_hash:=md5(jsonb_build_object(
    'destination',p_destination_store_id,'reason',trim(p_reason),'lines',p_lines
  )::text);
  -- Serialize opposite-direction transfers for the same branch pair to avoid lock-order deadlocks.
  PERFORM pg_advisory_xact_lock(hashtextextended(
    p_organization_id::text||':'||least(p_source_store_id::text,p_destination_store_id::text)
      ||':'||greatest(p_source_store_id::text,p_destination_store_id::text),1
  ));
  PERFORM pg_advisory_xact_lock(hashtextextended(
    p_organization_id::text||':'||p_source_store_id::text||':'||p_idempotency_key::text,0
  ));
  SELECT id,request_hash INTO v_existing FROM public.stock_transfers
  WHERE organization_id=p_organization_id AND source_store_id=p_source_store_id
    AND idempotency_key=p_idempotency_key;
  IF FOUND THEN
    IF v_existing.request_hash<>v_hash THEN
      RAISE EXCEPTION 'Idempotency key reused with different transfer' USING ERRCODE = '23505';
    END IF;
    RETURN jsonb_build_object('transfer_id',v_existing.id,'duplicate',true);
  END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_lines) AS item
    WHERE nullif(item->>'product_id','') IS NULL
      OR coalesce((item->>'quantity')::numeric,0)<=0
  ) THEN RAISE EXCEPTION 'Each transfer line requires a product and positive quantity' USING ERRCODE = '22023'; END IF;

  INSERT INTO public.stock_transfers (
    organization_id,source_store_id,destination_store_id,idempotency_key,
    request_hash,reason,transferred_by
  ) VALUES (
    p_organization_id,p_source_store_id,p_destination_store_id,p_idempotency_key,
    v_hash,trim(p_reason),auth.uid()
  ) RETURNING id INTO v_transfer_id;

  FOR v_line IN
    SELECT (item->>'product_id')::uuid AS product_id,
      sum((item->>'quantity')::numeric) AS quantity
    FROM jsonb_array_elements(p_lines) AS item
    GROUP BY (item->>'product_id')::uuid
    ORDER BY (item->>'product_id')::uuid
  LOOP
    SELECT * INTO v_product FROM public.products
    WHERE organization_id=p_organization_id AND id=v_line.product_id AND is_active;
    IF NOT FOUND THEN RAISE EXCEPTION 'Transfer product is not active in this organization' USING ERRCODE = '23503'; END IF;
    v_qty:=v_line.quantity;
    IF round(v_qty,v_product.quantity_decimal_places)<>v_qty THEN
      RAISE EXCEPTION 'Transfer quantity precision exceeds product unit precision' USING ERRCODE = '22023';
    END IF;

    SELECT quantity_on_hand,average_cost INTO v_source_qty,v_source_cost
    FROM public.store_inventory
    WHERE organization_id=p_organization_id AND store_id=p_source_store_id
      AND product_id=v_product.id FOR UPDATE;
    IF NOT FOUND OR v_source_qty<v_qty THEN
      RAISE EXCEPTION 'Insufficient source stock for product %',v_product.name USING ERRCODE = '23514';
    END IF;

    SELECT quantity_on_hand,average_cost INTO v_destination_qty,v_destination_cost
    FROM public.store_inventory
    WHERE organization_id=p_organization_id AND store_id=p_destination_store_id
      AND product_id=v_product.id FOR UPDATE;

    INSERT INTO public.stock_transfer_lines (
      organization_id,source_store_id,transfer_id,product_id,quantity,unit_cost_snapshot
    ) VALUES (
      p_organization_id,p_source_store_id,v_transfer_id,v_product.id,v_qty,coalesce(v_source_cost,0)
    );

    UPDATE public.store_inventory SET quantity_on_hand=quantity_on_hand-v_qty,updated_at=now()
    WHERE organization_id=p_organization_id AND store_id=p_source_store_id AND product_id=v_product.id;

    v_new_qty:=coalesce(v_destination_qty,0)+v_qty;
    INSERT INTO public.store_inventory (
      organization_id,store_id,product_id,quantity_on_hand,average_cost,
      average_cost_source,selling_price,purchase_price,is_available
    ) VALUES (
      p_organization_id,p_destination_store_id,v_product.id,v_new_qty,
      coalesce(v_source_cost,0),'receipt_weighted_average',
      v_product.default_selling_price,v_product.default_purchase_price,true
    )
    ON CONFLICT (organization_id,store_id,product_id) DO UPDATE
    SET quantity_on_hand=v_new_qty,
      average_cost=CASE WHEN v_new_qty=0 THEN 0 ELSE round(
        (coalesce(public.store_inventory.quantity_on_hand,0)*coalesce(public.store_inventory.average_cost,0)
          +v_qty*coalesce(v_source_cost,0))/v_new_qty,4) END,
      average_cost_source='receipt_weighted_average',updated_at=now();

    INSERT INTO public.stock_movements (
      organization_id,store_id,product_id,quantity_delta,movement_type,source_type,source_id,reason,actor_id
    ) VALUES
      (p_organization_id,p_source_store_id,v_product.id,-v_qty,'transfer_out','stock_transfer',v_transfer_id,trim(p_reason),auth.uid()),
      (p_organization_id,p_destination_store_id,v_product.id,v_qty,'transfer_in','stock_transfer',v_transfer_id,trim(p_reason),auth.uid());
    v_line_count:=v_line_count+1;
  END LOOP;

  RETURN jsonb_build_object('transfer_id',v_transfer_id,'duplicate',false,'line_count',v_line_count);
END;
$$;

-- Replace the costing trigger implementation so decimal quantities are never
-- truncated to integers while calculating moving weighted-average cost.
CREATE OR REPLACE FUNCTION public.apply_weighted_average_receipt_cost()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_received_quantity numeric(14,3);
  v_received_value numeric(14,2);
  v_current_quantity numeric(14,3);
  v_previous_quantity numeric(14,3);
  v_previous_average numeric(14,4);
  v_new_average numeric(14,4);
BEGIN
  IF NEW.movement_type<>'receipt' OR NEW.source_type<>'stock_receipt' THEN RETURN NEW; END IF;
  INSERT INTO public.inventory_cost_receipts (
    organization_id,store_id,receipt_id,product_id,received_quantity,received_value
  )
  SELECT NEW.organization_id,NEW.store_id,NEW.source_id,NEW.product_id,
    sum(quantity),round(sum(quantity*unit_cost),2)
  FROM public.stock_receipt_lines
  WHERE organization_id=NEW.organization_id AND store_id=NEW.store_id
    AND receipt_id=NEW.source_id AND product_id=NEW.product_id
  GROUP BY organization_id,store_id,receipt_id,product_id
  ON CONFLICT (organization_id,store_id,receipt_id,product_id) DO NOTHING
  RETURNING received_quantity,received_value INTO v_received_quantity,v_received_value;
  IF NOT FOUND THEN RETURN NEW; END IF;

  SELECT quantity_on_hand,average_cost INTO v_current_quantity,v_previous_average
  FROM public.store_inventory
  WHERE organization_id=NEW.organization_id AND store_id=NEW.store_id AND product_id=NEW.product_id
  FOR UPDATE;
  IF NOT FOUND OR v_current_quantity<v_received_quantity THEN
    RAISE EXCEPTION 'Inventory quantity does not reconcile with receipt cost for product %',NEW.product_id USING ERRCODE='23514';
  END IF;
  v_previous_quantity:=v_current_quantity-v_received_quantity;
  IF v_current_quantity=0 THEN v_new_average:=0;
  ELSE v_new_average:=round(((v_previous_quantity*coalesce(v_previous_average,0))+v_received_value)/v_current_quantity,4);
  END IF;
  UPDATE public.store_inventory SET average_cost=v_new_average,
    average_cost_source='receipt_weighted_average',updated_at=now()
  WHERE organization_id=NEW.organization_id AND store_id=NEW.store_id AND product_id=NEW.product_id;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.post_stock_receipt_quantity(uuid,uuid,text,uuid,text,date,text,uuid,text,jsonb,jsonb) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.adjust_store_inventory_quantity(uuid,uuid,uuid,numeric,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.transfer_store_stock_quantity(uuid,uuid,uuid,uuid,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.post_stock_receipt_quantity(uuid,uuid,text,uuid,text,date,text,uuid,text,jsonb,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.adjust_store_inventory_quantity(uuid,uuid,uuid,numeric,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.transfer_store_stock_quantity(uuid,uuid,uuid,uuid,text,jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.apply_weighted_average_receipt_cost() FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.measurement_units TO authenticated;
NOTIFY pgrst, 'reload schema';


-- Keep legacy product creation RPCs compatible: infer the canonical unit and
-- permitted fractional precision from their existing unit text argument.
CREATE OR REPLACE FUNCTION public.set_product_measurement_unit()
RETURNS trigger LANGUAGE plpgsql SET search_path = public
AS $$
DECLARE v_code text;
BEGIN
  IF TG_OP='INSERT' OR NEW.unit IS DISTINCT FROM OLD.unit THEN
    v_code := CASE lower(trim(coalesce(NEW.unit,'')))
      WHEN 'kg' THEN 'kg' WHEN 'kilogram' THEN 'kg'
      WHEN 'g' THEN 'g' WHEN 'gram' THEN 'g'
      WHEN 'quintal' THEN 'quintal' WHEN 'qtl' THEN 'quintal'
      WHEN 'litre' THEN 'litre' WHEN 'liter' THEN 'litre' WHEN 'l' THEN 'litre'
      WHEN 'ml' THEN 'ml' WHEN 'metre' THEN 'metre' WHEN 'meter' THEN 'metre'
      WHEN 'pack' THEN 'pack' WHEN 'dozen' THEN 'dozen' WHEN 'service' THEN 'service'
      ELSE 'piece'
    END;
    NEW.unit_code := v_code;
  ELSE
    v_code := NEW.unit_code;
  END IF;
  SELECT decimal_places INTO NEW.quantity_decimal_places
  FROM public.measurement_units WHERE code=v_code AND is_active=true;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unsupported measurement unit: %',v_code USING ERRCODE='22023'; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER products_measurement_unit_before_write
BEFORE INSERT OR UPDATE OF unit, unit_code ON public.products
FOR EACH ROW EXECUTE FUNCTION public.set_product_measurement_unit();
REVOKE ALL ON FUNCTION public.set_product_measurement_unit() FROM PUBLIC,anon,authenticated;
