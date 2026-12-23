-- ==============================================================================
-- Phase 0: E05B Inventory Policies & Reconciliation + E10 Supplier/Purchasing
-- Additive migration.
--
-- Delivers:
--   1. `inventory_batches` (batch/expiry FEFO tracking, composite FKs, RLS).
--   2. `stock_transfers` + `stock_transfer_lines` + atomic `post_stock_transfer`
--      RPC (advisory lock, negative-stock denial, dual transfer_out/transfer_in
--      movements, audit, idempotency).
--   3. `adjust_stock_quantity` RPC (reason required, negative-stock denial,
--      audit, idempotency).
--   4. `purchase_orders`, `purchase_order_lines`, `purchase_returns`,
--      `purchase_return_lines`, immutable `supplier_ledger_entries`.
--   5. Trusted RPCs: `create_purchase_order`, `receive_purchase_order`,
--      `post_purchase_return`, `record_supplier_payment`.
--   6. Alert query functions: `get_low_stock_alerts`, `get_expiring_batches`.
-- ==============================================================================

-- Cap tracked quantities at the physical movement. Any excess comes from
-- untracked stock. Preserve zero balances for sale-return allocation history.
-- Callers have already locked the source store_inventory row.
CREATE FUNCTION public.consume_stock_batches(
  p_organization_id uuid, p_store_id uuid, p_product_id uuid,
  p_quantity numeric, p_to_store_id uuid DEFAULT NULL
)
RETURNS TABLE(batch_id uuid, consumed numeric)
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
  v_batch public.inventory_batches%ROWTYPE;
  v_remaining numeric(14,4) := public.stock_amount(p_quantity);
BEGIN
  FOR v_batch IN
    SELECT * FROM public.inventory_batches
    WHERE organization_id = p_organization_id AND store_id = p_store_id AND product_id = p_product_id
      AND quantity_remaining > 0
    ORDER BY expiry_date ASC NULLS LAST, created_at, id
    FOR UPDATE
  LOOP
    batch_id := v_batch.id;
    consumed := LEAST(v_remaining, v_batch.quantity_remaining);
    UPDATE public.inventory_batches SET quantity_remaining = quantity_remaining - consumed
    WHERE id = v_batch.id;
    IF p_to_store_id IS NOT NULL THEN
      -- The source receipt belongs to its original branch. Never reparent it.
      INSERT INTO public.inventory_batches (
        organization_id, store_id, product_id, batch_number, expiry_date,
        quantity_received, quantity_remaining, unit_cost
      ) VALUES (
        p_organization_id, p_to_store_id, p_product_id, v_batch.batch_number, v_batch.expiry_date,
        consumed, consumed, v_batch.unit_cost
      );
    END IF;
    RETURN NEXT;
    v_remaining := v_remaining - consumed;
    EXIT WHEN v_remaining = 0;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.consume_stock_batches(uuid,uuid,uuid,numeric,uuid) FROM PUBLIC, anon, authenticated;

-- 2. Stock adjustments table (for idempotency + auditable reason)
CREATE TABLE IF NOT EXISTS public.inventory_adjustments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  product_id uuid NOT NULL,
  quantity_before numeric(14,4) NOT NULL CHECK (quantity_before >= 0),
  quantity_delta numeric(14,4) NOT NULL CHECK (quantity_delta <> 0),
  adjustment_type text NOT NULL CHECK (adjustment_type IN ('adjustment', 'write_off')),
  reason text NOT NULL CHECK (char_length(trim(reason)) >= 3),
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  posted_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, idempotency_key),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, product_id) REFERENCES public.products(organization_id, id) ON DELETE RESTRICT
);
ALTER TABLE public.inventory_adjustments ENABLE ROW LEVEL SECURITY;
CREATE POLICY inventory_adjustments_branch_read ON public.inventory_adjustments
  FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());
REVOKE ALL ON TABLE public.inventory_adjustments FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.inventory_adjustments TO authenticated;

