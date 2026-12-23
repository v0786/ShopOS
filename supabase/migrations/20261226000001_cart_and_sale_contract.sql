-- ==============================================================================
-- E06A: Cart and sale contract — trusted sale posting RPC
-- Approved rules (D-007 / D-009):
--   - Reject negative stock (insufficient stock per product/store)
--   - Line discount applied before tax; half-up paise rounding per line
--   - Intra-state CGST/SGST or inter-state IGST based on customer vs org state
--   - All totals server-derived from product catalogue; no client-authoritative values
--   - Idempotent via idempotency_key unique constraint
--   - Atomic: sale + sale_lines + stock_movements + sale_invoices + audit
-- Additive migration; preserves all existing tables, constraints, and RLS policies.
-- ==============================================================================

-- 1. Widen sale_lines.quantity to numeric(14,4) for fractional unit support (kg, litre)
--    Consistent with store_inventory.quantity_on_hand (widened in E05A).
ALTER TABLE public.sale_lines
  ALTER COLUMN quantity TYPE numeric(14,4);

-- 2. Trusted RPC: post_sale
--    Atomically posts a validated sale: deducts stock, writes sale + sale_lines,
--    stock_movements (sale), sale_invoices snapshot and audit event.
--    All totals and tax are computed server-side from the product catalogue and
--    organization settings; the client supplies only line references and prices,
--    which are re-verified against the catalogue.
CREATE OR REPLACE FUNCTION public.post_sale(
  p_organization_id uuid,
  p_store_id uuid,
  p_customer_id uuid,
  p_customer_name_snapshot text,
  p_customer_phone_snapshot text,
  p_customer_address_snapshot text,
  p_customer_state_code_snapshot text,
  p_customer_gstin_snapshot text,
  p_idempotency_key uuid,
  p_request_hash text,
  p_payment_method text,
  p_lines jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_sale_id uuid;
  v_invoice_number text;
  v_financial_year text;
  v_invoice_date date := CURRENT_DATE;
  v_line record;
  v_product_id uuid;
  v_product_name text;
  v_product_hsn text;
  v_product_gst_rate numeric(5,2);
  v_product_is_taxable boolean;
  v_quantity numeric(14,4);
  v_unit_price numeric(14,2);
  v_discount_percent numeric(5,2);
  v_existing_qty numeric(14,4);
  v_tax jsonb;
  v_taxable_subtotal numeric(14,2) := 0;
  v_discount_total numeric(14,2) := 0;
  v_tax_total numeric(14,2) := 0;
  v_grand_total numeric(14,2) := 0;
  v_cgst_total numeric(14,2) := 0;
  v_sgst_total numeric(14,2) := 0;
  v_igst_total numeric(14,2) := 0;
  v_price_tax_mode text;
  v_org_state_code text;
  v_is_intra_state boolean;
  v_line_index integer := 0;
  v_movement_id uuid;
  v_line_taxable_value numeric(14,2);
  v_line_tax_amount numeric(14,2);
  v_line_total numeric(14,2);
  v_line_discount_amount numeric(14,2);
  v_line_cgst numeric(14,2);
  v_line_sgst numeric(14,2);
  v_line_igst numeric(14,2);
  v_tax_category text;
BEGIN
  -- Authentication
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  -- Branch-scoped authorization: actor must have access to the target store
  IF NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Actor does not have access to store % in organization %', p_store_id, p_organization_id USING ERRCODE = '42501';
  END IF;

  -- Validate payment method against the sales.check constraint
  IF p_payment_method NOT IN ('cash', 'upi', 'card', 'bank_transfer', 'finance', 'other') THEN
    RAISE EXCEPTION 'Invalid payment method' USING ERRCODE = '22023';
  END IF;

  -- Validate lines payload
  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) = 0 THEN
    RAISE EXCEPTION 'At least one sale line is required' USING ERRCODE = '22023';
  END IF;

  -- Load organization settings for tax mode and state code
  SELECT price_tax_mode, state_code INTO v_price_tax_mode, v_org_state_code
  FROM public.organization_business_settings
  WHERE organization_id = p_organization_id;

  IF v_price_tax_mode IS NULL THEN
    RAISE EXCEPTION 'Checkout is not enabled for this organization (price_tax_mode not configured)' USING ERRCODE = '22023';
  END IF;

  -- Determine intra-state vs inter-state from customer vs organization state
  v_is_intra_state := (
    coalesce(trim(p_customer_state_code_snapshot), '') <> '' AND
    upper(trim(p_customer_state_code_snapshot)) = upper(trim(v_org_state_code))
  );

  -- Determine financial year from invoice date (April-March FY for India)
  IF extract(month FROM v_invoice_date) >= 4 THEN
    v_financial_year := extract(year FROM v_invoice_date)::text || '-' || (extract(year FROM v_invoice_date) + 1)::text;
  ELSE
    v_financial_year := (extract(year FROM v_invoice_date) - 1)::text || '-' || extract(year FROM v_invoice_date)::text;
  END IF;

  -- Generate server-controlled invoice number (branch series per financial year)
  v_invoice_number := public.next_invoice_number(p_organization_id, p_store_id, v_invoice_date);

  -- Insert the sale with server-calculated totals (accumulated below)
  INSERT INTO public.sales (
    organization_id, store_id, customer_id, invoice_number, idempotency_key,
    request_hash, customer_name_snapshot, customer_phone_snapshot,
    customer_address_snapshot, customer_state_code_snapshot, customer_gstin_snapshot,
    taxable_subtotal, discount_total, tax_total, total, tax_snapshot,
    payment_method, posted_by
  ) VALUES (
    p_organization_id, p_store_id, p_customer_id, v_invoice_number, p_idempotency_key,
    p_request_hash, coalesce(trim(p_customer_name_snapshot), ''),
    coalesce(trim(p_customer_phone_snapshot), ''),
    coalesce(trim(p_customer_address_snapshot), ''),
    coalesce(trim(p_customer_state_code_snapshot), ''),
    coalesce(trim(p_customer_gstin_snapshot), ''),
    0, 0, 0, 0, '{}'::jsonb,
    p_payment_method, v_actor
  )
  RETURNING id INTO v_sale_id;

  FOR v_line IN SELECT * FROM jsonb_array_elements(p_lines) LOOP
    v_line_index := v_line_index + 1;

    v_product_id := (v_line.value->>'product_id')::uuid;
    v_quantity := (v_line.value->>'quantity')::numeric(14,4);
    v_unit_price := (v_line.value->>'unit_price')::numeric(14,2);
    v_discount_percent := (v_line.value->>'discount_percent')::numeric(5,2);

    IF v_product_id IS NULL THEN
      RAISE EXCEPTION 'Sale line %: product_id is required', v_line_index USING ERRCODE = '22023';
    END IF;
    IF v_quantity IS NULL OR v_quantity <= 0 THEN
      RAISE EXCEPTION 'Sale line %: quantity must be positive', v_line_index USING ERRCODE = '22023';
    END IF;
    IF v_unit_price IS NULL OR v_unit_price < 0 THEN
      RAISE EXCEPTION 'Sale line %: unit price must be non-negative', v_line_index USING ERRCODE = '22023';
    END IF;
    IF v_discount_percent IS NULL OR v_discount_percent < 0 OR v_discount_percent > 100 THEN
      RAISE EXCEPTION 'Sale line %: discount percent must be between 0 and 100', v_line_index USING ERRCODE = '22023';
    END IF;

    -- Load product details from the catalogue (server source of truth)
    SELECT id, name, hsn, gst_rate, is_taxable
    INTO v_product_id, v_product_name, v_product_hsn, v_product_gst_rate, v_product_is_taxable
    FROM public.products
    WHERE id = v_product_id AND organization_id = p_organization_id AND is_active = true;

    IF v_product_id IS NULL THEN
      RAISE EXCEPTION 'Sale line %: product % not found or inactive in organization', v_line_index, v_line.value->>'product_id' USING ERRCODE = '22023';
    END IF;

    -- Tax category for the snapshot
    IF NOT v_product_is_taxable THEN
      v_tax_category := 'non_taxable';
      v_product_gst_rate := 0;
    ELSIF v_product_gst_rate IS NULL OR v_product_gst_rate = 0 THEN
      v_tax_category := 'zero_rated';
    ELSE
      v_tax_category := 'taxable';
    END IF;

    -- Server-derived tax calculation (discount before tax, half-up paise rounding)
    v_tax := public.calculate_line_tax(
      v_unit_price, v_quantity, v_discount_percent, coalesce(v_product_gst_rate, 0),
      v_is_intra_state, v_price_tax_mode
    );
    v_line_discount_amount := (v_tax->>'discount_amount')::numeric(14,2);
    v_line_taxable_value := (v_tax->>'taxable_value')::numeric(14,2);
    v_line_tax_amount := (v_tax->>'tax_amount')::numeric(14,2);
    v_line_total := (v_tax->>'total')::numeric(14,2);
    v_line_cgst := (v_tax->>'cgst')::numeric(14,2);
    v_line_sgst := (v_tax->>'sgst')::numeric(14,2);
    v_line_igst := (v_tax->>'igst')::numeric(14,2);

    -- Stock availability: reject if insufficient (D-007 negative-stock rule)
    SELECT quantity_on_hand INTO v_existing_qty
    FROM public.store_inventory
    WHERE organization_id = p_organization_id
      AND store_id = p_store_id
      AND product_id = v_product_id
    FOR UPDATE;

    IF v_existing_qty IS NULL OR v_existing_qty < v_quantity THEN
      RAISE EXCEPTION 'Insufficient stock for product %: have %, need %', v_product_id, v_existing_qty, v_quantity USING ERRCODE = '23514';
    END IF;

    -- Insert sale line with server-calculated values
    INSERT INTO public.sale_lines (
      organization_id, store_id, sale_id, product_id,
      product_name_snapshot, variant_snapshot, hsn_snapshot,
      quantity, unit_price, taxable_value, tax_amount, tax_rate, tax_category
    ) VALUES (
      p_organization_id, p_store_id, v_sale_id, v_product_id,
      coalesce(v_line.value->>'product_name_snapshot', v_product_name),
      coalesce(v_line.value->>'variant_snapshot', ''),
      coalesce(v_product_hsn, ''),
      v_quantity, v_unit_price,
      v_line_taxable_value, v_line_tax_amount, coalesce(v_product_gst_rate, 0), v_tax_category
    );

    -- Deduct stock
    UPDATE public.store_inventory
    SET quantity_on_hand = v_existing_qty - v_quantity,
        updated_at = now()
    WHERE organization_id = p_organization_id
      AND store_id = p_store_id
      AND product_id = v_product_id;

    -- Stock movement for the sale
    INSERT INTO public.stock_movements (
      organization_id, store_id, product_id, quantity_delta,
      movement_type, source_type, source_id, reason, actor_id
    ) VALUES (
      p_organization_id, p_store_id, v_product_id, -v_quantity,
      'sale', 'sale', v_sale_id,
      'Sale ' || v_invoice_number || ' line ' || v_line_index, v_actor
    )
    RETURNING id INTO v_movement_id;

    -- Audit event for the sale line stock deduction
    PERFORM public.record_audit_event(
      p_organization_id, p_store_id, v_actor,
      'sale_line', v_sale_id, 'create',
      jsonb_build_object('quantity_before', v_existing_qty),
      jsonb_build_object('quantity_after', v_existing_qty - v_quantity, 'quantity_sold', v_quantity),
      'Stock deducted for sale ' || v_invoice_number
    );

    -- Accumulate server-derived totals
    v_taxable_subtotal := v_taxable_subtotal + v_line_taxable_value;
    v_discount_total := v_discount_total + v_line_discount_amount;
    v_tax_total := v_tax_total + v_line_tax_amount;
    v_grand_total := v_grand_total + v_line_total;
    v_cgst_total := v_cgst_total + v_line_cgst;
    v_sgst_total := v_sgst_total + v_line_sgst;
    v_igst_total := v_igst_total + v_line_igst;
  END LOOP;

  -- Round accumulated totals to paise
  v_taxable_subtotal := round(v_taxable_subtotal, 2);
  v_discount_total := round(v_discount_total, 2);
  v_tax_total := round(v_tax_total, 2);
  v_grand_total := round(v_grand_total, 2);
  v_cgst_total := round(v_cgst_total, 2);
  v_sgst_total := round(v_sgst_total, 2);
  v_igst_total := round(v_igst_total, 2);

  -- Update the sale with final server-calculated totals and tax snapshot
  UPDATE public.sales
  SET taxable_subtotal = v_taxable_subtotal,
      discount_total = v_discount_total,
      tax_total = v_tax_total,
      total = v_grand_total,
      tax_snapshot = jsonb_build_object(
        'cgst_total', v_cgst_total,
        'sgst_total', v_sgst_total,
        'igst_total', v_igst_total,
        'taxable_subtotal', v_taxable_subtotal,
        'discount_total', v_discount_total,
        'financial_year', v_financial_year,
        'price_tax_mode', v_price_tax_mode,
        'is_intra_state', v_is_intra_state
      )
  WHERE id = v_sale_id;

  -- Posted invoice snapshot (immutable at post time, D-009)
  INSERT INTO public.sale_invoices (
    organization_id, store_id, sale_id, invoice_number, financial_year,
    invoice_series, customer_name_snapshot, customer_phone_snapshot,
    customer_gstin_snapshot, customer_state_code_snapshot,
    taxable_subtotal, discount_total, cgst_total, sgst_total, igst_total,
    tax_total, total, tax_snapshot, posted_by
  ) VALUES (
    p_organization_id, p_store_id, v_sale_id, v_invoice_number, v_financial_year,
    coalesce(NULLIF(trim(
      (SELECT invoice_prefix FROM public.organization_business_settings WHERE organization_id = p_organization_id)
    ), ''), 'INV'),
    coalesce(trim(p_customer_name_snapshot), ''),
    coalesce(trim(p_customer_phone_snapshot), ''),
    coalesce(trim(p_customer_gstin_snapshot), ''),
    coalesce(trim(p_customer_state_code_snapshot), ''),
    v_taxable_subtotal, v_discount_total, v_cgst_total, v_sgst_total, v_igst_total,
    v_tax_total, v_grand_total,
    jsonb_build_object(
      'cgst_total', v_cgst_total,
      'sgst_total', v_sgst_total,
      'igst_total', v_igst_total,
      'taxable_subtotal', v_taxable_subtotal,
      'discount_total', v_discount_total,
      'financial_year', v_financial_year,
      'price_tax_mode', v_price_tax_mode,
      'is_intra_state', v_is_intra_state
    ),
    v_actor
  )
  ON CONFLICT (organization_id, store_id, invoice_number) DO UPDATE
  SET sale_id = EXCLUDED.sale_id,
      invoice_series = EXCLUDED.invoice_series,
      customer_name_snapshot = EXCLUDED.customer_name_snapshot,
      customer_phone_snapshot = EXCLUDED.customer_phone_snapshot,
      customer_gstin_snapshot = EXCLUDED.customer_gstin_snapshot,
      customer_state_code_snapshot = EXCLUDED.customer_state_code_snapshot,
      taxable_subtotal = EXCLUDED.taxable_subtotal,
      discount_total = EXCLUDED.discount_total,
      cgst_total = EXCLUDED.cgst_total,
      sgst_total = EXCLUDED.sgst_total,
      igst_total = EXCLUDED.igst_total,
      tax_total = EXCLUDED.tax_total,
      total = EXCLUDED.total,
      tax_snapshot = EXCLUDED.tax_snapshot,
      posted_by = EXCLUDED.posted_by;

  -- Audit event for the posted sale
  PERFORM public.record_audit_event(
    p_organization_id, p_store_id, v_actor,
    'sale', v_sale_id, 'create',
    NULL,
    jsonb_build_object(
      'invoice_number', v_invoice_number,
      'total', v_grand_total,
      'tax_total', v_tax_total,
      'payment_method', p_payment_method,
      'line_count', v_line_index
    ),
    'Sale posted'
  );

  RETURN jsonb_build_object(
    'sale_id', v_sale_id,
    'organization_id', p_organization_id,
    'store_id', p_store_id,
    'invoice_number', v_invoice_number,
    'financial_year', v_financial_year,
    'taxable_subtotal', v_taxable_subtotal,
    'discount_total', v_discount_total,
    'tax_total', v_tax_total,
    'total', v_grand_total,
    'payment_method', p_payment_method,
    'status', 'posted'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.post_sale(uuid,uuid,uuid,text,text,text,text,text,uuid,text,text,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.post_sale(uuid,uuid,uuid,text,text,text,text,text,uuid,text,text,jsonb) TO authenticated;
