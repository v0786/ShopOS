-- Phase 4: bind tracked inventory units to the exact sale line that sold them.
-- Existing legacy sold units remain unlinked; new sales persist the relationship.
ALTER TABLE public.inventory_units
  ADD COLUMN sale_id uuid,
  ADD COLUMN sale_line_id uuid;

ALTER TABLE public.inventory_units
  ADD CONSTRAINT inventory_units_sale_fkey
  FOREIGN KEY (organization_id, store_id, sale_id)
  REFERENCES public.sales(organization_id, store_id, id) ON DELETE RESTRICT;

ALTER TABLE public.inventory_units
  ADD CONSTRAINT inventory_units_sale_line_fkey
  FOREIGN KEY (sale_line_id) REFERENCES public.sale_lines(id) ON DELETE RESTRICT;

ALTER TABLE public.sale_lines
  ADD CONSTRAINT sale_lines_sale_line_scope_unique
  UNIQUE (organization_id, store_id, sale_id, id);

ALTER TABLE public.inventory_units
  ADD CONSTRAINT inventory_units_sale_line_scope_fkey
  FOREIGN KEY (organization_id, store_id, sale_id, sale_line_id)
  REFERENCES public.sale_lines(organization_id, store_id, sale_id, id) ON DELETE RESTRICT;

CREATE INDEX inventory_units_sale_line_status_idx
  ON public.inventory_units(organization_id, store_id, sale_id, sale_line_id, status)
  WHERE sale_id IS NOT NULL;

ALTER TABLE public.inventory_units
  ADD CONSTRAINT inventory_units_sale_link_pair_check
  CHECK ((sale_id IS NULL AND sale_line_id IS NULL) OR (sale_id IS NOT NULL AND sale_line_id IS NOT NULL));

