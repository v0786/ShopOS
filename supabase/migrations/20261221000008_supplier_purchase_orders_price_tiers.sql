-- Supplier purchasing, purchase orders and product price tiers.
-- All operational writes are performed by SECURITY DEFINER RPCs with explicit tenant/branch checks.

CREATE TABLE public.purchase_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  supplier_id uuid NOT NULL,
  order_number text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','partially_received','received','cancelled')),
  notes text NOT NULL DEFAULT '',
  expected_on date,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  approved_by uuid REFERENCES auth.users(id),
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id,store_id,id),
  UNIQUE (organization_id,store_id,order_number),
  FOREIGN KEY (organization_id,store_id) REFERENCES public.stores(organization_id,id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id,supplier_id) REFERENCES public.suppliers(organization_id,id) ON DELETE RESTRICT
);
CREATE TABLE public.purchase_order_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  purchase_order_id uuid NOT NULL,
  product_id uuid NOT NULL,
  product_name_snapshot text NOT NULL,
  quantity_ordered numeric(14,3) NOT NULL CHECK (quantity_ordered > 0),
  quantity_received numeric(14,3) NOT NULL DEFAULT 0 CHECK (quantity_received >= 0 AND quantity_received <= quantity_ordered),
  unit_cost numeric(14,4) NOT NULL CHECK (unit_cost >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id,store_id,id),
  UNIQUE (purchase_order_id,product_id),
  FOREIGN KEY (organization_id,store_id,purchase_order_id) REFERENCES public.purchase_orders(organization_id,store_id,id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id,product_id) REFERENCES public.products(organization_id,id) ON DELETE RESTRICT
);
CREATE INDEX purchase_orders_store_date_idx ON public.purchase_orders(organization_id,store_id,created_at DESC);
CREATE INDEX purchase_order_lines_order_idx ON public.purchase_order_lines(organization_id,store_id,purchase_order_id);

CREATE TABLE public.supplier_ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  supplier_id uuid NOT NULL,
  entry_type text NOT NULL CHECK (entry_type IN ('purchase','payment','adjustment')),
  source_type text NOT NULL,
  source_id uuid NOT NULL,
  amount numeric(14,2) NOT NULL CHECK (amount <> 0),
  reference text NOT NULL DEFAULT '',
  idempotency_key uuid,
  request_hash text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id,store_id) REFERENCES public.stores(organization_id,id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id,supplier_id) REFERENCES public.suppliers(organization_id,id) ON DELETE RESTRICT,
  UNIQUE (organization_id,store_id,idempotency_key)
);
CREATE UNIQUE INDEX supplier_ledger_source_unique
  ON public.supplier_ledger_entries(organization_id,store_id,source_type,source_id,entry_type);
CREATE INDEX supplier_ledger_supplier_date_idx
  ON public.supplier_ledger_entries(organization_id,store_id,supplier_id,created_at DESC);

CREATE TABLE public.product_price_tiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  product_id uuid NOT NULL,
  tier_code text NOT NULL CHECK (tier_code IN ('retail','wholesale')),
  minimum_quantity numeric(14,3) NOT NULL DEFAULT 1 CHECK (minimum_quantity > 0),
  unit_price numeric(14,2) NOT NULL CHECK (unit_price >= 0),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id,store_id,product_id,tier_code,minimum_quantity),
  FOREIGN KEY (organization_id,store_id) REFERENCES public.stores(organization_id,id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id,product_id) REFERENCES public.products(organization_id,id) ON DELETE RESTRICT
);
CREATE INDEX product_price_tiers_lookup_idx
  ON public.product_price_tiers(organization_id,store_id,product_id,tier_code,minimum_quantity DESC);

ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_order_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_price_tiers ENABLE ROW LEVEL SECURITY;

CREATE POLICY purchase_orders_branch_read ON public.purchase_orders FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) AND public.has_store_access(organization_id,store_id));
CREATE POLICY purchase_order_lines_branch_read ON public.purchase_order_lines FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) AND public.has_store_access(organization_id,store_id));
CREATE POLICY supplier_ledger_branch_read ON public.supplier_ledger_entries FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) AND public.has_store_access(organization_id,store_id));
CREATE POLICY price_tiers_branch_read ON public.product_price_tiers FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) AND public.has_store_access(organization_id,store_id));
CREATE POLICY price_tiers_admin_write ON public.product_price_tiers FOR ALL TO authenticated
  USING (public.has_org_role(organization_id,ARRAY['owner','admin']) AND public.has_store_access(organization_id,store_id))
  WITH CHECK (public.has_org_role(organization_id,ARRAY['owner','admin']) AND public.has_store_access(organization_id,store_id));

