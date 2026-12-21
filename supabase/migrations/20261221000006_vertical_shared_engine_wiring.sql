-- Phase 9: connect clinic identities to shared CRM and restaurant menu items to stock.
-- Restaurant sales are posted to the shared invoice/inventory ledger when served.

ALTER TABLE public.clinic_patients ADD COLUMN IF NOT EXISTS customer_id uuid;
ALTER TABLE public.clinic_patients
  ADD CONSTRAINT clinic_patients_customer_fkey
  FOREIGN KEY (organization_id,customer_id)
  REFERENCES public.customers(organization_id,id) ON DELETE RESTRICT;

CREATE OR REPLACE FUNCTION public.create_clinic_patient(
  p_organization_id uuid,p_store_id uuid,p_full_name text,p_phone text,
  p_email text,p_date_of_birth date
)
RETURNS public.clinic_patients
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_customer_id uuid; v_patient public.clinic_patients%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE='28000'; END IF;
  IF NOT public.has_store_access(p_organization_id,p_store_id)
     OR NOT EXISTS(SELECT 1 FROM public.stores WHERE organization_id=p_organization_id AND id=p_store_id AND is_active)
     OR NOT public.has_workspace_entitlement(p_organization_id,'crm') THEN
    RAISE EXCEPTION 'Branch access and CRM entitlement required' USING ERRCODE='42501';
  END IF;
  IF p_full_name IS NULL OR length(trim(p_full_name)) NOT BETWEEN 1 AND 120 THEN
    RAISE EXCEPTION 'Patient name is required' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.customers(organization_id,store_id,name,phone,email,created_by)
  VALUES(p_organization_id,p_store_id,trim(p_full_name),coalesce(trim(p_phone),''),coalesce(trim(p_email),''),auth.uid())
  RETURNING id INTO v_customer_id;
  INSERT INTO public.clinic_patients(organization_id,store_id,customer_id,full_name,phone,email,date_of_birth,created_by)
  VALUES(p_organization_id,p_store_id,v_customer_id,trim(p_full_name),coalesce(trim(p_phone),''),coalesce(trim(p_email),''),p_date_of_birth,auth.uid())
  RETURNING * INTO v_patient;
  RETURN v_patient;
END;
$$;
REVOKE ALL ON FUNCTION public.create_clinic_patient(uuid,uuid,text,text,text,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_clinic_patient(uuid,uuid,text,text,text,date) TO authenticated;

ALTER TABLE public.restaurant_menu_items ADD COLUMN IF NOT EXISTS inventory_product_id uuid;
ALTER TABLE public.restaurant_menu_items
  ADD CONSTRAINT restaurant_menu_inventory_product_fkey
  FOREIGN KEY (organization_id,inventory_product_id)
  REFERENCES public.products(organization_id,id) ON DELETE RESTRICT;
ALTER TABLE public.restaurant_order_lines ADD COLUMN IF NOT EXISTS inventory_product_id uuid;
ALTER TABLE public.restaurant_order_lines
  ADD CONSTRAINT restaurant_order_line_inventory_product_fkey
  FOREIGN KEY (organization_id,inventory_product_id)
  REFERENCES public.products(organization_id,id) ON DELETE RESTRICT;

CREATE OR REPLACE FUNCTION public.snapshot_restaurant_menu_stock_link()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  SELECT inventory_product_id INTO NEW.inventory_product_id
  FROM public.restaurant_menu_items
  WHERE organization_id=NEW.organization_id AND id=NEW.menu_item_id;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS restaurant_order_line_stock_link ON public.restaurant_order_lines;
CREATE TRIGGER restaurant_order_line_stock_link
BEFORE INSERT ON public.restaurant_order_lines
FOR EACH ROW EXECUTE FUNCTION public.snapshot_restaurant_menu_stock_link();

-- Industry workspace routes require every shared engine they invoke.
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
      AND public.workspace_feature_entitled_internal(p_organization_id,'sales')
    WHEN 'restaurant.workspace' THEN public.workspace_feature_entitled_internal(p_organization_id,'inventory')
      AND public.workspace_feature_entitled_internal(p_organization_id,'sales')
    WHEN 'clinic.workspace' THEN public.workspace_feature_entitled_internal(p_organization_id,'crm')
    ELSE public.workspace_feature_entitled_internal(p_organization_id,p_application_id)
  END;
  RETURN coalesce(v_allowed,false);
END;
$$;
REVOKE ALL ON FUNCTION public.can_access_workspace_application(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.can_access_workspace_application(uuid,text) TO authenticated,service_role;

NOTIFY pgrst,'reload schema';
