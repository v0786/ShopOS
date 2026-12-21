-- Phase 2 Shared Business Engine: supplier purchase returns and opening balances.
-- Extends the append-only supplier ledger with return and opening-balance entry types.

-- Extend supplier ledger entry types to include returns and opening balances.
ALTER TABLE public.supplier_ledger_entries
  DROP CONSTRAINT IF EXISTS supplier_ledger_entries_entry_type_check;

ALTER TABLE public.supplier_ledger_entries
  ADD CONSTRAINT supplier_ledger_entries_entry_type_check
  CHECK (entry_type IN ('purchase','payment','adjustment','return','opening_balance'));

-- Supplier purchase returns: records goods returned to suppliers, reducing payable balance.
CREATE TABLE IF NOT EXISTS public.supplier_purchase_returns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  supplier_id uuid NOT NULL,
  supplier_name_snapshot text NOT NULL,
  return_number text NOT NULL,
  status text NOT NULL DEFAULT 'posted' CHECK (status IN ('posted','cancelled')),
  total_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  reason text NOT NULL DEFAULT '',
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, id),
  UNIQUE (organization_id, store_id, return_number),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, supplier_id) REFERENCES public.suppliers(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX supplier_purchase_returns_store_date_idx
  ON public.supplier_purchase_returns(organization_id, store_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.supplier_purchase_return_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  purchase_return_id uuid NOT NULL,
  product_id uuid NOT NULL,
  product_name_snapshot text NOT NULL,
  quantity numeric(14,3) NOT NULL CHECK (quantity > 0),
  unit_cost numeric(14,4) NOT NULL CHECK (unit_cost >= 0),
  line_amount numeric(14,2) NOT NULL CHECK (line_amount >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, id),
  UNIQUE (purchase_return_id, product_id),
  FOREIGN KEY (organization_id, store_id, purchase_return_id)
    REFERENCES public.supplier_purchase_returns(organization_id, store_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, product_id) REFERENCES public.products(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX supplier_purchase_return_lines_return_idx
  ON public.supplier_purchase_return_lines(organization_id, store_id, purchase_return_id);

ALTER TABLE public.supplier_purchase_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_purchase_return_lines ENABLE ROW LEVEL SECURITY;

CREATE POLICY supplier_purchase_returns_branch_read ON public.supplier_purchase_returns
  FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) AND public.has_store_access(organization_id, store_id));

CREATE POLICY supplier_purchase_return_lines_branch_read ON public.supplier_purchase_return_lines
  FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) AND public.has_store_access(organization_id, store_id));

REVOKE ALL ON TABLE public.supplier_purchase_returns, public.supplier_purchase_return_lines FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.supplier_purchase_returns, public.supplier_purchase_return_lines TO authenticated;

