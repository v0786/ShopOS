-- Phase 4B: first operational verticals for Grocery, Restaurant and Clinic.
-- Patient data is limited to identity/contact and scheduling in this release.
-- Clinical notes/diagnoses are intentionally excluded until dedicated access controls exist.

CREATE OR REPLACE FUNCTION public.sync_product_measurement_unit()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE v_code text;
BEGIN
  v_code := CASE lower(trim(coalesce(NEW.unit,'')))
    WHEN 'kg' THEN 'kg' WHEN 'kilogram' THEN 'kg'
    WHEN 'g' THEN 'g' WHEN 'gram' THEN 'g'
    WHEN 'quintal' THEN 'quintal' WHEN 'qtl' THEN 'quintal'
    WHEN 'litre' THEN 'litre' WHEN 'liter' THEN 'litre' WHEN 'l' THEN 'litre'
    WHEN 'ml' THEN 'ml' WHEN 'metre' THEN 'metre' WHEN 'meter' THEN 'metre'
    WHEN 'pack' THEN 'pack' WHEN 'dozen' THEN 'dozen' WHEN 'service' THEN 'service'
    ELSE 'piece'
  END;
  NEW.unit_code := v_code;
  NEW.quantity_decimal_places := CASE WHEN v_code IN ('piece','pack','dozen','g','ml') THEN 0 ELSE 3 END;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS products_sync_measurement_unit ON public.products;
CREATE TRIGGER products_sync_measurement_unit
BEFORE INSERT OR UPDATE OF unit ON public.products
FOR EACH ROW EXECUTE FUNCTION public.sync_product_measurement_unit();

-- Activate the first three verticals and expose one approved operations route per vertical.
UPDATE public.ubos_industries SET lifecycle='available'
WHERE industry_id IN ('grocery','restaurant','clinic');

UPDATE public.ubos_modules SET lifecycle='available'
WHERE module_id IN (
  'core.catalog','core.inventory','core.billing','core.customers','core.suppliers',
  'core.purchasing','core.reports','industry.weight_units','industry.batches_expiry',
  'industry.barcode','industry.appointments','industry.restaurant_orders'
);

INSERT INTO public.ubos_modules
  (module_id,name,description,lifecycle,navigation_key,navigation_group,required_roles,is_core,sort_order,capabilities,configuration_needs)
VALUES
  ('grocery.workspace','Grocery operations','Products, weighted stock, purchases and grocery billing.','available','grocery','primary','{}',false,15,ARRAY['grocery.inventory','grocery.purchasing'],ARRAY['branch.context','measurement.units']),
  ('restaurant.workspace','Restaurant operations','Menu, tables, orders and kitchen workflow.','available','restaurant','primary','{}',false,15,ARRAY['restaurant.menu','restaurant.orders','restaurant.kitchen'],ARRAY['branch.context','menu.setup']),
  ('clinic.workspace','Clinic operations','Patient registration and appointment scheduling.','available','clinic','primary','{}',false,15,ARRAY['clinic.patients','clinic.appointments'],ARRAY['branch.context','appointment.schedule'])
ON CONFLICT (module_id) DO UPDATE SET
  lifecycle='available',navigation_key=EXCLUDED.navigation_key,navigation_group=EXCLUDED.navigation_group,
  capabilities=EXCLUDED.capabilities,configuration_needs=EXCLUDED.configuration_needs;

INSERT INTO public.ubos_industry_modules (industry_id,module_id,enabled_by_default,is_required,sort_order)
VALUES
  ('grocery','grocery.workspace',true,false,15),
  ('restaurant','restaurant.workspace',true,false,15),
  ('clinic','clinic.workspace',true,false,15)
ON CONFLICT (industry_id,module_id) DO UPDATE SET enabled_by_default=true,sort_order=EXCLUDED.sort_order;