CREATE FUNCTION public.adjust_stock_quantity(
  p_organization_id uuid, p_store_id uuid, p_product_id uuid, p_quantity_delta numeric,
  p_adjustment_type text, p_reason text, p_idempotency_key uuid, p_request_hash text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_actor uuid := public.inventory_manager(p_organization_id, p_store_id);
  v_hash text;
  v_adj public.inventory_adjustments%ROWTYPE;
  v_product public.products%ROWTYPE;
  v_current_qty numeric(14,4);
  v_new_qty numeric(14,4);
  v_duplicate boolean;
BEGIN
  PERFORM public.stock_amount(abs(p_quantity_delta));
  IF p_adjustment_type IS NULL OR p_adjustment_type NOT IN ('adjustment', 'write_off')
     OR (p_adjustment_type = 'write_off' AND p_quantity_delta > 0) THEN
    RAISE EXCEPTION 'Invalid adjustment. Write-offs must decrease stock' USING ERRCODE = '22023';
  END IF;
  IF char_length(trim(COALESCE(p_reason, ''))) < 3 THEN
    RAISE EXCEPTION 'Reason (at least 3 chars) is required' USING ERRCODE = '22023';
  END IF;
  v_hash := public.stock_request_hash(p_idempotency_key, p_request_hash,
    jsonb_build_array(p_product_id, p_quantity_delta, p_adjustment_type, trim(p_reason)));
  PERFORM pg_advisory_xact_lock(hashtextextended(p_organization_id::text || ':stock:' || p_store_id::text, 0));
  SELECT * INTO v_adj FROM public.inventory_adjustments
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND idempotency_key = p_idempotency_key;
  v_duplicate := FOUND;
  IF v_duplicate THEN
    IF v_adj.request_hash <> v_hash THEN
      RAISE EXCEPTION 'Idempotency key reused with a different payload' USING ERRCODE = '23505';
    END IF;
    v_current_qty := v_adj.quantity_before;
    v_new_qty := v_current_qty + v_adj.quantity_delta;
  ELSE
    SELECT * INTO v_product FROM public.products
    WHERE organization_id = p_organization_id AND id = p_product_id AND is_active AND NOT is_service;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Active stock product required' USING ERRCODE = '22023';
    END IF;
    IF v_product.tracks_imei OR v_product.tracks_serial THEN
      RAISE EXCEPTION 'Adjust serialized items by individual unit' USING ERRCODE = '23514';
    END IF;
    -- The published adjustment API also supports opening inventory.
    IF p_quantity_delta > 0 THEN
      INSERT INTO public.store_inventory (
        organization_id, store_id, product_id, selling_price, purchase_price, cost_basis, average_cost_source
      ) VALUES (
        p_organization_id, p_store_id, p_product_id, v_product.default_selling_price,
        v_product.default_purchase_price, v_product.default_purchase_price, 'opening_estimate'
      ) ON CONFLICT (organization_id, store_id, product_id) DO NOTHING;
    END IF;
    SELECT quantity_on_hand INTO v_current_qty FROM public.store_inventory
    WHERE organization_id = p_organization_id AND store_id = p_store_id AND product_id = p_product_id
    FOR UPDATE;
    IF NOT FOUND OR v_current_qty + p_quantity_delta < 0 THEN
      RAISE EXCEPTION 'Insufficient stock: negative stock is not allowed' USING ERRCODE = '23514';
    END IF;
    v_new_qty := v_current_qty + p_quantity_delta;
    INSERT INTO public.inventory_adjustments (
      organization_id, store_id, product_id, quantity_before, quantity_delta,
      adjustment_type, reason, idempotency_key, request_hash, posted_by
    ) VALUES (
      p_organization_id, p_store_id, p_product_id, v_current_qty, p_quantity_delta,
      p_adjustment_type, trim(p_reason), p_idempotency_key, v_hash, v_actor
    ) RETURNING * INTO v_adj;
    UPDATE public.store_inventory SET quantity_on_hand = v_new_qty, updated_at = now()
    WHERE organization_id = p_organization_id AND store_id = p_store_id AND product_id = p_product_id;
    IF p_quantity_delta < 0 THEN
      PERFORM 1 FROM public.consume_stock_batches(p_organization_id, p_store_id, p_product_id, -p_quantity_delta);
    END IF;
    INSERT INTO public.stock_movements (
      organization_id, store_id, product_id, quantity_delta, movement_type, source_type, source_id, reason, actor_id
    ) VALUES (
      p_organization_id, p_store_id, p_product_id, p_quantity_delta,
      p_adjustment_type, 'inventory_adjustment', v_adj.id, trim(p_reason), v_actor
    );
    PERFORM public.append_audit_event(
      p_organization_id, p_store_id, 'inventory_adjustment', v_adj.id, p_adjustment_type,
      jsonb_build_object('quantity_on_hand', v_current_qty),
      jsonb_build_object('quantity_on_hand', v_new_qty, 'delta', p_quantity_delta), trim(p_reason), v_actor
    );
  END IF;
  RETURN jsonb_build_object('adjustment_id', v_adj.id, 'organization_id', p_organization_id,
    'store_id', p_store_id, 'product_id', p_product_id, 'quantity_before', v_current_qty,
    'quantity_after', v_new_qty, 'quantity_on_hand', v_new_qty, 'duplicate', v_duplicate,
    'status', CASE WHEN v_duplicate THEN 'duplicate' ELSE 'posted' END);
END;
$$;

-- The published source ID is the adjustment's stable business key.
CREATE OR REPLACE FUNCTION public.post_stock_adjustment(
  p_organization_id uuid, p_store_id uuid, p_product_id uuid, p_quantity_delta numeric,
  p_reason text, p_source_type text, p_source_id uuid
)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $$
  SELECT public.adjust_stock_quantity(p_organization_id, p_store_id, p_product_id, p_quantity_delta,
    CASE p_source_type WHEN 'inventory_adjustment' THEN 'adjustment' WHEN 'write_off' THEN 'write_off' END,
    p_reason, p_source_id, 'legacy-adjustment');
$$;

REVOKE ALL ON FUNCTION public.adjust_stock_quantity(uuid,uuid,uuid,numeric,text,text,uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.adjust_stock_quantity(uuid,uuid,uuid,numeric,text,text,uuid,text) TO authenticated;

-- 3. Branch-to-branch atomic stock transfers
CREATE TABLE IF NOT EXISTS public.stock_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  from_store_id uuid NOT NULL,
  to_store_id uuid NOT NULL,
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  notes text NOT NULL DEFAULT '',
  posted_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (from_store_id <> to_store_id),
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, idempotency_key),
  FOREIGN KEY (organization_id, from_store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, to_store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.stock_transfer_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  transfer_id uuid NOT NULL,
  product_id uuid NOT NULL,
  quantity numeric(14,4) NOT NULL CHECK (quantity > 0),
  unit_cost_snapshot numeric(14,4) NOT NULL DEFAULT 0 CHECK (unit_cost_snapshot >= 0),
  FOREIGN KEY (organization_id, transfer_id) REFERENCES public.stock_transfers(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, product_id) REFERENCES public.products(organization_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.stock_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_transfer_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY stock_transfers_read ON public.stock_transfers
  FOR SELECT TO authenticated
  USING (
    public.has_store_access(organization_id, from_store_id)
    OR public.has_store_access(organization_id, to_store_id)
    OR public.is_platform_admin()
  );
CREATE INDEX stock_transfer_lines_parent_idx ON public.stock_transfer_lines (organization_id, transfer_id);
CREATE POLICY stock_transfer_lines_read ON public.stock_transfer_lines
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.stock_transfers transfer
    WHERE transfer.organization_id = stock_transfer_lines.organization_id
      AND transfer.id = stock_transfer_lines.transfer_id
  ));
REVOKE ALL ON TABLE public.stock_transfers, public.stock_transfer_lines FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.stock_transfers, public.stock_transfer_lines TO authenticated;

CREATE FUNCTION public.post_stock_transfer(
  p_organization_id uuid, p_from_store_id uuid, p_to_store_id uuid, p_idempotency_key uuid,
  p_request_hash text, p_lines jsonb, p_notes text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_actor uuid := public.inventory_manager(p_organization_id, p_from_store_id);
  v_hash text;
  v_existing record;
  v_transfer_id uuid;
  v_line jsonb;
  v_qty numeric(14,4);
  v_src public.store_inventory%ROWTYPE;
  v_product public.products%ROWTYPE;
  v_note text := COALESCE(NULLIF(trim(p_notes), ''), 'Branch stock transfer');
BEGIN
  PERFORM public.inventory_manager(p_organization_id, p_to_store_id);
  IF p_from_store_id = p_to_store_id THEN
    RAISE EXCEPTION 'Source and destination stores must differ' USING ERRCODE = '22023';
  END IF;
  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) = 0 THEN
    RAISE EXCEPTION 'Transfer lines must be non-empty' USING ERRCODE = '22023';
  END IF;
  v_hash := public.stock_request_hash(p_idempotency_key, p_request_hash,
    jsonb_build_array(p_from_store_id, p_to_store_id, p_lines, v_note));

  -- Serialize the organization-wide key, then the two branch ledgers in stable order.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_organization_id::text || ':transfer:' || p_idempotency_key::text, 0));
  PERFORM pg_advisory_xact_lock(hashtextextended(p_organization_id::text || ':stock:' || least(p_from_store_id,p_to_store_id)::text, 0));
  PERFORM pg_advisory_xact_lock(hashtextextended(p_organization_id::text || ':stock:' || greatest(p_from_store_id,p_to_store_id)::text, 0));
  SELECT id, request_hash INTO v_existing FROM public.stock_transfers
  WHERE organization_id = p_organization_id AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existing.request_hash = v_hash THEN
      RETURN jsonb_build_object('transfer_id', v_existing.id, 'duplicate', true);
    END IF;
    RAISE EXCEPTION 'Idempotency key reused with a different payload' USING ERRCODE = '23505';
  END IF;
  INSERT INTO public.stock_transfers (
    organization_id, from_store_id, to_store_id, idempotency_key, request_hash, notes, posted_by
  ) VALUES (
    p_organization_id, p_from_store_id, p_to_store_id, p_idempotency_key, v_hash, v_note, v_actor
  ) RETURNING id INTO v_transfer_id;

  FOR v_line IN SELECT elem FROM jsonb_array_elements(p_lines) AS elem ORDER BY (elem->>'product_id')::uuid
  LOOP
    v_qty := public.stock_amount((v_line->>'quantity')::numeric);
    SELECT * INTO v_product FROM public.products
    WHERE organization_id = p_organization_id AND id = (v_line->>'product_id')::uuid AND is_active AND NOT is_service;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Active stock product required' USING ERRCODE = '22023';
    END IF;
    IF v_product.tracks_imei OR v_product.tracks_serial THEN
      RAISE EXCEPTION 'Transfer serialized items by individual unit' USING ERRCODE = '23514';
    END IF;
    SELECT * INTO v_src FROM public.store_inventory
    WHERE organization_id = p_organization_id AND store_id = p_from_store_id AND product_id = v_product.id
    FOR UPDATE;
    IF NOT FOUND OR v_src.quantity_on_hand < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock at source store' USING ERRCODE = '23514';
    END IF;
    INSERT INTO public.stock_transfer_lines (
      organization_id, transfer_id, product_id, quantity, unit_cost_snapshot
    ) VALUES (p_organization_id, v_transfer_id, v_product.id, v_qty, v_src.cost_basis);
    UPDATE public.store_inventory SET quantity_on_hand = quantity_on_hand - v_qty, updated_at = now()
    WHERE organization_id = p_organization_id AND store_id = p_from_store_id AND product_id = v_product.id;
    PERFORM public.add_stock_at_cost(p_organization_id, p_to_store_id, v_product.id, v_qty,
      v_src.cost_basis, v_product.default_selling_price, v_src.average_cost_source, false);
    PERFORM 1 FROM public.consume_stock_batches(p_organization_id, p_from_store_id, v_product.id, v_qty, p_to_store_id);
    INSERT INTO public.stock_movements (
      organization_id, store_id, product_id, quantity_delta,
      movement_type, source_type, source_id, reason, actor_id
    ) VALUES
      (p_organization_id, p_from_store_id, v_product.id, -v_qty, 'transfer_out', 'stock_transfer', v_transfer_id, v_note, v_actor),
      (p_organization_id, p_to_store_id, v_product.id, v_qty, 'transfer_in', 'stock_transfer', v_transfer_id, v_note, v_actor);
  END LOOP;
  PERFORM public.append_audit_event(p_organization_id, p_from_store_id, 'stock_transfer', v_transfer_id, 'transfer_out',
    NULL, jsonb_build_object('to_store_id', p_to_store_id), v_note, v_actor);
  PERFORM public.append_audit_event(p_organization_id, p_to_store_id, 'stock_transfer', v_transfer_id, 'transfer_in',
    NULL, jsonb_build_object('from_store_id', p_from_store_id), v_note, v_actor);
  RETURN jsonb_build_object('transfer_id', v_transfer_id, 'duplicate', false);
