-- E05A. Keep the published ledger and its cost_basis as the sole branch WAC.
-- 20261224 already widened quantities. Increase cost scale without reducing the
-- existing 12-digit integer capacity and expose the read alias used by E06/E14.
ALTER TABLE public.stock_receipt_lines ALTER COLUMN unit_cost TYPE numeric(16,4);
ALTER TABLE public.store_inventory
  ADD COLUMN average_cost numeric(14,4) GENERATED ALWAYS AS (cost_basis) STORED,
  ADD COLUMN average_cost_source text NOT NULL DEFAULT 'unset'
    CHECK (average_cost_source IN ('unset', 'receipt_weighted_average', 'opening_estimate'));

ALTER TABLE public.stock_movements DROP CONSTRAINT stock_movements_movement_type_check;
ALTER TABLE public.stock_movements
  ADD CONSTRAINT stock_movements_movement_type_check
  CHECK (movement_type IN ('receipt', 'sale', 'adjustment', 'transfer_in', 'transfer_out', 'return', 'reversal', 'write_off'));

-- The old member-wide policy OR-ed with the assigned-branch policy. Keep only
-- explicit branch access and the pre-existing platform read contract.
DROP POLICY IF EXISTS stock_movements_select_member ON public.stock_movements;
DROP POLICY IF EXISTS assigned_users_read_stock_movements ON public.stock_movements;
CREATE POLICY stock_movements_select_authorized
  ON public.stock_movements FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());
REVOKE ALL ON TABLE public.stock_movements FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.stock_movements TO authenticated;

-- Branch-scoped helpers are private to the definer RPCs.
CREATE FUNCTION public.inventory_manager(p_organization_id uuid, p_store_id uuid)
RETURNS uuid LANGUAGE plpgsql STABLE SET search_path = ''
AS $$
BEGIN
  IF p_store_id IS NULL THEN
    RAISE EXCEPTION 'Active store access required' USING ERRCODE = '42501';
  END IF;
  RETURN public.require_workspace_access(p_organization_id, p_store_id, 'inventory', ARRAY['owner','admin']);
END;
$$;

-- Validate before casting to a fixed scale. Casting first silently rounds input.
CREATE FUNCTION public.stock_amount(p_value numeric)
RETURNS numeric LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
BEGIN
  IF p_value IS NULL OR p_value <= 0 OR p_value > 9999999999.9999
     OR trunc(p_value, 4) <> p_value THEN
    RAISE EXCEPTION 'Stock quantity or unit cost must be positive with at most four decimals' USING ERRCODE = '22023';
  END IF;
  RETURN p_value;
END;
$$;

-- Bind replay to the server-observed payload as well as the caller's hash.
CREATE FUNCTION public.stock_request_hash(p_key uuid, p_hash text, p_payload jsonb)
RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
BEGIN
  IF p_key IS NULL OR NULLIF(trim(p_hash), '') IS NULL THEN
    RAISE EXCEPTION 'Idempotency key and request hash are required' USING ERRCODE = '22023';
  END IF;
  RETURN encode(sha256(convert_to(jsonb_build_array(trim(p_hash), p_payload)::text, 'UTF8')), 'hex');
END;
$$;

-- Atomic insert-or-increment handles first receipts racing a transfer into a
-- previously empty branch. Both paths use the same moving-average calculation.
CREATE FUNCTION public.add_stock_at_cost(
  p_organization_id uuid, p_store_id uuid, p_product_id uuid, p_quantity numeric,
  p_unit_cost numeric, p_selling_price numeric, p_source text, p_is_purchase boolean
)
RETURNS void LANGUAGE sql SET search_path = ''
AS $$
  INSERT INTO public.store_inventory AS inv (
    organization_id, store_id, product_id, quantity_on_hand,
    selling_price, purchase_price, cost_basis, average_cost_source
  ) VALUES (
    p_organization_id, p_store_id, p_product_id, p_quantity,
    p_selling_price, round(p_unit_cost, 2), p_unit_cost, p_source
  )
  ON CONFLICT (organization_id, store_id, product_id) DO UPDATE SET
    quantity_on_hand = inv.quantity_on_hand + excluded.quantity_on_hand,
    cost_basis = round(
      (inv.quantity_on_hand * inv.cost_basis + excluded.quantity_on_hand * excluded.cost_basis)
      / (inv.quantity_on_hand + excluded.quantity_on_hand), 4
    ),
    average_cost_source = CASE
      WHEN inv.quantity_on_hand = 0 THEN excluded.average_cost_source
      WHEN inv.average_cost_source = 'unset' OR excluded.average_cost_source = 'unset' THEN 'unset'
      WHEN inv.average_cost_source = 'opening_estimate' OR excluded.average_cost_source = 'opening_estimate'
        THEN 'opening_estimate'
      ELSE 'receipt_weighted_average' END,
    purchase_price = CASE WHEN p_is_purchase THEN excluded.purchase_price ELSE inv.purchase_price END,
    updated_at = now();