-- These three screens are authorized through the same existing feature gates as
-- the underlying shared engines, rather than granting a new bypass entitlement.
CREATE OR REPLACE FUNCTION public.can_access_workspace_application(p_organization_id uuid,p_application_id text)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE v_allowed boolean; v_modules text[]; v_sub_status text; v_period_end timestamptz; v_grace_end timestamptz;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_platform_admin() AND NOT public.is_active_member(p_organization_id) THEN RETURN false; END IF;
  IF p_application_id IN ('core.dashboard','core.workspace_settings','core.workspace_configuration','core.help') THEN RETURN true; END IF;
  SELECT v.included_applications, s.status, s.current_period_end, s.grace_period_ends_at
  INTO v_modules, v_sub_status, v_period_end, v_grace_end
  FROM public.workspace_subscriptions s
  JOIN public.subscription_plan_versions v ON (v.plan_id,v.version)=(s.plan_id,s.plan_version)
  WHERE s.organization_id=p_organization_id;
  -- Block included applications when the subscription has expired and no grace period remains.
  IF p_application_id=ANY(coalesce(v_modules,ARRAY[]::text[])) THEN
    IF v_sub_status NOT IN ('free','trialing','active','contract') THEN RETURN false; END IF;
    IF v_sub_status='trialing' AND EXISTS(SELECT 1 FROM public.workspace_subscriptions WHERE organization_id=p_organization_id AND trial_ends_at<=now()) THEN RETURN false; END IF;
    IF v_sub_status IN ('active','contract') AND v_period_end<=now() AND coalesce(v_grace_end,'-infinity'::timestamptz)<=now() THEN RETURN false; END IF;
    RETURN true;
  END IF;
  v_allowed := CASE p_application_id
    WHEN 'mobile_shop.inventory_demo' THEN public.workspace_feature_entitled_internal(p_organization_id,'inventory')
    WHEN 'mobile_shop.stock_receiving_demo' THEN public.workspace_feature_entitled_internal(p_organization_id,'inventory')
    WHEN 'mobile_shop.stock_out_demo' THEN public.workspace_feature_entitled_internal(p_organization_id,'inventory')
    WHEN 'mobile_shop.billing_demo' THEN public.workspace_feature_entitled_internal(p_organization_id,'sales')
    WHEN 'mobile_shop.invoices_demo' THEN public.workspace_feature_entitled_internal(p_organization_id,'sales')
    WHEN 'mobile_shop.customers_demo' THEN public.workspace_feature_entitled_internal(p_organization_id,'crm')
    WHEN 'mobile_shop.reports_demo' THEN public.workspace_feature_entitled_internal(p_organization_id,'reports')
    WHEN 'mobile_shop.finance_partners_demo' THEN public.workspace_feature_entitled_internal(p_organization_id,'sales')
    WHEN 'grocery.workspace' THEN public.workspace_feature_entitled_internal(p_organization_id,'inventory')
    WHEN 'restaurant.workspace' THEN public.workspace_feature_entitled_internal(p_organization_id,'sales')
    WHEN 'clinic.workspace' THEN public.workspace_feature_entitled_internal(p_organization_id,'crm')
    ELSE public.workspace_feature_entitled_internal(p_organization_id,p_application_id)
  END;
  RETURN coalesce(v_allowed,false);
END;
$$;
REVOKE ALL ON FUNCTION public.can_access_workspace_application(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.can_access_workspace_application(uuid,text) TO authenticated,service_role;

-- Restaurant menu is shared by the tenant; tables and orders are branch-scoped.
CREATE TABLE IF NOT EXISTS public.restaurant_menu_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
  category text NOT NULL DEFAULT 'General',
  price numeric(14,2) NOT NULL CHECK (price >= 0),
  prep_station text NOT NULL DEFAULT 'Kitchen',
  is_available boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id,id)
);
CREATE INDEX IF NOT EXISTS restaurant_menu_items_org_idx ON public.restaurant_menu_items(organization_id,is_available,name);

CREATE TABLE IF NOT EXISTS public.restaurant_tables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  table_number text NOT NULL,
  seats smallint NOT NULL DEFAULT 2 CHECK (seats BETWEEN 1 AND 40),
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available','occupied','reserved')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id,store_id,id),
  UNIQUE (organization_id,store_id,table_number),
  FOREIGN KEY (organization_id,store_id) REFERENCES public.stores(organization_id,id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS public.restaurant_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  table_id uuid,
  order_number bigint GENERATED BY DEFAULT AS IDENTITY,
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  order_type text NOT NULL CHECK (order_type IN ('dine_in','takeaway','delivery')),
  status text NOT NULL DEFAULT 'placed' CHECK (status IN ('placed','preparing','ready','served','cancelled')),
  customer_name text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  subtotal numeric(14,2) NOT NULL CHECK (subtotal >= 0),
  total numeric(14,2) NOT NULL CHECK (total >= 0),
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id,store_id,id),
  UNIQUE (organization_id,store_id,idempotency_key),
  FOREIGN KEY (organization_id,store_id) REFERENCES public.stores(organization_id,id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id,store_id,table_id) REFERENCES public.restaurant_tables(organization_id,store_id,id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS restaurant_orders_store_created_idx ON public.restaurant_orders(organization_id,store_id,created_at DESC);
CREATE TABLE IF NOT EXISTS public.restaurant_order_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  order_id uuid NOT NULL,
  menu_item_id uuid NOT NULL,
  item_name_snapshot text NOT NULL,
  quantity numeric(10,2) NOT NULL CHECK (quantity > 0),
  unit_price numeric(14,2) NOT NULL CHECK (unit_price >= 0),
  line_total numeric(14,2) NOT NULL CHECK (line_total >= 0),
  FOREIGN KEY (organization_id,store_id,order_id) REFERENCES public.restaurant_orders(organization_id,store_id,id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id,menu_item_id) REFERENCES public.restaurant_menu_items(organization_id,id) ON DELETE RESTRICT
);

