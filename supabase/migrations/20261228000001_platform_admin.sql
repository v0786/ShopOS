-- P12: platform authority is independent of business membership.
CREATE TABLE public.platform_workspace_controls (
  organization_id uuid PRIMARY KEY REFERENCES public.organizations(id) ON DELETE RESTRICT,
  disabled boolean NOT NULL DEFAULT false,
  disabled_features text[] NOT NULL DEFAULT '{}'
);

-- Support reasons are private to the platform, outside tenant-facing audit feeds.
CREATE TABLE public.platform_action_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  action text NOT NULL CHECK (action IN ('diagnose','disable','enable','disable_feature','enable_feature')),
  reason text NOT NULL CHECK (length(reason) BETWEEN 5 AND 300),
  feature text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX platform_audit_workspace_idx ON public.platform_action_audit (organization_id, created_at);
CREATE TRIGGER immutable_platform_audit BEFORE UPDATE OR DELETE ON public.platform_action_audit
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_event_mutation();
ALTER TABLE public.platform_workspace_controls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_action_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_workspace_controls, public.platform_action_audit FROM PUBLIC, anon, authenticated;
REVOKE UPDATE ON public.organization_subscriptions FROM PUBLIC, anon, authenticated;
ALTER POLICY platform_admin_manage_subscriptions ON public.organization_subscriptions
  USING (false) WITH CHECK (false);

-- Tenant RLS and storage never infer membership from platform authority.
ALTER POLICY "profiles_select_own_or_admin" ON public.profiles
  USING (id = auth.uid());
ALTER POLICY "organizations_select_active_member_or_platform_admin" ON public.organizations
  USING (public.is_active_member(id));
ALTER POLICY "memberships_select_active_member_or_platform_admin" ON public.organization_memberships
  USING (public.is_active_member(organization_id));
ALTER POLICY "stores_select_assigned_or_admin" ON public.stores
  USING (public.has_store_access(organization_id, id));
ALTER POLICY "store_assignments_select_active_member_or_platform_admin" ON public.store_assignments
  USING (public.is_active_member(organization_id));
ALTER POLICY "organization_members_read_subscription" ON public.organization_subscriptions
  USING (public.is_active_member(organization_id));
ALTER POLICY audit_events_select_member ON public.audit_events
  USING (
    (store_id IS NULL AND public.has_org_role(organization_id, ARRAY['owner','admin'])) OR
    (store_id IS NOT NULL AND public.has_store_access(organization_id, store_id))
  );
ALTER POLICY "members_read_sale_invoices" ON public.sale_invoices
  USING (public.has_store_access(organization_id, store_id));
ALTER POLICY file_objects_select_admin_owner ON public.file_objects
  USING (
    public.has_org_role(organization_id, ARRAY['owner', 'admin'])
  );
ALTER POLICY business_files_select ON storage.objects
  USING (
    bucket_id = 'business-files'
    AND EXISTS (
      SELECT 1
      FROM public.file_objects f
      WHERE f.bucket_id = storage.objects.bucket_id
        AND f.storage_path = storage.objects.name
        AND (
          public.has_org_role(f.organization_id, ARRAY['owner', 'admin'])
          OR (
            f.store_id IS NOT NULL
            AND f.status = 'active'
            AND public.has_org_role(f.organization_id, ARRAY['staff'])
            AND public.has_store_access(f.organization_id, f.store_id)
          )
        )
    )
  );
ALTER POLICY document_sequences_admin_read ON public.document_sequences
  USING (public.has_store_access(organization_id, store_id));
ALTER POLICY stock_movements_select_authorized ON public.stock_movements
  USING (public.has_store_access(organization_id, store_id));
ALTER POLICY inventory_batches_branch_read ON public.inventory_batches
  USING (public.has_store_access(organization_id, store_id));
ALTER POLICY inventory_adjustments_branch_read ON public.inventory_adjustments
  USING (public.has_store_access(organization_id, store_id));
ALTER POLICY stock_transfers_read ON public.stock_transfers
  USING (
    public.has_store_access(organization_id, from_store_id)
    OR public.has_store_access(organization_id, to_store_id)
  );
ALTER POLICY purchase_orders_read ON public.purchase_orders
  USING (public.has_store_access(organization_id, store_id));
ALTER POLICY purchase_order_lines_read ON public.purchase_order_lines
  USING (public.has_store_access(organization_id, store_id));
ALTER POLICY supplier_ledger_read ON public.supplier_ledger_entries
  USING (public.has_store_access(organization_id, store_id));
ALTER POLICY purchase_returns_read ON public.purchase_returns
  USING (public.has_store_access(organization_id, store_id));
ALTER POLICY purchase_return_lines_read ON public.purchase_return_lines
  USING (public.has_store_access(organization_id, store_id));
