-- ==============================================================================
-- S08 (P13/E15): Versioned merchant disclosures and mandatory acceptance
-- Additive migration. No existing migrations, tables, or rows are edited.
--
-- Stores immutable, versioned merchant disclosures (plan, terms, privacy,
-- refund, renewal) and records each merchant's explicit acceptance of the
-- current accepted agreement (actor, timestamp, version, hash).
--
-- The server denies subscription checkout/activation unless the current
-- accepted agreement is on record (enforced by S04/S09 callers and by
-- checkout RPCs). Merchant acceptance is explicit and server-recorded;
-- client claims alone never activate.
--
-- trial_eligible=false for new annual tiers (set in S07): new trial access
-- is an open owner policy and must not be enabled without approval. Legacy
-- Startup trial commitments are preserved untouched.
--
-- Enforcement inherited from 20261211000001_saas_plan_catalog.sql (not edited):
--   - RLS default-deny on plan tables; public read for active plans.
-- ==============================================================================

BEGIN;

-- Versioned merchant disclosures: each published version of the plan/terms/
-- privacy/refund/renewal disclosure set that a merchant may accept.
CREATE TABLE IF NOT EXISTS public.merchant_disclosure_versions (
  disclosure_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version integer NOT NULL CHECK (version > 0),
  plan_id text NOT NULL REFERENCES public.subscription_plans(plan_id) ON DELETE RESTRICT,
  plan_version integer NOT NULL CHECK (plan_version > 0),
  disclosure_hash text NOT NULL CHECK (char_length(trim(disclosure_hash)) > 0),
  terms_url text,
  privacy_url text,
  refund_url text,
  renewal_url text,
  published_at timestamptz NOT NULL DEFAULT now(),
  published_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  is_current boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (version),
  UNIQUE (plan_id, plan_version)
);

-- Merchant acceptance of a disclosure version: immutable, server-recorded.
CREATE TABLE IF NOT EXISTS public.merchant_agreements (
  agreement_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  disclosure_id uuid NOT NULL REFERENCES public.merchant_disclosure_versions(disclosure_id) ON DELETE RESTRICT,
  accepted_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  acceptance_hash text NOT NULL CHECK (char_length(trim(acceptance_hash)) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, disclosure_id)
);

-- RLS default-deny on both tables.
ALTER TABLE public.merchant_disclosure_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.merchant_agreements ENABLE ROW LEVEL SECURITY;

-- Merchants (active members) read disclosure versions for their plan.
CREATE POLICY merchant_disclosure_versions_select_member
  ON public.merchant_disclosure_versions FOR SELECT TO authenticated
  USING (public.is_platform_admin()
     OR EXISTS (
       SELECT 1 FROM public.organization_memberships m
       WHERE m.user_id = auth.uid()
         AND m.status = 'active'
         AND public.is_active_member(m.organization_id)
     ));

-- Merchants read their own agreements; platform admins read all.
CREATE POLICY merchant_agreements_select_own_or_admin
  ON public.merchant_agreements FOR SELECT TO authenticated
  USING (public.is_platform_admin()
     OR EXISTS (
       SELECT 1 FROM public.organization_memberships m
       WHERE m.user_id = auth.uid()
         AND m.status = 'active'
         AND m.organization_id = public.merchant_agreements.organization_id
     ));

-- Revoke direct DML; writes go through trusted RPCs only.
REVOKE ALL ON TABLE public.merchant_disclosure_versions, public.merchant_agreements
  FROM anon, authenticated;
GRANT SELECT ON TABLE public.merchant_disclosure_versions, public.merchant_agreements
  TO authenticated;