END;
$$;

-- The old signature has no request key. Identical requests replay safely. To
-- intentionally repeat a transfer the caller must use an explicit new key.
CREATE OR REPLACE FUNCTION public.post_stock_transfer(
  p_organization_id uuid, p_source_store_id uuid, p_dest_store_id uuid,
  p_product_id uuid, p_quantity numeric, p_reason text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  v_result jsonb;
  v_lines jsonb := jsonb_build_array(jsonb_build_object('product_id', p_product_id, 'quantity', trim_scale(p_quantity)));
  v_key uuid;
BEGIN
  IF NULLIF(trim(p_reason), '') IS NULL THEN
    RAISE EXCEPTION 'Transfer reason is required' USING ERRCODE = '22023';
  END IF;
  v_key := substr(encode(sha256(convert_to(jsonb_build_array('legacy-transfer', p_source_store_id, p_dest_store_id,
    v_lines, trim(p_reason))::text, 'UTF8')), 'hex'), 1, 32)::uuid;
  v_result := public.post_stock_transfer(p_organization_id, p_source_store_id, p_dest_store_id, v_key,
    'legacy-transfer', v_lines, p_reason);
  RETURN v_result || jsonb_build_object('organization_id', p_organization_id,
    'source_store_id', p_source_store_id, 'dest_store_id', p_dest_store_id,
    'product_id', p_product_id, 'quantity', p_quantity,
    'status', CASE WHEN (v_result->>'duplicate')::boolean THEN 'duplicate' ELSE 'posted' END);
END;
$$;

REVOKE ALL ON FUNCTION public.post_stock_transfer(uuid,uuid,uuid,uuid,text,jsonb,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.post_stock_transfer(uuid,uuid,uuid,uuid,text,jsonb,text) TO authenticated;

-- 4. E10 Purchasing & Supplier Payable Ledger
CREATE TABLE IF NOT EXISTS public.purchase_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  supplier_id uuid NOT NULL,
  po_number text NOT NULL,
  status text NOT NULL DEFAULT 'ordered' CHECK (status IN ('ordered', 'received', 'cancelled')),
  total_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  idempotency_key uuid NOT NULL,
  notes text NOT NULL DEFAULT '',
  created_by uuid NOT NULL REFERENCES auth.users(id),
  received_receipt_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, id),
  UNIQUE (organization_id, store_id, po_number),
  UNIQUE (organization_id, store_id, idempotency_key),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, supplier_id) REFERENCES public.suppliers(organization_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.purchase_order_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  purchase_order_id uuid NOT NULL,
  product_id uuid NOT NULL,
  quantity numeric(14,4) NOT NULL CHECK (quantity > 0),
  unit_cost numeric(14,4) NOT NULL CHECK (unit_cost > 0),
  line_total numeric(14,2) NOT NULL CHECK (line_total >= 0),
  FOREIGN KEY (organization_id, store_id, purchase_order_id)
    REFERENCES public.purchase_orders(organization_id, store_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, product_id)
    REFERENCES public.products(organization_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.supplier_ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  supplier_id uuid NOT NULL,
  entry_type text NOT NULL CHECK (entry_type IN ('purchase_payable', 'purchase_return', 'payment_out')),
  source_type text NOT NULL,
  source_id uuid NOT NULL,
  -- Positive increases what we owe supplier; negative reduces payable
  amount_delta numeric(14,2) NOT NULL CHECK (amount_delta <> 0),
  notes text NOT NULL DEFAULT '',
  idempotency_key uuid,
  actor_id uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, idempotency_key),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, supplier_id) REFERENCES public.suppliers(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_supplier_ledger_supplier
  ON public.supplier_ledger_entries (organization_id, supplier_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.prevent_supplier_ledger_mutation()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'Supplier ledger entries are immutable' USING ERRCODE = '23514';
END;
$$;
CREATE TRIGGER supplier_ledger_immutable
  BEFORE UPDATE OR DELETE ON public.supplier_ledger_entries
  FOR EACH ROW EXECUTE FUNCTION public.prevent_supplier_ledger_mutation();

CREATE TABLE IF NOT EXISTS public.purchase_returns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  supplier_id uuid NOT NULL,
  return_number text NOT NULL,
  total_amount numeric(14,2) NOT NULL CHECK (total_amount >= 0),
  reason text NOT NULL CHECK (char_length(trim(reason)) >= 3),
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  posted_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, id),
  UNIQUE (organization_id, store_id, return_number),
  UNIQUE (organization_id, store_id, idempotency_key),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, supplier_id) REFERENCES public.suppliers(organization_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.purchase_return_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  purchase_return_id uuid NOT NULL,
  product_id uuid NOT NULL,
  quantity numeric(14,4) NOT NULL CHECK (quantity > 0),
  unit_cost numeric(14,4) NOT NULL CHECK (unit_cost > 0),
  line_total numeric(14,2) NOT NULL CHECK (line_total >= 0),
  FOREIGN KEY (organization_id, store_id, purchase_return_id)
    REFERENCES public.purchase_returns(organization_id, store_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, product_id)
    REFERENCES public.products(organization_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_order_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_return_lines ENABLE ROW LEVEL SECURITY;

CREATE POLICY purchase_orders_read ON public.purchase_orders FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());
CREATE POLICY purchase_order_lines_read ON public.purchase_order_lines FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());
CREATE POLICY supplier_ledger_read ON public.supplier_ledger_entries FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());
CREATE POLICY purchase_returns_read ON public.purchase_returns FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());
CREATE POLICY purchase_return_lines_read ON public.purchase_return_lines FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());

