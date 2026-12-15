-- Persist the signup attribution collected when a Google-authenticated user
-- does not yet have an active ShopOS workspace.
ALTER TABLE public.organization_business_settings
  ADD COLUMN discovery_source text NOT NULL DEFAULT '',
  ADD CONSTRAINT organization_business_settings_discovery_source_check
    CHECK (discovery_source IN ('', 'search', 'social', 'friend', 'video', 'other'));

-- Keep the established onboarding validations and add the attribution write
-- behind the same active-owner authorization boundary.
CREATE OR REPLACE FUNCTION public.complete_business_onboarding_with_discovery_source(
  p_organization_id uuid,
  p_store_id uuid,
  p_shop_name text,
  p_legal_name text,
  p_contact_email text,
  p_contact_phone text,
  p_gstin text,
  p_address_line text,
  p_city text,
  p_pincode text,
  p_state_name text,
  p_state_code text,
  p_invoice_prefix text,
  p_gst_registered boolean,
  p_payment_methods text[],
  p_discovery_source text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_source text := lower(trim(coalesce(p_discovery_source, '')));
  v_result jsonb;
BEGIN
  IF v_source NOT IN ('', 'search', 'social', 'friend', 'video', 'other') THEN
    RAISE EXCEPTION 'Choose a valid signup source' USING ERRCODE = '22023';
  END IF;

  v_result := public.complete_business_onboarding(
    p_organization_id,
    p_store_id,
    p_shop_name,
    p_legal_name,
    p_contact_email,
    p_contact_phone,
    p_gstin,
    p_address_line,
    p_city,
    p_pincode,
    p_state_name,
    p_state_code,
    p_invoice_prefix,
    p_gst_registered,
    p_payment_methods
  );

  UPDATE public.organization_business_settings
  SET discovery_source = v_source,
      updated_by = auth.uid(),
      updated_at = now()
  WHERE organization_id = p_organization_id;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_business_onboarding_with_discovery_source(
  uuid, uuid, text, text, text, text, text, text, text, text, text, text, text, boolean, text[], text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_business_onboarding_with_discovery_source(
  uuid, uuid, text, text, text, text, text, text, text, text, text, text, text, boolean, text[], text
) TO authenticated;

NOTIFY pgrst, 'reload schema';