$$;
REVOKE ALL ON FUNCTION public.inventory_manager(uuid,uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.stock_amount(numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.stock_request_hash(uuid,text,jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.add_stock_at_cost(uuid,uuid,uuid,numeric,numeric,numeric,text,boolean) FROM PUBLIC, anon, authenticated;

-- 1. Inventory batches / expiry (FEFO)
CREATE TABLE IF NOT EXISTS public.inventory_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  product_id uuid NOT NULL,
  receipt_line_id uuid,
  batch_number text NOT NULL CHECK (char_length(trim(batch_number)) > 0),
  expiry_date date,
  quantity_received numeric(14,4) NOT NULL CHECK (quantity_received > 0),
  quantity_remaining numeric(14,4) NOT NULL CHECK (quantity_remaining >= 0 AND quantity_remaining <= quantity_received),
  unit_cost numeric(14,4) NOT NULL CHECK (unit_cost >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, id),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, product_id) REFERENCES public.products(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, store_id, receipt_line_id) REFERENCES public.stock_receipt_lines(organization_id, store_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_inventory_batches_fefo
  ON public.inventory_batches (organization_id, store_id, product_id, expiry_date ASC NULLS LAST)
  WHERE quantity_remaining > 0;
ALTER TABLE public.inventory_batches ENABLE ROW LEVEL SECURITY;
CREATE POLICY inventory_batches_branch_read ON public.inventory_batches
  FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());
REVOKE ALL ON TABLE public.inventory_batches FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.inventory_batches TO authenticated;

CREATE TRIGGER update_inventory_batches_updated_at
  BEFORE UPDATE ON public.inventory_batches FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- The 11-argument signature has no defaults. A 9-argument call must resolve
-- unambiguously to the published RPC below, including calls from PostgREST.
CREATE FUNCTION public.post_stock_receipt(
  p_organization_id uuid, p_store_id uuid, p_supplier_name text,
  p_invoice_number text, p_invoice_date date, p_intake_method text,
  p_idempotency_key uuid, p_request_hash text, p_lines jsonb,
  p_supplier_id uuid, p_original_source_rows jsonb
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_actor uuid := public.inventory_manager(p_organization_id, p_store_id);
  v_hash text;
  v_receipt_id uuid;
  v_existing_hash text;
  v_line jsonb;
  v_product public.products%ROWTYPE;
  v_quantity numeric(14,4);
  v_unit_cost numeric(14,4);
  v_receipt_total numeric(14,2) := 0;
  v_line_id uuid;
  v_batch_number text;
  v_expiry_date date;
BEGIN
  IF NULLIF(trim(p_supplier_name), '') IS NULL OR NULLIF(trim(p_invoice_number), '') IS NULL
     OR p_invoice_date IS NULL OR NOT isfinite(p_invoice_date)
     OR p_intake_method IS NULL OR p_intake_method NOT IN ('manual', 'tally', 'scan') THEN
    RAISE EXCEPTION 'Supplier, invoice number, invoice date and valid intake method are required' USING ERRCODE = '22023';
  END IF;
  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) = 0
     OR jsonb_typeof(COALESCE(p_original_source_rows, '[]'::jsonb)) <> 'array' THEN
    RAISE EXCEPTION 'Receipt lines must be a non-empty array and source rows an array' USING ERRCODE = '22023';
  END IF;
  v_hash := public.stock_request_hash(p_idempotency_key, p_request_hash,
    jsonb_build_array(p_supplier_id, trim(p_supplier_name), trim(p_invoice_number), p_invoice_date,
                      p_intake_method, p_lines, COALESCE(p_original_source_rows, '[]'::jsonb)));

  PERFORM pg_advisory_xact_lock(hashtextextended(p_organization_id::text || ':stock:' || p_store_id::text, 0));
  SELECT id, request_hash INTO v_receipt_id, v_existing_hash
  FROM public.stock_receipts
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existing_hash <> v_hash THEN
      RAISE EXCEPTION 'Idempotency key reused with a different payload' USING ERRCODE = '23505';
    END IF;
    SELECT sum(round(quantity * unit_cost, 2)) INTO v_receipt_total FROM public.stock_receipt_lines
    WHERE organization_id = p_organization_id AND store_id = p_store_id AND receipt_id = v_receipt_id;
    RETURN jsonb_build_object('receipt_id', v_receipt_id, 'organization_id', p_organization_id,
      'store_id', p_store_id, 'idempotency_key', p_idempotency_key, 'total_cost', v_receipt_total,
      'duplicate', true, 'status', 'duplicate');
  END IF;

  IF p_supplier_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.suppliers WHERE organization_id = p_organization_id AND id = p_supplier_id AND is_active
  ) THEN
    RAISE EXCEPTION 'Supplier not found in organization' USING ERRCODE = '22023';
  END IF;
  -- The published unique index protects against duplicate supplier invoices.
  INSERT INTO public.stock_receipts (
    organization_id, store_id, supplier_id, supplier_name, invoice_number,
    invoice_date, intake_method, idempotency_key, request_hash,
    original_source_rows, posted_by
  ) VALUES (
    p_organization_id, p_store_id, p_supplier_id, trim(p_supplier_name), trim(p_invoice_number),
    p_invoice_date, p_intake_method, p_idempotency_key, v_hash,
    COALESCE(p_original_source_rows, '[]'::jsonb), v_actor
  ) RETURNING id INTO v_receipt_id;

  FOR v_line IN
    SELECT elem FROM jsonb_array_elements(p_lines) WITH ORDINALITY AS x(elem, idx)
    ORDER BY (elem->>'product_id')::uuid, idx
  LOOP
    v_quantity := public.stock_amount((v_line->>'quantity')::numeric);
    v_unit_cost := public.stock_amount((v_line->>'unit_cost')::numeric);
    v_batch_number := NULLIF(trim(v_line->>'batch_number'), '');
    v_expiry_date := NULLIF(trim(v_line->>'expiry_date'), '')::date;
    IF v_expiry_date IS NOT NULL AND (NOT isfinite(v_expiry_date) OR v_batch_number IS NULL) THEN
      RAISE EXCEPTION 'An expiry date requires a batch number and a valid date' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_product FROM public.products
    WHERE organization_id = p_organization_id AND id = (v_line->>'product_id')::uuid AND is_active AND NOT is_service;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Active stock product not found in organization' USING ERRCODE = '22023';
    END IF;
    IF (v_product.tracks_imei OR v_product.tracks_serial) AND v_quantity <> trunc(v_quantity) THEN
      RAISE EXCEPTION 'Serialized products require whole units' USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.stock_receipt_lines (
      organization_id, store_id, receipt_id, product_id,
      product_name_snapshot, variant_snapshot, quantity, unit_cost
    ) VALUES (
      p_organization_id, p_store_id, v_receipt_id, v_product.id,
      v_product.name, v_product.variant, v_quantity, v_unit_cost
    ) RETURNING id INTO v_line_id;
    INSERT INTO public.stock_movements (
      organization_id, store_id, product_id, quantity_delta,
      movement_type, source_type, source_id, reason, actor_id
    ) VALUES (
      p_organization_id, p_store_id, v_product.id, v_quantity,
      'receipt', 'stock_receipt', v_receipt_id, 'Stock receipt ' || trim(p_invoice_number), v_actor
    );
    v_receipt_total := v_receipt_total + round(v_quantity * v_unit_cost, 2);
    PERFORM public.add_stock_at_cost(p_organization_id, p_store_id, v_product.id, v_quantity,
      v_unit_cost, v_product.default_selling_price, 'receipt_weighted_average', true);

    IF v_batch_number IS NOT NULL THEN
      INSERT INTO public.inventory_batches (
        organization_id, store_id, product_id, receipt_line_id, batch_number,
        expiry_date, quantity_received, quantity_remaining, unit_cost
      ) VALUES (
        p_organization_id, p_store_id, v_product.id, v_line_id, v_batch_number,
        v_expiry_date, v_quantity, v_quantity, v_unit_cost
      );
    END IF;
  END LOOP;

  PERFORM public.append_audit_event(
    p_organization_id, p_store_id, 'stock_receipt', v_receipt_id, 'create', NULL,
    jsonb_build_object('receipt_id', v_receipt_id, 'invoice_number', trim(p_invoice_number),
      'total_cost', v_receipt_total, 'line_count', jsonb_array_length(p_lines)), 'Stock receipt posted', v_actor
  );
  RETURN jsonb_build_object('receipt_id', v_receipt_id, 'organization_id', p_organization_id,
    'store_id', p_store_id, 'idempotency_key', p_idempotency_key, 'total_cost', v_receipt_total,
    'duplicate', false, 'status', 'posted');
END;
$$;
REVOKE ALL ON FUNCTION public.post_stock_receipt(uuid,uuid,text,text,date,text,uuid,text,jsonb,uuid,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.post_stock_receipt(uuid,uuid,text,text,date,text,uuid,text,jsonb,uuid,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.post_stock_receipt(
  p_organization_id uuid, p_store_id uuid, p_supplier_name text,
  p_invoice_number text, p_invoice_date date, p_intake_method text,
  p_idempotency_key uuid, p_request_hash text, p_lines jsonb
)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $$
  SELECT public.post_stock_receipt(p_organization_id, p_store_id, p_supplier_name, p_invoice_number,
    p_invoice_date, p_intake_method, p_idempotency_key, p_request_hash, p_lines, NULL::uuid, '[]'::jsonb);
$$;