ALTER POLICY sale_drafts_branch_read ON public.sale_drafts
  USING (public.has_store_access(organization_id, store_id));
ALTER POLICY sale_returns_read ON public.sale_returns
  USING (public.has_store_access(organization_id, store_id));
ALTER POLICY sale_return_lines_read ON public.sale_return_lines
  USING (public.has_store_access(organization_id, store_id));
ALTER POLICY sale_refunds_read ON public.sale_refunds
  USING (public.has_store_access(organization_id, store_id));
ALTER POLICY expenses_read ON public.expenses
  USING (public.has_store_access(organization_id, store_id));
ALTER POLICY cash_sessions_read ON public.cash_sessions
  USING (public.has_store_access(organization_id, store_id));
ALTER POLICY service_resources_read ON public.service_resources
  USING (public.has_store_access(organization_id, store_id));
ALTER POLICY appointments_read ON public.appointments
  USING (public.has_store_access(organization_id, store_id));
ALTER POLICY integration_adapters_read ON public.integration_adapters
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']));
ALTER POLICY integration_events_read ON public.integration_events
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']));

-- Suspension is checked inside all three shared membership predicates.
CREATE FUNCTION public.workspace_enabled(p_id uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT NOT EXISTS (SELECT FROM public.platform_workspace_controls WHERE organization_id = p_id AND disabled);
$$;
REVOKE ALL ON FUNCTION public.workspace_enabled(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_active_member(org_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT public.workspace_enabled(org_id) AND (EXISTS (
    SELECT 1 FROM public.organization_memberships
    WHERE organization_id = org_id
      AND user_id = auth.uid()
      AND status = 'active'
  ));
$$;
CREATE OR REPLACE FUNCTION public.has_org_role(org_id uuid, allowed_roles text[])
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT public.workspace_enabled(org_id) AND (EXISTS (
    SELECT 1 FROM public.organization_memberships
    WHERE organization_id = org_id
      AND user_id = auth.uid()
      AND status = 'active'
      AND role = ANY(allowed_roles)
  ));
$$;
CREATE OR REPLACE FUNCTION public.has_store_access(org_id uuid, str_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT public.workspace_enabled(org_id) AND (EXISTS (
    SELECT 1 FROM public.organization_memberships
    WHERE organization_id = org_id
      AND user_id = auth.uid()
      AND status = 'active'
      AND role IN ('owner', 'admin')
  ) OR EXISTS (
    SELECT 1 FROM public.organization_memberships m
    JOIN public.store_assignments a
      ON a.organization_id = m.organization_id
     AND a.user_id = m.user_id
    WHERE m.organization_id = org_id
      AND m.user_id = auth.uid()
      AND m.status = 'active'
      AND a.store_id = str_id
  ));
$$;
CREATE OR REPLACE FUNCTION public.archive_file_object(
  p_organization_id uuid,
  p_file_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_file record;
  v_reason text := nullif(trim(p_reason), '');
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  -- Avoid cross-tenant existence leakage.
  IF NOT (public.is_active_member(p_organization_id)) THEN
    RAISE EXCEPTION 'File not found' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_file
  FROM public.file_objects
  WHERE id = p_file_id AND organization_id = p_organization_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'File not found' USING ERRCODE = '22023';
  END IF;

  -- D-010: owners/admins manage; staff only linked branch records.
  IF public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    NULL;
  ELSIF v_file.store_id IS NOT NULL
    AND public.has_org_role(p_organization_id, ARRAY['staff'])
    AND public.has_store_access(p_organization_id, v_file.store_id) THEN
    NULL;
  ELSE
    RAISE EXCEPTION 'Actor does not have permission to archive this file' USING ERRCODE = '42501';
  END IF;

  IF v_file.status = 'archived' THEN
    RETURN jsonb_build_object(
      'file_id', v_file.id,
      'status', 'archived',
      'already_archived', true
    );
  END IF;

  UPDATE public.file_objects
  SET status = 'archived',
      archived_at = now(),
      archived_by = v_actor,
      archive_reason = v_reason,
      updated_at = now()
  WHERE id = p_file_id AND organization_id = p_organization_id;

  PERFORM public.record_audit_event(
    p_organization_id, v_file.store_id, v_actor,
    'file_object', v_file.id, 'archive',
    jsonb_build_object('status', v_file.status),
    jsonb_build_object('status', 'archived', 'archive_reason', v_reason),
    coalesce(v_reason, 'File archived (retention policy pending)')
  );

  RETURN jsonb_build_object(
    'file_id', v_file.id,
    'status', 'archived',
    'already_archived', false
  );
END;
$$;

-- One clock and versioned plan interpretation for platform and tenant views.
CREATE FUNCTION public.subscription_effective_status(s public.organization_subscriptions)
RETURNS text LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT CASE
    WHEN s.organization_id IS NULL THEN 'missing'
    WHEN s.status = 'active' AND s.paid_through > now() THEN 'active'
    WHEN s.status = 'trialing' AND s.trial_started_at <= now() AND s.trial_ends_at > now() THEN 'trialing'
    WHEN s.status = 'pending_review' THEN 'pending_review'
    ELSE 'expired'
  END;
$$;
CREATE FUNCTION public.platform_plan_features(p_features jsonb)
RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT ARRAY(
    SELECT key FROM jsonb_each_text(p_features)
    WHERE lower(trim(value)) IN ('yes','true','limited','basic','standard','advanced','custom')
    ORDER BY key
  );
$$;
REVOKE ALL ON FUNCTION public.subscription_effective_status(public.organization_subscriptions),
  public.platform_plan_features(jsonb) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_organization_access_state(p_organization_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = '' AS $$
DECLARE
  v_state jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.is_active_member(p_organization_id) THEN
    RAISE EXCEPTION 'Not authorized for organization' USING ERRCODE = '42501';
  END IF;
  SELECT jsonb_build_object(
    'organization_id', p_organization_id, 'status', public.subscription_effective_status(s),
    'recorded_status', s.status, 'has_access', public.subscription_effective_status(s) IN ('active','trialing'),
    'plan_id', s.plan_id, 'plan_version', s.plan_version,
    'trial_started_at', s.trial_started_at, 'trial_ends_at', s.trial_ends_at, 'paid_through', s.paid_through,
    'feature_entitlements', v.feature_entitlements - coalesce(c.disabled_features, '{}'::text[])
  ) INTO v_state
  FROM public.organization_subscriptions s
  JOIN public.subscription_plan_versions v ON (v.plan_id,v.version) = (s.plan_id,s.plan_version)
  LEFT JOIN public.platform_workspace_controls c USING (organization_id)
  WHERE s.organization_id = p_organization_id;
  RETURN coalesce(v_state, jsonb_build_object(
    'organization_id', p_organization_id, 'status', 'missing', 'has_access', false,
    'reason', 'No subscription or trial record found'));
END;
$$;

CREATE OR REPLACE FUNCTION public.has_workspace_entitlement(p_organization_id uuid, p_feature_key text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = '' AS $$
DECLARE
  v_state jsonb;
BEGIN
  IF NOT public.is_active_member(p_organization_id) THEN RETURN false; END IF;
  v_state := public.get_organization_access_state(p_organization_id);
  RETURN (v_state->>'has_access')::boolean AND (
    nullif(trim(p_feature_key),'') IS NULL OR
    trim(p_feature_key) = ANY(public.platform_plan_features(v_state->'feature_entitlements'))
  );
END;
$$;

-- Legacy catalogue and supplier writes include direct grants and definer RPCs.
CREATE FUNCTION public.guard_inventory_module()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND (
    (TG_OP <> 'INSERT' AND NOT public.has_workspace_entitlement(OLD.organization_id, 'inventory')) OR
    (TG_OP <> 'DELETE' AND NOT public.has_workspace_entitlement(NEW.organization_id, 'inventory'))
  ) THEN
    RAISE EXCEPTION 'Workspace entitlement unavailable' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_inventory_module() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_inventory_module BEFORE INSERT OR UPDATE OR DELETE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.guard_inventory_module();
CREATE TRIGGER guard_inventory_module BEFORE INSERT OR UPDATE OR DELETE ON public.suppliers
  FOR EACH ROW EXECUTE FUNCTION public.guard_inventory_module();

-- Cover legacy unit registration/reservation/release and stock changes
-- inside other commands (including tracked sales and their reversals).
CREATE TRIGGER guard_inventory_module BEFORE INSERT OR UPDATE OR DELETE ON public.inventory_units
  FOR EACH ROW EXECUTE FUNCTION public.guard_inventory_module();
CREATE TRIGGER guard_inventory_module BEFORE INSERT OR UPDATE OR DELETE ON public.store_inventory
  FOR EACH ROW EXECUTE FUNCTION public.guard_inventory_module();

-- Only expose modules with server checks on the operational commands.
-- Never offer controls for unrelated or future plan metadata.
CREATE FUNCTION public.platform_controllable_features(p_features jsonb)
RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT ARRAY(
    SELECT feature FROM unnest(public.platform_plan_features(p_features)) AS feature
    WHERE feature IN ('inventory','sales','reports','integrations') ORDER BY feature
  );
$$;
REVOKE ALL ON FUNCTION public.platform_controllable_features(jsonb) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.platform_overview(p_search text, p_offset integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  result jsonb;
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Platform access required' USING ERRCODE = '42501';
  END IF;
  IF p_search IS NULL OR length(trim(p_search)) > 100 OR p_offset IS NULL OR p_offset < 0 THEN
    RAISE EXCEPTION 'Invalid search or offset' USING ERRCODE = '22023';
  END IF;
  WITH matches AS (
    SELECT id, name, slug FROM public.organizations
    WHERE strpos(lower(name),lower(trim(p_search))) > 0 OR strpos(lower(slug),lower(trim(p_search))) > 0
  ), page AS (
    SELECT * FROM matches ORDER BY name, id LIMIT 25 OFFSET p_offset
  ), rows AS (
    SELECT p.id, p.name, p.slug, coalesce(c.disabled,false) AS disabled,
      coalesce(c.disabled_features,'{}') AS disabled_features,
      public.subscription_effective_status(s) AS status, s.plan_id, s.plan_version,
      s.trial_ends_at, s.paid_through, public.platform_controllable_features(v.feature_entitlements) AS features
    FROM page p
    LEFT JOIN public.platform_workspace_controls c ON c.organization_id = p.id
    LEFT JOIN public.organization_subscriptions s ON s.organization_id = p.id
    LEFT JOIN public.subscription_plan_versions v ON (v.plan_id,v.version) = (s.plan_id,s.plan_version)
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM public.organizations),
    'disabled', (SELECT count(*) FROM public.platform_workspace_controls WHERE disabled),
    'pending', (SELECT count(*) FROM public.organization_subscriptions WHERE status = 'pending_review'),
    'matched', (SELECT count(*) FROM matches),
    'workspaces', coalesce((SELECT jsonb_agg(r ORDER BY r.name,r.id) FROM rows r), '[]'::jsonb)
  ) INTO result;
  RETURN result;
END;
$$;

CREATE FUNCTION public.platform_action(
  p_organization_id uuid, p_action text, p_reason text, p_feature text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_reason text := regexp_replace(p_reason, '^[[:space:]]+|[[:space:]]+$', '', 'g');
  v_features text[];
  v_status text;
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Platform access required' USING ERRCODE = '42501';
  END IF;
  IF v_reason IS NULL OR length(v_reason) NOT BETWEEN 5 AND 300
     OR p_action IS NULL OR p_action NOT IN ('diagnose','disable','enable','disable_feature','enable_feature')
     OR (p_action IN ('disable_feature','enable_feature')) <> (p_feature IS NOT NULL) THEN
    RAISE EXCEPTION 'Invalid platform action' USING ERRCODE = '22023';
  END IF;

  -- Lock the parent even on first use, before a control row exists.
  PERFORM 1 FROM public.organizations WHERE id = p_organization_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unknown workspace' USING ERRCODE = '22023';
  END IF;
  SELECT public.subscription_effective_status(s), public.platform_controllable_features(v.feature_entitlements)
    INTO v_status, v_features
    FROM public.organization_subscriptions s
    JOIN public.subscription_plan_versions v ON (v.plan_id,v.version) = (s.plan_id,s.plan_version)
    WHERE s.organization_id = p_organization_id FOR SHARE OF s;
  IF p_feature IS NOT NULL AND NOT (p_feature = ANY(coalesce(v_features,'{}'))) THEN
    RAISE EXCEPTION 'Unknown or unavailable feature' USING ERRCODE = '22023';
  END IF;
  IF p_action <> 'diagnose' THEN
    INSERT INTO public.platform_workspace_controls (organization_id) VALUES (p_organization_id)
      ON CONFLICT (organization_id) DO NOTHING;
    UPDATE public.platform_workspace_controls SET
      disabled = CASE p_action WHEN 'disable' THEN true WHEN 'enable' THEN false ELSE disabled END,
      disabled_features = CASE
        WHEN p_action = 'disable_feature' AND NOT p_feature = ANY(disabled_features)
          THEN array_append(disabled_features,p_feature)
        WHEN p_action = 'enable_feature' THEN array_remove(disabled_features,p_feature)
        ELSE disabled_features END
    WHERE organization_id = p_organization_id;
  END IF;

  INSERT INTO public.platform_action_audit(actor_id,organization_id,action,reason,feature)
    VALUES (auth.uid(),p_organization_id,p_action,v_reason,p_feature);
  RETURN jsonb_build_object(
    'stores',(SELECT count(*) FROM public.stores WHERE organization_id = p_organization_id AND is_active),
    'members',(SELECT count(*) FROM public.organization_memberships WHERE organization_id = p_organization_id AND status = 'active'),
    'status',coalesce(v_status,'missing')
  );
END;
$$;

REVOKE ALL ON FUNCTION public.platform_overview(text,integer), public.platform_action(uuid,text,text,text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.platform_overview(text,integer), public.platform_action(uuid,text,text,text)
  TO authenticated;
