-- Phase 4: idempotent sale returns and auditable refund liabilities.
-- Additive only: existing sales and stock movements are preserved.
CREATE TABLE public.sale_returns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  sale_id uuid NOT NULL,
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  reason text NOT NULL CHECK (char_length(trim(reason)) > 0),
  returned_units integer NOT NULL DEFAULT 0 CHECK (returned_units >= 0),
  refund_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (refund_amount >= 0),
  refund_status text NOT NULL DEFAULT 'pending' CHECK (refund_status IN ('pending','partially_paid','paid','not_required')),
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, id),
  UNIQUE (organization_id, store_id, idempotency_key),
  FOREIGN KEY (organization_id, store_id, sale_id)
    REFERENCES public.sales(organization_id, store_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX sale_returns_sale_idx
  ON public.sale_returns(organization_id, store_id, sale_id, created_at DESC);

CREATE TABLE public.sale_return_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  sale_id uuid NOT NULL,
  sale_return_id uuid NOT NULL,
  sale_line_id uuid NOT NULL REFERENCES public.sale_lines(id) ON DELETE RESTRICT,
  product_id uuid NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  refund_amount numeric(14,2) NOT NULL CHECK (refund_amount >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, id),
  UNIQUE (organization_id, store_id, sale_return_id, sale_line_id),
  FOREIGN KEY (organization_id, store_id, sale_id)
    REFERENCES public.sales(organization_id, store_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, store_id, sale_return_id)
    REFERENCES public.sale_returns(organization_id, store_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, product_id)
    REFERENCES public.products(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX sale_return_lines_sale_line_idx
  ON public.sale_return_lines(organization_id, store_id, sale_line_id);

CREATE TABLE public.sale_refund_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  sale_return_id uuid NOT NULL,
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  payment_method text NOT NULL CHECK (payment_method IN ('cash','upi','card','bank_transfer','finance','other')),
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  external_reference text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','voided')),
  created_by uuid NOT NULL REFERENCES auth.users(id),
  confirmed_by uuid REFERENCES auth.users(id),
  confirmed_at timestamptz,
  voided_by uuid REFERENCES auth.users(id),
  voided_at timestamptz,
  void_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, id),
  UNIQUE (organization_id, store_id, idempotency_key),
  FOREIGN KEY (organization_id, store_id, sale_return_id)
    REFERENCES public.sale_returns(organization_id, store_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  CHECK (
    (status = 'pending' AND confirmed_by IS NULL AND confirmed_at IS NULL AND voided_by IS NULL AND voided_at IS NULL AND void_reason IS NULL)
    OR (status = 'confirmed' AND confirmed_by IS NOT NULL AND confirmed_at IS NOT NULL AND voided_by IS NULL AND voided_at IS NULL AND void_reason IS NULL)
    OR (status = 'voided' AND confirmed_by IS NULL AND confirmed_at IS NULL AND voided_by IS NOT NULL AND voided_at IS NOT NULL AND char_length(trim(void_reason)) > 0)
  )
);
CREATE INDEX sale_refund_payments_return_idx
  ON public.sale_refund_payments(organization_id, store_id, sale_return_id, created_at);

ALTER TABLE public.sale_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_return_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_refund_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY sale_returns_branch_read ON public.sale_returns
  FOR SELECT TO authenticated
  USING (
    public.has_store_access(organization_id, store_id)
    AND public.has_workspace_entitlement(organization_id, 'sales')
  );
CREATE POLICY sale_return_lines_branch_read ON public.sale_return_lines
  FOR SELECT TO authenticated
  USING (
    public.has_store_access(organization_id, store_id)
    AND public.has_workspace_entitlement(organization_id, 'sales')
  );
CREATE POLICY sale_refund_payments_branch_read ON public.sale_refund_payments
  FOR SELECT TO authenticated
  USING (
    public.has_store_access(organization_id, store_id)
    AND public.has_workspace_entitlement(organization_id, 'sales')
  );

REVOKE ALL ON TABLE public.sale_returns, public.sale_return_lines, public.sale_refund_payments FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.sale_returns, public.sale_return_lines, public.sale_refund_payments TO authenticated;

-- New clients must use create_sale_return_v2. Keep the old signature fail-closed
-- so an old client cannot continue writing returns without a return record/idempotency.
CREATE OR REPLACE FUNCTION public.create_sale_return(
  p_organization_id uuid,
  p_store_id uuid,
  p_sale_id uuid,
  p_reason text,
  p_lines jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'Sale return workflow has been upgraded. Please refresh the ShopOS application.'
    USING ERRCODE = '0A000';
END;
$$;
REVOKE ALL ON FUNCTION public.create_sale_return(uuid,uuid,uuid,text,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_sale_return(uuid,uuid,uuid,text,jsonb) TO authenticated;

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
      UPDATE public.inventory_units
      SET status = 'returned'
      WHERE organization_id = p_organization_id
        AND store_id = p_store_id
        AND product_id = v_product_id
        AND id = ANY(v_unit_ids)
        AND status = 'sold';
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

CREATE OR REPLACE FUNCTION public.record_sale_refund_payment(
  p_organization_id uuid,
  p_store_id uuid,
  p_sale_return_id uuid,
  p_idempotency_key uuid,
  p_payment_method text,
  p_amount numeric,
  p_external_reference text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_return public.sale_returns;
  v_existing public.sale_refund_payments;
  v_payment_id uuid;
  v_hash text;
  v_allocated numeric(14,2);
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner','admin']) THEN
    RAISE EXCEPTION 'Only active organization owners or admins can record refund payments' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF p_idempotency_key IS NULL OR p_amount IS NULL OR p_amount <= 0 OR p_amount <> round(p_amount, 2)
     OR p_payment_method IS NULL OR p_payment_method NOT IN ('cash','upi','card','bank_transfer','finance','other') THEN
    RAISE EXCEPTION 'Valid refund idempotency key, payment method, and amount are required' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_return
  FROM public.sale_returns
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND id = p_sale_return_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sale return not found' USING ERRCODE = 'P0002';
  END IF;

  v_hash := encode(sha256(convert_to(jsonb_build_object(
    'return_id', p_sale_return_id, 'method', p_payment_method,
    'amount', p_amount, 'external_reference', coalesce(trim(p_external_reference),'')
  )::text, 'UTF8')), 'hex');
  SELECT * INTO v_existing
  FROM public.sale_refund_payments
  WHERE organization_id = p_organization_id AND store_id = p_store_id
    AND idempotency_key = p_idempotency_key
  FOR UPDATE;
  IF FOUND THEN
    IF v_existing.request_hash <> v_hash THEN
      RAISE EXCEPTION 'Refund payment idempotency key reused with a different payload' USING ERRCODE = '23505';
    END IF;
    RETURN jsonb_build_object('payment_id', v_existing.id, 'status', v_existing.status, 'duplicate', true);
  END IF;

  SELECT coalesce(sum(amount), 0) INTO v_allocated
  FROM public.sale_refund_payments
  WHERE organization_id = p_organization_id AND store_id = p_store_id
    AND sale_return_id = p_sale_return_id AND status IN ('pending','confirmed');
  IF v_allocated + p_amount > v_return.refund_amount THEN
    RAISE EXCEPTION 'Refund payment exceeds the outstanding return liability' USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.sale_refund_payments (
    organization_id, store_id, sale_return_id, idempotency_key, request_hash,
    payment_method, amount, external_reference, created_by
  ) VALUES (
    p_organization_id, p_store_id, p_sale_return_id, p_idempotency_key, v_hash,
    p_payment_method, p_amount, coalesce(trim(p_external_reference),''), auth.uid()
  ) RETURNING id INTO v_payment_id;

  RETURN jsonb_build_object('payment_id', v_payment_id, 'status', 'pending', 'duplicate', false);
END;
$$;

REVOKE ALL ON FUNCTION public.record_sale_refund_payment(uuid,uuid,uuid,uuid,text,numeric,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_sale_refund_payment(uuid,uuid,uuid,uuid,text,numeric,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.void_sale_refund_payment(
  p_organization_id uuid,
  p_store_id uuid,
  p_payment_id uuid,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $
DECLARE
  v_payment public.sale_refund_payments;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner','admin']) THEN
    RAISE EXCEPTION 'Only active organization owners or admins can void refund payments' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF p_reason IS NULL OR char_length(trim(p_reason)) = 0 THEN
    RAISE EXCEPTION 'A reason is required to void a pending refund payment' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_payment
  FROM public.sale_refund_payments
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND id = p_payment_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Refund payment not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_payment.status = 'voided' THEN
    RETURN jsonb_build_object('payment_id', v_payment.id, 'status', 'voided', 'duplicate', true);
  END IF;
  IF v_payment.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending refund payments can be voided' USING ERRCODE = '23514';
  END IF;

  UPDATE public.sale_refund_payments
  SET status = 'voided', voided_by = auth.uid(), voided_at = now(), void_reason = trim(p_reason)
  WHERE id = v_payment.id;

  RETURN jsonb_build_object('payment_id', v_payment.id, 'status', 'voided', 'duplicate', false);
END;
$;

REVOKE ALL ON FUNCTION public.void_sale_refund_payment(uuid,uuid,uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.void_sale_refund_payment(uuid,uuid,uuid,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.confirm_sale_refund_payment(
  p_organization_id uuid,
  p_store_id uuid,
  p_payment_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payment public.sale_refund_payments;
  v_return public.sale_returns;
  v_return_paid numeric(14,2);
  v_sale_paid numeric(14,2);
  v_sale_total numeric(14,2);
  v_sale_id uuid;
  v_return_status text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner','admin']) THEN
    RAISE EXCEPTION 'Only active organization owners or admins can confirm refund payments' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_payment
  FROM public.sale_refund_payments
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND id = p_payment_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Refund payment not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_payment.status = 'confirmed' THEN
    RETURN jsonb_build_object('payment_id', v_payment.id, 'status', 'confirmed', 'duplicate', true);
  END IF;
  IF v_payment.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending refund payments can be confirmed' USING ERRCODE = '23514';
  END IF;

  SELECT * INTO v_return
  FROM public.sale_returns
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND id = v_payment.sale_return_id
  FOR UPDATE;

  UPDATE public.sale_refund_payments
  SET status = 'confirmed', confirmed_by = auth.uid(), confirmed_at = now()
  WHERE id = v_payment.id;

  SELECT coalesce(sum(amount), 0) INTO v_return_paid
  FROM public.sale_refund_payments
  WHERE organization_id = p_organization_id AND store_id = p_store_id
    AND sale_return_id = v_return.id AND status = 'confirmed';

  v_return_status := CASE
    WHEN v_return_paid >= v_return.refund_amount THEN 'paid'
    WHEN v_return_paid > 0 THEN 'partially_paid'
    ELSE 'pending'
  END;
  UPDATE public.sale_returns SET refund_status = v_return_status WHERE id = v_return.id;

  SELECT coalesce(sum(rp.amount), 0), s.total, s.id
  INTO v_sale_paid, v_sale_total, v_sale_id
  FROM public.sales s
  LEFT JOIN public.sale_returns sr
    ON sr.organization_id = s.organization_id AND sr.store_id = s.store_id AND sr.sale_id = s.id
  LEFT JOIN public.sale_refund_payments rp
    ON rp.organization_id = sr.organization_id AND rp.store_id = sr.store_id
   AND rp.sale_return_id = sr.id AND rp.status = 'confirmed'
  WHERE s.organization_id = p_organization_id AND s.store_id = p_store_id AND s.id = v_return.sale_id
  GROUP BY s.total, s.id;

  UPDATE public.sales
  SET payment_status = CASE
    WHEN v_sale_paid >= v_sale_total THEN 'refunded'
    WHEN v_sale_paid > 0 THEN 'partially_refunded'
    ELSE payment_status
  END
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND id = v_sale_id;

  RETURN jsonb_build_object(
    'payment_id', v_payment.id,
    'status', 'confirmed',
    'return_id', v_return.id,
    'return_refund_status', v_return_status,
    'confirmed_return_amount', v_return_paid,
    'duplicate', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_sale_refund_payment(uuid,uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_sale_refund_payment(uuid,uuid,uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
