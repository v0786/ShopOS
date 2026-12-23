-- P06. The browser only sees resolved capabilities via the RPCs below.
CREATE TABLE public.workspace_configuration (
  organization_id uuid PRIMARY KEY REFERENCES public.organizations(id) ON DELETE CASCADE,
  industry text NOT NULL CHECK (industry IN ('mobile','grocery','restaurant','clinic','salon')),
  modules text[] NOT NULL CHECK (cardinality(modules)>0 AND modules <@
    ARRAY['catalogue','stock','sales','purchases','crm','appointments']),
  owner_name text NOT NULL,
  currency text NOT NULL DEFAULT 'INR' CHECK (currency='INR'),
  payment_methods text[] NOT NULL CHECK (cardinality(payment_methods)>0 AND payment_methods <@
    ARRAY['cash','upi','card','bank_transfer','credit'])
);
ALTER TABLE public.workspace_configuration ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.workspace_configuration FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.provision_workspace(p_input jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  industry_id text := p_input->>'industry';
  enabled text[] := ARRAY(SELECT DISTINCT jsonb_array_elements_text(p_input->'modules'));
  methods text[] := ARRAY(SELECT DISTINCT jsonb_array_elements_text(coalesce(p_input->'paymentMethods','["cash"]'::jsonb)));
  tax boolean := (p_input->>'taxEnabled')::boolean;
  gst text := upper(trim(coalesce(p_input->>'gstin','')));
  prefix text := upper(trim(coalesce(p_input->>'invoicePrefix','INV')));
  phone text := trim(coalesce(p_input->>'phone',''));
  address text := trim(coalesce(p_input->>'address',''));
  org uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE='28000'; END IF;
  IF industry_id IS NULL OR industry_id NOT IN ('mobile','grocery','restaurant','clinic','salon')
    OR cardinality(enabled)=0 OR array_position(enabled,NULL) IS NOT NULL
    OR NOT enabled <@ ARRAY['catalogue','stock','sales','purchases','crm','appointments']
    OR cardinality(methods)=0 OR array_position(methods,NULL) IS NOT NULL
    OR NOT methods <@ ARRAY['cash','upi','card','bank_transfer','credit']
    OR coalesce(p_input->>'currency','INR') <> 'INR'
    OR coalesce(trim(p_input->>'businessSlug'),'') !~ '^[a-zA-Z0-9][a-zA-Z0-9-]*$'
    OR prefix !~ '^[A-Z0-9-]+$'
    OR (phone<>'' AND phone !~ '^(\+91|0)?[6-9][0-9]{9}$')
    OR jsonb_typeof(p_input->'taxEnabled') IS DISTINCT FROM 'boolean'
    OR ((tax OR gst<>'') AND gst !~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$')
  THEN RAISE EXCEPTION 'Invalid workspace preferences' USING ERRCODE='22023'; END IF;

  IF 'purchases'=ANY(enabled) OR (industry_id IN ('mobile','grocery','restaurant') AND 'sales'=ANY(enabled))
    THEN enabled := array_append(enabled,'stock'); END IF;
  IF 'stock'=ANY(enabled) THEN enabled := array_append(enabled,'catalogue'); END IF;
  IF 'appointments'=ANY(enabled) THEN enabled := array_append(enabled,'crm'); END IF;
  enabled := ARRAY(SELECT DISTINCT unnest(enabled) ORDER BY 1);

  -- E02 creates the owner assignment, and E15 starts the calendar-month trial.
  org := (public.create_organization_with_store(p_input->>'businessName',p_input->>'businessSlug',
    p_input->>'storeName','MAIN',address,phone)->>'organization_id')::uuid;
  PERFORM public.require_workspace_access(org,NULL,'core.dashboard');
  PERFORM public.set_business_settings(org,p_input->>'businessName',
    p_gstin=>gst,p_address=>address,p_phone=>phone,p_state_code=>left(gst,2),
    p_invoice_prefix=>prefix,p_price_tax_mode=>p_input->>'priceTaxMode',
    p_tax_enabled=>tax,p_credit_policy_enabled=>'credit'=ANY(methods));
  INSERT INTO public.workspace_configuration(organization_id,industry,modules,owner_name,payment_methods)
    VALUES(org,industry_id,enabled,trim(coalesce(p_input->>'ownerName','')),methods);
  RETURN org;
END;
$$;

-- Resolve server policies once for both the menu and the dashboard. Legacy
-- workspaces retain shared core capabilities without assuming an industry.
CREATE FUNCTION public.workspace_modules(org uuid) RETURNS text[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT ARRAY(
    SELECT module FROM public.organization_memberships m
    LEFT JOIN public.workspace_configuration c USING (organization_id)
    CROSS JOIN LATERAL unnest(coalesce(c.modules,ARRAY['catalogue','stock','sales','crm','purchases'])) module
    WHERE m.organization_id=org AND m.user_id=auth.uid() AND m.status='active'
      AND public.has_workspace_entitlement(org,'core.dashboard')
      AND (m.role IN ('owner','admin') OR (m.role='staff' AND module<>'purchases')
        OR (m.role='technician' AND module IN ('catalogue','stock')))
      AND public.has_workspace_entitlement(org,CASE
        WHEN module IN ('catalogue','stock','purchases') THEN 'inventory'
        WHEN module='appointments' THEN 'crm' ELSE module END)
      AND (module<>'sales' OR c.industry IS NULL OR c.industry IN ('clinic','salon')
        OR public.has_workspace_entitlement(org,'inventory'))
    ORDER BY module
  );
$$;
REVOKE ALL ON FUNCTION public.workspace_modules(uuid) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.list_workspaces() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'organization',jsonb_build_object('id',o.id,'name',o.name,'slug',o.slug),
    'stores',branches.items,'role',m.role,'industry',c.industry,
    'modules',public.workspace_modules(o.id),
    'access',public.get_organization_access_state(o.id)
  ) ORDER BY o.name,o.id),'[]'::jsonb)
  FROM public.organizations o
  JOIN public.organization_memberships m ON m.organization_id=o.id AND m.user_id=auth.uid() AND m.status='active'
  LEFT JOIN public.workspace_configuration c ON c.organization_id=o.id
  CROSS JOIN LATERAL (
    SELECT jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'code',s.code) ORDER BY s.name,s.id) items
    FROM public.stores s WHERE s.organization_id=o.id AND s.is_active AND public.has_store_access(o.id,s.id)
  ) branches
  WHERE branches.items IS NOT NULL;
