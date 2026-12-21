-- Supplier purchasing, purchase orders and product price tiers.
-- All operational writes are performed by SECURITY DEFINER RPCs with explicit tenant/branch checks.

CREATE TABLE public.purchase_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  supplier_id uuid NOT NULL,
  supplier_name_snapshot text NOT NULL,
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
  unit_cost numeric(14,4) NOT NULL CHECK (unit_cost > 0),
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

CREATE OR REPLACE FUNCTION public.guard_supplier_archive()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $guard$ 
BEGIN
  IF OLD.is_active AND NOT NEW.is_active THEN
    IF EXISTS(
      SELECT 1 FROM public.supplier_ledger_entries
      WHERE organization_id=OLD.organization_id AND supplier_id=OLD.id
      GROUP BY store_id HAVING abs(sum(amount))>0.009
    ) THEN
      RAISE EXCEPTION 'Supplier has outstanding balances and cannot be archived' USING ERRCODE='23514';
    END IF;
    IF EXISTS(SELECT 1 FROM public.purchase_orders
      WHERE organization_id=OLD.organization_id AND supplier_id=OLD.id
        AND status IN ('draft','approved','partially_received')) THEN
      RAISE EXCEPTION 'Supplier has open purchase orders and cannot be archived' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END $guard$;
CREATE TRIGGER suppliers_archive_guard
BEFORE UPDATE OF is_active ON public.suppliers
FOR EACH ROW EXECUTE FUNCTION public.guard_supplier_archive();
REVOKE ALL ON FUNCTION public.guard_supplier_archive() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE VIEW public.supplier_balance_summary WITH (security_invoker=true) AS
SELECT organization_id,store_id,supplier_id,
  coalesce(sum(amount),0)::numeric(14,2) AS outstanding_balance,
  coalesce(sum(amount) FILTER(WHERE entry_type='purchase'),0)::numeric(14,2) AS purchases_total,
  coalesce(-sum(amount) FILTER(WHERE entry_type='payment'),0)::numeric(14,2) AS payments_total,
  max(created_at) AS last_activity_at
FROM public.supplier_ledger_entries
GROUP BY organization_id,store_id,supplier_id;
GRANT SELECT ON public.supplier_balance_summary TO authenticated;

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
CREATE OR REPLACE FUNCTION public.validate_product_price_tier()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $tier_guard$
DECLARE v_precision smallint;
BEGIN
  SELECT quantity_decimal_places INTO v_precision FROM public.products
  WHERE organization_id=NEW.organization_id AND id=NEW.product_id AND is_active;
  IF NOT FOUND OR round(NEW.minimum_quantity,coalesce(v_precision,0))<>NEW.minimum_quantity THEN
    RAISE EXCEPTION 'Price tier quantity precision exceeds the product unit precision' USING ERRCODE='22023';
  END IF;
  RETURN NEW;
END $tier_guard$;
CREATE TRIGGER product_price_tier_precision_guard
BEFORE INSERT OR UPDATE ON public.product_price_tiers
FOR EACH ROW EXECUTE FUNCTION public.validate_product_price_tier();
REVOKE ALL ON FUNCTION public.validate_product_price_tier() FROM PUBLIC,anon,authenticated;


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
  USING (public.has_org_role(organization_id,ARRAY['owner','admin']) AND public.has_store_access(organization_id,store_id) AND public.has_workspace_entitlement(organization_id,'inventory'))
  WITH CHECK (public.has_org_role(organization_id,ARRAY['owner','admin']) AND public.has_store_access(organization_id,store_id) AND public.has_workspace_entitlement(organization_id,'inventory'));

-- Explicit table privileges are required in addition to RLS policies.
GRANT SELECT ON public.purchase_orders,public.purchase_order_lines,public.supplier_ledger_entries TO authenticated;
GRANT SELECT,INSERT,UPDATE ON public.product_price_tiers TO authenticated;

