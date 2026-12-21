-- Fractional sales use the same invoice, tax, payment, costing and stock ledgers.
-- The original create_sale RPC remains unchanged for existing integrations.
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
    v_qty := (v_line->>'quantity')::numeric(14,3);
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
    IF (v_inv.tracks_imei OR v_inv.tracks_serial) AND (
      jsonb_typeof(v_line->'unit_ids') <> 'array'
      OR jsonb_array_length(v_line->'unit_ids') <> v_qty
    ) THEN
      RAISE EXCEPTION 'Tracked products require one selected inventory unit per item' USING ERRCODE = '22023';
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
    IF jsonb_typeof(p_payments) <> 'array' OR jsonb_array_length(p_payments) = 0 THEN
      RAISE EXCEPTION 'Payments must be a non-empty JSON array when provided' USING ERRCODE = '22023';
    END IF;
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
    IF v_payment_sum <> v_total THEN
      RAISE EXCEPTION 'Payment total (%) does not match sale total (%)', v_payment_sum, v_total USING ERRCODE = '22023';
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
    v_qty := (v_line->>'quantity')::integer;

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

REVOKE ALL ON FUNCTION public.create_sale_quantity(uuid,uuid,uuid,text,text,text,text,text,text,uuid,text,jsonb,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_sale_quantity(uuid,uuid,uuid,text,text,text,text,text,text,uuid,text,jsonb,jsonb) TO authenticated;

-- ==============================================================================
-- 4. create_sale_return
-- ==============================================================================
