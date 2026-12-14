-- PRD Phase 3: persist onboarding preferences and tenant-scoped business logos.
-- Extend the established settings row instead of creating a parallel profile table.

ALTER TABLE public.organization_business_settings
  ADD COLUMN city text NOT NULL DEFAULT '',
  ADD COLUMN pincode text NOT NULL DEFAULT '',
  ADD COLUMN state_name text NOT NULL DEFAULT '',
  ADD COLUMN gst_registered boolean NOT NULL DEFAULT false,
  ADD COLUMN accepted_payment_methods text[] NOT NULL DEFAULT '{}',
  ADD COLUMN onboarding_completed_at timestamptz,
  ADD COLUMN logo_path text,
  ADD COLUMN logo_prompt_completed_at timestamptz,
  ADD CONSTRAINT organization_business_settings_payment_methods_check
    CHECK (accepted_payment_methods <@ ARRAY['cash','upi','card','bank_transfer','customer_credit']::text[]),
  ADD CONSTRAINT organization_business_settings_logo_path_check
    CHECK (logo_path IS NULL OR logo_path LIKE organization_id::text || '/%');

UPDATE public.organization_business_settings AS settings
SET shop_name = COALESCE(NULLIF(settings.shop_name, ''), organization.name)
FROM public.organizations AS organization
WHERE organization.id = settings.organization_id;