-- A supplier bill is recorded per received receipt line; payments reduce the
-- supplier balance. This ledger is append-only and auditable.
CREATE OR REPLACE FUNCTION public.record_supplier_purchase_entry()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_supplier_id uuid; v_amount numeric(14,2);
BEGIN
  SELECT supplier_id INTO v_supplier_id FROM public.stock_receipts
  WHERE organization_id=NEW.organization_id AND store_id=NEW.store_id AND id=NEW.receipt_id;
  IF v_supplier_id IS NOT NULL THEN
    v_amount := round(NEW.quantity * NEW.unit_cost,2);
    INSERT INTO public.supplier_ledger_entries(
      organization_id,store_id,supplier_id,entry_type,source_type,source_id,amount,reference,created_by
    ) VALUES (
      NEW.organization_id,NEW.store_id,v_supplier_id,'purchase','stock_receipt_line',NEW.id,v_amount,
      'Receipt '||NEW.receipt_id,auth.uid()
    ) ON CONFLICT (organization_id,store_id,source_type,source_id,entry_type) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER stock_receipt_supplier_ledger
AFTER INSERT ON public.stock_receipt_lines
FOR EACH ROW EXECUTE FUNCTION public.record_supplier_purchase_entry();

CREATE OR REPLACE FUNCTION public.create_purchase_order(
  p_organization_id uuid,p_store_id uuid,p_supplier_id uuid,p_order_number text,
  p_expected_on date,p_notes text,p_lines jsonb
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_order_id uuid; v_line jsonb; v_product_id uuid; v_qty numeric; v_cost numeric; v_precision smallint;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_org_role(p_organization_id,ARRAY['owner','admin'])
    OR NOT public.has_store_access(p_organization_id,p_store_id)
    OR NOT public.has_workspace_entitlement(p_organization_id,'inventory') THEN
    RAISE EXCEPTION 'Owner/admin, branch access and inventory entitlement required' USING ERRCODE='42501';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public.suppliers WHERE organization_id=p_organization_id AND id=p_supplier_id AND is_active) THEN
    RAISE EXCEPTION 'Active supplier not found' USING ERRCODE='23503';
  END IF;
  IF p_order_number IS NULL OR length(trim(p_order_number))=0 OR p_lines IS NULL
    OR jsonb_typeof(p_lines)<>'array' OR jsonb_array_length(p_lines)=0 THEN
    RAISE EXCEPTION 'Order number and at least one line are required' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.purchase_orders(organization_id,store_id,supplier_id,order_number,expected_on,notes,created_by)
  VALUES(p_organization_id,p_store_id,p_supplier_id,trim(p_order_number),p_expected_on,coalesce(p_notes,''),auth.uid())
  RETURNING id INTO v_order_id;
  FOR v_line IN SELECT value FROM jsonb_array_elements(p_lines) LOOP
    v_product_id := (v_line->>'product_id')::uuid;
    v_qty := (v_line->>'quantity')::numeric;
    v_cost := (v_line->>'unit_cost')::numeric;
    SELECT quantity_decimal_places INTO v_precision FROM public.products
    WHERE organization_id=p_organization_id AND id=v_product_id AND is_active;
    IF NOT FOUND OR v_qty IS NULL OR v_qty<=0 OR v_cost IS NULL OR v_cost<0
      OR round(v_qty,v_precision)<>v_qty THEN
      RAISE EXCEPTION 'Invalid product, quantity precision or unit cost in purchase order' USING ERRCODE='22023';
    END IF;
    INSERT INTO public.purchase_order_lines(
      organization_id,store_id,purchase_order_id,product_id,product_name_snapshot,quantity_ordered,unit_cost
    ) SELECT p_organization_id,p_store_id,v_order_id,p.id,p.name,v_qty,v_cost
      FROM public.products p WHERE p.organization_id=p_organization_id AND p.id=v_product_id;
  END LOOP;
  RETURN v_order_id;