$$;

CREATE FUNCTION public.workspace_dashboard(p_organization_id uuid,p_store_id uuid,p_days integer,p_query text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  modules text[];
  sector text;
  term text := lower(trim(coalesce(p_query,'')));
  start_at timestamptz := ((now() AT TIME ZONE 'Asia/Kolkata')::date - (p_days-1))::timestamp AT TIME ZONE 'Asia/Kolkata';
  end_at timestamptz := start_at + p_days * interval '24 hours';
  widgets jsonb := '[]';
  results jsonb;
BEGIN
  IF p_store_id IS NULL THEN RAISE EXCEPTION 'Branch required' USING ERRCODE='42501'; END IF;
  PERFORM public.require_workspace_access(p_organization_id,p_store_id,'core.dashboard');
  IF p_days IS NULL OR p_days NOT IN (1,7,30) OR length(term)>100 THEN
    RAISE EXCEPTION 'Invalid dashboard filters' USING ERRCODE='22023';
  END IF;
  modules := public.workspace_modules(p_organization_id);
  SELECT industry INTO sector FROM public.workspace_configuration WHERE organization_id=p_organization_id;

  -- Catalogue and stock are current snapshots. Sales count posted invoices,
  -- never inferred collections or confirmed payments.
  IF public.has_workspace_entitlement(p_organization_id,'reports') THEN
    SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'label',label,'value',amount::text)
      ORDER BY CASE WHEN id=CASE sector WHEN 'mobile' THEN 'catalogue' WHEN 'grocery' THEN 'stock'
        WHEN 'restaurant' THEN 'sales' ELSE 'appointments' END THEN 0 ELSE 1 END,id),'[]'::jsonb)
    INTO widgets FROM (
      SELECT 'catalogue' id, 'Active products' label, count(*) amount FROM public.products
        WHERE organization_id=p_organization_id AND is_active
      UNION ALL
      SELECT 'stock','Low stock items',count(*) FROM public.store_inventory
        WHERE organization_id=p_organization_id AND store_id=p_store_id AND is_available AND quantity_on_hand<=reorder_level
      UNION ALL
      SELECT 'sales',CASE sector WHEN 'restaurant' THEN 'Bills' ELSE 'Posted sales' END,count(*) FROM public.sales
        WHERE organization_id=p_organization_id AND store_id=p_store_id AND created_at>=start_at AND created_at<end_at
      UNION ALL
      SELECT 'purchases','Purchase orders',count(*) FROM public.purchase_orders
        WHERE organization_id=p_organization_id AND store_id=p_store_id AND created_at>=start_at AND created_at<end_at
      UNION ALL
      SELECT 'crm','New customers',count(*) FROM public.customers
        WHERE organization_id=p_organization_id AND store_id=p_store_id AND NOT is_archived AND created_at>=start_at AND created_at<end_at
      UNION ALL
      SELECT 'appointments',CASE sector WHEN 'clinic' THEN 'Scheduled visits' WHEN 'salon' THEN 'Bookings'
        ELSE 'Appointments' END,count(*) FROM public.appointments
        WHERE organization_id=p_organization_id AND store_id=p_store_id AND status<>'cancelled' AND starts_at>=start_at AND starts_at<end_at
    ) metrics WHERE id=ANY(modules);
  END IF;

  -- Literal search, capped independently per module. No contact details,
  -- appointment notes, or clinic customer identities leave the database.
  SELECT coalesce(jsonb_agg(hit),'[]'::jsonb) INTO results FROM (
    (SELECT id,'catalogue' module,name label FROM public.products
      WHERE 'catalogue'=ANY(modules) AND organization_id=p_organization_id AND is_active
        AND strpos(lower(concat_ws(' ',name,sku,barcode)),term)>0 ORDER BY name,id LIMIT 5)
    UNION ALL
    (SELECT p.id,'stock',p.name || ' · ' || i.quantity_on_hand::text FROM public.store_inventory i
      JOIN public.products p ON (p.organization_id,p.id)=(i.organization_id,i.product_id)
      WHERE 'stock'=ANY(modules) AND i.organization_id=p_organization_id AND i.store_id=p_store_id
        AND i.is_available AND p.is_active AND strpos(lower(concat_ws(' ',p.name,p.sku,p.barcode)),term)>0
      ORDER BY p.name,p.id LIMIT 5)
    UNION ALL
    (SELECT id,'sales',invoice_number FROM public.sales
      WHERE 'sales'=ANY(modules) AND organization_id=p_organization_id AND store_id=p_store_id
        AND strpos(lower(invoice_number),term)>0 ORDER BY created_at DESC,id LIMIT 5)
    UNION ALL
    (SELECT id,'purchases',po_number FROM public.purchase_orders
      WHERE 'purchases'=ANY(modules) AND organization_id=p_organization_id AND store_id=p_store_id
        AND strpos(lower(po_number),term)>0 ORDER BY created_at DESC,id LIMIT 5)
    UNION ALL
    (SELECT id,'crm',name FROM public.customers
      WHERE 'crm'=ANY(modules) AND sector IS DISTINCT FROM 'clinic' AND organization_id=p_organization_id
        AND store_id=p_store_id AND NOT is_archived AND strpos(lower(name),term)>0 ORDER BY name,id LIMIT 5)
    UNION ALL
    (SELECT id,'appointments',to_char(starts_at AT TIME ZONE 'Asia/Kolkata','YYYY-MM-DD HH24:MI') || ' · ' || status
      FROM public.appointments WHERE 'appointments'=ANY(modules) AND organization_id=p_organization_id AND store_id=p_store_id
        AND strpos(to_char(starts_at AT TIME ZONE 'Asia/Kolkata','YYYY-MM-DD HH24:MI') || ' ' || status,term)>0
      ORDER BY starts_at DESC,id LIMIT 5)
  ) hit;
  RETURN jsonb_build_object('widgets',widgets,'actions',modules,'results',results);
END;
$$;

REVOKE ALL ON FUNCTION public.provision_workspace(jsonb),public.list_workspaces(),
  public.workspace_dashboard(uuid,uuid,integer,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.provision_workspace(jsonb),public.list_workspaces(),
  public.workspace_dashboard(uuid,uuid,integer,text) TO authenticated;