CREATE OR REPLACE FUNCTION public.complete_business_onboarding(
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
  p_payment_methods text[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_gstin text := upper(trim(coalesce(p_gstin, '')));
  v_prefix text := upper(trim(coalesce(p_invoice_prefix, '')));
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner']) THEN
    RAISE EXCEPTION 'Only an active workspace owner can complete onboarding' USING ERRCODE = '42501';
  END IF;
  IF nullif(trim(coalesce(p_shop_name, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Business name cannot be empty' USING ERRCODE = '22023';
  END IF;
  IF coalesce(p_gst_registered, false) AND v_gstin !~ '^[0-9]{2}[A-Z0-9]{13}$' THEN
    RAISE EXCEPTION 'GSTIN must contain 15 valid-format characters' USING ERRCODE = '22023';
  END IF;
  IF NOT coalesce(p_gst_registered, false) AND v_gstin <> '' THEN
    RAISE EXCEPTION 'Clear GSTIN when the business is not registered' USING ERRCODE = '22023';
  END IF;
  IF cardinality(coalesce(p_payment_methods, ARRAY[]::text[])) = 0
     OR NOT (coalesce(p_payment_methods, ARRAY[]::text[]) <@ ARRAY['cash','upi','card','bank_transfer','customer_credit']::text[])
     OR cardinality(p_payment_methods) <> cardinality(ARRAY(SELECT DISTINCT unnest(p_payment_methods))) THEN
    RAISE EXCEPTION 'Choose one or more supported payment methods' USING ERRCODE = '22023';
  END IF;
  IF coalesce(trim(p_pincode), '') <> '' AND trim(p_pincode) !~ '^[0-9]{6}$' THEN
    RAISE EXCEPTION 'PIN code must contain six digits' USING ERRCODE = '22023';
  END IF;
  IF v_prefix = '' OR char_length(v_prefix) > 12 THEN
    RAISE EXCEPTION 'Invoice prefix must contain 1 to 12 characters' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.stores
    WHERE id = p_store_id AND organization_id = p_organization_id AND is_active
      AND public.has_store_access(p_organization_id, p_store_id)
  ) THEN
    RAISE EXCEPTION 'First branch was not found or is not accessible' USING ERRCODE = '42501';
  END IF;

  UPDATE public.organizations
  SET name = trim(p_shop_name), updated_at = now()
  WHERE id = p_organization_id;

  UPDATE public.stores
  SET address = nullif(concat_ws(', ', nullif(trim(coalesce(p_address_line, '')), ''),
                                  nullif(trim(coalesce(p_city, '')), ''),
                                  nullif(trim(coalesce(p_pincode, '')), '')), ''),
      phone = nullif(trim(coalesce(p_contact_phone, '')), ''),
      updated_at = now()
  WHERE id = p_store_id AND organization_id = p_organization_id;

  INSERT INTO public.organization_business_settings (
    organization_id, shop_name, legal_name, email, phone, gstin, address,
    city, pincode, state_name, state_code, invoice_prefix, gst_registered,
    accepted_payment_methods, updated_by, onboarding_completed_at
  ) VALUES (
    p_organization_id, trim(p_shop_name), trim(coalesce(p_legal_name, '')),
    lower(trim(coalesce(p_contact_email, ''))), trim(coalesce(p_contact_phone, '')),
    v_gstin, trim(coalesce(p_address_line, '')), trim(coalesce(p_city, '')),
    trim(coalesce(p_pincode, '')), trim(coalesce(p_state_name, '')),
    upper(trim(coalesce(p_state_code, ''))), v_prefix, coalesce(p_gst_registered, false),
    p_payment_methods, v_user_id, now()
  )
  ON CONFLICT (organization_id) DO UPDATE SET
    shop_name = EXCLUDED.shop_name,
    legal_name = EXCLUDED.legal_name,
    email = EXCLUDED.email,
    phone = EXCLUDED.phone,
    gstin = EXCLUDED.gstin,
    address = EXCLUDED.address,
    city = EXCLUDED.city,
    pincode = EXCLUDED.pincode,
    state_name = EXCLUDED.state_name,
    state_code = EXCLUDED.state_code,
    invoice_prefix = EXCLUDED.invoice_prefix,
    gst_registered = EXCLUDED.gst_registered,
    accepted_payment_methods = EXCLUDED.accepted_payment_methods,
    updated_by = EXCLUDED.updated_by,
    onboarding_completed_at = now(),
    updated_at = now();

  RETURN jsonb_build_object(
    'organization_id', p_organization_id,
    'store_id', p_store_id,
    'onboarding_completed_at', now()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.complete_business_onboarding(uuid, uuid, text, text, text, text, text, text, text, text, text, text, text, boolean, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_business_onboarding(uuid, uuid, text, text, text, text, text, text, text, text, text, text, text, boolean, text[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.complete_workspace_logo_prompt(
  p_organization_id uuid,
  p_logo_path text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner','admin']) THEN
    RAISE EXCEPTION 'An active workspace owner or admin is required' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.workspace_subscriptions subscription
    WHERE subscription.organization_id = p_organization_id
      AND subscription.status = 'active'
      AND subscription.billing_interval = 'annual'
      AND subscription.current_period_end > now()
  ) THEN
    RAISE EXCEPTION 'Logo setup is available after a paid workspace plan is active' USING ERRCODE = '42501';
  END IF;
  IF p_logo_path IS NOT NULL AND (
    p_logo_path NOT LIKE p_organization_id::text || '/%'
    OR NOT EXISTS (
      SELECT 1 FROM storage.objects object
      WHERE object.bucket_id = 'workspace-logos' AND object.name = p_logo_path
    )
  ) THEN
    RAISE EXCEPTION 'Logo file was not found in this workspace' USING ERRCODE = '22023';
  END IF;

  UPDATE public.organization_business_settings
  SET logo_path = coalesce(p_logo_path, logo_path),
      logo_prompt_completed_at = now(),
      updated_by = v_user_id,
      updated_at = now()
  WHERE organization_id = p_organization_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Business settings were not found' USING ERRCODE = 'P0002';
  END IF;

  RETURN jsonb_build_object('organization_id', p_organization_id, 'logo_path', p_logo_path, 'completed_at', now());
END;
$$;
REVOKE ALL ON FUNCTION public.complete_workspace_logo_prompt(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_workspace_logo_prompt(uuid, text) TO authenticated;

-- Business settings are read directly, but writes must pass through validated
-- owner/admin RPCs. This closes the table UPDATE path that could bypass the
-- onboarding GST, payment-method, and logo checks.
REVOKE UPDATE ON TABLE public.organization_business_settings FROM authenticated;
DROP POLICY IF EXISTS "owners_manage_business_settings" ON public.organization_business_settings;

CREATE OR REPLACE FUNCTION public.update_workspace_billing_profile(
  p_organization_id uuid,
  p_legal_name text,
  p_gstin text,
  p_address text,
  p_state_code text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_gstin text := upper(trim(coalesce(p_gstin, '')));
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_org_role(p_organization_id, ARRAY['owner','admin']) THEN
    RAISE EXCEPTION 'Active workspace owner or admin permission required' USING ERRCODE = '42501';
  END IF;
  IF v_gstin <> '' AND v_gstin !~ '^[0-9]{2}[A-Z0-9]{13}$' THEN
    RAISE EXCEPTION 'GSTIN must contain 15 valid-format characters' USING ERRCODE = '22023';
  END IF;
  IF trim(coalesce(p_legal_name, '')) = '' OR trim(coalesce(p_address, '')) = ''
     OR trim(coalesce(p_state_code, '')) !~ '^[0-9]{2}$' THEN
    RAISE EXCEPTION 'Legal name, billing address, and two-digit state code are required' USING ERRCODE = '22023';
  END IF;

  UPDATE public.organization_business_settings
  SET legal_name = trim(p_legal_name), gstin = v_gstin,
      gst_registered = v_gstin <> '',
      address = trim(p_address), state_code = trim(p_state_code),
      updated_by = auth.uid(), updated_at = now()
  WHERE organization_id = p_organization_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Business settings were not found' USING ERRCODE = 'P0002';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.update_workspace_billing_profile(uuid, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_workspace_billing_profile(uuid, text, text, text, text) TO authenticated;

-- Private bucket; objects live at <organization-id>/<file>.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('workspace-logos', 'workspace-logos', false, 2097152, ARRAY['image/png','image/jpeg','image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 2097152,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "workspace_logo_read_members" ON storage.objects
  FOR SELECT TO authenticated USING (
    bucket_id = 'workspace-logos'
    AND array_length(storage.foldername(name), 1) = 1
    AND EXISTS (
      SELECT 1 FROM public.organization_memberships m
      WHERE m.organization_id::text = (storage.foldername(name))[1]
        AND m.user_id = auth.uid() AND m.status = 'active'
    )
  );
CREATE POLICY "workspace_logo_insert_managers" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'workspace-logos'
    AND array_length(storage.foldername(name), 1) = 1
    AND EXISTS (
      SELECT 1 FROM public.organization_memberships m
      WHERE m.organization_id::text = (storage.foldername(name))[1]
        AND m.user_id = auth.uid() AND m.status = 'active' AND m.role IN ('owner','admin')
    )
    AND EXISTS (
      SELECT 1 FROM public.workspace_subscriptions subscription
      WHERE subscription.organization_id::text = (storage.foldername(name))[1]
        AND subscription.status = 'active' AND subscription.billing_interval = 'annual'
        AND subscription.current_period_end > now()
    )
  );
CREATE POLICY "workspace_logo_update_managers" ON storage.objects
  FOR UPDATE TO authenticated USING (
    bucket_id = 'workspace-logos'
    AND array_length(storage.foldername(name), 1) = 1
    AND EXISTS (
      SELECT 1 FROM public.organization_memberships m
      WHERE m.organization_id::text = (storage.foldername(name))[1]
        AND m.user_id = auth.uid() AND m.status = 'active' AND m.role IN ('owner','admin')
    )
    AND EXISTS (
      SELECT 1 FROM public.workspace_subscriptions subscription
      WHERE subscription.organization_id::text = (storage.foldername(name))[1]
        AND subscription.status = 'active' AND subscription.billing_interval = 'annual'
        AND subscription.current_period_end > now()
    )
  ) WITH CHECK (
    bucket_id = 'workspace-logos'
    AND array_length(storage.foldername(name), 1) = 1
    AND EXISTS (
      SELECT 1 FROM public.organization_memberships m
      WHERE m.organization_id::text = (storage.foldername(name))[1]
        AND m.user_id = auth.uid() AND m.status = 'active' AND m.role IN ('owner','admin')
    )
    AND EXISTS (
      SELECT 1 FROM public.workspace_subscriptions subscription
      WHERE subscription.organization_id::text = (storage.foldername(name))[1]
        AND subscription.status = 'active' AND subscription.billing_interval = 'annual'
        AND subscription.current_period_end > now()
    )
  );
CREATE POLICY "workspace_logo_delete_managers" ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id = 'workspace-logos'
    AND array_length(storage.foldername(name), 1) = 1
    AND EXISTS (
      SELECT 1 FROM public.organization_memberships m
      WHERE m.organization_id::text = (storage.foldername(name))[1]
        AND m.user_id = auth.uid() AND m.status = 'active' AND m.role IN ('owner','admin')
    )
  );