-- A supplier bill is recorded per received receipt line; payments reduce the
-- supplier balance. This ledger is append-only and auditable.
CREATE OR REPLACE FUNCTION public.record_supplier_purchase_entry()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_supplier_id uuid; v_amount numeric(14,2);
BEGIN
  SELECT supplier_id INTO v_supplier_id FROM public.stock_receipts
  WHERE organization_id=NEW.organization_id AND store_id=NEW.store_id AND id=NEW.receipt_id;
  IF v_supplier_id IS NOT NULL THEN
    -- Serialize payable creation with supplier payments and archive checks.
    PERFORM 1 FROM public.suppliers
    WHERE organization_id=NEW.organization_id AND id=v_supplier_id FOR UPDATE;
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
REVOKE ALL ON FUNCTION public.record_supplier_purchase_entry() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.create_purchase_order(
  p_organization_id uuid,p_store_id uuid,p_supplier_id uuid,p_order_number text,
  p_expected_on date,p_notes text,p_lines jsonb
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_order_id uuid; v_line jsonb; v_product_id uuid; v_qty numeric; v_cost numeric; v_precision smallint; v_supplier public.suppliers%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_org_role(p_organization_id,ARRAY['owner','admin'])
    OR NOT public.has_store_access(p_organization_id,p_store_id)
    OR NOT public.has_workspace_entitlement(p_organization_id,'inventory')
    OR NOT public.has_workspace_entitlement(p_organization_id,'restaurant') THEN
    RAISE EXCEPTION 'Owner/admin, branch access and inventory entitlement required' USING ERRCODE='42501';
  END IF;
  SELECT * INTO v_supplier FROM public.suppliers WHERE organization_id=p_organization_id AND id=p_supplier_id AND is_active FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Active supplier not found' USING ERRCODE='23503'; END IF;
  IF p_order_number IS NULL OR length(trim(p_order_number))=0 OR p_lines IS NULL
    OR jsonb_typeof(p_lines)<>'array' OR jsonb_array_length(p_lines)=0 THEN
    RAISE EXCEPTION 'Order number and at least one line are required' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.purchase_orders(organization_id,store_id,supplier_id,supplier_name_snapshot,order_number,expected_on,notes,created_by)
  VALUES(p_organization_id,p_store_id,p_supplier_id,v_supplier.name,trim(p_order_number),p_expected_on,coalesce(p_notes,''),auth.uid())
  RETURNING id INTO v_order_id;
  FOR v_line IN SELECT value FROM jsonb_array_elements(p_lines) LOOP
    v_product_id := (v_line->>'product_id')::uuid;
    v_qty := (v_line->>'quantity')::numeric;
    v_cost := (v_line->>'unit_cost')::numeric;
    SELECT quantity_decimal_places INTO v_precision FROM public.products
    WHERE organization_id=p_organization_id AND id=v_product_id AND is_active;
    IF NOT FOUND OR v_qty IS NULL OR v_qty<=0 OR v_cost IS NULL OR v_cost<=0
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

CREATE OR REPLACE FUNCTION public.cancel_purchase_order(p_organization_id uuid,p_store_id uuid,p_order_id uuid,p_reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $cancel$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_org_role(p_organization_id,ARRAY['owner','admin'])
    OR NOT public.has_store_access(p_organization_id,p_store_id) THEN
    RAISE EXCEPTION 'Owner/admin and branch access required' USING ERRCODE='42501';
  END IF;
  IF p_reason IS NULL OR length(trim(p_reason))<3 THEN
    RAISE EXCEPTION 'A cancellation reason is required' USING ERRCODE='22023';
  END IF;
  UPDATE public.purchase_orders SET status='cancelled',notes=concat_ws(chr(10),nullif(notes,''),'Cancelled: '||trim(p_reason)),updated_at=now()
  WHERE organization_id=p_organization_id AND store_id=p_store_id AND id=p_order_id
    AND status IN ('draft','approved','partially_received');
  IF NOT FOUND THEN RAISE EXCEPTION 'Purchase order cannot be cancelled in its current status' USING ERRCODE='23514'; END IF;
END $cancel$;
REVOKE ALL ON FUNCTION public.cancel_purchase_order(uuid,uuid,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.cancel_purchase_order(uuid,uuid,uuid,text) TO authenticated;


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
  WHERE organization_id=p_organization_id AND id=v_order.supplier_id AND is_active FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Supplier is inactive; reactivate it before receiving this purchase order' USING ERRCODE='23514'; END IF;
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
    OR NOT public.has_store_access(p_organization_id,p_store_id)
    OR NOT public.has_workspace_entitlement(p_organization_id,'inventory') THEN
    RAISE EXCEPTION 'Owner/admin, branch access and inventory entitlement required' USING ERRCODE='42501';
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
  -- Lock the supplier row so concurrent receipts/payments cannot both
  -- validate against the same stale payable balance.
  PERFORM 1 FROM public.suppliers WHERE organization_id=p_organization_id AND id=p_supplier_id FOR UPDATE;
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

-- Restaurant recipes and ingredient-based inventory consumption.
CREATE TABLE public.restaurant_recipes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL, store_id uuid NOT NULL,
  menu_item_id uuid NOT NULL, is_active boolean NOT NULL DEFAULT true, instructions text NOT NULL DEFAULT '',
  updated_by uuid REFERENCES auth.users(id), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(organization_id,store_id,id), UNIQUE(organization_id,store_id,menu_item_id),
  FOREIGN KEY(organization_id,store_id) REFERENCES public.stores(organization_id,id) ON DELETE CASCADE,
  FOREIGN KEY(organization_id,menu_item_id) REFERENCES public.restaurant_menu_items(organization_id,id) ON DELETE CASCADE
);
CREATE TABLE public.restaurant_recipe_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL, store_id uuid NOT NULL, recipe_id uuid NOT NULL,
  ingredient_product_id uuid NOT NULL, ingredient_name_snapshot text NOT NULL,
  quantity_per_serving numeric(14,3) NOT NULL CHECK(quantity_per_serving>0),
  UNIQUE(recipe_id,ingredient_product_id),
  FOREIGN KEY(organization_id,store_id,recipe_id) REFERENCES public.restaurant_recipes(organization_id,store_id,id) ON DELETE CASCADE,
  FOREIGN KEY(organization_id,ingredient_product_id) REFERENCES public.products(organization_id,id) ON DELETE RESTRICT
);
CREATE INDEX restaurant_recipe_lines_recipe_idx ON public.restaurant_recipe_lines(organization_id,store_id,recipe_id);
ALTER TABLE public.restaurant_recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_recipe_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY restaurant_recipes_branch_read ON public.restaurant_recipes FOR SELECT TO authenticated USING(public.is_active_member(organization_id) AND public.has_store_access(organization_id,store_id));
CREATE POLICY restaurant_recipe_lines_branch_read ON public.restaurant_recipe_lines FOR SELECT TO authenticated USING(public.is_active_member(organization_id) AND public.has_store_access(organization_id,store_id));
REVOKE ALL ON public.restaurant_recipes FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.restaurant_recipe_lines FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.restaurant_recipes,public.restaurant_recipe_lines TO authenticated;

CREATE OR REPLACE FUNCTION public.save_restaurant_recipe(p_organization_id uuid,p_store_id uuid,p_menu_item_id uuid,p_instructions text,p_lines jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_recipe_id uuid; v_line jsonb; v_product_id uuid; v_qty numeric; v_precision smallint; v_menu_product uuid; v_menu_price numeric; v_menu_tracks_imei boolean; v_menu_tracks_serial boolean; v_ingredient_tracks_imei boolean; v_ingredient_tracks_serial boolean;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_org_role(p_organization_id,ARRAY['owner','admin'])
    OR NOT public.has_store_access(p_organization_id,p_store_id)
    OR NOT public.has_workspace_entitlement(p_organization_id,'inventory') THEN
    RAISE EXCEPTION 'Owner/admin, branch access and inventory entitlement required' USING ERRCODE='42501';
  END IF;
  SELECT mi.inventory_product_id,mi.price,p.tracks_imei,p.tracks_serial INTO v_menu_product,v_menu_price,v_menu_tracks_imei,v_menu_tracks_serial FROM public.restaurant_menu_items mi JOIN public.products p ON p.organization_id=mi.organization_id AND p.id=mi.inventory_product_id
  WHERE mi.organization_id=p_organization_id AND mi.id=p_menu_item_id;
  IF NOT FOUND OR v_menu_product IS NULL THEN RAISE EXCEPTION 'Menu item must link to a catalogue product' USING ERRCODE='23514'; END IF;
  IF coalesce(v_menu_tracks_imei,false) OR coalesce(v_menu_tracks_serial,false) THEN
    RAISE EXCEPTION 'A recipe menu SKU cannot be IMEI/serial tracked' USING ERRCODE='23514';
  END IF;
  IF EXISTS(SELECT 1 FROM public.store_inventory WHERE organization_id=p_organization_id AND store_id=p_store_id AND product_id=v_menu_product AND quantity_on_hand>0) THEN
    RAISE EXCEPTION 'The menu SKU already has stock. Clear or reconcile its stock before switching it to recipe-based ingredient depletion.' USING ERRCODE='23514';
  END IF;
  IF p_lines IS NULL OR jsonb_typeof(p_lines)<>'array' OR jsonb_array_length(p_lines)=0 THEN
    RAISE EXCEPTION 'Recipe must contain at least one ingredient' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.restaurant_recipes(organization_id,store_id,menu_item_id,instructions,updated_by)
  VALUES(p_organization_id,p_store_id,p_menu_item_id,coalesce(p_instructions,''),auth.uid())
  ON CONFLICT(organization_id,store_id,menu_item_id) DO UPDATE
    SET is_active=true,instructions=excluded.instructions,updated_by=auth.uid(),updated_at=now()
  RETURNING id INTO v_recipe_id;
  DELETE FROM public.restaurant_recipe_lines WHERE organization_id=p_organization_id AND store_id=p_store_id AND recipe_id=v_recipe_id;
  INSERT INTO public.store_inventory(organization_id,store_id,product_id,quantity_on_hand,selling_price,purchase_price,average_cost,average_cost_source)
  VALUES(p_organization_id,p_store_id,v_menu_product,0,v_menu_price,0,0,'manual_estimate')
  ON CONFLICT(organization_id,store_id,product_id) DO UPDATE SET selling_price=excluded.selling_price,updated_at=now();
  FOR v_line IN SELECT value FROM jsonb_array_elements(p_lines) LOOP
    v_product_id:=(v_line->>'product_id')::uuid; v_qty:=(v_line->>'quantity_per_serving')::numeric;
    SELECT quantity_decimal_places,tracks_imei,tracks_serial INTO v_precision,v_ingredient_tracks_imei,v_ingredient_tracks_serial FROM public.products
    WHERE organization_id=p_organization_id AND id=v_product_id AND is_active;
    IF NOT FOUND OR v_qty IS NULL OR v_qty<=0 OR round(v_qty,v_precision)<>v_qty OR v_product_id=v_menu_product
      OR coalesce(v_ingredient_tracks_imei,false) OR coalesce(v_ingredient_tracks_serial,false) THEN
      RAISE EXCEPTION 'Recipe ingredient must be active, untracked and use valid product quantity precision' USING ERRCODE='22023';
    END IF;
    INSERT INTO public.restaurant_recipe_lines(organization_id,store_id,recipe_id,ingredient_product_id,ingredient_name_snapshot,quantity_per_serving)
    SELECT p_organization_id,p_store_id,v_recipe_id,p.id,p.name,v_qty FROM public.products p
    WHERE p.organization_id=p_organization_id AND p.id=v_product_id;
  END LOOP;
  RETURN v_recipe_id;
END $$;
REVOKE ALL ON FUNCTION public.save_restaurant_recipe(uuid,uuid,uuid,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_restaurant_recipe(uuid,uuid,uuid,text,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.snapshot_sale_line_cost()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $function$
DECLARE v_recipe_cost numeric(14,4); v_cost_complete boolean; v_manual_estimate boolean; v_has_recipe boolean;
BEGIN
  SELECT EXISTS(
    SELECT 1 FROM public.restaurant_menu_items mi
    JOIN public.restaurant_recipes r ON r.organization_id=mi.organization_id AND r.menu_item_id=mi.id
      AND r.organization_id=NEW.organization_id AND r.store_id=NEW.store_id AND r.is_active
    WHERE mi.organization_id=NEW.organization_id AND mi.inventory_product_id=NEW.product_id
  ) INTO v_has_recipe;
  IF v_has_recipe THEN
    SELECT sum(rl.quantity_per_serving*coalesce(si.average_cost,0)),
      bool_and(si.average_cost>0 AND si.average_cost_source='receipt_weighted_average'),
      bool_or(si.average_cost_source='manual_estimate')
    INTO v_recipe_cost,v_cost_complete,v_manual_estimate
    FROM public.restaurant_menu_items mi
    JOIN public.restaurant_recipes r ON r.organization_id=mi.organization_id AND r.menu_item_id=mi.id
      AND r.organization_id=NEW.organization_id AND r.store_id=NEW.store_id AND r.is_active
    JOIN public.restaurant_recipe_lines rl ON rl.organization_id=r.organization_id AND rl.store_id=r.store_id AND rl.recipe_id=r.id
    LEFT JOIN public.store_inventory si ON si.organization_id=rl.organization_id AND si.store_id=r.store_id AND si.product_id=rl.ingredient_product_id
    WHERE mi.organization_id=NEW.organization_id AND mi.inventory_product_id=NEW.product_id;
    NEW.unit_cost_snapshot:=coalesce(v_recipe_cost,0);
    NEW.cost_source_snapshot:=CASE WHEN coalesce(v_cost_complete,false) THEN 'receipt_weighted_average' WHEN coalesce(v_manual_estimate,false) THEN 'manual_estimate' ELSE 'legacy_purchase_price' END;
    NEW.cogs_total:=round(NEW.unit_cost_snapshot*NEW.quantity,2);
    RETURN NEW;
  END IF;
  SELECT coalesce(average_cost,0),average_cost_source INTO NEW.unit_cost_snapshot,NEW.cost_source_snapshot
  FROM public.store_inventory WHERE organization_id=NEW.organization_id AND store_id=NEW.store_id AND product_id=NEW.product_id;
  NEW.unit_cost_snapshot:=coalesce(NEW.unit_cost_snapshot,0);
  NEW.cost_source_snapshot:=coalesce(NEW.cost_source_snapshot,'unknown');
  NEW.cogs_total:=round(NEW.unit_cost_snapshot*NEW.quantity,2);
  RETURN NEW;
END $function$;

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
  p_payments jsonb DEFAULT NULL,
  p_customer_tier text DEFAULT 'retail'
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
  v_tier_price numeric(14,2);
  v_recipe_id uuid;
  v_has_recipe boolean := false;
  v_is_restaurant_menu boolean := false;
  v_component record;
  v_component_qty numeric(14,6);
  v_component_precision smallint;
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
    v_recipe_id := NULL;
    v_has_recipe := false;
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
    SELECT r.id INTO v_recipe_id
    FROM public.restaurant_menu_items mi
    JOIN public.restaurant_recipes r ON r.organization_id=mi.organization_id AND r.menu_item_id=mi.id
      AND r.organization_id=p_organization_id AND r.store_id=p_store_id AND r.is_active
    WHERE mi.organization_id=p_organization_id AND mi.inventory_product_id=v_product_id
    LIMIT 1;
    v_has_recipe := FOUND;
    SELECT EXISTS(
      SELECT 1 FROM public.restaurant_menu_items mi
      WHERE mi.organization_id=p_organization_id AND mi.inventory_product_id=v_product_id
    ) INTO v_is_restaurant_menu;
    IF v_inv.quantity_on_hand < v_qty AND NOT v_has_recipe THEN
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
    IF coalesce(p_customer_tier,'retail') NOT IN ('retail','wholesale') THEN
      RAISE EXCEPTION 'Unsupported customer price tier' USING ERRCODE='22023';
    END IF;
    IF NOT v_is_restaurant_menu THEN
      SELECT tier.unit_price INTO v_tier_price
      FROM public.product_price_tiers tier
      WHERE tier.organization_id=p_organization_id AND tier.store_id=p_store_id
        AND tier.product_id=v_product_id AND tier.tier_code=coalesce(p_customer_tier,'retail')
        AND tier.minimum_quantity<=v_qty
      ORDER BY tier.minimum_quantity DESC LIMIT 1;
      IF FOUND THEN v_unit_price := v_tier_price; END IF;
    END IF;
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

    IF v_has_recipe THEN
      -- Ingredient rows are locked and depleted in stable product order. The
      -- invoice line remains the menu SKU, while the recipe drives physical stock.
      FOR v_component IN
        SELECT rl.ingredient_product_id,rl.quantity_per_serving
        FROM public.restaurant_recipe_lines rl
        WHERE rl.organization_id=p_organization_id AND rl.store_id=p_store_id AND rl.recipe_id=v_recipe_id
        ORDER BY rl.ingredient_product_id
      LOOP
        SELECT si.quantity_on_hand,p.quantity_decimal_places
        INTO v_inv.quantity_on_hand,v_component_precision
        FROM public.store_inventory si
        JOIN public.products p ON p.organization_id=si.organization_id AND p.id=si.product_id
        WHERE si.organization_id=p_organization_id AND si.store_id=p_store_id
          AND si.product_id=v_component.ingredient_product_id AND p.is_active
        FOR UPDATE OF si;
        IF NOT FOUND THEN
          RAISE EXCEPTION 'Recipe ingredient % is not stocked in this branch',v_component.ingredient_product_id USING ERRCODE='23514';
        END IF;
        v_component_qty:=v_qty*v_component.quantity_per_serving;
        IF round(v_component_qty,coalesce(v_component_precision,0))<>v_component_qty THEN
          RAISE EXCEPTION 'Recipe ingredient quantity precision exceeds its configured unit precision' USING ERRCODE='22023';
        END IF;
        IF v_inv.quantity_on_hand<v_component_qty THEN
          RAISE EXCEPTION 'Insufficient ingredient stock for product %',v_component.ingredient_product_id USING ERRCODE='23514';
        END IF;
        UPDATE public.store_inventory SET quantity_on_hand=quantity_on_hand-v_component_qty,updated_at=now()
        WHERE organization_id=p_organization_id AND store_id=p_store_id AND product_id=v_component.ingredient_product_id;
        INSERT INTO public.stock_movements(
          organization_id,store_id,product_id,quantity_delta,movement_type,source_type,source_id,reason,actor_id
        ) VALUES(
          p_organization_id,p_store_id,v_component.ingredient_product_id,-v_component_qty,
          'sale','sale',v_sale_id,'Restaurant recipe sale '||v_invoice_number,auth.uid()
        );
      END LOOP;
    ELSE
      UPDATE public.store_inventory
      SET quantity_on_hand = quantity_on_hand - v_qty,
          updated_at = now()
      WHERE organization_id = p_organization_id
        AND store_id = p_store_id
        AND product_id = v_product_id;
    END IF;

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

    IF NOT v_has_recipe THEN
      INSERT INTO public.stock_movements (
        organization_id, store_id, product_id, quantity_delta,
        movement_type, source_type, source_id, reason, actor_id
      ) VALUES (
        p_organization_id, p_store_id, v_product_id, -v_qty,
        'sale', 'sale', v_sale_id, 'Sale ' || v_invoice_number, auth.uid()
      );
    END IF;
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


REVOKE ALL ON FUNCTION public.create_sale_quantity(uuid,uuid,uuid,text,text,text,text,text,text,uuid,text,jsonb,jsonb,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_sale_quantity(uuid,uuid,uuid,text,text,text,text,text,text,uuid,text,jsonb,jsonb,text) TO authenticated;
-- Preserve the historical 13-argument RPC contract while routing it through
-- the new retail/recipe-aware engine. Exact-arity calls remain deterministic.
CREATE OR REPLACE FUNCTION public.create_sale_quantity(
  p_organization_id uuid,p_store_id uuid,p_customer_id uuid,p_customer_name text,
  p_customer_phone text,p_customer_address text,p_customer_state_code text,p_customer_gstin text,
  p_payment_method text,p_idempotency_key uuid,p_request_hash text,p_lines jsonb,p_payments jsonb DEFAULT NULL
) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $wrapper$
  SELECT public.create_sale_quantity(
    p_organization_id,p_store_id,p_customer_id,p_customer_name,p_customer_phone,p_customer_address,
    p_customer_state_code,p_customer_gstin,p_payment_method,p_idempotency_key,p_request_hash,
    p_lines,p_payments,'retail'
  );
$wrapper$;
REVOKE ALL ON FUNCTION public.create_sale_quantity(uuid,uuid,uuid,text,text,text,text,text,text,uuid,text,jsonb,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_sale_quantity(uuid,uuid,uuid,text,text,text,text,text,text,uuid,text,jsonb,jsonb) TO authenticated;


NOTIFY pgrst,'reload schema';
