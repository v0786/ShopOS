CREATE TABLE public.mobile_products (
  organization_id uuid NOT NULL,
  product_id uuid NOT NULL,
  warranty_months smallint NOT NULL CHECK (warranty_months >= 0),
  accessory_type text CHECK (accessory_type IN
    ('charger','cable','earphone','headphone','case','screen-guard','power-bank','spare-part','other')),
  PRIMARY KEY (organization_id,product_id),
  FOREIGN KEY (organization_id,product_id) REFERENCES public.products(organization_id,id)
);

CREATE TABLE public.mobile_warranties (
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  sale_line_id uuid PRIMARY KEY,
  warranty_months smallint NOT NULL CHECK (warranty_months >= 0),
  sold_on date NOT NULL,
  expires_on date GENERATED ALWAYS AS
    (CASE WHEN warranty_months > 0 THEN (sold_on + make_interval(months => warranty_months))::date END) STORED,
  FOREIGN KEY (organization_id,store_id,sale_line_id) REFERENCES public.sale_lines(organization_id,store_id,id)
);
CREATE INDEX mobile_warranty_history ON public.mobile_warranties(organization_id,store_id,sold_on DESC,sale_line_id);
CREATE TRIGGER mobile_warranty_immutable BEFORE UPDATE OR DELETE ON public.mobile_warranties
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_event_mutation();

CREATE TABLE public.mobile_requests (
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  idempotency_key uuid NOT NULL,
  actor_id uuid NOT NULL REFERENCES auth.users(id),
  request_hash text NOT NULL,
  result jsonb NOT NULL,
  PRIMARY KEY (organization_id,store_id,idempotency_key),
  FOREIGN KEY (organization_id,store_id) REFERENCES public.stores(organization_id,id)
);
ALTER TABLE public.mobile_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mobile_warranties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mobile_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mobile_products,public.mobile_warranties,public.mobile_requests FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.require_mobile_access(p_organization_id uuid,p_store_id uuid,p_roles text[])
RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  actor uuid := public.require_workspace_access(p_organization_id,p_store_id,'inventory',p_roles);
BEGIN
  IF p_store_id IS NULL OR NOT ('stock'=ANY(public.workspace_modules(p_organization_id)))
     OR EXISTS (SELECT FROM public.workspace_configuration WHERE organization_id=p_organization_id AND industry <> 'mobile')
  THEN RAISE EXCEPTION 'Mobile workspace unavailable' USING ERRCODE='42501'; END IF;
  RETURN actor;
END;
$$;
REVOKE ALL ON FUNCTION public.require_mobile_access(uuid,uuid,text[]) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.guard_mobile_tracking() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF EXISTS (SELECT FROM public.mobile_products WHERE organization_id=OLD.organization_id AND product_id=OLD.id)
    AND (NEW.tracks_imei,NEW.tracks_serial,NEW.is_service,NEW.unit_code,NEW.unit)
        IS DISTINCT FROM (OLD.tracks_imei,OLD.tracks_serial,OLD.is_service,OLD.unit_code,OLD.unit)
  THEN RAISE EXCEPTION 'Mobile tracking is immutable' USING ERRCODE='23514'; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER mobile_product_identity BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.guard_mobile_tracking();