CREATE OR REPLACE FUNCTION public.create_sale(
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
  v_settings public.organization_business_settings;
  v_tax_enabled boolean;
  v_inter_state boolean;
  v_price_tax_mode text;
  v_line jsonb;
  v_inv record;
  v_product_id uuid;
  v_qty integer;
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
  v_sale_line_id uuid;
  v_payment jsonb;
  v_payment_sum numeric(14,2) := 0;
  v_payment_amount numeric(14,2);
  v_payment_method text;
  v_canonical_lines jsonb;
  v_canonical_payments jsonb;
  v_request_payload jsonb;
  v_request_hash text;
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
  IF p_customer_name IS NULL OR char_length(trim(p_customer_name)) = 0 THEN
    RAISE EXCEPTION 'Customer name is required' USING ERRCODE = '22023';
  END IF;
  IF p_payment_method IS NULL OR p_payment_method NOT IN ('cash', 'upi', 'card', 'bank_transfer', 'finance', 'other') THEN
    RAISE EXCEPTION 'Invalid payment method' USING ERRCODE = '22023';
  END IF;
  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) = 0 THEN
    RAISE EXCEPTION 'Sale lines must be a non-empty array' USING ERRCODE = '22023';
  END IF;

  -- Validate and normalize request-only data before replay lookup. Do not query
  -- stock or current prices here: an exact retry must replay after its first call
  -- has already consumed stock or catalog settings have changed.
  FOR v_line IN SELECT elem FROM jsonb_array_elements(p_lines) AS elem
  LOOP
    v_product_id := (nullif(trim(v_line->>'product_id'), ''))::uuid;
    v_qty := (v_line->>'quantity')::integer;
    v_discount := coalesce((v_line->>'discount_amount')::numeric(14,2), 0);
    IF v_product_id IS NULL OR v_qty IS NULL OR v_qty <= 0 OR v_discount < 0 THEN
      RAISE EXCEPTION 'Each sale line requires a valid product_id, quantity > 0, and discount_amount >= 0' USING ERRCODE = '22023';
    END IF;

    IF v_line->'unit_ids' IS NOT NULL AND jsonb_typeof(v_line->'unit_ids') <> 'null' THEN
      IF jsonb_typeof(v_line->'unit_ids') <> 'array' THEN
        RAISE EXCEPTION 'Line unit_ids must be a JSON array' USING ERRCODE = '22023';
      END IF;
      SELECT array_agg(DISTINCT unit_value::uuid) INTO v_unit_ids
      FROM jsonb_array_elements_text(v_line->'unit_ids') AS unit_value;
      IF coalesce(array_length(v_unit_ids, 1), 0) <> jsonb_array_length(v_line->'unit_ids')
         OR array_length(v_unit_ids, 1) <> v_qty THEN
        RAISE EXCEPTION 'unit_ids count must match line quantity without duplicates' USING ERRCODE = '22023';
      END IF;
    END IF;
  END LOOP;

  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_lines) AS elem
    GROUP BY (nullif(trim(elem->>'product_id'), ''))::uuid
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate product lines are not allowed in a single sale' USING ERRCODE = '22023';
  END IF;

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
    END LOOP;
  END IF;

  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'product_id', (elem->>'product_id')::uuid,
      'quantity', (elem->>'quantity')::integer,
      'discount_amount', coalesce((elem->>'discount_amount')::numeric(14,2), 0),
      'unit_ids', CASE
        WHEN jsonb_typeof(elem->'unit_ids') = 'array' THEN coalesce((
          SELECT jsonb_agg(unit_id ORDER BY unit_id)
          FROM (
            SELECT unit_value::uuid AS unit_id
            FROM jsonb_array_elements_text(elem->'unit_ids') AS unit_value
          ) AS normalized_units
        ), '[]'::jsonb)
        ELSE NULL
      END
    ) ORDER BY (elem->>'product_id')::uuid
  ), '[]'::jsonb)
  INTO v_canonical_lines
  FROM jsonb_array_elements(p_lines) AS input_line(elem);

  IF p_payments IS NULL OR jsonb_typeof(p_payments) = 'null' THEN
    v_canonical_payments := NULL;
  ELSE
    SELECT jsonb_agg(
      jsonb_build_object(
        'payment_method', elem->>'payment_method',
        'amount', (elem->>'amount')::numeric(14,2),
        'external_reference', nullif(trim(elem->>'external_reference'), '')
      ) ORDER BY elem->>'payment_method', (elem->>'amount')::numeric(14,2), nullif(trim(elem->>'external_reference'), '')
    ) INTO v_canonical_payments
    FROM jsonb_array_elements(p_payments) AS input_payment(elem);
  END IF;

  v_request_payload := jsonb_build_object(
    'organization_id', p_organization_id,
    'store_id', p_store_id,
    'customer_id', p_customer_id,
    'customer_name', trim(p_customer_name),
    'customer_phone', coalesce(trim(p_customer_phone), ''),
    'customer_address', coalesce(trim(p_customer_address), ''),
    'customer_state_code', coalesce(trim(p_customer_state_code), ''),
    'customer_gstin', coalesce(trim(p_customer_gstin), ''),
    'payment_method', p_payment_method,
    'lines', v_canonical_lines,
    'payments', v_canonical_payments
  );
  v_request_hash := encode(sha256(convert_to(v_request_payload::text, 'UTF8')), 'hex');

  -- Serialize same-key requests so concurrent retries resolve as a replay
  -- instead of racing into the unique constraint on sales.idempotency_key.
  PERFORM pg_advisory_xact_lock(hashtextextended(
    p_organization_id::text || ':' || p_store_id::text || ':' || p_idempotency_key::text,
    0
  ));

  SELECT id, invoice_number, total, tax_total, request_hash, request_hash_version INTO v_existing
  FROM public.sales
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    IF v_existing.request_hash_version = 1 THEN
      RAISE EXCEPTION 'Sale predates server-verified idempotency; reconcile it from invoice history before retrying' USING ERRCODE = '55000';
    ELSIF v_existing.request_hash = v_request_hash THEN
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
    WHERE organization_id = p_organization_id
      AND id = p_customer_id
      AND (
        store_id = p_store_id
        OR (store_id IS NULL AND public.has_org_role(p_organization_id, ARRAY['owner','admin']))
      )
  ) THEN
    RAISE EXCEPTION 'Customer not found in organization or store' USING ERRCODE = '22023';
  END IF;

  SELECT *
  INTO v_settings
  FROM public.organization_business_settings
  WHERE organization_id = p_organization_id;

  v_tax_enabled := (coalesce(trim(v_settings.gstin), '') <> '');
  IF v_tax_enabled AND v_settings.price_tax_mode IS NULL THEN
    RAISE EXCEPTION 'Choose inclusive or exclusive GST pricing in workspace settings before completing a GST sale' USING ERRCODE = '22023';
  END IF;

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
    ORDER BY (nullif(trim(elem->>'product_id'), ''))::uuid
  LOOP
    v_product_id := (nullif(trim(v_line->>'product_id'), ''))::uuid;
    v_qty := (v_line->>'quantity')::integer;
    v_discount := coalesce((v_line->>'discount_amount')::numeric(14,2), 0);

    IF v_product_id IS NULL OR v_qty IS NULL OR v_qty <= 0 OR v_discount < 0 THEN
      RAISE EXCEPTION 'Each sale line requires a valid product_id, quantity > 0, and discount_amount >= 0' USING ERRCODE = '22023';
    END IF;

    SELECT si.quantity_on_hand, si.selling_price,
           p.name AS product_name, p.variant AS product_variant, p.hsn AS product_hsn,
           p.is_taxable, p.gst_rate, p.is_active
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
    IF v_inv.quantity_on_hand < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for product %', v_inv.product_name USING ERRCODE = '23514';
    END IF;

    v_unit_ids := NULL;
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
    idempotency_key, request_hash, request_hash_version,
    customer_name_snapshot, customer_phone_snapshot, customer_address_snapshot,
    customer_state_code_snapshot, customer_gstin_snapshot,
    taxable_subtotal, discount_total, tax_total, total,
    tax_snapshot, payment_method, posted_by
  ) VALUES (
    p_organization_id, p_store_id, p_customer_id, v_invoice_number,
    p_idempotency_key, v_request_hash, 2,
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
    ) RETURNING id INTO v_sale_line_id;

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
      SET status = 'sold', sale_id = v_sale_id, sale_line_id = v_sale_line_id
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

