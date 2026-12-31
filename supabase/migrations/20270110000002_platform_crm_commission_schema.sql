-- ==============================================================================
-- DB05 (P03 Data Architecture): Additive schema/RLS contract and migration
-- coordination.
--
-- Domain ownership review (additive only; no existing table is altered or
-- dropped):
--   - E17 storage / file_objects: exists
--     (20261226000003_file_document_engine.sql). No duplicate table created.
--   - E13 consent / notification_consents, notification_outbox: exists
--     (20261226000007_notifications_communication.sql). No duplicate table
--     created.
--   - E15 subscriptions / organization_subscriptions, subscription_plans,
--     subscription_plan_versions, subscription_*: exists
--     (20261209000001_business_trials.sql,
--      20261211000001_saas_plan_catalog.sql). No duplicate table created.
--   - P12/SA platform CRM / commission: MISSING before this migration. This
--     migration adds the tenant-scoped CRM/commission core tables below with
--     composite FK containment, numeric monetary columns, timestamptz timestamps,
--     RLS default-deny, helper-function policies
--     (is_active_member, has_org_role, has_store_access, is_platform_admin) and
--     trusted RPCs only (direct DML revoked from authenticated).
--
-- Reserved migration IDs (platform CRM/commission domain, future extensions):
--   20270110000003 — platform_staff, platform_grants, platform_territories,
--                    platform_staff_territory_assignments (platform-level actor
--                    model, separate from merchant membership; see
--                    Q07-PLATFORM-BILLING §4).
--   20270110000004 — platform CRM/commission refinements (visit outcomes,
--                    proposal versioning, commission payout batches).
--
-- No DROP TABLE, no ALTER ... DROP COLUMN, no edits to existing migrations.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. platform_sales_leads — merchant acquisition / upgrade-interest leads
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_sales_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid,
  contact_name text NOT NULL DEFAULT '',
  contact_phone text NOT NULL DEFAULT '',
  contact_email text NOT NULL DEFAULT '',
  industry text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'new'
    CHECK (status IN ('new','contacted','qualified','converted','lost')),
  assigned_to uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  notes text NOT NULL DEFAULT '',
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  CONSTRAINT platform_sales_leads_org_store_fkey
    FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS platform_sales_leads_org_idx
  ON public.platform_sales_leads (organization_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS platform_sales_leads_store_idx
  ON public.platform_sales_leads (organization_id, store_id);
CREATE TRIGGER update_platform_sales_leads_updated_at
  BEFORE UPDATE ON public.platform_sales_leads
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------------------------
-- 2. platform_upgrade_requests — merchant plan upgrade requests
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_upgrade_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid,
  from_plan_id text NOT NULL REFERENCES public.subscription_plans(plan_id) ON DELETE RESTRICT,
  to_plan_id text NOT NULL REFERENCES public.subscription_plans(plan_id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','approved','rejected','fulfilled')),
  requested_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  decided_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  decided_at timestamptz,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  CONSTRAINT platform_upgrade_requests_org_store_fkey
    FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT platform_upgrade_requests_different_plans
    CHECK (from_plan_id <> to_plan_id)
);
CREATE INDEX IF NOT EXISTS platform_upgrade_requests_org_idx
  ON public.platform_upgrade_requests (organization_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS platform_upgrade_requests_store_idx
  ON public.platform_upgrade_requests (organization_id, store_id);
CREATE TRIGGER update_platform_upgrade_requests_updated_at
  BEFORE UPDATE ON public.platform_upgrade_requests
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------------------------
-- 3. platform_visits — field visits to merchant stores
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_visits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  visited_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  visit_date timestamptz NOT NULL DEFAULT now(),
  purpose text NOT NULL DEFAULT '',
  outcome text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  CONSTRAINT platform_visits_org_store_fkey
    FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS platform_visits_org_idx
  ON public.platform_visits (organization_id, visit_date DESC);
CREATE INDEX IF NOT EXISTS platform_visits_store_idx
  ON public.platform_visits (organization_id, store_id, visit_date DESC);

-- ------------------------------------------------------------------------------
-- 4. platform_proposals — quotation proposals linked to an upgrade request
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid,
  upgrade_request_id uuid NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  valid_until date NOT NULL,
  amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  gst_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (gst_amount >= 0),
  total numeric(14,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','sent','accepted','rejected','expired')),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  CONSTRAINT platform_proposals_org_store_fkey
    FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  -- Composite FK containment: proposal is bound to its upgrade request within
  -- the same organization, preventing cross-tenant references.
  CONSTRAINT platform_proposals_org_upgrade_request_fkey
    FOREIGN KEY (organization_id, upgrade_request_id)
    REFERENCES public.platform_upgrade_requests(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS platform_proposals_org_idx
  ON public.platform_proposals (organization_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS platform_proposals_upgrade_request_idx
  ON public.platform_proposals (organization_id, upgrade_request_id);
CREATE TRIGGER update_platform_proposals_updated_at
  BEFORE UPDATE ON public.platform_proposals
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------------------------
-- 5. platform_commission_ledger — commission ledger (monetary, numeric)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_commission_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid,
  proposal_id uuid NOT NULL,
  event_type text NOT NULL
    CHECK (event_type IN ('commission_earned','commission_paid','commission_reversed','clawback')),
  commission_amount numeric(14,2) NOT NULL CHECK (commission_amount >= 0),
  commission_rate numeric(5,2) NOT NULL DEFAULT 0 CHECK (commission_rate BETWEEN 0 AND 100),
  paid boolean NOT NULL DEFAULT false,
  paid_at timestamptz,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  CONSTRAINT platform_commission_ledger_org_store_fkey
    FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  -- Composite FK containment: commission entry is bound to its proposal within
  -- the same organization, preventing cross-tenant references.
  CONSTRAINT platform_commission_ledger_org_proposal_fkey
    FOREIGN KEY (organization_id, proposal_id)
    REFERENCES public.platform_proposals(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS platform_commission_ledger_org_idx
  ON public.platform_commission_ledger (organization_id, event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS platform_commission_ledger_proposal_idx
  ON public.platform_commission_ledger (organization_id, proposal_id);

-- ------------------------------------------------------------------------------
-- 6. Row Level Security (default-deny on every new tenant-owned table)
-- ------------------------------------------------------------------------------
ALTER TABLE public.platform_sales_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_upgrade_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_commission_ledger ENABLE ROW LEVEL SECURITY;

-- Sales leads: org owner/admin + platform admin read; staff read own-branch rows.
CREATE POLICY platform_sales_leads_select_org_admin
  ON public.platform_sales_leads FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin'])
         OR public.is_platform_admin());
CREATE POLICY platform_sales_leads_select_staff_store
  ON public.platform_sales_leads FOR SELECT TO authenticated
  USING (store_id IS NOT NULL
         AND public.has_org_role(organization_id, ARRAY['staff'])
         AND public.has_store_access(organization_id, store_id));

-- Upgrade requests: org owner/admin + platform admin read.
CREATE POLICY platform_upgrade_requests_select_org_admin
  ON public.platform_upgrade_requests FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin'])
         OR public.is_platform_admin());

-- Visits: store-scoped read via has_store_access; platform admin reads all.
CREATE POLICY platform_visits_select_org_admin
  ON public.platform_visits FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id)
         AND public.has_org_role(organization_id, ARRAY['owner', 'admin'])
         OR public.is_platform_admin());

-- Proposals: org owner/admin + platform admin read.
CREATE POLICY platform_proposals_select_org_admin
  ON public.platform_proposals FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin'])
         OR public.is_platform_admin());

-- Commission ledger: org owner/admin + platform admin read.
CREATE POLICY platform_commission_ledger_select_org_admin
  ON public.platform_commission_ledger FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin'])
         OR public.is_platform_admin());

-- ------------------------------------------------------------------------------
-- 7. Least-privilege grants: SELECT only to authenticated; writes via trusted RPCs
-- ------------------------------------------------------------------------------
REVOKE ALL ON TABLE public.platform_sales_leads,
                  public.platform_upgrade_requests,
                  public.platform_visits,
                  public.platform_proposals,
                  public.platform_commission_ledger
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.platform_sales_leads,
                  public.platform_upgrade_requests,
                  public.platform_visits,
                  public.platform_proposals,
                  public.platform_commission_ledger
  TO authenticated;

-- ------------------------------------------------------------------------------
-- 8. Trusted RPCs (SECURITY DEFINER): the only write path for authenticated callers
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.create_platform_sales_lead(
  p_organization_id uuid,
  p_store_id uuid,
  p_contact_name text,
  p_contact_phone text,
  p_contact_email text,
  p_industry text,
  p_source text,
  p_notes text
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_lead_id uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT (public.is_platform_admin() OR public.is_active_member(p_organization_id)) THEN
    RAISE EXCEPTION 'Access denied for organization' USING ERRCODE = '42501';
  END IF;
  IF p_store_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.stores
    WHERE organization_id = p_organization_id AND id = p_store_id AND is_active
  ) THEN
    RAISE EXCEPTION 'Store does not belong to organization' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.platform_sales_leads (
    organization_id, store_id, contact_name, contact_phone, contact_email,
    industry, source, notes, created_by
  ) VALUES (
    p_organization_id, p_store_id,
    nullif(trim(p_contact_name), ''),
    nullif(trim(p_contact_phone), ''),
    lower(nullif(trim(p_contact_email), '')),
    nullif(trim(p_industry), ''),
    nullif(trim(p_source), ''),
    nullif(trim(p_notes), ''),
    v_actor
  ) RETURNING id INTO v_lead_id;

  PERFORM public.append_audit_event(
    p_organization_id, p_store_id, 'platform_sales_lead', v_lead_id, 'create',
    NULL, NULL, 'Sales lead created via trusted RPC', v_actor
  );

  RETURN v_lead_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_platform_sales_lead(uuid,uuid,text,text,text,text,text,text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_platform_sales_lead(uuid,uuid,text,text,text,text,text,text)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.create_platform_upgrade_request(
  p_organization_id uuid,
  p_store_id uuid,
  p_from_plan_id text,
  p_to_plan_id text,
  p_requested_by uuid
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_request_id uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT (public.is_platform_admin() OR public.is_active_member(p_organization_id)) THEN
    RAISE EXCEPTION 'Access denied for organization' USING ERRCODE = '42501';
  END IF;
  IF p_store_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.stores
    WHERE organization_id = p_organization_id AND id = p_store_id AND is_active
  ) THEN
    RAISE EXCEPTION 'Store does not belong to organization' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.platform_upgrade_requests (
    organization_id, store_id, from_plan_id, to_plan_id, requested_by
  ) VALUES (
    p_organization_id, p_store_id, p_from_plan_id, p_to_plan_id, p_requested_by
  ) RETURNING id INTO v_request_id;

  PERFORM public.append_audit_event(
    p_organization_id, p_store_id, 'platform_upgrade_request', v_request_id, 'create',
    NULL, NULL, 'Upgrade request created via trusted RPC', v_actor
  );

  RETURN v_request_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_platform_upgrade_request(uuid,uuid,text,text,uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_platform_upgrade_request(uuid,uuid,text,text,uuid)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.record_platform_visit(
  p_organization_id uuid,
  p_store_id uuid,
  p_visited_by uuid,
  p_visit_date timestamptz,
  p_purpose text,
  p_outcome text,
  p_notes text
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_visit_id uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT (public.is_platform_admin() OR public.is_active_member(p_organization_id)) THEN
    RAISE EXCEPTION 'Access denied for organization' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.stores
    WHERE organization_id = p_organization_id AND id = p_store_id AND is_active
  ) THEN
    RAISE EXCEPTION 'Store does not belong to organization' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.platform_visits (
    organization_id, store_id, visited_by, visit_date, purpose, outcome, notes
  ) VALUES (
    p_organization_id, p_store_id, p_visited_by,
    coalesce(p_visit_date, now()),
    nullif(trim(p_purpose), ''),
    nullif(trim(p_outcome), ''),
    nullif(trim(p_notes), '')
  ) RETURNING id INTO v_visit_id;

  PERFORM public.append_audit_event(
    p_organization_id, p_store_id, 'platform_visit', v_visit_id, 'create',
    NULL, NULL, 'Platform visit recorded via trusted RPC', v_actor
  );

  RETURN v_visit_id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_platform_visit(uuid,uuid,uuid,timestamptz,text,text,text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_platform_visit(uuid,uuid,uuid,timestamptz,text,text,text)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.create_platform_proposal(
  p_organization_id uuid,
  p_store_id uuid,
  p_upgrade_request_id uuid,
  p_version integer,
  p_valid_until date,
  p_amount numeric(14,2),
  p_gst_amount numeric(14,2),
  p_total numeric(14,2),
  p_currency text,
  p_status text
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_proposal_id uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT (public.is_platform_admin() OR public.has_org_role(p_organization_id, ARRAY['owner', 'admin'])) THEN
    RAISE EXCEPTION 'Owner/admin or platform admin required' USING ERRCODE = '42501';
  END IF;
  IF p_store_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.stores
    WHERE organization_id = p_organization_id AND id = p_store_id AND is_active
  ) THEN
    RAISE EXCEPTION 'Store does not belong to organization' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.platform_proposals (
    organization_id, store_id, upgrade_request_id, version, valid_until,
    amount, gst_amount, total, currency, status, created_by
  ) VALUES (
    p_organization_id, p_store_id, p_upgrade_request_id, p_version, p_valid_until,
    coalesce(p_amount, 0), coalesce(p_gst_amount, 0), coalesce(p_total, 0),
    coalesce(p_currency, 'INR'), coalesce(p_status, 'draft'), v_actor
  ) RETURNING id INTO v_proposal_id;

  PERFORM public.append_audit_event(
    p_organization_id, p_store_id, 'platform_proposal', v_proposal_id, 'create',
    NULL, NULL, 'Proposal created via trusted RPC', v_actor
  );

  RETURN v_proposal_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_platform_proposal(uuid,uuid,uuid,integer,date,numeric,numeric,numeric,text,text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_platform_proposal(uuid,uuid,uuid,integer,date,numeric,numeric,numeric,text,text)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.record_platform_commission(
  p_organization_id uuid,
  p_store_id uuid,
  p_proposal_id uuid,
  p_event_type text,
  p_commission_amount numeric(14,2),
  p_commission_rate numeric(5,2),
  p_paid boolean
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_entry_id uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT (public.is_platform_admin() OR public.has_org_role(p_organization_id, ARRAY['owner', 'admin'])) THEN
    RAISE EXCEPTION 'Owner/admin or platform admin required' USING ERRCODE = '42501';
  END IF;
  IF p_store_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.stores
    WHERE organization_id = p_organization_id AND id = p_store_id AND is_active
  ) THEN
    RAISE EXCEPTION 'Store does not belong to organization' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.platform_commission_ledger (
    organization_id, store_id, proposal_id, event_type, commission_amount,
    commission_rate, paid
  ) VALUES (
    p_organization_id, p_store_id, p_proposal_id, p_event_type,
    coalesce(p_commission_amount, 0), coalesce(p_commission_rate, 0),
    coalesce(p_paid, false)
  ) RETURNING id INTO v_entry_id;

  PERFORM public.append_audit_event(
    p_organization_id, p_store_id, 'platform_commission_ledger', v_entry_id, 'create',
    NULL, NULL, 'Commission ledger entry recorded via trusted RPC', v_actor
  );

  RETURN v_entry_id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_platform_commission(uuid,uuid,uuid,text,numeric,numeric,boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_platform_commission(uuid,uuid,uuid,text,numeric,numeric,boolean)
  TO authenticated;

-- ==============================================================================
-- End of DB05 migration (additive only).
-- ==============================================================================