CREATE FUNCTION public.check_mobile_unit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  product public.products%ROWTYPE;
BEGIN
  SELECT catalog.* INTO product FROM public.products catalog JOIN public.mobile_products mobile
    ON mobile.organization_id=catalog.organization_id AND mobile.product_id=catalog.id
    WHERE catalog.organization_id=NEW.organization_id AND catalog.id=NEW.product_id;
  IF NOT FOUND THEN RETURN NEW; END IF;
  IF product.tracks_imei IS DISTINCT FROM (NEW.imei IS NOT NULL)
    OR product.tracks_serial IS DISTINCT FROM (NEW.serial_number IS NOT NULL)
    OR (NEW.serial_number IS NOT NULL AND length(trim(NEW.serial_number)) NOT BETWEEN 1 AND 100)
    OR NOT EXISTS (SELECT FROM public.stock_receipt_lines receipt
      WHERE receipt.organization_id=NEW.organization_id AND receipt.store_id=NEW.store_id
        AND receipt.product_id=NEW.product_id AND receipt.id=NEW.receipt_line_id
        AND receipt.quantity=1 AND receipt.unit_cost=NEW.cost_basis)
    OR EXISTS (SELECT FROM public.inventory_units WHERE receipt_line_id=NEW.receipt_line_id)
  THEN RAISE EXCEPTION 'Device must match a unique receipt line' USING ERRCODE='23514'; END IF;
  RETURN NEW;
END;
$$;
CREATE INDEX mobile_receipt_unit ON public.inventory_units(receipt_line_id) WHERE receipt_line_id IS NOT NULL;
CREATE TRIGGER mobile_unit_identity BEFORE INSERT ON public.inventory_units
  FOR EACH ROW EXECUTE FUNCTION public.check_mobile_unit();

CREATE FUNCTION public.check_mobile_stock() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF EXISTS (SELECT FROM public.mobile_products mobile
    JOIN public.products product ON product.id=mobile.product_id AND product.organization_id=mobile.organization_id
    WHERE mobile.organization_id=NEW.organization_id AND mobile.product_id=NEW.product_id
      AND (product.tracks_imei OR product.tracks_serial))
    AND (SELECT quantity_on_hand FROM public.store_inventory
      WHERE organization_id=NEW.organization_id AND store_id=NEW.store_id AND product_id=NEW.product_id)
      IS DISTINCT FROM (SELECT count(*) FROM public.inventory_units
      WHERE organization_id=NEW.organization_id AND store_id=NEW.store_id AND product_id=NEW.product_id AND status='in_stock')
  THEN RAISE EXCEPTION 'Serialized stock and units must balance' USING ERRCODE='23514'; END IF;
  RETURN NULL;
END;
$$;
CREATE INDEX mobile_available_units ON public.inventory_units(organization_id,store_id,product_id) WHERE status='in_stock';
CREATE CONSTRAINT TRIGGER mobile_stock_matches_units AFTER INSERT OR UPDATE OF quantity_on_hand ON public.store_inventory
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.check_mobile_stock();
CREATE CONSTRAINT TRIGGER mobile_units_match_stock AFTER INSERT OR UPDATE OF status ON public.inventory_units
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.check_mobile_stock();

CREATE FUNCTION public.snapshot_mobile_warranty() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  term smallint;
BEGIN
  SELECT warranty_months INTO term FROM public.mobile_products
    WHERE organization_id=NEW.organization_id AND product_id=NEW.product_id;
  IF NOT FOUND THEN RETURN NEW; END IF;
  IF NEW.quantity<>trunc(NEW.quantity) OR NOT ('sales'=ANY(public.workspace_modules(NEW.organization_id))) THEN
    RAISE EXCEPTION 'Mobile sale requires authorized whole pieces' USING ERRCODE='23514';
  END IF;
  INSERT INTO public.mobile_warranties(organization_id,store_id,sale_line_id,warranty_months,sold_on)
    VALUES(NEW.organization_id,NEW.store_id,NEW.id,term,(now() AT TIME ZONE 'Asia/Kolkata')::date);
  RETURN NEW;
END;
$$;
CREATE TRIGGER mobile_warranty_at_sale AFTER INSERT ON public.sale_lines
  FOR EACH ROW EXECUTE FUNCTION public.snapshot_mobile_warranty();

