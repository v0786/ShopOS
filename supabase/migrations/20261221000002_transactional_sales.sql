-- Phase 4 shared sales transaction RPC.
-- Sale header, line snapshots, stock decrements, movements and payments commit
-- atomically. Browser clients cannot write directly to these ledger tables.

CREATE OR REPLACE FUNCTION public.post_sale(
  p_organization_id uuid,
  p_store_id uuid,
  p_customer_id uuid,
  p_invoice_number text,
  p_idempotency_key uuid,
  p_taxable_subtotal numeric,
  p_discount_total numeric,
  p_tax_total numeric,
  p_total numeric,
  p_tax_snapshot jsonb,
  p_customer_snapshot jsonb,
  p_lines jsonb,
  p_payments jsonb
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_sale_id uuid;
  v_existing_hash text;
  v_hash text;
  v_line jsonb;
  v_payment jsonb;
  v_product public.products%ROWTYPE;
  v_customer public.customers%ROWTYPE;
  v_quantity numeric(14,3);
  v_current numeric(14,3);
  v_line_taxable numeric(14,2) := 0;
  v_line_tax numeric(14,2) := 0;
  v_payment_total numeric(14,2) := 0;
  v_payment_method text := 'other';
  v_payment_count integer := 0;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000'; END IF;
  IF NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'You do not have access to this branch' USING ERRCODE = '42501';
  END IF;
  IF p_invoice_number IS NULL OR trim(p_invoice_number) = ''
    OR p_idempotency_key IS NULL
    OR p_taxable_subtotal < 0 OR p_discount_total < 0
    OR p_tax_total < 0 OR p_total < 0
    OR jsonb_typeof(p_tax_snapshot) <> 'object'
    OR jsonb_typeof(p_customer_snapshot) <> 'object'
    OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) = 0
    OR jsonb_typeof(p_payments) <> 'array' THEN
    RAISE EXCEPTION 'Sale header, totals, snapshots, lines and payments are invalid' USING ERRCODE = '22023';
  END IF;
  IF round(p_taxable_subtotal - p_discount_total + p_tax_total, 2) <> round(p_total, 2) THEN
    RAISE EXCEPTION 'Sale total does not match subtotal, discount and tax' USING ERRCODE = '22023';
  END IF;

  v_hash := md5(jsonb_build_object(
    'customer_id', p_customer_id, 'invoice_number', trim(p_invoice_number),
    'taxable_subtotal', p_taxable_subtotal, 'discount_total', p_discount_total,
    'tax_total', p_tax_total, 'total', p_total, 'tax_snapshot', p_tax_snapshot,
    'customer_snapshot', p_customer_snapshot, 'lines', p_lines, 'payments', p_payments
  )::text);
  SELECT id, request_hash INTO v_sale_id, v_existing_hash
  FROM public.sales
  WHERE organization_id = p_organization_id AND store_id = p_store_id
    AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existing_hash <> v_hash THEN
      RAISE EXCEPTION 'Idempotency key was already used for a different sale' USING ERRCODE = '23505';
    END IF;
    RETURN v_sale_id;
  END IF;

  IF p_customer_id IS NOT NULL THEN
    SELECT * INTO v_customer FROM public.customers
    WHERE id = p_customer_id AND organization_id = p_organization_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Customer does not belong to this business' USING ERRCODE = '23503'; END IF;
  END IF;

  FOR v_line IN SELECT value FROM jsonb_array_elements(p_lines)
  LOOP
    SELECT * INTO v_product FROM public.products
    WHERE id = (v_line->>'product_id')::uuid
      AND organization_id = p_organization_id AND is_active = true
    FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Sale contains an unknown or inactive product' USING ERRCODE = '23503'; END IF;

    v_quantity := (v_line->>'quantity')::numeric;
    IF v_quantity <= 0 OR round(v_quantity, v_product.quantity_decimal_places) <> v_quantity THEN
      RAISE EXCEPTION 'Sale quantity is invalid for product %', v_product.name USING ERRCODE = '22023';
    END IF;
    v_line_taxable := v_line_taxable + (v_line->>'taxable_value')::numeric;
    v_line_tax := v_line_tax + (v_line->>'tax_amount')::numeric;

    SELECT quantity_on_hand INTO v_current FROM public.store_inventory
    WHERE organization_id = p_organization_id AND store_id = p_store_id
      AND product_id = v_product.id FOR UPDATE;
    IF NOT FOUND OR v_current < v_quantity THEN
      RAISE EXCEPTION 'Insufficient stock for product %', v_product.name USING ERRCODE = '23514';
    END IF;
  END LOOP;

  IF round(v_line_taxable, 2) <> round(p_taxable_subtotal, 2)
    OR round(v_line_tax, 2) <> round(p_tax_total, 2) THEN
    RAISE EXCEPTION 'Sale line tax totals do not match the sale header' USING ERRCODE = '22023';
  END IF;

  FOR v_payment IN SELECT value FROM jsonb_array_elements(p_payments)
  LOOP
    IF (v_payment->>'method') NOT IN ('cash', 'upi', 'card', 'bank_transfer', 'finance', 'other')
      OR (v_payment->>'amount')::numeric <= 0 THEN
      RAISE EXCEPTION 'Payment method or amount is invalid' USING ERRCODE = '22023';
    END IF;
    v_payment_total := v_payment_total + (v_payment->>'amount')::numeric;
    v_payment_count := v_payment_count + 1;
    v_payment_method := v_payment->>'method';
  END LOOP;
  IF v_payment_total > p_total THEN
    RAISE EXCEPTION 'Recorded payments cannot exceed the sale total' USING ERRCODE = '22023';
  END IF;
  IF v_payment_count > 1 THEN v_payment_method := 'other'; END IF;

  INSERT INTO public.sales (
    organization_id, store_id, customer_id, invoice_number, idempotency_key,
    request_hash, customer_name_snapshot, customer_phone_snapshot,
    customer_address_snapshot, customer_state_code_snapshot, customer_gstin_snapshot,
    taxable_subtotal, discount_total, tax_total, total, tax_snapshot,
    payment_method, payment_status, posted_by
  ) VALUES (
    p_organization_id, p_store_id, p_customer_id, trim(p_invoice_number), p_idempotency_key,
    v_hash,
    CASE WHEN p_customer_id IS NOT NULL THEN v_customer.name ELSE coalesce(p_customer_snapshot->>'name', 'Walk-in customer') END,
    CASE WHEN p_customer_id IS NOT NULL THEN v_customer.phone ELSE coalesce(p_customer_snapshot->>'phone', '') END,
    CASE WHEN p_customer_id IS NOT NULL THEN v_customer.address ELSE coalesce(p_customer_snapshot->>'address', '') END,
    CASE WHEN p_customer_id IS NOT NULL THEN v_customer.state_code ELSE coalesce(p_customer_snapshot->>'state_code', '') END,
    CASE WHEN p_customer_id IS NOT NULL THEN v_customer.gstin ELSE coalesce(p_customer_snapshot->>'gstin', '') END,
    p_taxable_subtotal, p_discount_total, p_tax_total, p_total, p_tax_snapshot,
    v_payment_method, 'recorded_unverified', auth.uid()
  ) RETURNING id INTO v_sale_id;

  FOR v_line IN SELECT value FROM jsonb_array_elements(p_lines)
  LOOP
    SELECT * INTO v_product FROM public.products
    WHERE id = (v_line->>'product_id')::uuid AND organization_id = p_organization_id;
    v_quantity := (v_line->>'quantity')::numeric;

    INSERT INTO public.sale_lines (
      organization_id, store_id, sale_id, product_id, product_name_snapshot,
      variant_snapshot, hsn_snapshot, quantity, unit_price, taxable_value,
      tax_amount, tax_rate, tax_category
    ) VALUES (
      p_organization_id, p_store_id, v_sale_id, v_product.id, v_product.name,
      v_product.variant, v_product.hsn, v_quantity,
      (v_line->>'unit_price')::numeric, (v_line->>'taxable_value')::numeric,
      (v_line->>'tax_amount')::numeric, (v_line->>'tax_rate')::numeric,
      v_line->>'tax_category'
    );

    UPDATE public.store_inventory
    SET quantity_on_hand = quantity_on_hand - v_quantity, updated_at = now()
    WHERE organization_id = p_organization_id AND store_id = p_store_id
      AND product_id = v_product.id;

    INSERT INTO public.stock_movements (
      organization_id, store_id, product_id, quantity_delta,
      movement_type, source_type, source_id, reason, actor_id
    ) VALUES (
      p_organization_id, p_store_id, v_product.id, -v_quantity,
      'sale', 'sale', v_sale_id, 'Invoice ' || trim(p_invoice_number), auth.uid()
    );
  END LOOP;

  FOR v_payment IN SELECT value FROM jsonb_array_elements(p_payments)
  LOOP
    INSERT INTO public.sale_payments (
      organization_id, store_id, sale_id, payment_method, amount,
      status, external_reference, recorded_by
    ) VALUES (
      p_organization_id, p_store_id, v_sale_id, v_payment->>'method',
      (v_payment->>'amount')::numeric, 'recorded_unverified',
      nullif(v_payment->>'reference', ''), auth.uid()
    );
  END LOOP;

  RETURN v_sale_id;
END;
$$;

REVOKE ALL ON FUNCTION public.post_sale(uuid,uuid,uuid,text,uuid,numeric,numeric,numeric,numeric,jsonb,jsonb,jsonb,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.post_sale(uuid,uuid,uuid,text,uuid,numeric,numeric,numeric,numeric,jsonb,jsonb,jsonb,jsonb) TO authenticated;