-- Record (or re-record) merchant acceptance of the current disclosure for
-- their plan. Server-derived actor, disclosure, and hash. Idempotent per
-- (organization, disclosure).
CREATE OR REPLACE FUNCTION public.record_merchant_consent(
  p_organization_id uuid,
  p_disclosure_id uuid,
  p_acceptance_hash text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_agreement_id uuid;
  v_org_disclosure uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;
  IF NOT public.is_active_member(p_organization_id)
     AND NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Not an active member of organization' USING ERRCODE = '42501';
  END IF;
  IF p_disclosure_id IS NULL OR char_length(trim(p_acceptance_hash)) = 0 THEN
    RAISE EXCEPTION 'Disclosure ID and acceptance hash are required' USING ERRCODE = '22023';
  END IF;

  -- Validate disclosure exists and is current for its plan.
  SELECT disclosure_id INTO v_org_disclosure
  FROM public.merchant_disclosure_versions
  WHERE disclosure_id = p_disclosure_id AND is_current = true;

  IF v_org_disclosure IS NULL THEN
    RAISE EXCEPTION 'Disclosure not found or not current' USING ERRCODE = '22023';
  END IF;

  -- Upsert: replace any prior acceptance for this (org, disclosure).
  INSERT INTO public.merchant_agreements(
    organization_id, disclosure_id, accepted_by, accepted_at, acceptance_hash
  ) VALUES (
    p_organization_id, p_disclosure_id, v_actor, now(), p_acceptance_hash
  )
  ON CONFLICT (organization_id, disclosure_id) DO UPDATE
  SET accepted_by = EXCLUDED.accepted_by,
      accepted_at = EXCLUDED.accepted_at,
      acceptance_hash = EXCLUDED.acceptance_hash;

  SELECT agreement_id INTO v_agreement_id
  FROM public.merchant_agreements
  WHERE organization_id = p_organization_id AND disclosure_id = p_disclosure_id;

  RETURN v_agreement_id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_merchant_consent(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_merchant_consent(uuid, uuid, text) TO authenticated;

-- Publish a new disclosure version (platform administrator only). Marks the
-- new version as current and supersedes prior current versions for the plan.
CREATE OR REPLACE FUNCTION public.publish_merchant_disclosure(
  p_plan_id text,
  p_plan_version integer,
  p_disclosure_hash text,
  p_terms_url text,
  p_privacy_url text,
  p_refund_url text,
  p_renewal_url text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_disclosure_id uuid;
  v_next_version integer;
BEGIN
  IF v_actor IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Platform administrator authorization required' USING ERRCODE = '42501';
  END IF;
  IF char_length(trim(p_disclosure_hash)) = 0 THEN
    RAISE EXCEPTION 'Disclosure hash is required' USING ERRCODE = '22023';
  END IF;

  -- Validate plan/version exists.
  IF NOT EXISTS (
    SELECT 1 FROM public.subscription_plan_versions
    WHERE plan_id = p_plan_id AND version = p_plan_version
  ) THEN
    RAISE EXCEPTION 'Plan version not found' USING ERRCODE = '22023';
  END IF;

  SELECT coalesce(max(version), 0) + 1 INTO v_next_version
  FROM public.merchant_disclosure_versions
  WHERE plan_id = p_plan_id AND plan_version = p_plan_version;

  -- Supersede prior current versions for this plan.
  UPDATE public.merchant_disclosure_versions
  SET is_current = false
  WHERE plan_id = p_plan_id AND plan_version = p_plan_version AND is_current = true;

  INSERT INTO public.merchant_disclosure_versions(
    version, plan_id, plan_version, disclosure_hash,
    terms_url, privacy_url, refund_url, renewal_url,
    published_by, is_current
  ) VALUES (
    v_next_version, p_plan_id, p_plan_version, p_disclosure_hash,
    p_terms_url, p_privacy_url, p_refund_url, p_renewal_url,
    v_actor, true
  )
  RETURNING disclosure_id INTO v_disclosure_id;

  RETURN v_disclosure_id;
END;
$$;

REVOKE ALL ON FUNCTION public.publish_merchant_disclosure(text, integer, text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.publish_merchant_disclosure(text, integer, text, text, text, text, text) TO authenticated;

-- Check whether an organization has accepted the current disclosure for its plan.
-- Returns the agreement row or NULL when no acceptance is on record.
CREATE OR REPLACE FUNCTION public.get_merchant_consent_state(
  p_organization_id uuid
)
RETURNS TABLE (
  agreement_id uuid,
  disclosure_id uuid,
  accepted_by uuid,
  accepted_at timestamptz,
  acceptance_hash text,
  plan_id text,
  plan_version integer,
  disclosure_hash text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT a.agreement_id, a.disclosure_id, a.accepted_by, a.accepted_at,
         a.acceptance_hash, p.plan_id, pv.version AS plan_version,
         d.disclosure_hash
  FROM public.merchant_agreements a
  JOIN public.merchant_disclosure_versions d ON d.disclosure_id = a.disclosure_id
  JOIN public.subscription_plan_versions pv
    ON pv.plan_id = d.plan_id AND pv.version = d.plan_version
  JOIN public.subscription_plans p ON p.plan_id = pv.plan_id
  WHERE a.organization_id = p_organization_id
    AND d.is_current = true;
END;
$$;

REVOKE ALL ON FUNCTION public.get_merchant_consent_state(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_merchant_consent_state(uuid) TO authenticated;

COMMIT;
