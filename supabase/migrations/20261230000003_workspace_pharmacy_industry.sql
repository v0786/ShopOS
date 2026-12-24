-- ==============================================================================
-- P17 — Enable the pharmacy industry in workspace provisioning
--
-- The committed pharmacy workstream (pharmacy schema, INDUSTRIES entry and the
-- generated workspace tests) requires provision_workspace and the
-- workspace_configuration industry constraint to accept 'pharmacy'. Additive
-- only: the constraint is replaced with a superset and provision_workspace is
-- recreated with the same validation plus 'pharmacy'.
--
-- Regulatory boundary: this enables development/testing provisioning with
-- synthetic data only. Production pharmacy activation remains a separate
-- owner/compliance gate; no regulated workflow is activated here.
-- ==============================================================================

ALTER TABLE public.workspace_configuration
  DROP CONSTRAINT IF EXISTS workspace_configuration_industry_check;
ALTER TABLE public.workspace_configuration
  ADD CONSTRAINT workspace_configuration_industry_check
  CHECK (industry IN ('mobile','grocery','restaurant','clinic','salon','pharmacy'));

CREATE OR REPLACE FUNCTION public.provision_workspace(p_input jsonb) RETURNS uuid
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
  IF industry_id IS NULL OR industry_id NOT IN ('mobile','grocery','restaurant','clinic','salon','pharmacy')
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

  IF 'purchases'=ANY(enabled) OR (industry_id IN ('mobile','grocery','restaurant','pharmacy') AND 'sales'=ANY(enabled))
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

REVOKE ALL ON FUNCTION public.provision_workspace(jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.provision_workspace(jsonb) TO authenticated;
