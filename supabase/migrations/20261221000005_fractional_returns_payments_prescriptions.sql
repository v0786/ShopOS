-- Phase 8: fractional sale correction, returns and receivable payment allocation.
-- The original quantity RPC used an integer local variable despite numeric inventory columns.
-- Reinstall it with numeric arithmetic so fractional quantities are never truncated.

CREATE OR REPLACE FUNCTION public.create_sale_quantity(
  p_organization_id uuid,
  p_store_id uuid,
  p_customer_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_customer_address text,
  p_customer_state_code text,
  p_customer_gstin text,
  p_payment_method text,
  p_idempotency_key uuid,
  p_request_hash text,
  p_lines jsonb,
  p_payments jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing record;
  v_settings record;
  v_tax_enabled boolean;
  v_inter_state boolean;
  v_price_tax_mode text;
  v_line jsonb;
  v_inv record;
  v_product_id uuid;
  v_qty numeric(14,3);
  v_discount numeric(14,2);
  v_unit_price numeric(14,2);
  v_line_gross numeric(14,2);
  v_line_net numeric(14,2);
  v_tax_rate numeric(5,2);
  v_tax_category text;
  v_taxable_value numeric(14,2);
  v_tax_amount numeric(14,2);
  v_line_total numeric(14,2);
  v_cgst_half numeric(14,2);
  v_taxable_subtotal numeric(14,2) := 0;
  v_discount_total numeric(14,2) := 0;
  v_tax_total numeric(14,2) := 0;
  v_total numeric(14,2) := 0;
  v_cgst_total numeric(14,2) := 0;
  v_sgst_total numeric(14,2) := 0;
  v_igst_total numeric(14,2) := 0;
  v_computed_lines jsonb := '[]'::jsonb;
  v_unit_ids uuid[];
  v_locked_unit_count integer;
  v_now timestamp;
  v_fy_start integer;
  v_fy text;
  v_prefix text;
  v_seq bigint;
  v_invoice_number text;
  v_sale_id uuid;
  v_payment jsonb;
  v_payment_sum numeric(14,2) := 0;
  v_payment_amount numeric(14,2);
  v_payment_method text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.is_active_member(p_organization_id) THEN
    RAISE EXCEPTION 'Active organization membership required' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.stores
    WHERE organization_id = p_organization_id AND id = p_store_id AND is_active = true
  ) OR NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_workspace_entitlement(p_organization_id, 'sales') THEN
    RAISE EXCEPTION 'Workspace sales entitlement is unavailable' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_workspace_entitlement(p_organization_id, 'inventory') THEN
    RAISE EXCEPTION 'Workspace inventory entitlement is unavailable' USING ERRCODE = '42501';
  END IF;

  IF p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'Idempotency key is required' USING ERRCODE = '22023';
  END IF;
  IF p_request_hash IS NULL OR char_length(trim(p_request_hash)) = 0 THEN
    RAISE EXCEPTION 'Request hash is required' USING ERRCODE = '22023';
  END IF;
  IF p_customer_name IS NULL OR char_length(trim(p_customer_name)) = 0 THEN
    RAISE EXCEPTION 'Customer name is required' USING ERRCODE = '22023';
  END IF;
  IF p_payment_method IS NULL OR p_payment_method NOT IN ('cash', 'upi', 'card', 'bank_transfer', 'finance', 'other') THEN
    RAISE EXCEPTION 'Invalid payment method' USING ERRCODE = '22023';
  END IF;
  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) = 0 THEN
    RAISE EXCEPTION 'Sale lines must be a non-empty array' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(
    p_organization_id::text||':'||p_store_id::text||':'||p_idempotency_key::text,0
  ));
  SELECT id, invoice_number, total, tax_total, request_hash INTO v_existing
  FROM public.sales
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    IF v_existing.request_hash = p_request_hash THEN
      RETURN jsonb_build_object(
        'sale_id', v_existing.id,
        'invoice_number', v_existing.invoice_number,
        'total', v_existing.total,
        'tax_total', v_existing.tax_total,
        'duplicate', true
      );
    ELSE
      RAISE EXCEPTION 'Idempotency key reused with a different payload' USING ERRCODE = '23505';
    END IF;
  END IF;

  IF p_customer_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.customers
    WHERE organization_id = p_organization_id AND id = p_customer_id
  ) THEN
    RAISE EXCEPTION 'Customer not found in organization' USING ERRCODE = '22023';
  END IF;

  SELECT gstin, state_code, invoice_prefix, price_tax_mode
  INTO v_settings
  FROM public.organization_business_settings
  WHERE organization_id = p_organization_id;

  v_tax_enabled := (coalesce(trim(v_settings.gstin), '') <> '');
  v_inter_state := (
    v_tax_enabled
    AND coalesce(trim(p_customer_state_code), '') <> ''
    AND coalesce(trim(v_settings.state_code), '') <> ''
    AND trim(p_customer_state_code) <> trim(v_settings.state_code)
  );
  v_price_tax_mode := coalesce(v_settings.price_tax_mode, 'exclusive');

  FOR v_line IN
    SELECT elem
    FROM jsonb_array_elements(p_lines) AS elem
    ORDER BY (elem->>'product_id')::uuid
  LOOP
    v_product_id := (v_line->>'product_id')::uuid;
    v_qty := (v_line->>'quantity')::numeric;
    v_discount := coalesce((v_line->>'discount_amount')::numeric(14,2), 0);

    IF v_product_id IS NULL OR v_qty IS NULL OR v_qty <= 0 OR v_discount < 0 THEN
      RAISE EXCEPTION 'Each sale line requires a valid product_id, quantity > 0, and discount_amount >= 0' USING ERRCODE = '22023';
    END IF;

    SELECT si.quantity_on_hand, si.selling_price,
           p.name AS product_name, p.variant AS product_variant, p.hsn AS product_hsn,
           p.is_taxable, p.gst_rate, p.is_active,
           p.quantity_decimal_places, p.tracks_imei, p.tracks_serial
    INTO v_inv
    FROM public.store_inventory si
    JOIN public.products p
      ON p.organization_id = si.organization_id
     AND p.id = si.product_id
    WHERE si.organization_id = p_organization_id
      AND si.store_id = p_store_id
      AND si.product_id = v_product_id
    FOR UPDATE OF si;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product % is not stocked in this store', v_product_id USING ERRCODE = '23514';
    END IF;
    IF NOT v_inv.is_active THEN
      RAISE EXCEPTION 'Product % is inactive', v_inv.product_name USING ERRCODE = '23514';
    END IF;
    IF round(v_qty, coalesce(v_inv.quantity_decimal_places,0)) <> v_qty THEN
      RAISE EXCEPTION 'Sale quantity precision exceeds the product unit precision' USING ERRCODE = '22023';
    END IF;
    IF (v_inv.tracks_imei OR v_inv.tracks_serial) AND v_qty <> trunc(v_qty) THEN
      RAISE EXCEPTION 'IMEI/serial-tracked products require whole-unit quantities' USING ERRCODE = '22023';
    END IF;
    IF v_inv.quantity_on_hand < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for product %', v_inv.product_name USING ERRCODE = '23514';
    END IF;

    v_unit_ids := NULL;
    IF (v_inv.tracks_imei OR v_inv.tracks_serial) THEN
      IF v_line->'unit_ids' IS NULL OR jsonb_typeof(v_line->'unit_ids') <> 'array' THEN
        RAISE EXCEPTION 'Tracked products require one selected inventory unit per item' USING ERRCODE = '22023';
      END IF;
      IF jsonb_array_length(v_line->'unit_ids') <> v_qty THEN
        RAISE EXCEPTION 'Tracked product unit count must match the sale quantity' USING ERRCODE = '22023';
      END IF;
    END IF;
    IF v_line->'unit_ids' IS NOT NULL AND jsonb_typeof(v_line->'unit_ids') <> 'null' THEN
      IF jsonb_typeof(v_line->'unit_ids') <> 'array' THEN
        RAISE EXCEPTION 'Line unit_ids must be a JSON array' USING ERRCODE = '22023';
      END IF;
      SELECT array_agg(DISTINCT u::uuid) INTO v_unit_ids
      FROM jsonb_array_elements_text(v_line->'unit_ids') AS u;
      IF coalesce(array_length(v_unit_ids, 1), 0) <> jsonb_array_length(v_line->'unit_ids')
         OR array_length(v_unit_ids, 1) <> v_qty THEN
        RAISE EXCEPTION 'unit_ids count must match line quantity without duplicates' USING ERRCODE = '22023';
      END IF;
      SELECT count(*) INTO v_locked_unit_count
      FROM (
        SELECT id
        FROM public.inventory_units
        WHERE organization_id = p_organization_id
          AND store_id = p_store_id
          AND product_id = v_product_id
          AND id = ANY(v_unit_ids)
          AND status = 'in_stock'
        FOR UPDATE
      ) AS locked_units;
      IF v_locked_unit_count <> v_qty THEN
        RAISE EXCEPTION 'One or more unit_ids are not in_stock for this product and store' USING ERRCODE = '23514';
      END IF;
    END IF;

    v_unit_price := v_inv.selling_price;
    v_line_gross := round(v_unit_price * v_qty, 2);
    IF v_discount > v_line_gross THEN
      RAISE EXCEPTION 'Line discount cannot exceed line gross amount' USING ERRCODE = '22023';
    END IF;
    v_line_net := round(v_line_gross - v_discount, 2);

    IF v_tax_enabled AND v_inv.is_taxable THEN
      v_tax_rate := coalesce(v_inv.gst_rate, 0);
      v_tax_category := CASE WHEN v_tax_rate = 0 THEN 'zero_rated' ELSE 'taxable' END;
      IF v_price_tax_mode = 'inclusive' THEN
        v_taxable_value := round(v_line_net / (1 + v_tax_rate / 100.0), 2);
        v_tax_amount := round(v_line_net - v_taxable_value, 2);
        v_line_total := v_line_net;
      ELSE
        v_taxable_value := v_line_net;
        v_tax_amount := round(v_taxable_value * v_tax_rate / 100.0, 2);
        v_line_total := round(v_taxable_value + v_tax_amount, 2);
      END IF;
    ELSE
      v_tax_rate := 0;
      v_tax_category := CASE WHEN NOT v_inv.is_taxable THEN 'exempt' ELSE 'non_taxable' END;
      v_taxable_value := v_line_net;
      v_tax_amount := 0;
      v_line_total := v_line_net;
    END IF;

    v_taxable_subtotal := v_taxable_subtotal + v_taxable_value;
    v_discount_total := v_discount_total + v_discount;
    v_tax_total := v_tax_total + v_tax_amount;
    v_total := v_total + v_line_total;

    IF v_inter_state THEN
      v_igst_total := v_igst_total + v_tax_amount;
    ELSE
      v_cgst_half := round(v_tax_amount / 2.0, 2);
      v_cgst_total := v_cgst_total + v_cgst_half;
      v_sgst_total := v_sgst_total + (v_tax_amount - v_cgst_half);
    END IF;

    v_computed_lines := v_computed_lines || jsonb_build_array(
      jsonb_build_object(
        'product_id', v_product_id,
        'product_name', v_inv.product_name,
        'product_variant', v_inv.product_variant,
        'product_hsn', v_inv.product_hsn,
        'quantity', v_qty,
        'unit_price', v_unit_price,
        'taxable_value', v_taxable_value,
        'tax_amount', v_tax_amount,
        'tax_rate', v_tax_rate,
        'tax_category', v_tax_category,
        'unit_ids', to_jsonb(v_unit_ids)
      )
    );
  END LOOP;

  IF p_payments IS NOT NULL AND jsonb_typeof(p_payments) <> 'null' THEN
    IF jsonb_typeof(p_payments) <> 'array' THEN
      RAISE EXCEPTION 'Payments must be a JSON array when provided' USING ERRCODE = '22023';
    END IF;
    -- An empty array explicitly creates an unpaid/credit invoice. A non-empty
    -- array supports split or partial tenders; later allocations use the same sale.
    FOR v_payment IN SELECT elem FROM jsonb_array_elements(p_payments) AS elem
    LOOP
      v_payment_method := v_payment->>'payment_method';
      v_payment_amount := (v_payment->>'amount')::numeric(14,2);
      IF v_payment_method IS NULL OR v_payment_method NOT IN ('cash', 'upi', 'card', 'bank_transfer', 'finance', 'other') THEN
        RAISE EXCEPTION 'Invalid split payment method' USING ERRCODE = '22023';
      END IF;
      IF v_payment_amount IS NULL OR v_payment_amount <= 0 THEN
        RAISE EXCEPTION 'Each payment amount must be positive' USING ERRCODE = '22023';
      END IF;
      v_payment_sum := v_payment_sum + v_payment_amount;
    END LOOP;
    IF v_payment_sum > v_total THEN
      RAISE EXCEPTION 'Allocated payment total (%) exceeds sale total (%)', v_payment_sum, v_total USING ERRCODE = '22023';
    END IF;
  END IF;

  -- Serialize store invoice numbering
  PERFORM 1 FROM public.stores
  WHERE organization_id = p_organization_id AND id = p_store_id
  FOR UPDATE;

  v_now := (now() AT TIME ZONE 'Asia/Kolkata');
  IF extract(month FROM v_now) >= 4 THEN
    v_fy_start := extract(year FROM v_now)::integer % 100;
  ELSE
    v_fy_start := (extract(year FROM v_now)::integer - 1) % 100;
  END IF;
  v_fy := lpad(v_fy_start::text, 2, '0') || '-' || lpad(((v_fy_start + 1) % 100)::text, 2, '0');
  v_prefix := coalesce(nullif(trim(v_settings.invoice_prefix), ''), 'INV');

  SELECT count(*) + 1 INTO v_seq
  FROM public.sales
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id;

  LOOP
    v_invoice_number := v_prefix || '/' || v_fy || '/' || lpad(v_seq::text, 4, '0');
    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.sales
      WHERE organization_id = p_organization_id
        AND store_id = p_store_id
        AND invoice_number = v_invoice_number
    );
    v_seq := v_seq + 1;
  END LOOP;

  INSERT INTO public.sales (
    organization_id, store_id, customer_id, invoice_number,
    idempotency_key, request_hash,
    customer_name_snapshot, customer_phone_snapshot, customer_address_snapshot,
    customer_state_code_snapshot, customer_gstin_snapshot,
    taxable_subtotal, discount_total, tax_total, total,
    tax_snapshot, payment_method, posted_by
  ) VALUES (
    p_organization_id, p_store_id, p_customer_id, v_invoice_number,
    p_idempotency_key, p_request_hash,
    trim(p_customer_name),
    coalesce(trim(p_customer_phone), ''),
    coalesce(trim(p_customer_address), ''),
    coalesce(trim(p_customer_state_code), ''),
    coalesce(trim(p_customer_gstin), ''),
    v_taxable_subtotal, v_discount_total, v_tax_total, v_total,
    jsonb_build_object(
      'tax_enabled', v_tax_enabled,
      'inter_state', v_inter_state,
      'price_tax_mode', v_price_tax_mode,
      'seller_gstin', coalesce(trim(v_settings.gstin), ''),
      'seller_state_code', coalesce(trim(v_settings.state_code), ''),
      'cgst_total', v_cgst_total,
      'sgst_total', v_sgst_total,
      'igst_total', v_igst_total
    ),
    p_payment_method,
    auth.uid()
  )
  RETURNING id INTO v_sale_id;

  FOR v_line IN SELECT elem FROM jsonb_array_elements(v_computed_lines) AS elem
  LOOP
    v_product_id := (v_line->>'product_id')::uuid;
    v_qty := (v_line->>'quantity')::numeric(14,3);

    INSERT INTO public.sale_lines (
      organization_id, store_id, sale_id, product_id,
      product_name_snapshot, variant_snapshot, hsn_snapshot,
      quantity, unit_price, taxable_value, tax_amount, tax_rate, tax_category
    ) VALUES (
      p_organization_id, p_store_id, v_sale_id, v_product_id,
      v_line->>'product_name', v_line->>'product_variant', v_line->>'product_hsn',
      v_qty,
      (v_line->>'unit_price')::numeric(14,2),
      (v_line->>'taxable_value')::numeric(14,2),
      (v_line->>'tax_amount')::numeric(14,2),
      (v_line->>'tax_rate')::numeric(5,2),
      v_line->>'tax_category'
    );

    UPDATE public.store_inventory
    SET quantity_on_hand = quantity_on_hand - v_qty,
        updated_at = now()
    WHERE organization_id = p_organization_id
      AND store_id = p_store_id
      AND product_id = v_product_id;

    IF v_line->'unit_ids' IS NOT NULL AND jsonb_typeof(v_line->'unit_ids') = 'array' THEN
      SELECT array_agg(u::uuid) INTO v_unit_ids
      FROM jsonb_array_elements_text(v_line->'unit_ids') AS u;

      UPDATE public.inventory_units
      SET status = 'sold'
      WHERE organization_id = p_organization_id
        AND store_id = p_store_id
        AND product_id = v_product_id
        AND id = ANY(v_unit_ids)
        AND status = 'in_stock';
    END IF;

    INSERT INTO public.stock_movements (
      organization_id, store_id, product_id, quantity_delta,
      movement_type, source_type, source_id, reason, actor_id
    ) VALUES (
      p_organization_id, p_store_id, v_product_id, -v_qty,
      'sale', 'sale', v_sale_id, 'Sale ' || v_invoice_number, auth.uid()
    );
  END LOOP;

  IF p_payments IS NOT NULL AND jsonb_typeof(p_payments) <> 'null' THEN
    FOR v_payment IN SELECT elem FROM jsonb_array_elements(p_payments) AS elem
    LOOP
      INSERT INTO public.sale_payments (
        organization_id, store_id, sale_id, payment_method, amount, external_reference, recorded_by
      ) VALUES (
        p_organization_id, p_store_id, v_sale_id,
        v_payment->>'payment_method',
        (v_payment->>'amount')::numeric(14,2),
        nullif(trim(v_payment->>'external_reference'), ''),
        auth.uid()
      );
    END LOOP;
  ELSIF v_total > 0 THEN
    INSERT INTO public.sale_payments (
      organization_id, store_id, sale_id, payment_method, amount, recorded_by
    ) VALUES (
      p_organization_id, p_store_id, v_sale_id, p_payment_method, v_total, auth.uid()
    );
  END IF;

  RETURN jsonb_build_object(
    'sale_id', v_sale_id,
    'invoice_number', v_invoice_number,
    'total', v_total,
    'tax_total', v_tax_total,
    'duplicate', false
  );
