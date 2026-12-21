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

NOTIFY pgrst,'reload schema';