CREATE FUNCTION public.mobile_return_disposition() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  tracked_unit uuid;
BEGIN
  SELECT line.inventory_unit_id INTO tracked_unit FROM public.sale_lines line
    JOIN public.mobile_warranties warranty ON warranty.sale_line_id=line.id
    WHERE line.id=NEW.sale_line_id AND line.organization_id=NEW.organization_id AND line.store_id=NEW.store_id;
  IF NOT FOUND THEN RETURN NEW; END IF;
  IF NEW.quantity<>trunc(NEW.quantity) THEN RAISE EXCEPTION 'Whole pieces required' USING ERRCODE='23514'; END IF;
  IF tracked_unit IS NOT NULL AND NEW.disposition <> 'restock' THEN
    UPDATE public.inventory_units SET status=CASE WHEN NEW.disposition='damaged' THEN 'returned' ELSE 'written_off' END
      WHERE organization_id=NEW.organization_id AND store_id=NEW.store_id AND id=tracked_unit AND status='sold';
    IF NOT FOUND THEN RAISE EXCEPTION 'Device unavailable' USING ERRCODE='23514'; END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER mobile_return_status AFTER INSERT ON public.sale_return_lines
  FOR EACH ROW EXECUTE FUNCTION public.mobile_return_disposition();
REVOKE ALL ON FUNCTION public.guard_mobile_tracking(),public.check_mobile_unit(),public.check_mobile_stock(),
  public.snapshot_mobile_warranty(),public.mobile_return_disposition() FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.mobile_receive(org uuid,branch uuid,command jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $$
DECLARE
  supplier uuid := (command->>'supplierId')::uuid;
  order_lines jsonb := '[]';
  item jsonb;
  product public.products%ROWTYPE;
  cost numeric;
  quantity numeric;
  device_imei text;
  serial text;
  po uuid;
  receipt jsonb;
  receipt_line uuid;
BEGIN
  IF NOT EXISTS (SELECT FROM public.suppliers WHERE organization_id=org AND id=supplier AND is_active AND NOT is_archived)
    OR coalesce(length(trim(command->>'invoiceNumber')),0) NOT BETWEEN 1 AND 100
    OR coalesce(command->>'invoiceDate','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
  THEN RAISE EXCEPTION 'Invalid supplier or invoice' USING ERRCODE='22023'; END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(command->'lines') LOOP
    SELECT catalog.* INTO product FROM public.products catalog JOIN public.mobile_products mobile
      ON mobile.product_id=catalog.id AND mobile.organization_id=catalog.organization_id
      WHERE catalog.organization_id=org AND catalog.id=(item->>'productId')::uuid AND catalog.is_active;
    IF NOT FOUND OR coalesce(item->>'quantity','') !~ '^[1-9][0-9]{0,9}$'
       OR coalesce(item->>'unitCost','') !~ '^[0-9]{1,10}([.][0-9]{1,4})?$'
    THEN RAISE EXCEPTION 'Invalid mobile purchase line' USING ERRCODE='22023'; END IF;
    quantity := (item->>'quantity')::numeric;
    cost := public.stock_amount((item->>'unitCost')::numeric);
    device_imei := nullif(trim(item->>'imei'),'');
    serial := nullif(trim(item->>'serialNumber'),'');
    IF product.tracks_imei <> (device_imei IS NOT NULL) OR product.tracks_serial <> (serial IS NOT NULL)
      OR device_imei !~ '^[0-9]{15}$' OR length(serial)>100
      OR ((product.tracks_imei OR product.tracks_serial) AND quantity<>1) OR round(cost*quantity,2)<=0
    THEN RAISE EXCEPTION 'Identifier or quantity does not match product' USING ERRCODE='22023'; END IF;
    order_lines := order_lines || jsonb_build_object('product_id',product.id,'quantity',quantity,'unit_cost',cost);
  END LOOP;
  po := (public.create_purchase_order(org,branch,supplier,gen_random_uuid(),order_lines)->>'purchase_order_id')::uuid;
  receipt := public.receive_purchase_order(org,branch,po,command->>'invoiceNumber',
    (command->>'invoiceDate')::date,gen_random_uuid(),po::text);
  FOR item IN SELECT value FROM jsonb_array_elements(command->'lines') LOOP
    device_imei := nullif(trim(item->>'imei'),'');
    serial := nullif(trim(item->>'serialNumber'),'');
    IF device_imei IS NULL AND serial IS NULL THEN CONTINUE; END IF;
    SELECT line.id INTO STRICT receipt_line FROM public.stock_receipt_lines line
      WHERE line.organization_id=org AND line.store_id=branch AND line.receipt_id=(receipt->>'receipt_id')::uuid
        AND line.product_id=(item->>'productId')::uuid AND line.unit_cost=(item->>'unitCost')::numeric
        AND NOT EXISTS (SELECT FROM public.inventory_units unit WHERE unit.receipt_line_id=line.id)
      ORDER BY line.id LIMIT 1;
    PERFORM public.create_inventory_unit(org,branch,(item->>'productId')::uuid,receipt_line,
      device_imei,serial,NULL,NULL,(item->>'unitCost')::numeric);
  END LOOP;
  RETURN jsonb_build_object('purchaseOrderId',po,'receiptId',receipt->>'receipt_id','total',receipt->>'payable_added');
END;
$$;
REVOKE ALL ON FUNCTION public.mobile_receive(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.mobile_checkout(org uuid,branch uuid,command jsonb,manager boolean)
RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $$
DECLARE
  sale_id_input uuid;
  sale_lines_input jsonb := '[]';
  item jsonb;
  payment uuid;
  invoice public.sales%ROWTYPE;
  unit_id uuid;
BEGIN
  IF command->>'action'='sale' THEN
    IF coalesce(command->>'cash','') !~ '^[0-9]{1,12}([.][0-9]{1,2})?$' OR command ? 'tenders' THEN
      RAISE EXCEPTION 'Expected cash received' USING ERRCODE='22023';
    END IF;
    FOR item IN SELECT value FROM jsonb_array_elements(command->'lines') LOOP
      unit_id := (item->>'unitId')::uuid;
      IF coalesce(item->>'quantity','') !~ '^[1-9][0-9]{0,9}$' OR NOT EXISTS (
        SELECT FROM public.mobile_products mobile JOIN public.products product ON product.id=mobile.product_id
          WHERE mobile.organization_id=org AND product.id=(item->>'productId')::uuid AND product.is_active
            AND (product.tracks_imei OR product.tracks_serial)=(unit_id IS NOT NULL)
      ) THEN RAISE EXCEPTION 'Invalid mobile sale line' USING ERRCODE='22023'; END IF;
      sale_lines_input := sale_lines_input || jsonb_build_object('product_id',item->>'productId',
        'inventory_unit_id',unit_id,'quantity',item->>'quantity');
    END LOOP;
    sale_id_input := (public.post_sale(org,branch,(command->>'customerId')::uuid,gen_random_uuid(),
      'mobile',sale_lines_input,jsonb_build_array(jsonb_build_object('method','cash','amount',command->>'cash')),
      coalesce((command->>'interState')::boolean,false),NULL)->>'sale_id')::uuid;
  ELSE
    sale_id_input := (command->>'saleId')::uuid;
  END IF;
  SELECT * INTO invoice FROM public.sales sale
    WHERE sale.organization_id=org AND sale.store_id=branch AND sale.id=sale_id_input AND sale.payment_method='cash'
      AND EXISTS (SELECT FROM public.sale_lines line JOIN public.mobile_warranties warranty ON warranty.sale_line_id=line.id
        WHERE line.sale_id=sale.id) FOR UPDATE;
  IF NOT FOUND OR invoice.payment_status<>'recorded_unverified' THEN
    RAISE EXCEPTION 'Pending mobile cash invoice required' USING ERRCODE='23514';
  END IF;
  IF manager THEN
    SELECT id INTO STRICT payment FROM public.sale_payments WHERE sale_id=invoice.id AND payment_method='cash';
    PERFORM public.reconcile_sale_payment(org,branch,payment,'');
    invoice.payment_status := 'confirmed';
  END IF;
  RETURN jsonb_build_object('saleId',invoice.id,'invoiceNumber',invoice.invoice_number,
    'total',invoice.total::text,'paymentStatus',invoice.payment_status);
END;
$$;
REVOKE ALL ON FUNCTION public.mobile_checkout(uuid,uuid,jsonb,boolean) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.post_mobile_command(p_organization_id uuid,p_store_id uuid,p_idempotency_key uuid,p_command jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  org uuid := p_organization_id;
  branch uuid := p_store_id;
  actor uuid := public.require_mobile_access(org,branch,ARRAY['owner','admin','staff']);
  manager boolean := public.has_org_role(org,ARRAY['owner','admin']);
  modules text[] := public.workspace_modules(org);
  operation text := p_command->>'action';
  fingerprint text := public.stock_request_hash(p_idempotency_key,'mobile',p_command);
  prior public.mobile_requests%ROWTYPE;
  result jsonb;
  entity uuid;
  entry_name text := trim(p_command->>'name');
  tracking text := p_command->>'tracking';
  rate numeric;
  original public.sale_lines%ROWTYPE;
  credit_note jsonb;
  refund jsonb;
BEGIN
  IF operation IS NULL OR operation NOT IN ('product','customer','supplier','purchase','sale','confirm','return') THEN
    RAISE EXCEPTION 'Unknown operation' USING ERRCODE='22023';
  END IF;
  IF (NOT manager AND operation NOT IN ('sale','customer'))
    OR (operation IN ('supplier','purchase') AND NOT ('purchases'=ANY(modules)))
    OR ((operation='customer' OR (operation='sale' AND p_command->>'customerId' IS NOT NULL)) AND NOT ('crm'=ANY(modules)))
    OR (operation IN ('sale','confirm','return') AND NOT ('sales'=ANY(modules)))
    OR (operation='sale' AND EXISTS (SELECT FROM public.workspace_configuration
      WHERE organization_id=org AND NOT ('cash'=ANY(payment_methods))))
  THEN RAISE EXCEPTION 'Mobile action denied' USING ERRCODE='42501'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(org::text||':mobile:'||p_idempotency_key::text,0));
  SELECT * INTO prior FROM public.mobile_requests
    WHERE organization_id=org AND store_id=branch AND idempotency_key=p_idempotency_key;
  IF FOUND THEN
    IF prior.actor_id<>actor OR prior.request_hash<>fingerprint THEN
      RAISE EXCEPTION 'Request key mismatch' USING ERRCODE='23505';
    END IF;
    RETURN prior.result || jsonb_build_object('duplicate',true);
  END IF;
  IF operation IN ('product','supplier','customer') AND coalesce(length(entry_name),0) NOT BETWEEN 1 AND 160 THEN
    RAISE EXCEPTION 'Name required' USING ERRCODE='22023';
  END IF;
  IF operation IN ('purchase','sale') AND (jsonb_typeof(p_command->'lines') IS DISTINCT FROM 'array'
    OR jsonb_array_length(p_command->'lines') NOT BETWEEN 1 AND 200)
  THEN RAISE EXCEPTION 'Lines required' USING ERRCODE='22023'; END IF;
  CASE operation
    WHEN 'product' THEN
      IF tracking IS NULL OR tracking NOT IN ('imei','serial','none')
        OR (tracking='none' AND nullif(trim(p_command->>'accessoryType'),'') IS NULL)
        OR (tracking<>'none' AND (nullif(trim(p_command->>'brand'),'') IS NULL OR nullif(trim(p_command->>'model'),'') IS NULL))
        OR coalesce(p_command->>'sellingPrice','') !~ '^[0-9]{1,12}([.][0-9]{1,2})?$'
        OR (p_command->>'sellingPrice')::numeric<=0
        OR coalesce(p_command->>'warrantyMonths','') !~ '^[0-9]{1,5}$'
        OR p_command->>'gstRate' !~ '^[0-9]{1,3}([.][0-9]{1,2})?$'
      THEN RAISE EXCEPTION 'Invalid product details' USING ERRCODE='22023'; END IF;
      rate := (p_command->>'gstRate')::numeric;
      SELECT id INTO entity FROM public.create_product(org,entry_name,p_command->>'sku',p_command->>'barcode',
        p_command->>'brand',p_command->>'model',p_command->>'variant','','piece',p_command->>'hsn',
        rate IS NOT NULL,rate,tracking='imei',tracking='serial',(p_command->>'sellingPrice')::numeric,0);
      INSERT INTO public.mobile_products VALUES(org,entity,(p_command->>'warrantyMonths')::smallint,p_command->>'accessoryType');
      result := jsonb_build_object('productId',entity);
    WHEN 'supplier' THEN
      INSERT INTO public.suppliers(organization_id,name,created_by) VALUES(org,entry_name,actor) RETURNING id INTO entity;
      result := jsonb_build_object('supplierId',entity);
    WHEN 'customer' THEN
      IF coalesce(p_command->>'phone','')<>'' AND p_command->>'phone' !~ '^([+]91|0)?[6-9][0-9]{9}$' THEN
        RAISE EXCEPTION 'Invalid phone' USING ERRCODE='22023';
      END IF;
      SELECT id INTO entity FROM public.upsert_customer(org,branch,NULL,entry_name,coalesce(p_command->>'phone',''));
      result := jsonb_build_object('customerId',entity);
    WHEN 'purchase' THEN
      result := public.mobile_receive(org,branch,p_command);
    WHEN 'sale','confirm' THEN
      result := public.mobile_checkout(org,branch,p_command,manager);
    WHEN 'return' THEN
      SELECT line.* INTO original FROM public.sale_lines line
        JOIN public.mobile_warranties warranty ON warranty.sale_line_id=line.id
        JOIN public.sales sale ON sale.id=line.sale_id
        WHERE line.organization_id=org AND line.store_id=branch AND line.id=(p_command->>'saleLineId')::uuid
          AND line.sale_id=(p_command->>'saleId')::uuid AND sale.payment_method='cash'
          AND sale.payment_status IN ('confirmed','partially_refunded') FOR UPDATE OF sale;
      IF NOT FOUND OR p_command->>'disposition' IS NULL THEN
        RAISE EXCEPTION 'Invalid return reference or unconfirmed sale' USING ERRCODE='22023';
      END IF;
      credit_note := public.post_sale_return(org,branch,original.sale_id,p_command->>'reason',gen_random_uuid(),
        fingerprint,jsonb_build_array(jsonb_build_object('sale_line_id',original.id,'quantity',original.quantity,
          'disposition',p_command->>'disposition')));
      refund := public.refund_sale_return(org,branch,(credit_note->>'sale_return_id')::uuid,gen_random_uuid(),p_command->>'reason');
      result := jsonb_build_object('returnId',credit_note->>'sale_return_id','creditNoteNumber',credit_note->>'credit_note_number',
        'refund',refund->>'amount');
  END CASE;
  IF operation IN ('product','supplier') THEN
    PERFORM public.append_audit_event(org,branch,operation,entity,'created',NULL,
      jsonb_build_object('id',entity,'warrantyMonths',p_command->'warrantyMonths'),'Mobile catalogue',actor);
  END IF;
  result := result || jsonb_build_object('action',operation,'duplicate',false);
  INSERT INTO public.mobile_requests VALUES(org,branch,p_idempotency_key,actor,fingerprint,result);
  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.post_mobile_command(uuid,uuid,uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.post_mobile_command(uuid,uuid,uuid,jsonb) TO authenticated;