END;
$$;


REVOKE ALL ON FUNCTION public.create_sale_quantity(uuid,uuid,uuid,text,text,text,text,text,text,uuid,text,jsonb,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_sale_quantity(uuid,uuid,uuid,text,text,text,text,text,text,uuid,text,jsonb,jsonb) TO authenticated;

ALTER TABLE public.sale_return_requests
  ALTER COLUMN returned_units TYPE numeric(14,3) USING returned_units::numeric(14,3);

CREATE OR REPLACE FUNCTION public.create_sale_return_quantity(
  p_organization_id uuid,p_store_id uuid,p_sale_id uuid,p_reason text,
  p_idempotency_key uuid,p_request_hash text,p_lines jsonb
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  v_request public.sale_return_requests%ROWTYPE;
  v_line record;
  v_sold numeric(14,3);
  v_returned numeric(14,3);
  v_total numeric(14,3):=0;
  v_decimal_places integer;
  v_unit_ids uuid[];
  v_updated integer;
  v_tracked boolean;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE='28000'; END IF;
  IF NOT public.has_org_role(p_organization_id,ARRAY['owner','admin']) THEN
    RAISE EXCEPTION 'Only active organization owners or admins can process returns' USING ERRCODE='42501';
  END IF;
  IF NOT public.has_store_access(p_organization_id,p_store_id)
     OR NOT EXISTS(SELECT 1 FROM public.stores WHERE organization_id=p_organization_id AND id=p_store_id AND is_active) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE='42501';
  END IF;
  IF NOT public.has_workspace_entitlement(p_organization_id,'sales')
     OR NOT public.has_workspace_entitlement(p_organization_id,'inventory') THEN
    RAISE EXCEPTION 'Sales and inventory entitlements are required' USING ERRCODE='42501';
  END IF;
  IF p_sale_id IS NULL OR p_idempotency_key IS NULL OR nullif(trim(p_request_hash),'') IS NULL
     OR nullif(trim(p_reason),'') IS NULL OR p_lines IS NULL
     OR jsonb_typeof(p_lines)<>'array' OR jsonb_array_length(p_lines)=0 THEN
    RAISE EXCEPTION 'Return request is incomplete' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.sale_return_requests(organization_id,store_id,idempotency_key,request_hash,sale_id,created_by)
  VALUES(p_organization_id,p_store_id,p_idempotency_key,trim(p_request_hash),p_sale_id,auth.uid())
  ON CONFLICT(organization_id,store_id,idempotency_key) DO NOTHING;
  SELECT * INTO v_request FROM public.sale_return_requests
  WHERE organization_id=p_organization_id AND store_id=p_store_id AND idempotency_key=p_idempotency_key
  FOR UPDATE;
  IF v_request.request_hash<>trim(p_request_hash) OR v_request.sale_id<>p_sale_id THEN
    RAISE EXCEPTION 'Return idempotency key reused with a different payload' USING ERRCODE='23505';
  END IF;
  IF v_request.returned_units IS NOT NULL THEN
    RETURN jsonb_build_object('sale_id',p_sale_id,'returned_units',v_request.returned_units,'duplicate',true);
  END IF;

  PERFORM 1 FROM public.sales WHERE organization_id=p_organization_id AND store_id=p_store_id AND id=p_sale_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sale not found in store' USING ERRCODE='P0002'; END IF;

  IF EXISTS(
    SELECT 1 FROM jsonb_array_elements(p_lines) x
    GROUP BY (x->>'product_id')::uuid HAVING count(*)>1
  ) THEN RAISE EXCEPTION 'Duplicate product return lines are not allowed' USING ERRCODE='22023'; END IF;

  FOR v_line IN
    SELECT (value->>'product_id')::uuid AS product_id,
           (value->>'quantity')::numeric(14,3) AS quantity,
           value->'unit_ids' AS unit_ids
    FROM jsonb_array_elements(p_lines)
    ORDER BY (value->>'product_id')::uuid
  LOOP
    IF v_line.product_id IS NULL OR v_line.quantity IS NULL OR v_line.quantity<=0 THEN
      RAISE EXCEPTION 'Return quantity must be positive' USING ERRCODE='22023';
    END IF;
    SELECT coalesce(sum(quantity),0) INTO v_sold
    FROM public.sale_lines WHERE organization_id=p_organization_id AND store_id=p_store_id
      AND sale_id=p_sale_id AND product_id=v_line.product_id;
    IF v_sold=0 THEN RAISE EXCEPTION 'Product was not part of this sale' USING ERRCODE='22023'; END IF;

    SELECT coalesce(sum(quantity_delta),0) INTO v_returned
    FROM public.stock_movements WHERE organization_id=p_organization_id AND store_id=p_store_id
      AND product_id=v_line.product_id AND movement_type='return'
      AND source_type='sale_return' AND source_id=p_sale_id;
    IF v_returned+v_line.quantity>v_sold THEN
      RAISE EXCEPTION 'Return quantity exceeds remaining sold quantity' USING ERRCODE='23514';
    END IF;

    SELECT p.quantity_decimal_places,(p.tracks_imei OR p.tracks_serial)
      INTO v_decimal_places,v_tracked FROM public.products p
      WHERE p.organization_id=p_organization_id AND p.id=v_line.product_id;
    IF NOT FOUND OR round(v_line.quantity,coalesce(v_decimal_places,0))<>v_line.quantity THEN
      RAISE EXCEPTION 'Return quantity precision is invalid for this product' USING ERRCODE='22023';
    END IF;
    IF v_tracked AND v_line.quantity<>trunc(v_line.quantity) THEN
      RAISE EXCEPTION 'Serial-tracked products require whole-unit returns' USING ERRCODE='22023';
    END IF;

    IF v_tracked THEN
      IF v_line.unit_ids IS NULL OR jsonb_typeof(v_line.unit_ids)<>'array' THEN
        RAISE EXCEPTION 'Select each returned serial/IMEI unit' USING ERRCODE='22023';
      END IF;
      IF jsonb_array_length(v_line.unit_ids)<>v_line.quantity THEN
        RAISE EXCEPTION 'Returned unit count must match the return quantity' USING ERRCODE='22023';
      END IF;
      SELECT array_agg(DISTINCT value::uuid) INTO v_unit_ids FROM jsonb_array_elements_text(v_line.unit_ids);
      IF coalesce(cardinality(v_unit_ids),0)<>jsonb_array_length(v_line.unit_ids) THEN
        RAISE EXCEPTION 'Duplicate tracked units are not allowed' USING ERRCODE='22023';
      END IF;
      UPDATE public.inventory_units SET status='returned'
      WHERE organization_id=p_organization_id AND store_id=p_store_id AND product_id=v_line.product_id
        AND id=ANY(v_unit_ids) AND status='sold';
      GET DIAGNOSTICS v_updated=ROW_COUNT;
      IF v_updated<>v_line.quantity THEN RAISE EXCEPTION 'One or more units are not sold units' USING ERRCODE='23514'; END IF;
    ELSIF v_line.unit_ids IS NOT NULL AND jsonb_typeof(v_line.unit_ids)<>'null' THEN
      RAISE EXCEPTION 'unit_ids are only valid for tracked products' USING ERRCODE='22023';
    END IF;

    UPDATE public.store_inventory SET quantity_on_hand=quantity_on_hand+v_line.quantity,updated_at=now()
    WHERE organization_id=p_organization_id AND store_id=p_store_id AND product_id=v_line.product_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Inventory row not found for returned product' USING ERRCODE='23514'; END IF;
    INSERT INTO public.stock_movements(organization_id,store_id,product_id,quantity_delta,movement_type,source_type,source_id,reason,actor_id)
    VALUES(p_organization_id,p_store_id,v_line.product_id,v_line.quantity,'return','sale_return',p_sale_id,trim(p_reason),auth.uid());
    v_total:=v_total+v_line.quantity;
  END LOOP;

  UPDATE public.sale_return_requests SET returned_units=v_total
  WHERE organization_id=p_organization_id AND store_id=p_store_id AND idempotency_key=p_idempotency_key;
  RETURN jsonb_build_object('sale_id',p_sale_id,'returned_units',v_total,'duplicate',false);
END;
$$;
REVOKE ALL ON FUNCTION public.create_sale_return_quantity(uuid,uuid,uuid,text,uuid,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_sale_return_quantity(uuid,uuid,uuid,text,uuid,text,jsonb) TO authenticated;

-- Record an additional payment against an outstanding invoice balance.
-- It is an allocation record only: settlement still requires manual confirmation.
ALTER TABLE public.sale_payments ADD COLUMN IF NOT EXISTS idempotency_key uuid;
ALTER TABLE public.sale_payments ADD COLUMN IF NOT EXISTS request_hash text;
CREATE UNIQUE INDEX IF NOT EXISTS sale_payments_idempotency_idx
  ON public.sale_payments(organization_id,store_id,idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE OR REPLACE FUNCTION public.allocate_sale_payment(
  p_organization_id uuid,p_store_id uuid,p_sale_id uuid,p_idempotency_key uuid,
  p_request_hash text,p_payment_method text,p_amount numeric,p_external_reference text DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  v_sale public.sales%ROWTYPE;
  v_existing public.sale_payments%ROWTYPE;
  v_allocated numeric(14,2);
  v_confirmed numeric(14,2);
  v_remaining numeric(14,2);
  v_payment_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE='28000'; END IF;
  IF NOT public.has_store_access(p_organization_id,p_store_id)
     OR NOT public.has_workspace_entitlement(p_organization_id,'sales') THEN
    RAISE EXCEPTION 'Store access and sales entitlement required' USING ERRCODE='42501';
  END IF;
  IF p_idempotency_key IS NULL OR nullif(trim(p_request_hash),'') IS NULL
     OR p_payment_method IS NULL OR p_payment_method NOT IN ('cash','upi','card','bank_transfer','finance','other')
     OR p_amount IS NULL OR p_amount<=0 THEN
    RAISE EXCEPTION 'Payment allocation details are invalid' USING ERRCODE='22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_organization_id::text||':'||p_store_id::text||':'||p_idempotency_key::text,0));
  SELECT * INTO v_existing FROM public.sale_payments
  WHERE organization_id=p_organization_id AND store_id=p_store_id AND idempotency_key=p_idempotency_key;
  IF FOUND THEN
    IF v_existing.request_hash<>p_request_hash OR v_existing.sale_id<>p_sale_id THEN
      RAISE EXCEPTION 'Payment idempotency key reused with a different payload' USING ERRCODE='23505';
    END IF;
    -- Return the current outstanding balance on retries so clients receive the
    -- same response contract as a first-time allocation without recording twice.
    SELECT total INTO v_remaining FROM public.sales
    WHERE organization_id=p_organization_id AND store_id=p_store_id AND id=p_sale_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Sale not found' USING ERRCODE='P0002'; END IF;
    SELECT coalesce(sum(amount),0) INTO v_allocated FROM public.sale_payments
    WHERE organization_id=p_organization_id AND store_id=p_store_id
      AND sale_id=p_sale_id AND status<>'refunded';
    RETURN jsonb_build_object(
      'payment_id',v_existing.id,'amount',v_existing.amount,
      'remaining_amount',greatest(v_remaining-v_allocated,0),'duplicate',true
    );
  END IF;
  SELECT * INTO v_sale FROM public.sales
  WHERE organization_id=p_organization_id AND store_id=p_store_id AND id=p_sale_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sale not found' USING ERRCODE='P0002'; END IF;
  IF v_sale.payment_status IN ('refunded','partially_refunded') THEN
    RAISE EXCEPTION 'Refunded sale cannot receive new payment allocations' USING ERRCODE='23514';
  END IF;
  SELECT coalesce(sum(amount),0) INTO v_allocated FROM public.sale_payments
  WHERE organization_id=p_organization_id AND store_id=p_store_id AND sale_id=p_sale_id AND status<>'refunded';
  v_remaining:=greatest(v_sale.total-v_allocated,0);
  IF round(p_amount,2)<>p_amount OR p_amount>v_remaining THEN
    RAISE EXCEPTION 'Payment amount exceeds the remaining invoice balance (%)',v_remaining USING ERRCODE='23514';
  END IF;
  INSERT INTO public.sale_payments(organization_id,store_id,sale_id,payment_method,amount,status,external_reference,recorded_by,idempotency_key,request_hash)
  VALUES(p_organization_id,p_store_id,p_sale_id,p_payment_method,p_amount,'recorded_unverified',nullif(trim(p_external_reference),''),auth.uid(),p_idempotency_key,trim(p_request_hash))
  RETURNING id INTO v_payment_id;
  SELECT coalesce(sum(amount),0) INTO v_confirmed FROM public.sale_payments
  WHERE organization_id=p_organization_id AND store_id=p_store_id AND sale_id=p_sale_id AND status='confirmed';
  UPDATE public.sales SET payment_status=CASE WHEN v_confirmed>=v_sale.total THEN 'confirmed'
    WHEN v_confirmed>0 THEN 'partially_paid' ELSE 'recorded_unverified' END WHERE id=p_sale_id;
  RETURN jsonb_build_object('payment_id',v_payment_id,'amount',p_amount,'remaining_amount',v_remaining-p_amount,'duplicate',false);
END;
$$;
REVOKE ALL ON FUNCTION public.allocate_sale_payment(uuid,uuid,uuid,uuid,text,text,numeric,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.allocate_sale_payment(uuid,uuid,uuid,uuid,text,text,numeric,text) TO authenticated;

-- Prescription records are isolated from the front-desk patient and appointment tables.
-- Only workspace owners/admins can read or issue them in this initial release.
CREATE TABLE IF NOT EXISTS public.clinic_prescriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  patient_id uuid NOT NULL,
  prescriber_name text NOT NULL CHECK (length(trim(prescriber_name)) BETWEEN 2 AND 120),
  prescriber_registration text NOT NULL CHECK (length(trim(prescriber_registration)) BETWEEN 3 AND 80),
  issued_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'issued' CHECK (status IN ('draft','issued','cancelled')),
  medications jsonb NOT NULL CHECK (jsonb_typeof(medications)='array' AND jsonb_array_length(medications) BETWEEN 1 AND 20),
  instructions text NOT NULL DEFAULT '',
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id,store_id,patient_id)
    REFERENCES public.clinic_patients(organization_id,store_id,id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS clinic_prescriptions_patient_idx
  ON public.clinic_prescriptions(organization_id,store_id,patient_id,issued_at DESC);
ALTER TABLE public.clinic_prescriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY clinic_prescriptions_admin_read ON public.clinic_prescriptions FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id,ARRAY['owner','admin']) AND public.has_store_access(organization_id,store_id));
CREATE POLICY clinic_prescriptions_admin_insert ON public.clinic_prescriptions FOR INSERT TO authenticated
  WITH CHECK (public.has_org_role(organization_id,ARRAY['owner','admin']) AND public.has_store_access(organization_id,store_id) AND created_by=auth.uid());
CREATE POLICY clinic_prescriptions_admin_update ON public.clinic_prescriptions FOR UPDATE TO authenticated
  USING (public.has_org_role(organization_id,ARRAY['owner','admin']) AND public.has_store_access(organization_id,store_id))
  WITH CHECK (public.has_org_role(organization_id,ARRAY['owner','admin']) AND public.has_store_access(organization_id,store_id));
REVOKE ALL ON public.clinic_prescriptions FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.clinic_prescriptions TO authenticated;

NOTIFY pgrst,'reload schema';
