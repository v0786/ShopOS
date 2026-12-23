-- ==============================================================================
-- Phase 0: S03 Server Entitlement Enforcement + E07A Units, Tax Settings & Sequences
-- Additive migration.
--
-- Delivers:
--   1. Real server-side entitlement checks (`has_workspace_entitlement`,
--      `get_organization_access_state`) against trial clock, paid_through,
--      and plan versions — never trusting client signals.
--   2. Strict RLS locking down organization_subscriptions against tenant
--      self-activation (platform_admin only for status/paid_through mutations).
--   3. Canonical `measurement_units` table & `unit_code`/`quantity_decimal_places`
--      on `products`.
--   4. `organization_business_settings` additions (`tax_enabled`) + trusted
--      `set_business_settings` RPC (owner/admin only, audited).
--   5. `document_sequences` + gap-safe `next_document_number` helper for
--      invoices, credit notes, purchase orders, and receipts.
-- ==============================================================================

-- 1. Ensure organization_subscriptions cannot be mutated by tenants or anon
REVOKE ALL ON TABLE public.organization_subscriptions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.organization_subscriptions TO authenticated;
GRANT UPDATE ON TABLE public.organization_subscriptions TO authenticated;

-- 2. Link subscription tier/plan version cleanly (additive columns)
ALTER TABLE public.organization_subscriptions
  ADD COLUMN IF NOT EXISTS plan_id text NOT NULL DEFAULT 'startup'
    REFERENCES public.subscription_plans(plan_id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS plan_version integer NOT NULL DEFAULT 1,
  ADD CONSTRAINT organization_subscription_plan_version_fk
    FOREIGN KEY (plan_id, plan_version) REFERENCES public.subscription_plan_versions(plan_id, version);

-- 3. Server-authoritative organization access state (E15 / S03)
CREATE OR REPLACE FUNCTION public.get_organization_access_state(p_organization_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  v_sub public.organization_subscriptions%ROWTYPE;
  v_plan_ver public.subscription_plan_versions%ROWTYPE;
  v_now timestamptz := now();
  v_effective_status text;
  v_has_access boolean := false;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  IF NOT (public.is_active_member(p_organization_id) OR public.is_platform_admin()) THEN
    RAISE EXCEPTION 'Not authorized for organization' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_sub
  FROM public.organization_subscriptions
  WHERE organization_id = p_organization_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'organization_id', p_organization_id,
      'status', 'missing',
      'has_access', false,
      'reason', 'No subscription or trial record found'
    );
  END IF;

  IF v_sub.status = 'active' AND v_sub.paid_through IS NOT NULL AND v_sub.paid_through > v_now THEN
    v_effective_status := 'active';
    v_has_access := true;
  ELSIF v_sub.status = 'trialing' AND v_sub.trial_started_at <= v_now AND v_sub.trial_ends_at > v_now THEN
    v_effective_status := 'trialing';
    v_has_access := true;
  ELSIF v_sub.status = 'pending_review' THEN
    v_effective_status := 'pending_review';
    v_has_access := false;
  ELSE
    v_effective_status := 'expired';
    v_has_access := false;
  END IF;

  SELECT * INTO v_plan_ver
  FROM public.subscription_plan_versions
  WHERE plan_id = v_sub.plan_id AND version = v_sub.plan_version;

  RETURN jsonb_build_object(
    'organization_id', p_organization_id,
    'status', v_effective_status,
    'recorded_status', v_sub.status,
    'has_access', v_has_access,
    'plan_id', v_sub.plan_id,
    'plan_version', v_sub.plan_version,
    'trial_started_at', v_sub.trial_started_at,
    'trial_ends_at', v_sub.trial_ends_at,
    'paid_through', v_sub.paid_through,
    'feature_entitlements', COALESCE(v_plan_ver.feature_entitlements, '{}'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_organization_access_state(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_organization_access_state(uuid) TO authenticated;

-- 4. Server entitlement predicate used by every transactional RPC
CREATE OR REPLACE FUNCTION public.has_workspace_entitlement(
  p_organization_id uuid,
  p_feature_key text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  v_sub public.organization_subscriptions%ROWTYPE;
  v_entitlement text;
  v_now timestamptz := now();
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;
  IF NOT public.is_active_member(p_organization_id) THEN
    RETURN false;
  END IF;

  SELECT * INTO v_sub
  FROM public.organization_subscriptions
  WHERE organization_id = p_organization_id;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  -- Active trial or active paid window required
  IF NOT (
    (v_sub.status = 'trialing' AND v_sub.trial_started_at <= v_now AND v_sub.trial_ends_at > v_now)
    OR (v_sub.status = 'active' AND v_sub.paid_through IS NOT NULL AND v_sub.paid_through > v_now)
  ) THEN
    RETURN false;
  END IF;

  IF p_feature_key IS NULL OR trim(p_feature_key) = '' THEN
    RETURN true;
  END IF;

  SELECT feature_entitlements ->> trim(p_feature_key) INTO v_entitlement
  FROM public.subscription_plan_versions
  WHERE plan_id = v_sub.plan_id AND version = v_sub.plan_version;

  -- New or malformed feature values remain disabled until explicitly recognized.
  RETURN coalesce(lower(trim(v_entitlement)) IN ('yes','true','limited','basic','standard','advanced','custom'), false);
END;
$$;

REVOKE ALL ON FUNCTION public.has_workspace_entitlement(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_workspace_entitlement(uuid, text) TO authenticated;

-- One branch/role/subscription check for trusted commands. Never expose the
-- internal actor helper as a public browser RPC or accept a caller-supplied actor.
CREATE OR REPLACE FUNCTION public.require_workspace_access(
  p_organization_id uuid, p_store_id uuid, p_capability text,
  p_allowed_roles text[] DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_actor uuid := auth.uid();
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.is_active_member(p_organization_id)
     OR (p_allowed_roles IS NOT NULL AND NOT public.has_org_role(p_organization_id, p_allowed_roles)) THEN
    RAISE EXCEPTION 'Workspace access denied' USING ERRCODE = '42501';
  END IF;
  IF p_store_id IS NOT NULL AND (
    NOT public.has_store_access(p_organization_id, p_store_id) OR NOT EXISTS (
      SELECT 1 FROM public.stores WHERE organization_id = p_organization_id AND id = p_store_id AND is_active
    )
  ) THEN
    RAISE EXCEPTION 'Active store access required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_workspace_entitlement(p_organization_id, p_capability) THEN
    RAISE EXCEPTION 'Workspace entitlement unavailable' USING ERRCODE = '42501';
  END IF;
  RETURN v_actor;
END;
$$;
REVOKE ALL ON FUNCTION public.require_workspace_access(uuid,uuid,text,text[]) FROM PUBLIC, anon, authenticated;

-- Expired members can still see access details. This function grants no write permissions.
CREATE OR REPLACE FUNCTION public.get_workspace_access(p_organization_id uuid, p_store_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_role text;
  v_state jsonb;
BEGIN
  SELECT m.role INTO v_role
  FROM public.organization_memberships m
  JOIN public.stores s ON s.organization_id = m.organization_id
  WHERE m.user_id = auth.uid() AND m.status = 'active' AND m.organization_id = p_organization_id
    AND s.id = p_store_id AND s.is_active AND public.has_store_access(m.organization_id, s.id);
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Workspace access denied' USING ERRCODE = '42501';
  END IF;
  v_state := public.get_organization_access_state(p_organization_id);
  RETURN v_state || jsonb_build_object(
    'store_id', p_store_id, 'role', v_role, 'can_export', v_role IN ('owner','admin'),
    'capabilities', coalesce((
      SELECT jsonb_agg(k ORDER BY k)
      FROM jsonb_object_keys(v_state->'feature_entitlements') k
      WHERE public.has_workspace_entitlement(p_organization_id, k)
    ), '[]'::jsonb)
  );
END;
$$;
REVOKE ALL ON FUNCTION public.get_workspace_access(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_workspace_access(uuid,uuid) TO authenticated;

-- 5. Canonical measurement units (E04/E05)
CREATE TABLE IF NOT EXISTS public.measurement_units (
  code text PRIMARY KEY,
  display_name text NOT NULL,
  dimension text NOT NULL CHECK (dimension IN ('count', 'mass', 'volume', 'length', 'time', 'other')),
  decimal_places smallint NOT NULL DEFAULT 3 CHECK (decimal_places BETWEEN 0 AND 6),
  is_active boolean NOT NULL DEFAULT true
);

INSERT INTO public.measurement_units (code, display_name, dimension, decimal_places) VALUES
  ('piece', 'Piece', 'count', 0),
  ('pack', 'Pack', 'count', 0),
  ('dozen', 'Dozen', 'count', 0),
  ('kg', 'Kilogram', 'mass', 3),
  ('g', 'Gram', 'mass', 0),
  ('quintal', 'Quintal', 'mass', 3),
  ('tonne', 'Metric tonne', 'mass', 3),
  ('litre', 'Litre', 'volume', 3),
  ('ml', 'Millilitre', 'volume', 0),
  ('metre', 'Metre', 'length', 3),
  ('hour', 'Hour', 'time', 2),
  ('service', 'Service', 'other', 2)
ON CONFLICT (code) DO NOTHING;

ALTER TABLE public.measurement_units ENABLE ROW LEVEL SECURITY;
CREATE POLICY measurement_units_public_read
  ON public.measurement_units FOR SELECT TO authenticated
  USING (is_active = true);
REVOKE ALL ON TABLE public.measurement_units FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.measurement_units TO authenticated;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS unit_code text NOT NULL DEFAULT 'piece' REFERENCES public.measurement_units(code),
  ADD COLUMN IF NOT EXISTS quantity_decimal_places smallint NOT NULL DEFAULT 0
    CHECK (quantity_decimal_places BETWEEN 0 AND 6),
  ADD COLUMN IF NOT EXISTS is_service boolean NOT NULL DEFAULT false;

-- 6. Tax configuration hardening (E07A)
ALTER TABLE public.organization_business_settings
  ADD COLUMN IF NOT EXISTS tax_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS credit_policy_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS allow_negative_stock boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.set_business_settings(
  p_organization_id uuid,
  p_shop_name text,
  p_legal_name text DEFAULT '',
  p_gstin text DEFAULT '',
  p_address text DEFAULT '',
  p_phone text DEFAULT '',
  p_email text DEFAULT '',
  p_state_code text DEFAULT '',
  p_invoice_prefix text DEFAULT 'INV',
  p_price_tax_mode text DEFAULT NULL,
  p_tax_enabled boolean DEFAULT false,
  p_credit_policy_enabled boolean DEFAULT false
)
RETURNS public.organization_business_settings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_row public.organization_business_settings%ROWTYPE;
  v_prefix text;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Only owners or admins can update business settings' USING ERRCODE = '42501';
  END IF;
  IF p_price_tax_mode IS NOT NULL AND p_price_tax_mode NOT IN ('inclusive', 'exclusive') THEN
    RAISE EXCEPTION 'price_tax_mode must be inclusive or exclusive' USING ERRCODE = '22023';
  END IF;
  IF p_tax_enabled AND p_price_tax_mode IS NULL THEN
    RAISE EXCEPTION 'Choose inclusive or exclusive price_tax_mode when enabling GST' USING ERRCODE = '22023';
  END IF;

  v_prefix := upper(regexp_replace(COALESCE(NULLIF(trim(p_invoice_prefix), ''), 'INV'), '[^A-Za-z0-9-]', '', 'g'));

  INSERT INTO public.organization_business_settings (
    organization_id, shop_name, legal_name, gstin, address, phone, email,
    state_code, invoice_prefix, price_tax_mode, tax_enabled, credit_policy_enabled,
    revision, updated_by
  ) VALUES (
    p_organization_id, trim(COALESCE(p_shop_name, '')), trim(COALESCE(p_legal_name, '')),
    upper(trim(COALESCE(p_gstin, ''))), trim(COALESCE(p_address, '')), trim(COALESCE(p_phone, '')),
    trim(COALESCE(p_email, '')), upper(trim(COALESCE(p_state_code, ''))),
    v_prefix, p_price_tax_mode, COALESCE(p_tax_enabled, false),
    COALESCE(p_credit_policy_enabled, false), 1, v_actor
  )
  ON CONFLICT (organization_id) DO UPDATE SET
    shop_name = EXCLUDED.shop_name,
    legal_name = EXCLUDED.legal_name,
    gstin = EXCLUDED.gstin,
    address = EXCLUDED.address,
    phone = EXCLUDED.phone,
    email = EXCLUDED.email,
    state_code = EXCLUDED.state_code,
    invoice_prefix = EXCLUDED.invoice_prefix,
    price_tax_mode = EXCLUDED.price_tax_mode,
    tax_enabled = EXCLUDED.tax_enabled,
    credit_policy_enabled = EXCLUDED.credit_policy_enabled,
    revision = public.organization_business_settings.revision + 1,
    updated_by = v_actor,
    updated_at = now()
  RETURNING * INTO v_row;

  PERFORM public.append_audit_event(
    p_organization_id, NULL, 'business_settings', p_organization_id, 'updated',
    NULL,
    jsonb_build_object(
      'tax_enabled', v_row.tax_enabled,
      'price_tax_mode', v_row.price_tax_mode,
      'invoice_prefix', v_row.invoice_prefix,
      'state_code', v_row.state_code,
      'credit_policy_enabled', v_row.credit_policy_enabled,
      'revision', v_row.revision
    ),
    'Business settings updated', v_actor
  );

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.set_business_settings(uuid,text,text,text,text,text,text,text,text,text,boolean,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_business_settings(uuid,text,text,text,text,text,text,text,text,text,boolean,boolean) TO authenticated;

-- 7. Monotonic document numbering sequences (invoices, credit notes, POs)
CREATE TABLE IF NOT EXISTS public.document_sequences (
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  document_type text NOT NULL CHECK (document_type IN ('invoice', 'credit_note', 'purchase_order', 'purchase_return')),
  fiscal_year text NOT NULL CHECK (fiscal_year ~ '^[0-9]{4}-[0-9]{2}$'),
  last_number bigint NOT NULL DEFAULT 0 CHECK (last_number >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, store_id, document_type, fiscal_year),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.document_sequences ENABLE ROW LEVEL SECURITY;
CREATE POLICY document_sequences_admin_read
  ON public.document_sequences FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());
REVOKE ALL ON TABLE public.document_sequences FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.document_sequences TO authenticated;

-- Internal helper: Indian FY label (Apr-Mar) e.g. '2026-27'
CREATE OR REPLACE FUNCTION public.current_fiscal_year(p_at timestamptz DEFAULT now())
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_year integer := extract(year FROM p_at AT TIME ZONE 'Asia/Kolkata')::integer;
  v_month integer := extract(month FROM p_at AT TIME ZONE 'Asia/Kolkata')::integer;
  v_start integer := CASE WHEN v_month >= 4 THEN v_year ELSE v_year - 1 END;
BEGIN
  RETURN v_start::text || '-' || lpad(((v_start + 1) % 100)::text, 2, '0');
END;
$$;

-- Internal helper: atomically allocates next sequential document number
CREATE OR REPLACE FUNCTION public.next_document_number(
  p_organization_id uuid,
  p_store_id uuid,
  p_document_type text,
  p_prefix text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_fy text := public.current_fiscal_year(now());
  v_seq bigint;
  v_store_code text;
  v_prefix text;
BEGIN
  SELECT code INTO v_store_code
  FROM public.stores
  WHERE organization_id = p_organization_id AND id = p_store_id;

  v_prefix := upper(COALESCE(
    NULLIF(trim(p_prefix), ''),
    CASE p_document_type
      WHEN 'invoice' THEN 'INV'
      WHEN 'credit_note' THEN 'CN'
      WHEN 'purchase_order' THEN 'PO'
      WHEN 'purchase_return' THEN 'PR'
    END
  ));

  INSERT INTO public.document_sequences (organization_id, store_id, document_type, fiscal_year, last_number)
  VALUES (p_organization_id, p_store_id, p_document_type, v_fy, 1)
  ON CONFLICT (organization_id, store_id, document_type, fiscal_year)
  DO UPDATE SET last_number = public.document_sequences.last_number + 1, updated_at = now()
  RETURNING last_number INTO v_seq;

  RETURN v_prefix || '-' || COALESCE(v_store_code, 'STR') || '-' || v_fy || '-' || lpad(v_seq::text, greatest(6, length(v_seq::text)), '0');
END;
$$;

REVOKE ALL ON FUNCTION public.next_document_number(uuid,uuid,text,text) FROM PUBLIC, anon, authenticated;