END $$;
REVOKE ALL ON FUNCTION public.create_purchase_order(uuid,uuid,uuid,text,date,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_purchase_order(uuid,uuid,uuid,text,date,text,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.approve_purchase_order(p_organization_id uuid,p_store_id uuid,p_order_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_org_role(p_organization_id,ARRAY['owner','admin'])
    OR NOT public.has_store_access(p_organization_id,p_store_id) THEN
    RAISE EXCEPTION 'Owner/admin and branch access required' USING ERRCODE='42501';
  END IF;
  UPDATE public.purchase_orders SET status='approved',approved_by=auth.uid(),approved_at=now(),updated_at=now()
  WHERE organization_id=p_organization_id AND store_id=p_store_id AND id=p_order_id AND status='draft';
  IF NOT FOUND THEN RAISE EXCEPTION 'Only a draft purchase order can be approved' USING ERRCODE='23514'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.approve_purchase_order(uuid,uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.approve_purchase_order(uuid,uuid,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.receive_purchase_order(
  p_organization_id uuid,p_store_id uuid,p_order_id uuid,p_invoice_number text,p_invoice_date date,
  p_idempotency_key uuid,p_lines jsonb,p_batch_details jsonb DEFAULT '[]'::jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  v_order public.purchase_orders%ROWTYPE; v_supplier public.suppliers%ROWTYPE;
  v_line jsonb; v_product_id uuid; v_qty numeric; v_cost numeric; v_order_line public.purchase_order_lines%ROWTYPE;
  v_receipt jsonb; v_payload jsonb := '[]'::jsonb; v_details jsonb := '[]'::jsonb;
  v_hash text; v_new_status text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_org_role(p_organization_id,ARRAY['owner','admin'])
    OR NOT public.has_store_access(p_organization_id,p_store_id)
    OR NOT public.has_workspace_entitlement(p_organization_id,'inventory') THEN
    RAISE EXCEPTION 'Owner/admin, branch access and inventory entitlement required' USING ERRCODE='42501';
  END IF;
  SELECT * INTO v_order FROM public.purchase_orders
  WHERE organization_id=p_organization_id AND store_id=p_store_id AND id=p_order_id FOR UPDATE;
  IF NOT FOUND OR v_order.status NOT IN ('approved','partially_received') THEN
    RAISE EXCEPTION 'Purchase order must be approved before receiving' USING ERRCODE='23514';
  END IF;
  SELECT * INTO v_supplier FROM public.suppliers
  WHERE organization_id=p_organization_id AND id=v_order.supplier_id;
  IF p_invoice_number IS NULL OR length(trim(p_invoice_number))=0
    OR p_lines IS NULL OR jsonb_typeof(p_lines)<>'array' OR jsonb_array_length(p_lines)=0 THEN
    RAISE EXCEPTION 'Supplier invoice number and received lines are required' USING ERRCODE='22023';
  END IF;
  FOR v_line IN SELECT value FROM jsonb_array_elements(p_lines) LOOP
    v_product_id := (v_line->>'product_id')::uuid;
    v_qty := (v_line->>'quantity')::numeric;
    SELECT * INTO v_order_line FROM public.purchase_order_lines
    WHERE organization_id=p_organization_id AND store_id=p_store_id
      AND purchase_order_id=p_order_id AND product_id=v_product_id FOR UPDATE;
    IF NOT FOUND OR v_qty IS NULL OR v_qty<=0 OR v_qty>(v_order_line.quantity_ordered-v_order_line.quantity_received) THEN
      RAISE EXCEPTION 'Received quantity exceeds the outstanding purchase order quantity' USING ERRCODE='23514';
    END IF;
    v_cost := coalesce(nullif(v_line->>'unit_cost','')::numeric,v_order_line.unit_cost);
    v_payload := v_payload || jsonb_build_array(jsonb_build_object('product_id',v_product_id,'quantity',v_qty,'unit_cost',v_cost));
    v_details := v_details || jsonb_build_array(jsonb_build_object(
      'product_id',v_product_id,'batch_code',coalesce(v_line->>'batch_code',''),
      'supplier_lot',coalesce(v_line->>'supplier_lot',''),
      'manufactured_on',nullif(v_line->>'manufactured_on',''),
      'expires_on',nullif(v_line->>'expires_on','')
    ));
  END LOOP;
  v_hash := md5(jsonb_build_object('order',p_order_id,'invoice',trim(p_invoice_number),'lines',v_payload,'batches',v_details)::text);
  v_receipt := public.post_stock_receipt_with_batches(
    p_organization_id,p_store_id,v_supplier.name,v_supplier.id,trim(p_invoice_number),p_invoice_date,
    'manual',p_idempotency_key,v_hash,v_payload,'[]'::jsonb,v_details
  );
  -- A retried receipt must never increment the PO received quantity twice.
  IF coalesce((v_receipt->>'duplicate')::boolean,false) THEN
    RETURN jsonb_build_object('receipt_id',v_receipt->>'receipt_id','duplicate',true,'status',v_order.status);
  END IF;
  FOR v_line IN SELECT value FROM jsonb_array_elements(v_payload) LOOP
    UPDATE public.purchase_order_lines SET quantity_received=quantity_received+(v_line->>'quantity')::numeric
    WHERE organization_id=p_organization_id AND store_id=p_store_id
      AND purchase_order_id=p_order_id AND product_id=(v_line->>'product_id')::uuid;
  END LOOP;
  IF NOT EXISTS(SELECT 1 FROM public.purchase_order_lines WHERE purchase_order_id=p_order_id AND quantity_received<quantity_ordered) THEN
    v_new_status := 'received';
  ELSE v_new_status := 'partially_received'; END IF;
  UPDATE public.purchase_orders SET status=v_new_status,updated_at=now()
  WHERE organization_id=p_organization_id AND store_id=p_store_id AND id=p_order_id;
  RETURN jsonb_build_object('receipt_id',v_receipt->>'receipt_id','duplicate',coalesce((v_receipt->>'duplicate')::boolean,false),'status',v_new_status);
END $$;
REVOKE ALL ON FUNCTION public.receive_purchase_order(uuid,uuid,uuid,text,date,uuid,jsonb,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.receive_purchase_order(uuid,uuid,uuid,text,date,uuid,jsonb,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.record_supplier_payment(
  p_organization_id uuid,p_store_id uuid,p_supplier_id uuid,p_amount numeric,
  p_reference text,p_idempotency_key uuid
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_id uuid; v_balance numeric(14,2); v_hash text; v_existing public.supplier_ledger_entries%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_org_role(p_organization_id,ARRAY['owner','admin'])
    OR NOT public.has_store_access(p_organization_id,p_store_id) THEN
    RAISE EXCEPTION 'Owner/admin and branch access required' USING ERRCODE='42501';
  END IF;
  IF p_amount IS NULL OR p_amount<=0 OR p_idempotency_key IS NULL
    OR NOT EXISTS(SELECT 1 FROM public.suppliers WHERE organization_id=p_organization_id AND id=p_supplier_id) THEN
    RAISE EXCEPTION 'Valid supplier, payment amount and idempotency key are required' USING ERRCODE='22023';
  END IF;
  v_hash:=md5(jsonb_build_object('supplier',p_supplier_id,'amount',p_amount,'reference',coalesce(p_reference,''))::text);
  PERFORM pg_advisory_xact_lock(hashtextextended(p_organization_id::text||':'||p_store_id::text||':'||p_idempotency_key::text,0));
  SELECT * INTO v_existing FROM public.supplier_ledger_entries
  WHERE organization_id=p_organization_id AND store_id=p_store_id AND idempotency_key=p_idempotency_key;
  IF FOUND THEN
    IF v_existing.request_hash IS DISTINCT FROM v_hash THEN
      RAISE EXCEPTION 'Supplier payment idempotency key reused with different details' USING ERRCODE='23505';
    END IF;
    RETURN v_existing.id;
  END IF;
  SELECT coalesce(sum(amount),0) INTO v_balance FROM public.supplier_ledger_entries
  WHERE organization_id=p_organization_id AND store_id=p_store_id AND supplier_id=p_supplier_id;
  IF p_amount>v_balance THEN
    RAISE EXCEPTION 'Payment exceeds supplier outstanding balance of %',v_balance USING ERRCODE='23514';
  END IF;
  INSERT INTO public.supplier_ledger_entries(
    organization_id,store_id,supplier_id,entry_type,source_type,source_id,amount,reference,idempotency_key,request_hash,created_by
  ) VALUES(
    p_organization_id,p_store_id,p_supplier_id,'payment','supplier_payment',p_idempotency_key,-p_amount,
    coalesce(p_reference,''),p_idempotency_key,v_hash,auth.uid()
  ) RETURNING id INTO v_id;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.record_supplier_payment(uuid,uuid,uuid,numeric,text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.record_supplier_payment(uuid,uuid,uuid,numeric,text,uuid) TO authenticated;

NOTIFY pgrst,'reload schema';