-- Clinic scope is deliberately limited to patient identity/contact and scheduling.
-- Do not put diagnosis, prescriptions, test results, or consultation notes in these tables.
CREATE TABLE IF NOT EXISTS public.clinic_patients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  patient_number bigint GENERATED BY DEFAULT AS IDENTITY,
  full_name text NOT NULL CHECK (length(trim(full_name)) BETWEEN 1 AND 120),
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  date_of_birth date,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id,store_id,id),
  FOREIGN KEY (organization_id,store_id) REFERENCES public.stores(organization_id,id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS clinic_patients_store_name_idx ON public.clinic_patients(organization_id,store_id,full_name);
CREATE TABLE IF NOT EXISTS public.clinic_appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  patient_id uuid NOT NULL,
  appointment_at timestamptz NOT NULL,
  reason text NOT NULL DEFAULT 'General consultation' CHECK (reason IN ('General consultation','Follow-up','Vaccination','Lab review','Other')),
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','checked_in','completed','cancelled')),
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id,store_id,patient_id) REFERENCES public.clinic_patients(organization_id,store_id,id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS clinic_appointments_store_date_idx ON public.clinic_appointments(organization_id,store_id,appointment_at DESC);

ALTER TABLE public.restaurant_menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_order_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinic_patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinic_appointments ENABLE ROW LEVEL SECURITY;

CREATE POLICY restaurant_menu_member_read ON public.restaurant_menu_items FOR SELECT TO authenticated USING (public.is_active_member(organization_id));
CREATE POLICY restaurant_menu_admin_write ON public.restaurant_menu_items FOR ALL TO authenticated
  USING (public.has_org_role(organization_id,ARRAY['owner','admin']))
  WITH CHECK (public.has_org_role(organization_id,ARRAY['owner','admin']));
CREATE POLICY restaurant_tables_branch_read ON public.restaurant_tables FOR SELECT TO authenticated USING (public.has_store_access(organization_id,store_id));
CREATE POLICY restaurant_tables_admin_write ON public.restaurant_tables FOR ALL TO authenticated
  USING (public.has_org_role(organization_id,ARRAY['owner','admin']) AND public.has_store_access(organization_id,store_id))
  WITH CHECK (public.has_org_role(organization_id,ARRAY['owner','admin']) AND public.has_store_access(organization_id,store_id));
CREATE POLICY restaurant_orders_branch_read ON public.restaurant_orders FOR SELECT TO authenticated USING (public.has_store_access(organization_id,store_id));
CREATE POLICY restaurant_order_lines_branch_read ON public.restaurant_order_lines FOR SELECT TO authenticated USING (public.has_store_access(organization_id,store_id));
CREATE POLICY clinic_patients_branch_read ON public.clinic_patients FOR SELECT TO authenticated USING (public.has_store_access(organization_id,store_id));
CREATE POLICY clinic_patients_branch_create ON public.clinic_patients FOR INSERT TO authenticated WITH CHECK (public.has_store_access(organization_id,store_id) AND created_by=auth.uid());
CREATE POLICY clinic_patients_branch_update ON public.clinic_patients FOR UPDATE TO authenticated USING (public.has_store_access(organization_id,store_id)) WITH CHECK (public.has_store_access(organization_id,store_id));
CREATE POLICY clinic_appointments_branch_read ON public.clinic_appointments FOR SELECT TO authenticated USING (public.has_store_access(organization_id,store_id));
CREATE POLICY clinic_appointments_branch_create ON public.clinic_appointments FOR INSERT TO authenticated WITH CHECK (
  public.has_store_access(organization_id,store_id) AND created_by=auth.uid()
  AND EXISTS (SELECT 1 FROM public.clinic_patients p WHERE p.id=patient_id AND p.organization_id=organization_id AND p.store_id=store_id)
);
CREATE POLICY clinic_appointments_branch_update ON public.clinic_appointments FOR UPDATE TO authenticated USING (public.has_store_access(organization_id,store_id)) WITH CHECK (public.has_store_access(organization_id,store_id));

REVOKE ALL ON public.restaurant_menu_items,public.restaurant_tables,public.restaurant_orders,public.restaurant_order_lines,
  public.clinic_patients,public.clinic_appointments FROM anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.restaurant_menu_items,public.restaurant_tables TO authenticated;
GRANT SELECT ON public.restaurant_orders,public.restaurant_order_lines TO authenticated;
GRANT SELECT,INSERT,UPDATE ON public.clinic_patients,public.clinic_appointments TO authenticated;

CREATE OR REPLACE FUNCTION public.create_restaurant_order(
  p_organization_id uuid,p_store_id uuid,p_idempotency_key uuid,p_table_id uuid,p_order_type text,
  p_customer_name text,p_notes text,p_lines jsonb
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_order_id uuid; v_line record; v_item public.restaurant_menu_items%ROWTYPE; v_locked_table uuid;
  v_existing record; v_request_hash text;
  v_subtotal numeric(14,2):=0; v_line_total numeric(14,2); v_count integer:=0; v_number bigint;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE='28000'; END IF;
  IF NOT public.has_store_access(p_organization_id,p_store_id) THEN RAISE EXCEPTION 'Branch access required' USING ERRCODE='42501'; END IF;
  IF p_order_type IS NULL OR p_order_type NOT IN ('dine_in','takeaway','delivery') OR p_lines IS NULL
    OR jsonb_typeof(p_lines)<>'array' OR jsonb_array_length(p_lines)=0 THEN
    RAISE EXCEPTION 'Order type and non-empty order lines are required' USING ERRCODE='22023';
  END IF;
  IF p_idempotency_key IS NULL THEN RAISE EXCEPTION 'Order idempotency key is required' USING ERRCODE='22023'; END IF;
  v_request_hash:=md5(jsonb_build_object(
    'table_id',p_table_id,'order_type',p_order_type,
    'customer_name',coalesce(trim(p_customer_name),''),'notes',coalesce(trim(p_notes),''),'lines',p_lines
  )::text);
  PERFORM pg_advisory_xact_lock(hashtextextended(
    p_organization_id::text||':'||p_store_id::text||':'||p_idempotency_key::text,0
  ));
  SELECT id,order_number,total,request_hash INTO v_existing FROM public.restaurant_orders
  WHERE organization_id=p_organization_id AND store_id=p_store_id AND idempotency_key=p_idempotency_key;
  IF FOUND THEN
    IF v_existing.request_hash<>v_request_hash THEN
      RAISE EXCEPTION 'Order idempotency key reused with a different payload' USING ERRCODE='23505';
    END IF;
    RETURN jsonb_build_object('order_id',v_existing.id,'order_number',v_existing.order_number,'total',v_existing.total,'duplicate',true);
  END IF;

  IF p_order_type='dine_in' THEN
    IF p_table_id IS NULL THEN RAISE EXCEPTION 'Choose an available table for dine-in' USING ERRCODE='23514'; END IF;
    SELECT id INTO v_locked_table FROM public.restaurant_tables
    WHERE organization_id=p_organization_id AND store_id=p_store_id
      AND id=p_table_id AND status='available' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Choose an available table for dine-in' USING ERRCODE='23514'; END IF;
  ELSIF p_table_id IS NOT NULL THEN
    RAISE EXCEPTION 'Only dine-in orders can reserve a table' USING ERRCODE='22023';
  END IF;

  FOR v_line IN SELECT (value->>'menu_item_id')::uuid AS item_id,(value->>'quantity')::numeric AS quantity
    FROM jsonb_array_elements(p_lines) ORDER BY (value->>'menu_item_id')::uuid
  LOOP
    IF v_line.quantity IS NULL OR v_line.quantity<=0 OR v_line.quantity>1000 THEN RAISE EXCEPTION 'Invalid order quantity' USING ERRCODE='22023'; END IF;
    SELECT * INTO v_item FROM public.restaurant_menu_items
      WHERE organization_id=p_organization_id AND id=v_line.item_id AND is_available FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Menu item is unavailable' USING ERRCODE='23503'; END IF;
    v_line_total:=round(v_line.quantity*v_item.price,2);
    v_subtotal:=v_subtotal+v_line_total;
    v_count:=v_count+1;
  END LOOP;
  IF v_count=0 THEN RAISE EXCEPTION 'Order has no valid items' USING ERRCODE='22023'; END IF;

  INSERT INTO public.restaurant_orders(organization_id,store_id,idempotency_key,request_hash,table_id,order_type,customer_name,notes,subtotal,total,created_by)
  VALUES(p_organization_id,p_store_id,p_idempotency_key,v_request_hash,p_table_id,p_order_type,coalesce(trim(p_customer_name),''),coalesce(trim(p_notes),''),v_subtotal,v_subtotal,auth.uid())
  RETURNING id,order_number INTO v_order_id,v_number;

  FOR v_line IN SELECT (value->>'menu_item_id')::uuid AS item_id,(value->>'quantity')::numeric AS quantity
    FROM jsonb_array_elements(p_lines) ORDER BY (value->>'menu_item_id')::uuid
  LOOP
    SELECT * INTO v_item FROM public.restaurant_menu_items WHERE organization_id=p_organization_id AND id=v_line.item_id;
    v_line_total:=round(v_line.quantity*v_item.price,2);
    INSERT INTO public.restaurant_order_lines(organization_id,store_id,order_id,menu_item_id,item_name_snapshot,quantity,unit_price,line_total)
    VALUES(p_organization_id,p_store_id,v_order_id,v_item.id,v_item.name,v_line.quantity,v_item.price,v_line_total);
  END LOOP;
  IF p_table_id IS NOT NULL THEN
    UPDATE public.restaurant_tables SET status='occupied',updated_at=now()
    WHERE organization_id=p_organization_id AND store_id=p_store_id AND id=p_table_id;
  END IF;
  RETURN jsonb_build_object('order_id',v_order_id,'order_number',v_number,'total',v_subtotal,'duplicate',false);
END;
$$;
REVOKE ALL ON FUNCTION public.create_restaurant_order(uuid,uuid,uuid,uuid,text,text,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_restaurant_order(uuid,uuid,uuid,uuid,text,text,text,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_restaurant_order_status(
  p_organization_id uuid,p_store_id uuid,p_order_id uuid,p_status text
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_order public.restaurant_orders%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_store_access(p_organization_id,p_store_id) THEN
    RAISE EXCEPTION 'Branch access required' USING ERRCODE='42501';
  END IF;
  IF p_status NOT IN ('preparing','ready','served','cancelled') THEN RAISE EXCEPTION 'Invalid order status' USING ERRCODE='22023'; END IF;
  SELECT * INTO v_order FROM public.restaurant_orders
    WHERE organization_id=p_organization_id AND store_id=p_store_id AND id=p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found' USING ERRCODE='P0002'; END IF;
  IF NOT (
    (v_order.status='placed' AND p_status IN ('preparing','cancelled')) OR
    (v_order.status='preparing' AND p_status IN ('ready','cancelled')) OR
    (v_order.status='ready' AND p_status IN ('served','cancelled'))
  ) THEN RAISE EXCEPTION 'Invalid restaurant order state transition' USING ERRCODE='23514'; END IF;
  UPDATE public.restaurant_orders SET status=p_status,updated_at=now()
  WHERE id=p_order_id AND organization_id=p_organization_id AND store_id=p_store_id;
  IF v_order.table_id IS NOT NULL AND p_status IN ('served','cancelled') THEN
    UPDATE public.restaurant_tables SET status='available',updated_at=now()
    WHERE id=v_order.table_id AND organization_id=p_organization_id AND store_id=p_store_id;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.update_restaurant_order_status(uuid,uuid,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_restaurant_order_status(uuid,uuid,uuid,text) TO authenticated;

CREATE TRIGGER restaurant_menu_updated_at BEFORE UPDATE ON public.restaurant_menu_items
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER restaurant_tables_updated_at BEFORE UPDATE ON public.restaurant_tables
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER clinic_patients_updated_at BEFORE UPDATE ON public.clinic_patients
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER clinic_appointments_updated_at BEFORE UPDATE ON public.clinic_appointments
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