REVOKE ALL ON FUNCTION public.create_sale(uuid,uuid,uuid,text,text,text,text,text,text,uuid,text,jsonb,jsonb) FROM PUBLIC, anon;

REVOKE ALL ON FUNCTION public.create_sale(uuid,uuid,uuid,text,text,text,text,text,text,uuid,text,jsonb,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_sale(uuid,uuid,uuid,text,text,text,text,text,text,uuid,text,jsonb,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.create_sale_return_v2(
  p_organization_id uuid,
  p_store_id uuid,
  p_sale_id uuid,
  p_reason text,
  p_idempotency_key uuid,
  p_lines jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sale public.sales;
  v_existing public.sale_returns;
  v_return_id uuid;
  v_request_hash text;
  v_canonical_lines jsonb;
  v_line jsonb;
  v_sale_line record;
  v_tracks_imei boolean;
  v_tracks_serial boolean;
  v_product_id uuid;
  v_qty integer;
  v_returned_qty integer;
  v_prior_refund numeric(14,2);
  v_line_refund numeric(14,2);
  v_total_refund numeric(14,2) := 0;
  v_total_units integer := 0;
  v_unit_ids uuid[];
  v_updated_units integer;
  v_updated_inventory integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner','admin']) THEN
    RAISE EXCEPTION 'Only active organization owners or admins can process sale returns' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.stores
    WHERE organization_id = p_organization_id AND id = p_store_id AND is_active = true
  ) OR NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_workspace_entitlement(p_organization_id, 'sales')
     OR NOT public.has_workspace_entitlement(p_organization_id, 'inventory') THEN
    RAISE EXCEPTION 'Workspace sales and inventory entitlements are required' USING ERRCODE = '42501';
  END IF;
  IF p_sale_id IS NULL OR p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'Sale ID and idempotency key are required' USING ERRCODE = '22023';
  END IF;
  IF p_reason IS NULL OR char_length(trim(p_reason)) = 0 THEN
    RAISE EXCEPTION 'Return reason is required' USING ERRCODE = '22023';
  END IF;
  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) = 0 THEN
    RAISE EXCEPTION 'Return lines must be a non-empty array' USING ERRCODE = '22023';
  END IF;

  SELECT jsonb_agg(value ORDER BY value->>'sale_line_id')
  INTO v_canonical_lines
  FROM jsonb_array_elements(p_lines) AS value;
  IF (SELECT count(*) FROM jsonb_array_elements(v_canonical_lines))
     <> (SELECT count(DISTINCT value->>'sale_line_id') FROM jsonb_array_elements(v_canonical_lines) AS value) THEN
    RAISE EXCEPTION 'A sale line may appear only once in a return request' USING ERRCODE = '22023';
  END IF;

  -- The database computes the hash from normalized inputs; clients cannot forge a matching hash.
  v_request_hash := encode(sha256(convert_to(jsonb_build_object(
    'organization_id', p_organization_id,
    'store_id', p_store_id,
    'sale_id', p_sale_id,
    'reason', trim(p_reason),
    'lines', v_canonical_lines
  )::text, 'UTF8')), 'hex');

  SELECT * INTO v_sale
  FROM public.sales
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND id = p_sale_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sale not found in store' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_existing
  FROM public.sale_returns
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND idempotency_key = p_idempotency_key
  FOR UPDATE;
  IF FOUND THEN
    IF v_existing.request_hash <> v_request_hash THEN
      RAISE EXCEPTION 'Idempotency key reused with a different return payload' USING ERRCODE = '23505';
    END IF;
    RETURN jsonb_build_object(
      'sale_id', v_existing.sale_id,
      'return_id', v_existing.id,
      'returned_units', v_existing.returned_units,
      'refund_amount', v_existing.refund_amount,
      'refund_status', v_existing.refund_status,
      'duplicate', true
    );
  END IF;

  INSERT INTO public.sale_returns (
    organization_id, store_id, sale_id, idempotency_key, request_hash, reason, created_by
  ) VALUES (
    p_organization_id, p_store_id, p_sale_id, p_idempotency_key, v_request_hash, trim(p_reason), auth.uid()
  ) RETURNING id INTO v_return_id;

  FOR v_line IN
    SELECT value FROM jsonb_array_elements(v_canonical_lines) AS value
    ORDER BY value->>'sale_line_id'
  LOOP
    IF coalesce(v_line->>'sale_line_id','') = ''
       OR coalesce(v_line->>'quantity','') !~ '^[0-9]+$' THEN
      RAISE EXCEPTION 'Each return line requires sale_line_id and an integer quantity' USING ERRCODE = '22023';
    END IF;
    v_qty := (v_line->>'quantity')::integer;
    IF v_qty <= 0 THEN
      RAISE EXCEPTION 'Return quantity must be greater than zero' USING ERRCODE = '22023';
    END IF;

    SELECT sl.*, p.tracks_imei, p.tracks_serial
    INTO v_sale_line
    FROM public.sale_lines sl
    JOIN public.products p
      ON p.organization_id = sl.organization_id AND p.id = sl.product_id
    WHERE sl.organization_id = p_organization_id
      AND sl.store_id = p_store_id
      AND sl.sale_id = p_sale_id
      AND sl.id = (v_line->>'sale_line_id')::uuid
    FOR UPDATE OF sl;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Sale line does not belong to this sale' USING ERRCODE = '22023';
    END IF;
    v_product_id := v_sale_line.product_id;
    v_tracks_imei := coalesce(v_sale_line.tracks_imei, false);
    v_tracks_serial := coalesce(v_sale_line.tracks_serial, false);

    SELECT coalesce(sum(quantity), 0), coalesce(sum(refund_amount), 0)
    INTO v_returned_qty, v_prior_refund
    FROM public.sale_return_lines
    WHERE organization_id = p_organization_id
      AND store_id = p_store_id
      AND sale_line_id = v_sale_line.id;
    IF v_returned_qty + v_qty > v_sale_line.quantity THEN
      RAISE EXCEPTION 'Return quantity exceeds sold quantity for sale line %', v_sale_line.id USING ERRCODE = '23514';
    END IF;

    IF v_tracks_imei OR v_tracks_serial THEN
      IF v_line->'unit_ids' IS NULL OR jsonb_typeof(v_line->'unit_ids') <> 'array'
         OR jsonb_array_length(v_line->'unit_ids') <> v_qty THEN
        RAISE EXCEPTION 'Tracked product return requires exactly one unit ID per returned item' USING ERRCODE = '22023';
      END IF;
    END IF;
    IF v_line->'unit_ids' IS NOT NULL AND jsonb_typeof(v_line->'unit_ids') <> 'null' THEN
      IF jsonb_typeof(v_line->'unit_ids') <> 'array' THEN
        RAISE EXCEPTION 'Return unit_ids must be a JSON array' USING ERRCODE = '22023';
      END IF;
      SELECT array_agg(DISTINCT value::uuid) INTO v_unit_ids
      FROM jsonb_array_elements_text(v_line->'unit_ids') AS value;
      IF coalesce(array_length(v_unit_ids, 1), 0) <> jsonb_array_length(v_line->'unit_ids')
         OR array_length(v_unit_ids, 1) <> v_qty THEN
        RAISE EXCEPTION 'Returned unit_ids count must match return quantity without duplicates' USING ERRCODE = '22023';
      END IF;
      IF EXISTS (
        SELECT 1 FROM public.inventory_units
        WHERE organization_id = p_organization_id
          AND store_id = p_store_id
          AND product_id = v_product_id
          AND id = ANY(v_unit_ids)
          AND status = 'sold'
          AND (sale_id IS DISTINCT FROM p_sale_id OR sale_line_id IS DISTINCT FROM v_sale_line.id)
      ) THEN
        RAISE EXCEPTION 'Returned serial/IMEI does not belong to this sale line' USING ERRCODE = '23514';
      END IF;
      UPDATE public.inventory_units
      SET status = 'returned'
      WHERE organization_id = p_organization_id
        AND store_id = p_store_id
        AND product_id = v_product_id
        AND id = ANY(v_unit_ids)
        AND status = 'sold'
        AND sale_id = p_sale_id
        AND sale_line_id = v_sale_line.id;
      GET DIAGNOSTICS v_updated_units = ROW_COUNT;
      IF v_updated_units <> v_qty THEN
        RAISE EXCEPTION 'One or more returned units are not in sold status for this product and store' USING ERRCODE = '23514';
      END IF;
    END IF;

    -- Give the final returned quantity the exact residual so line-level refunds reconcile to the original line total.
    IF v_returned_qty + v_qty = v_sale_line.quantity THEN
      v_line_refund := (v_sale_line.taxable_value + v_sale_line.tax_amount) - v_prior_refund;
    ELSE
      v_line_refund := round(
        (v_sale_line.taxable_value + v_sale_line.tax_amount) * v_qty / v_sale_line.quantity, 2
      );
    END IF;

    UPDATE public.store_inventory
    SET quantity_on_hand = quantity_on_hand + v_qty, updated_at = now()
    WHERE organization_id = p_organization_id
      AND store_id = p_store_id
      AND product_id = v_product_id;
    GET DIAGNOSTICS v_updated_inventory = ROW_COUNT;
    IF v_updated_inventory <> 1 THEN
      RAISE EXCEPTION 'Store inventory record is missing for returned product %', v_product_id USING ERRCODE = '23514';
    END IF;

    INSERT INTO public.sale_return_lines (
      organization_id, store_id, sale_id, sale_return_id, sale_line_id, product_id, quantity, refund_amount
    ) VALUES (
      p_organization_id, p_store_id, p_sale_id, v_return_id, v_sale_line.id, v_product_id, v_qty, v_line_refund
    );

    INSERT INTO public.stock_movements (
      organization_id, store_id, product_id, quantity_delta,
      movement_type, source_type, source_id, reason, actor_id
    ) VALUES (
      p_organization_id, p_store_id, v_product_id, v_qty,
      'return', 'sale_return', v_return_id, trim(p_reason), auth.uid()
    );

    v_total_returned := v_total_returned + v_qty;
    v_total_refund := v_total_refund + v_line_refund;
  END LOOP;

  UPDATE public.sale_returns
  SET returned_units = v_total_returned,
      refund_amount = v_total_refund,
      refund_status = CASE WHEN v_total_refund = 0 THEN 'not_required' ELSE 'pending' END
  WHERE id = v_return_id;

  RETURN jsonb_build_object(
    'sale_id', p_sale_id,
    'return_id', v_return_id,
    'returned_units', v_total_returned,
    'refund_amount', v_total_refund,
    'refund_status', CASE WHEN v_total_refund = 0 THEN 'not_required' ELSE 'pending' END,
    'duplicate', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_sale_return_v2(uuid,uuid,uuid,text,uuid,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_sale_return_v2(uuid,uuid,uuid,text,uuid,jsonb) TO authenticated;

NOTIFY pgrst, 'reload schema';
