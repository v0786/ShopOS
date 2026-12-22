-- ==============================================================================
-- E05A: Stock ledger and movements — trusted RPCs
-- Widens quantity columns to numeric(14,4) for fractional unit support (kg, litre).
-- Creates trusted SECURITY DEFINER RPCs for atomic stock operations:
--   post_stock_receipt, post_stock_adjustment, post_stock_transfer
-- All writes flow through these RPCs; browser roles have no direct write access.
-- Additive migration; preserves all existing tables, constraints, and RLS policies.
-- ==============================================================================

-- 1. Widen quantity columns to numeric(14,4) for fractional units
ALTER TABLE public.store_inventory
  ALTER COLUMN quantity_on_hand TYPE numeric(14,4),
  ALTER COLUMN reorder_level TYPE numeric(14,4);

ALTER TABLE public.stock_receipt_lines
  ALTER COLUMN quantity TYPE numeric(14,4);

ALTER TABLE public.stock_movements
  ALTER COLUMN quantity_delta TYPE numeric(14,4);

-- 2. Trusted RPC: post_stock_receipt
-- Atomic: insert stock_receipt + lines, upsert store_inventory, insert movements,
-- record audit event. Idempotent via idempotency_key unique constraint.
CREATE OR REPLACE FUNCTION public.post_stock_receipt(
  p_organization_id uuid,
  p_store_id uuid,
  p_supplier_name text,
  p_invoice_number text,
  p_invoice_date date,
  p_intake_method text,
  p_idempotency_key uuid,
  p_request_hash text,
  p_lines jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_receipt_id uuid;
  v_line record;
  v_line_id uuid;
  v_quantity numeric(14,4);
  v_unit_cost numeric(14,2);
  v_product_id uuid;
  v_existing_qty numeric(14,4);
  v_new_qty numeric(14,4);
  v_movement_id uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  IF NOT public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Only active organization owners or admins can post stock receipts' USING ERRCODE = '42501';
  END IF;

  IF p_intake_method NOT IN ('manual', 'tally', 'scan') THEN
    RAISE EXCEPTION 'Invalid intake method' USING ERRCODE = '22023';
  END IF;

  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) = 0 THEN
    RAISE EXCEPTION 'At least one receipt line is required' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.stock_receipts (
    organization_id, store_id, supplier_name, invoice_number, invoice_date,
    intake_method, idempotency_key, request_hash, posted_by
  ) VALUES (
    p_organization_id, p_store_id, p_supplier_name, p_invoice_number, p_invoice_date,
    p_intake_method, p_idempotency_key, p_request_hash, v_actor
  )
  RETURNING id INTO v_receipt_id;

  FOR v_line IN SELECT * FROM jsonb_array_elements(p_lines) LOOP
    v_product_id := (v_line.value->>'product_id')::uuid;
    v_quantity := (v_line.value->>'quantity')::numeric(14,4);
    v_unit_cost := (v_line.value->>'unit_cost')::numeric(14,2);

    IF v_quantity IS NULL OR v_quantity <= 0 THEN
      RAISE EXCEPTION 'Receipt line quantity must be positive' USING ERRCODE = '22023';
    END IF;

    IF v_unit_cost IS NULL OR v_unit_cost <= 0 THEN
      RAISE EXCEPTION 'Receipt line unit cost must be positive' USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.stock_receipt_lines (
      organization_id, store_id, receipt_id, product_id,
      product_name_snapshot, variant_snapshot, quantity, unit_cost
    ) VALUES (
      p_organization_id, p_store_id, v_receipt_id, v_product_id,
      coalesce(v_line.value->>'product_name_snapshot', ''),
      coalesce(v_line.value->>'variant_snapshot', ''),
      v_quantity, v_unit_cost
    )
    RETURNING id INTO v_line_id;

    SELECT quantity_on_hand INTO v_existing_qty
    FROM public.store_inventory
    WHERE organization_id = p_organization_id
      AND store_id = p_store_id
      AND product_id = v_product_id;

    IF v_existing_qty IS NULL THEN
      INSERT INTO public.store_inventory (
        organization_id, store_id, product_id, quantity_on_hand, reorder_level,
        selling_price, purchase_price, is_available
      ) VALUES (
        p_organization_id, p_store_id, v_product_id, v_quantity, 0,
        0, v_unit_cost, true
      );
    ELSE
      v_new_qty := v_existing_qty + v_quantity;
      UPDATE public.store_inventory
      SET quantity_on_hand = v_new_qty,
          updated_at = now()
      WHERE organization_id = p_organization_id
        AND store_id = p_store_id
        AND product_id = v_product_id;
    END IF;

    INSERT INTO public.stock_movements (
      organization_id, store_id, product_id, quantity_delta,
      movement_type, source_type, source_id, reason, actor_id
    ) VALUES (
      p_organization_id, p_store_id, v_product_id, v_quantity,
      'receipt', 'stock_receipt', v_receipt_id,
      'Stock receipt ' || p_invoice_number, v_actor
    )
    RETURNING id INTO v_movement_id;

    PERFORM public.record_audit_event(
      p_organization_id, p_store_id, v_actor,
      'stock_receipt', v_receipt_id, 'create',
      NULL, jsonb_build_object('quantity', v_quantity, 'unit_cost', v_unit_cost),
      'Stock receipt posted'
    );
  END LOOP;

  RETURN jsonb_build_object(
    'receipt_id', v_receipt_id,
    'organization_id', p_organization_id,
    'store_id', p_store_id,
    'status', 'posted'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.post_stock_receipt(uuid,uuid,text,text,date,text,uuid,text,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.post_stock_receipt(uuid,uuid,text,text,date,text,uuid,text,jsonb) TO authenticated;

-- 3. Trusted RPC: post_stock_adjustment
-- Atomic: adjust store_inventory quantity, insert movement, record audit.
-- Used for corrections, damage, write-offs. Resulting on-hand must not go below zero.
CREATE OR REPLACE FUNCTION public.post_stock_adjustment(
  p_organization_id uuid,
  p_store_id uuid,
  p_product_id uuid,
  p_quantity_delta numeric(14,4),
  p_reason text,
  p_source_type text,
  p_source_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_existing_qty numeric(14,4);
  v_new_qty numeric(14,4);
  v_movement_id uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  IF NOT public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Only active organization owners or admins can adjust stock' USING ERRCODE = '42501';
  END IF;

  IF char_length(trim(p_reason)) = 0 THEN
    RAISE EXCEPTION 'Adjustment reason is required' USING ERRCODE = '22023';
  END IF;

  IF p_quantity_delta IS NULL OR p_quantity_delta = 0 THEN
    RAISE EXCEPTION 'Quantity delta must be non-zero' USING ERRCODE = '22023';
  END IF;

  IF p_source_type NOT IN ('inventory_adjustment', 'write_off') THEN
    RAISE EXCEPTION 'Invalid source type for adjustment' USING ERRCODE = '22023';
  END IF;

  SELECT quantity_on_hand INTO v_existing_qty
  FROM public.store_inventory
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND product_id = p_product_id
  FOR UPDATE;

  IF v_existing_qty IS NULL THEN
    v_existing_qty := 0;
  END IF;

  v_new_qty := v_existing_qty + p_quantity_delta;

  IF v_new_qty < 0 THEN
    RAISE EXCEPTION 'Negative stock not permitted: would reduce % to %', p_product_id, v_new_qty USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.store_inventory (
    organization_id, store_id, product_id, quantity_on_hand, reorder_level,
    selling_price, purchase_price, is_available
  ) VALUES (
    p_organization_id, p_store_id, p_product_id, v_new_qty, 0, 0, 0, true
  )
  ON CONFLICT (organization_id, store_id, product_id)
  DO UPDATE SET quantity_on_hand = v_new_qty, updated_at = now();

  INSERT INTO public.stock_movements (
    organization_id, store_id, product_id, quantity_delta,
    movement_type, source_type, source_id, reason, actor_id
  ) VALUES (
    p_organization_id, p_store_id, p_product_id, p_quantity_delta,
    'adjustment', p_source_type, p_source_id, p_reason, v_actor
  )
  RETURNING id INTO v_movement_id;

  PERFORM public.record_audit_event(
    p_organization_id, p_store_id, v_actor,
    'stock_adjustment', v_movement_id, 'create',
    jsonb_build_object('quantity_before', v_existing_qty),
    jsonb_build_object('quantity_after', v_new_qty, 'delta', p_quantity_delta),
    p_reason
  );

  RETURN jsonb_build_object(
    'organization_id', p_organization_id,
    'store_id', p_store_id,
    'product_id', p_product_id,
    'quantity_before', v_existing_qty,
    'quantity_after', v_new_qty,
    'status', 'posted'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.post_stock_adjustment(uuid,uuid,uuid,numeric,text,text,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.post_stock_adjustment(uuid,uuid,uuid,numeric,text,text,uuid) TO authenticated;

-- 4. Trusted RPC: post_stock_transfer
-- Atomic: decrement source store inventory, increment destination store inventory,
-- insert two movements (transfer_out / transfer_in), record audit.
CREATE OR REPLACE FUNCTION public.post_stock_transfer(
  p_organization_id uuid,
  p_source_store_id uuid,
  p_dest_store_id uuid,
  p_product_id uuid,
  p_quantity numeric(14,4),
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_source_qty numeric(14,4);
  v_dest_qty numeric(14,4);
  v_out_id uuid;
  v_in_id uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  IF NOT public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Only active organization owners or admins can transfer stock' USING ERRCODE = '42501';
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Transfer quantity must be positive' USING ERRCODE = '22023';
  END IF;

  IF p_source_store_id = p_dest_store_id THEN
    RAISE EXCEPTION 'Source and destination stores must differ' USING ERRCODE = '22023';
  END IF;

  IF char_length(trim(p_reason)) = 0 THEN
    RAISE EXCEPTION 'Transfer reason is required' USING ERRCODE = '22023';
  END IF;

  SELECT quantity_on_hand INTO v_source_qty
  FROM public.store_inventory
  WHERE organization_id = p_organization_id
    AND store_id = p_source_store_id
    AND product_id = p_product_id
  FOR UPDATE;

  IF v_source_qty IS NULL OR v_source_qty < p_quantity THEN
    RAISE EXCEPTION 'Insufficient stock at source store: have %, need %', v_source_qty, p_quantity USING ERRCODE = '23514';
  END IF;

  SELECT quantity_on_hand INTO v_dest_qty
  FROM public.store_inventory
  WHERE organization_id = p_organization_id
    AND store_id = p_dest_store_id
    AND product_id = p_product_id
  FOR UPDATE;

  IF v_dest_qty IS NULL THEN
    v_dest_qty := 0;
  END IF;

  INSERT INTO public.store_inventory (
    organization_id, store_id, product_id, quantity_on_hand, reorder_level,
    selling_price, purchase_price, is_available
  ) VALUES (
    p_organization_id, p_source_store_id, p_product_id,
    v_source_qty - p_quantity, 0, 0, 0, true
  )
  ON CONFLICT (organization_id, store_id, product_id)
  DO UPDATE SET quantity_on_hand = v_source_qty - p_quantity, updated_at = now();

  INSERT INTO public.store_inventory (
    organization_id, store_id, product_id, quantity_on_hand, reorder_level,
    selling_price, purchase_price, is_available
  ) VALUES (
    p_organization_id, p_dest_store_id, p_product_id,
    v_dest_qty + p_quantity, 0, 0, 0, true
  )
  ON CONFLICT (organization_id, store_id, product_id)
  DO UPDATE SET quantity_on_hand = v_dest_qty + p_quantity, updated_at = now();

  INSERT INTO public.stock_movements (
    organization_id, store_id, product_id, quantity_delta,
    movement_type, source_type, source_id, reason, actor_id
  ) VALUES (
    p_organization_id, p_source_store_id, p_product_id, -p_quantity,
    'transfer_out', 'stock_transfer', gen_random_uuid(),
    p_reason || ' (transfer out)', v_actor
  )
  RETURNING id INTO v_out_id;

  INSERT INTO public.stock_movements (
    organization_id, store_id, product_id, quantity_delta,
    movement_type, source_type, source_id, reason, actor_id
  ) VALUES (
    p_organization_id, p_dest_store_id, p_product_id, p_quantity,
    'transfer_in', 'stock_transfer', gen_random_uuid(),
    p_reason || ' (transfer in)', v_actor
  )
  RETURNING id INTO v_in_id;

  PERFORM public.record_audit_event(
    p_organization_id, p_source_store_id, v_actor,
    'stock_transfer', v_out_id, 'create',
    jsonb_build_object('from_store', p_source_store_id, 'to_store', p_dest_store_id, 'quantity', p_quantity),
    NULL,
    'Stock transferred out'
  );

  PERFORM public.record_audit_event(
    p_organization_id, p_dest_store_id, v_actor,
    'stock_transfer', v_in_id, 'create',
    jsonb_build_object('from_store', p_source_store_id, 'to_store', p_dest_store_id, 'quantity', p_quantity),
    NULL,
    'Stock transferred in'
  );

  RETURN jsonb_build_object(
    'organization_id', p_organization_id,
    'source_store_id', p_source_store_id,
    'dest_store_id', p_dest_store_id,
    'product_id', p_product_id,
    'quantity', p_quantity,
    'status', 'posted'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.post_stock_transfer(uuid,uuid,uuid,uuid,numeric,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.post_stock_transfer(uuid,uuid,uuid,uuid,numeric,text) TO authenticated;

-- 5. Least-privilege grants: browser roles retain SELECT only on these tables;
-- writes are RPC-only. No new INSERT/UPDATE/DELETE grants to authenticated.
GRANT SELECT ON public.stock_receipts TO authenticated;
GRANT SELECT ON public.stock_receipt_lines TO authenticated;
GRANT SELECT ON public.inventory_units TO authenticated;
GRANT SELECT ON public.store_inventory TO authenticated;
GRANT SELECT ON public.stock_movements TO authenticated;