-- Record a supplier purchase return: creates the return record and a negative
-- (credit) entry in the supplier ledger, reducing the outstanding payable balance.
CREATE OR REPLACE FUNCTION public.record_supplier_purchase_return(
  p_organization_id uuid,
  p_store_id uuid,
  p_supplier_id uuid,
  p_return_number text,
  p_reason text,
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
  v_existing public.supplier_purchase_returns%ROWTYPE;
  v_return_id uuid;
  v_supplier public.suppliers%ROWTYPE;
  v_line jsonb;
  v_product_id uuid;
  v_quantity numeric(14,3);
  v_unit_cost numeric(14,4);
  v_line_amount numeric(14,2) := 0;
  v_total_amount numeric(14,2) := 0;
  v_hash text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner','admin']) THEN
    RAISE EXCEPTION 'Only active organization owners or admins can record supplier returns' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_store_access(p_organization_id, p_store_id)
     OR NOT EXISTS(SELECT 1 FROM public.stores WHERE organization_id=p_organization_id AND id=p_store_id AND is_active=true) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF p_return_number IS NULL OR length(trim(p_return_number)) = 0 THEN
    RAISE EXCEPTION 'Return number is required' USING ERRCODE = '22023';
  END IF;
  IF p_reason IS NULL OR length(trim(p_reason)) < 3 THEN
    RAISE EXCEPTION 'Return reason of at least 3 characters is required' USING ERRCODE = '22023';
  END IF;
  IF p_idempotency_key IS NULL OR nullif(trim(p_request_hash), '') IS NULL THEN
    RAISE EXCEPTION 'Idempotency key and request hash are required' USING ERRCODE = '22023';
  END IF;
  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) = 0 THEN
    RAISE EXCEPTION 'Return lines must be a non-empty array' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_supplier
  FROM public.suppliers
  WHERE organization_id = p_organization_id AND id = p_supplier_id AND is_active = true
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active supplier not found in organization' USING ERRCODE = '22023';
  END IF;

  v_hash := md5(jsonb_build_object('supplier',p_supplier_id,'return_number',trim(p_return_number),'lines',p_lines,'reason',trim(p_reason))::text);

  PERFORM pg_advisory_xact_lock(hashtextextended(
    p_organization_id::text||':'||p_store_id::text||':'||p_idempotency_key::text,0
  ));

  SELECT * INTO v_existing
  FROM public.supplier_purchase_returns
  WHERE organization_id=p_organization_id AND store_id=p_store_id AND idempotency_key=p_idempotency_key;
  IF FOUND THEN
    IF v_existing.request_hash IS DISTINCT FROM trim(p_request_hash)
       OR v_existing.supplier_id<>p_supplier_id OR v_existing.return_number<>trim(p_return_number) THEN
      RAISE EXCEPTION 'Supplier return idempotency key reused with a different payload' USING ERRCODE='23505';
    END IF;
    RETURN jsonb_build_object('return_id',v_existing.id,'return_number',v_existing.return_number,'total_amount',v_existing.total_amount,'duplicate',true);
  END IF;

  -- Validate lines and compute total.
  FOR v_line IN SELECT elem FROM jsonb_array_elements(p_lines) AS elem LOOP
    v_product_id := (v_line->>'product_id')::uuid;
    v_quantity := (v_line->>'quantity')::numeric(14,3);
    v_unit_cost := (v_line->>'unit_cost')::numeric(14,4);

    IF v_product_id IS NULL OR v_quantity IS NULL OR v_quantity <= 0
       OR v_unit_cost IS NULL OR v_unit_cost < 0 THEN
      RAISE EXCEPTION 'Each return line requires valid product_id, quantity > 0, and unit_cost >= 0' USING ERRCODE = '22023';
    END IF;

    v_line_amount := round(v_quantity * v_unit_cost::numeric(14,2), 2);
    v_total_amount := v_total_amount + v_line_amount;
  END LOOP;

  INSERT INTO public.supplier_purchase_returns (
    organization_id, store_id, supplier_id, supplier_name_snapshot, return_number,
    status, total_amount, reason, created_by
  ) VALUES (
    p_organization_id, p_store_id, p_supplier_id, v_supplier.name, trim(p_return_number),
    'posted', v_total_amount, trim(p_reason), auth.uid()
  ) RETURNING id INTO v_return_id;

  FOR v_line IN SELECT elem FROM jsonb_array_elements(p_lines) AS elem LOOP
    v_product_id := (v_line->>'product_id')::uuid;
    v_quantity := (v_line->>'quantity')::numeric(14,3);
    v_unit_cost := (v_line->>'unit_cost')::numeric(14,4);
    v_line_amount := round(v_quantity * v_unit_cost::numeric(14,2), 2);

    INSERT INTO public.supplier_purchase_return_lines (
      organization_id, store_id, purchase_return_id, product_id,
      product_name_snapshot, quantity, unit_cost, line_amount
    ) VALUES (
      p_organization_id, p_store_id, v_return_id, v_product_id,
      (SELECT name FROM public.products WHERE organization_id=p_organization_id AND id=v_product_id),
      v_quantity, v_unit_cost, v_line_amount
    );
  END LOOP;

  -- Record a credit (negative) entry in the supplier ledger to reduce payable balance.
  INSERT INTO public.supplier_ledger_entries (
    organization_id, store_id, supplier_id, entry_type, source_type, source_id,
    amount, reference, idempotency_key, request_hash, created_by
  ) VALUES (
    p_organization_id, p_store_id, p_supplier_id, 'return',
    'supplier_purchase_return', v_return_id, -v_total_amount,
    'Return '||trim(p_return_number), p_idempotency_key, trim(p_request_hash), auth.uid()
  );

  RETURN jsonb_build_object(
    'return_id', v_return_id,
    'return_number', trim(p_return_number),
    'total_amount', v_total_amount,
    'duplicate', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_supplier_purchase_return(uuid,uuid,uuid,text,text,uuid,text,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_supplier_purchase_return(uuid,uuid,uuid,text,text,uuid,text,jsonb) TO authenticated;

-- Record a supplier opening balance: establishes the initial payable balance
-- for a supplier without referencing a specific purchase receipt.
CREATE OR REPLACE FUNCTION public.record_supplier_opening_balance(
  p_organization_id uuid,
  p_store_id uuid,
  p_supplier_id uuid,
  p_amount numeric,
  p_reference text,
  p_idempotency_key uuid,
  p_request_hash text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_hash text;
  v_existing public.supplier_ledger_entries%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner','admin']) THEN
    RAISE EXCEPTION 'Only active organization owners or admins can record opening balances' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_store_access(p_organization_id, p_store_id)
     OR NOT EXISTS(SELECT 1 FROM public.stores WHERE organization_id=p_organization_id AND id=p_store_id AND is_active=true) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF p_supplier_id IS NULL OR p_amount IS NULL OR p_amount = 0
     OR p_idempotency_key IS NULL OR nullif(trim(p_request_hash), '') IS NULL THEN
    RAISE EXCEPTION 'Supplier, amount, idempotency key and request hash are required' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_existing
  FROM public.suppliers
  WHERE organization_id = p_organization_id AND id = p_supplier_id AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active supplier not found in organization' USING ERRCODE = '22023';
  END IF;

  v_hash := md5(jsonb_build_object('supplier',p_supplier_id,'amount',p_amount,'reference',coalesce(p_reference,''))::text);

  PERFORM pg_advisory_xact_lock(hashtextextended(
    p_organization_id::text||':'||p_store_id::text||':'||p_idempotency_key::text,0
  ));

  SELECT * INTO v_existing
  FROM public.supplier_ledger_entries
  WHERE organization_id=p_organization_id AND store_id=p_store_id AND idempotency_key=p_idempotency_key;
  IF FOUND THEN
    IF v_existing.request_hash IS DISTINCT FROM trim(p_request_hash)
       OR v_existing.supplier_id<>p_supplier_id OR v_existing.amount<>p_amount THEN
      RAISE EXCEPTION 'Supplier opening balance idempotency key reused with a different payload' USING ERRCODE='23505';
    END IF;
    RETURN v_existing.id;
  END IF;

  INSERT INTO public.supplier_ledger_entries (
    organization_id, store_id, supplier_id, entry_type, source_type, source_id,
    amount, reference, idempotency_key, request_hash, created_by
  ) VALUES (
    p_organization_id, p_store_id, p_supplier_id, 'opening_balance',
    'supplier_opening_balance', p_idempotency_key, p_amount,
    coalesce(trim(p_reference),''), p_idempotency_key, trim(p_request_hash), auth.uid()
  ) RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_supplier_opening_balance(uuid,uuid,uuid,numeric,text,uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_supplier_opening_balance(uuid,uuid,uuid,numeric,text,uuid,text) TO authenticated;

COMMENT ON TABLE public.supplier_purchase_returns IS
  'Supplier purchase returns record goods returned to suppliers and reduce outstanding payable balances.';
COMMENT ON TABLE public.supplier_purchase_return_lines IS
  'Line items for supplier purchase returns, with product, quantity, unit cost and line amount snapshots.';
NOTIFY pgrst,'reload schema';