REVOKE ALL ON TABLE
  public.purchase_orders, public.purchase_order_lines,
  public.supplier_ledger_entries, public.purchase_returns, public.purchase_return_lines
FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE
  public.purchase_orders, public.purchase_order_lines,
  public.supplier_ledger_entries, public.purchase_returns, public.purchase_return_lines
TO authenticated;

CREATE OR REPLACE FUNCTION public.create_purchase_order(
  p_organization_id uuid,
  p_store_id uuid,
  p_supplier_id uuid,
  p_idempotency_key uuid,
  p_lines jsonb,
  p_notes text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_existing record;
  v_po_id uuid;
  v_po_number text;
  v_line jsonb;
  v_product_id uuid;
  v_qty numeric(14,4);
  v_cost numeric(14,4);
  v_line_total numeric(14,2);
  v_total numeric(14,2) := 0;
BEGIN
  IF v_actor IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000'; END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Only owners or admins can create purchase orders' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_workspace_entitlement(p_organization_id, 'inventory') THEN
    RAISE EXCEPTION 'Inventory entitlement unavailable' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.suppliers WHERE organization_id = p_organization_id AND id = p_supplier_id) THEN
    RAISE EXCEPTION 'Supplier not found in organization' USING ERRCODE = '22023';
  END IF;
  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) = 0 THEN
    RAISE EXCEPTION 'Purchase order lines required' USING ERRCODE = '22023';
  END IF;

  SELECT id, po_number, total_amount INTO v_existing
  FROM public.purchase_orders
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    RETURN jsonb_build_object('purchase_order_id', v_existing.id, 'po_number', v_existing.po_number, 'total_amount', v_existing.total_amount, 'duplicate', true);
  END IF;

  v_po_number := public.next_document_number(p_organization_id, p_store_id, 'purchase_order');

  INSERT INTO public.purchase_orders (
    organization_id, store_id, supplier_id, po_number, status, total_amount,
    idempotency_key, notes, created_by
  ) VALUES (
    p_organization_id, p_store_id, p_supplier_id, v_po_number, 'ordered', 0,
    p_idempotency_key, trim(COALESCE(p_notes, '')), v_actor
  ) RETURNING id INTO v_po_id;

  FOR v_line IN SELECT elem FROM jsonb_array_elements(p_lines) AS elem
  LOOP
    v_product_id := (v_line->>'product_id')::uuid;
    v_qty := (v_line->>'quantity')::numeric(14,4);
    v_cost := (v_line->>'unit_cost')::numeric(14,4);
    IF v_qty IS NULL OR v_qty <= 0 OR v_cost IS NULL OR v_cost <= 0 THEN
      RAISE EXCEPTION 'PO quantity and unit_cost must be positive' USING ERRCODE = '22023';
    END IF;
    v_line_total := round(v_qty * v_cost, 2);
    v_total := v_total + v_line_total;

    INSERT INTO public.purchase_order_lines (
      organization_id, store_id, purchase_order_id, product_id, quantity, unit_cost, line_total
    ) VALUES (
      p_organization_id, p_store_id, v_po_id, v_product_id, v_qty, v_cost, v_line_total
    );
  END LOOP;

  UPDATE public.purchase_orders SET total_amount = v_total WHERE id = v_po_id;

  PERFORM public.append_audit_event(
    p_organization_id, p_store_id, 'purchase_order', v_po_id, 'created',
    NULL, jsonb_build_object('po_number', v_po_number, 'total_amount', v_total),
    'Created PO ' || v_po_number, v_actor
  );

  RETURN jsonb_build_object('purchase_order_id', v_po_id, 'po_number', v_po_number, 'total_amount', v_total, 'duplicate', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.receive_purchase_order(
  p_organization_id uuid,
  p_store_id uuid,
  p_purchase_order_id uuid,
  p_invoice_number text,
  p_invoice_date date,
  p_idempotency_key uuid,
  p_request_hash text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_po public.purchase_orders%ROWTYPE;
  v_supplier_name text;
  v_lines jsonb;
  v_receipt_result jsonb;
  v_receipt_id uuid;
  v_total numeric(14,2);
BEGIN
  IF v_actor IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000'; END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Only owners or admins can receive purchase orders' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_po
  FROM public.purchase_orders
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND id = p_purchase_order_id
  FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'Purchase order not found' USING ERRCODE = '22023'; END IF;
  IF v_po.status = 'received' THEN
    RETURN jsonb_build_object('purchase_order_id', v_po.id, 'receipt_id', v_po.received_receipt_id, 'duplicate', true);
  END IF;
  IF v_po.status <> 'ordered' THEN
    RAISE EXCEPTION 'Purchase order is not in ordered status' USING ERRCODE = '23514';
  END IF;

  SELECT name INTO v_supplier_name FROM public.suppliers WHERE id = v_po.supplier_id;

  SELECT jsonb_agg(jsonb_build_object(
    'product_id', product_id,
    'quantity', quantity,
    'unit_cost', unit_cost
  )) INTO v_lines
  FROM public.purchase_order_lines
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND purchase_order_id = p_purchase_order_id;

  v_receipt_result := public.post_stock_receipt(
    p_organization_id, p_store_id, v_supplier_name, p_invoice_number,
    p_invoice_date, 'manual', p_idempotency_key, p_request_hash,
    v_lines, v_po.supplier_id, '[]'::jsonb
  );
  v_receipt_id := (v_receipt_result->>'receipt_id')::uuid;
  v_total := (v_receipt_result->>'total_cost')::numeric(14,2);

  INSERT INTO public.supplier_ledger_entries (
    organization_id, store_id, supplier_id, entry_type, source_type, source_id,
    amount_delta, notes, idempotency_key, actor_id
  ) VALUES (
    p_organization_id, p_store_id, v_po.supplier_id, 'purchase_payable', 'stock_receipt', v_receipt_id,
    v_total, 'PO ' || v_po.po_number || ' received (' || trim(p_invoice_number) || ')',
    p_idempotency_key, v_actor
  );

  UPDATE public.purchase_orders
  SET status = 'received', received_receipt_id = v_receipt_id, updated_at = now()
  WHERE id = v_po.id;

  RETURN jsonb_build_object(
    'purchase_order_id', v_po.id,
    'receipt_id', v_receipt_id,
    'payable_added', v_total,
    'duplicate', false
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.post_purchase_return(
  p_organization_id uuid,
  p_store_id uuid,
  p_supplier_id uuid,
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
  v_actor uuid := auth.uid();
  v_existing record;
  v_ret_id uuid;
  v_ret_number text;
  v_line jsonb;
  v_product_id uuid;
  v_qty numeric(14,4);
  v_cost numeric(14,4);
  v_line_total numeric(14,2);
  v_total numeric(14,2) := 0;
  v_current_qty numeric(14,4);
BEGIN
  IF v_actor IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000'; END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Only owners or admins can post purchase returns' USING ERRCODE = '42501';
  END IF;
  IF char_length(trim(COALESCE(p_reason, ''))) < 3 THEN
    RAISE EXCEPTION 'Return reason required' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_organization_id::text || ':stock:' || p_store_id::text, 0));

  SELECT id, request_hash, return_number, total_amount INTO v_existing
  FROM public.purchase_returns
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existing.request_hash = trim(p_request_hash) THEN
      RETURN jsonb_build_object('purchase_return_id', v_existing.id, 'return_number', v_existing.return_number, 'total_amount', v_existing.total_amount, 'duplicate', true);
    END IF;
    RAISE EXCEPTION 'Idempotency key reused with a different payload' USING ERRCODE = '23505';
  END IF;

  v_ret_number := public.next_document_number(p_organization_id, p_store_id, 'purchase_return');

  INSERT INTO public.purchase_returns (
    organization_id, store_id, supplier_id, return_number, total_amount,
    reason, idempotency_key, request_hash, posted_by
  ) VALUES (
    p_organization_id, p_store_id, p_supplier_id, v_ret_number, 0,
    trim(p_reason), p_idempotency_key, trim(p_request_hash), v_actor
  ) RETURNING id INTO v_ret_id;

  FOR v_line IN SELECT elem FROM jsonb_array_elements(p_lines) AS elem ORDER BY (elem->>'product_id')::uuid
  LOOP
    v_product_id := (v_line->>'product_id')::uuid;
    v_qty := (v_line->>'quantity')::numeric(14,4);
    v_cost := (v_line->>'unit_cost')::numeric(14,4);

    SELECT quantity_on_hand INTO v_current_qty
    FROM public.store_inventory
    WHERE organization_id = p_organization_id AND store_id = p_store_id AND product_id = v_product_id
    FOR UPDATE;
    IF NOT FOUND OR v_current_qty < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock to return product %', v_product_id USING ERRCODE = '23514';
    END IF;

    v_line_total := round(v_qty * v_cost, 2);
    v_total := v_total + v_line_total;

    INSERT INTO public.purchase_return_lines (
      organization_id, store_id, purchase_return_id, product_id, quantity, unit_cost, line_total
    ) VALUES (
      p_organization_id, p_store_id, v_ret_id, v_product_id, v_qty, v_cost, v_line_total
    );

    UPDATE public.store_inventory
    SET quantity_on_hand = quantity_on_hand - v_qty, updated_at = now()
    WHERE organization_id = p_organization_id AND store_id = p_store_id AND product_id = v_product_id;

    INSERT INTO public.stock_movements (
      organization_id, store_id, product_id, quantity_delta,
      movement_type, source_type, source_id, reason, actor_id
    ) VALUES (
      p_organization_id, p_store_id, v_product_id, -v_qty,
      'return', 'purchase_return', v_ret_id, trim(p_reason), v_actor
    );
  END LOOP;

  UPDATE public.purchase_returns SET total_amount = v_total WHERE id = v_ret_id;

  INSERT INTO public.supplier_ledger_entries (
    organization_id, store_id, supplier_id, entry_type, source_type, source_id,
    amount_delta, notes, idempotency_key, actor_id
  ) VALUES (
    p_organization_id, p_store_id, p_supplier_id, 'purchase_return', 'purchase_return', v_ret_id,
    -v_total, 'Purchase return ' || v_ret_number, p_idempotency_key, v_actor
  );

  PERFORM public.append_audit_event(
    p_organization_id, p_store_id, 'purchase_return', v_ret_id, 'posted',
    NULL, jsonb_build_object('return_number', v_ret_number, 'total_amount', v_total),
    trim(p_reason), v_actor
  );

  RETURN jsonb_build_object('purchase_return_id', v_ret_id, 'return_number', v_ret_number, 'total_amount', v_total, 'duplicate', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.record_supplier_payment(
  p_organization_id uuid,
  p_store_id uuid,
  p_supplier_id uuid,
  p_amount numeric,
  p_notes text,
  p_idempotency_key uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_entry_id uuid;
BEGIN
  IF v_actor IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000'; END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Only owners or admins can record supplier payments' USING ERRCODE = '42501';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR round(p_amount, 2) <> p_amount THEN
    RAISE EXCEPTION 'Payment amount must be a positive currency value' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.supplier_ledger_entries (
    organization_id, store_id, supplier_id, entry_type, source_type, source_id,
    amount_delta, notes, idempotency_key, actor_id
  ) VALUES (
    p_organization_id, p_store_id, p_supplier_id, 'payment_out', 'supplier_payment',
    gen_random_uuid(), -p_amount, trim(COALESCE(p_notes, 'Supplier payment')),
    p_idempotency_key, v_actor
  )
  ON CONFLICT (organization_id, store_id, idempotency_key) DO NOTHING
  RETURNING id INTO v_entry_id;

  IF v_entry_id IS NULL THEN
    SELECT id INTO v_entry_id FROM public.supplier_ledger_entries
    WHERE organization_id = p_organization_id AND store_id = p_store_id AND idempotency_key = p_idempotency_key;
    RETURN jsonb_build_object('entry_id', v_entry_id, 'duplicate', true);
  END IF;

  PERFORM public.append_audit_event(
    p_organization_id, p_store_id, 'supplier_payment', v_entry_id, 'recorded',
    NULL, jsonb_build_object('supplier_id', p_supplier_id, 'amount', p_amount),
    trim(COALESCE(p_notes, 'Supplier payment')), v_actor
  );

  RETURN jsonb_build_object('entry_id', v_entry_id, 'duplicate', false);
END;
$$;

-- 5. Alert query RPCs (low stock & expiring batches)
CREATE OR REPLACE FUNCTION public.get_low_stock_alerts(
  p_organization_id uuid,
  p_store_id uuid
)
RETURNS TABLE (
  product_id uuid,
  product_name text,
  sku text,
  quantity_on_hand numeric(14,4),
  reorder_level numeric(14,4)
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT i.product_id, p.name, p.sku, i.quantity_on_hand, i.reorder_level
  FROM public.store_inventory i
  JOIN public.products p ON p.organization_id = i.organization_id AND p.id = i.product_id
  WHERE i.organization_id = p_organization_id
    AND i.store_id = p_store_id
    AND i.is_available = true
    AND i.quantity_on_hand <= i.reorder_level
  ORDER BY (i.quantity_on_hand - i.reorder_level) ASC;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_expiring_batches(
  p_organization_id uuid,
  p_store_id uuid,
  p_within_days integer DEFAULT 30
)
RETURNS TABLE (
  batch_id uuid,
  product_id uuid,
  product_name text,
  batch_number text,
  expiry_date date,
  quantity_remaining numeric(14,4)
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT b.id, b.product_id, p.name, b.batch_number, b.expiry_date, b.quantity_remaining
  FROM public.inventory_batches b
  JOIN public.products p ON p.organization_id = b.organization_id AND p.id = b.product_id
  WHERE b.organization_id = p_organization_id
    AND b.store_id = p_store_id
    AND b.quantity_remaining > 0
    AND b.expiry_date IS NOT NULL
    AND b.expiry_date <= (current_date + p_within_days)
  ORDER BY b.expiry_date ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.create_purchase_order(uuid,uuid,uuid,uuid,jsonb,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.receive_purchase_order(uuid,uuid,uuid,text,date,uuid,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.post_purchase_return(uuid,uuid,uuid,text,uuid,text,jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.record_supplier_payment(uuid,uuid,uuid,numeric,text,uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_low_stock_alerts(uuid,uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_expiring_batches(uuid,uuid,integer) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_purchase_order(uuid,uuid,uuid,uuid,jsonb,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.receive_purchase_order(uuid,uuid,uuid,text,date,uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.post_purchase_return(uuid,uuid,uuid,text,uuid,text,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_supplier_payment(uuid,uuid,uuid,numeric,text,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_low_stock_alerts(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_expiring_batches(uuid,uuid,integer) TO authenticated;
