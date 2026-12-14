-- Add an account umbrella while retaining organizations as the canonical, already
-- isolated business workspaces and stores as their branches.
CREATE TABLE public.business_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  slug text NOT NULL UNIQUE CHECK (char_length(trim(slug)) > 0),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.business_account_memberships (
  account_id uuid NOT NULL REFERENCES public.business_accounts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner', 'admin')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'deactivated')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, user_id)
);

CREATE TABLE public.business_account_workspaces (
  account_id uuid NOT NULL REFERENCES public.business_accounts(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL UNIQUE REFERENCES public.organizations(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, organization_id)
);
CREATE INDEX business_account_workspaces_account_idx ON public.business_account_workspaces(account_id, created_at);

ALTER TABLE public.business_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_account_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_account_workspaces ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.is_business_account_member(p_account_id uuid, p_owner_only boolean DEFAULT false)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.business_account_memberships m
    WHERE m.account_id=p_account_id AND m.user_id=auth.uid() AND m.status='active'
      AND (NOT p_owner_only OR m.role='owner')
  );
$$;
REVOKE ALL ON FUNCTION public.is_business_account_member(uuid,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_business_account_member(uuid,boolean) TO authenticated;
CREATE POLICY business_accounts_read_member ON public.business_accounts FOR SELECT TO authenticated
  USING (public.is_business_account_member(id) OR public.is_platform_admin());
CREATE POLICY business_accounts_update_owner ON public.business_accounts FOR UPDATE TO authenticated
  USING (public.is_business_account_member(id,true))
  WITH CHECK (public.is_business_account_member(id,true));
CREATE POLICY business_account_memberships_read_member ON public.business_account_memberships FOR SELECT TO authenticated
  USING (public.is_business_account_member(account_id) OR public.is_platform_admin());
CREATE POLICY business_account_workspaces_read_member ON public.business_account_workspaces FOR SELECT TO authenticated
  USING (public.is_business_account_member(account_id) OR public.is_platform_admin());
REVOKE ALL ON public.business_accounts, public.business_account_memberships, public.business_account_workspaces FROM anon, authenticated;
GRANT SELECT ON public.business_accounts, public.business_account_memberships, public.business_account_workspaces TO authenticated;
GRANT UPDATE(name) ON public.business_accounts TO authenticated;

-- One account per existing organization is the non-destructive backfill. Existing
-- organizations, stores, memberships, data and trial rows retain their identifiers.
INSERT INTO public.business_accounts(id, name, slug, created_by)
SELECT gen_random_uuid(), o.name, o.slug, o.created_by FROM public.organizations o;
INSERT INTO public.business_account_workspaces(account_id, organization_id)
SELECT a.id, o.id FROM public.organizations o JOIN public.business_accounts a ON a.slug = o.slug;
INSERT INTO public.business_account_memberships(account_id, user_id, role, status)
SELECT b.account_id, m.user_id,
       CASE WHEN bool_or(m.role='owner') THEN 'owner' ELSE 'admin' END,
       CASE WHEN bool_or(m.status='active') THEN 'active' ELSE 'deactivated' END
FROM public.business_account_workspaces b
JOIN public.organization_memberships m ON m.organization_id = b.organization_id
WHERE m.role IN ('owner', 'admin')
GROUP BY b.account_id,m.user_id
ON CONFLICT (account_id, user_id) DO UPDATE SET role = EXCLUDED.role, status = EXCLUDED.status;

CREATE OR REPLACE FUNCTION public.initialize_business_account_for_organization()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_account_id uuid;
BEGIN
  INSERT INTO public.business_accounts(name,slug,created_by)
  VALUES (NEW.name, NEW.slug, NEW.created_by) RETURNING id INTO v_account_id;
  INSERT INTO public.business_account_workspaces(account_id,organization_id) VALUES(v_account_id,NEW.id);
  RETURN NEW;
END;
$$;
CREATE TRIGGER organizations_create_business_account
  AFTER INSERT ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.initialize_business_account_for_organization();
REVOKE ALL ON FUNCTION public.initialize_business_account_for_organization() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.sync_business_account_membership()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_account_id uuid;
BEGIN
  SELECT account_id INTO v_account_id FROM public.business_account_workspaces WHERE organization_id = NEW.organization_id;
  IF v_account_id IS NULL THEN RETURN NEW; END IF;
  IF NEW.role IN ('owner', 'admin') THEN
    INSERT INTO public.business_account_memberships(account_id, user_id, role, status)
    VALUES (v_account_id, NEW.user_id, NEW.role, NEW.status)
    ON CONFLICT (account_id, user_id) DO UPDATE SET role = EXCLUDED.role, status = EXCLUDED.status, updated_at = now();
  ELSE
    DELETE FROM public.business_account_memberships bam
    WHERE bam.account_id = v_account_id AND bam.user_id = NEW.user_id
      AND NOT EXISTS (
        SELECT 1 FROM public.business_account_workspaces aw
        JOIN public.organization_memberships other_m ON other_m.organization_id=aw.organization_id
        WHERE aw.account_id=v_account_id AND other_m.user_id=NEW.user_id
          AND other_m.status='active' AND other_m.role IN ('owner','admin')
      );
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER sync_business_account_membership_after_change
  AFTER INSERT OR UPDATE OF role, status ON public.organization_memberships
  FOR EACH ROW EXECUTE FUNCTION public.sync_business_account_membership();
REVOKE ALL ON FUNCTION public.sync_business_account_membership() FROM PUBLIC, anon, authenticated;

-- Subscription state belongs to the existing organization-as-workspace identity.
CREATE TABLE public.workspace_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL UNIQUE REFERENCES public.organizations(id) ON DELETE RESTRICT,
  plan_id text NOT NULL REFERENCES public.subscription_plans(plan_id) ON DELETE RESTRICT,
  plan_version integer NOT NULL,
  status text NOT NULL CHECK (status IN ('free', 'trialing', 'pending_payment', 'active', 'past_due', 'canceled', 'expired', 'contract')),
  billing_interval text NOT NULL CHECK (billing_interval IN ('none', 'monthly', 'annual', 'contract')),
  current_period_start timestamptz,
  current_period_end timestamptz,
  trial_ends_at timestamptz,
  grace_period_ends_at timestamptz,
  commitment_ends_at timestamptz,
  renewal_at timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  canceled_at timestamptz,
  contract_reference text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  FOREIGN KEY (plan_id, plan_version) REFERENCES public.subscription_plan_versions(plan_id, version) ON DELETE RESTRICT,
  CHECK ((billing_interval = 'none' AND status IN ('free','trialing','pending_payment','active')) OR billing_interval <> 'none'),
  CHECK (status <> 'active' OR current_period_end IS NOT NULL),
  CHECK (status <> 'contract' OR (billing_interval = 'contract' AND contract_reference IS NOT NULL))
);
CREATE INDEX workspace_subscriptions_renewal_idx ON public.workspace_subscriptions(renewal_at) WHERE status IN ('active', 'contract');
CREATE INDEX workspace_subscriptions_expiry_idx ON public.workspace_subscriptions(current_period_end) WHERE status IN ('trialing', 'active', 'past_due');

CREATE TABLE public.subscription_plan_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  from_plan_id text,
  from_plan_version integer,
  to_plan_id text NOT NULL,
  to_plan_version integer NOT NULL,
  change_type text NOT NULL CHECK (change_type IN ('initial', 'upgrade', 'downgrade', 'renewal', 'admin_contract')),
  effective_at timestamptz NOT NULL,
  status text NOT NULL CHECK (status IN ('pending', 'applied', 'canceled', 'failed')),
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  applied_at timestamptz,
  FOREIGN KEY (from_plan_id, from_plan_version) REFERENCES public.subscription_plan_versions(plan_id, version) ON DELETE RESTRICT,
  FOREIGN KEY (to_plan_id, to_plan_version) REFERENCES public.subscription_plan_versions(plan_id, version) ON DELETE RESTRICT
);
CREATE INDEX subscription_plan_changes_workspace_idx ON public.subscription_plan_changes(organization_id, created_at DESC);

CREATE SEQUENCE public.subscription_invoice_number_seq;
CREATE TABLE public.platform_billing_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  legal_name text NOT NULL DEFAULT '',
  gstin text NOT NULL DEFAULT '',
  state_code text NOT NULL DEFAULT '' CHECK (state_code = '' OR state_code ~ '^[0-9]{2}$'),
  billing_address text NOT NULL DEFAULT '',
  grace_period_days integer NOT NULL DEFAULT 7 CHECK (grace_period_days BETWEEN 0 AND 90),
  data_access_grace_days integer NOT NULL DEFAULT 365 CHECK (data_access_grace_days BETWEEN 0 AND 3650),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.platform_billing_settings(singleton) VALUES (true);

CREATE TABLE public.subscription_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number text NOT NULL UNIQUE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  subscription_id uuid NOT NULL REFERENCES public.workspace_subscriptions(id) ON DELETE RESTRICT,
  plan_id text NOT NULL,
  plan_version integer NOT NULL,
  status text NOT NULL CHECK (status IN ('issued', 'paid', 'void', 'partially_refunded', 'refunded')),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  billing_interval text NOT NULL CHECK (billing_interval IN ('annual', 'contract')),
  taxable_amount numeric(14,2) NOT NULL CHECK (taxable_amount >= 0),
  gst_rate numeric(5,2) NOT NULL CHECK (gst_rate BETWEEN 0 AND 100),
  cgst_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (cgst_amount >= 0),
  sgst_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (sgst_amount >= 0),
  igst_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (igst_amount >= 0),
  total_amount numeric(14,2) NOT NULL CHECK (total_amount >= 0),
  amount_paise bigint NOT NULL CHECK (amount_paise >= 0),
  tax_snapshot jsonb NOT NULL CHECK (jsonb_typeof(tax_snapshot) = 'object'),
  line_snapshot jsonb NOT NULL CHECK (jsonb_typeof(line_snapshot) = 'array'),
  seller_snapshot jsonb NOT NULL CHECK (jsonb_typeof(seller_snapshot) = 'object'),
  buyer_snapshot jsonb NOT NULL CHECK (jsonb_typeof(buyer_snapshot) = 'object'),
  issued_at timestamptz NOT NULL DEFAULT now(),
  due_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (plan_id, plan_version) REFERENCES public.subscription_plan_versions(plan_id, version) ON DELETE RESTRICT,
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, subscription_id) REFERENCES public.workspace_subscriptions(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX subscription_invoices_workspace_date_idx ON public.subscription_invoices(organization_id, issued_at DESC);

CREATE TABLE public.subscription_payment_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  invoice_id uuid NOT NULL REFERENCES public.subscription_invoices(id) ON DELETE RESTRICT,
  plan_id text NOT NULL,
  plan_version integer NOT NULL,
  change_type text NOT NULL CHECK (change_type IN ('initial', 'upgrade', 'renewal')),
  provider text NOT NULL DEFAULT 'razorpay' CHECK (provider IN ('razorpay')),
  status text NOT NULL CHECK (status IN ('creating_order', 'created', 'authorized', 'paid', 'failed', 'expired', 'refund_pending', 'partially_refunded', 'refunded', 'creation_unknown')),
  idempotency_key text NOT NULL CHECK (char_length(idempotency_key) BETWEEN 8 AND 128),
  provider_receipt text NOT NULL UNIQUE CHECK (char_length(provider_receipt) <= 40),
  provider_order_id text UNIQUE,
  provider_payment_id text UNIQUE,
  payment_method text,
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  failure_code text,
  failure_description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (plan_id, plan_version) REFERENCES public.subscription_plan_versions(plan_id, version) ON DELETE RESTRICT,
  UNIQUE (organization_id, idempotency_key),
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, invoice_id) REFERENCES public.subscription_invoices(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX subscription_payment_attempts_workspace_date_idx ON public.subscription_payment_attempts(organization_id, created_at DESC);

CREATE TABLE public.subscription_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  invoice_id uuid NOT NULL REFERENCES public.subscription_invoices(id) ON DELETE RESTRICT,
  attempt_id uuid NOT NULL UNIQUE REFERENCES public.subscription_payment_attempts(id) ON DELETE RESTRICT,
  provider text NOT NULL CHECK (provider = 'razorpay'),
  provider_payment_id text NOT NULL UNIQUE,
  provider_order_id text NOT NULL,
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  amount_refunded_paise bigint NOT NULL DEFAULT 0 CHECK (amount_refunded_paise BETWEEN 0 AND amount_paise),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  status text NOT NULL CHECK (status IN ('captured', 'partially_refunded', 'refunded', 'disputed')),
  method text NOT NULL CHECK (method IN ('upi', 'card', 'netbanking', 'wallet', 'other')),
  captured_at timestamptz NOT NULL,
  provider_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(provider_snapshot) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id, invoice_id) REFERENCES public.subscription_invoices(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX subscription_payments_workspace_date_idx ON public.subscription_payments(organization_id, captured_at DESC);

CREATE TABLE public.subscription_refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  payment_id uuid NOT NULL REFERENCES public.subscription_payments(id) ON DELETE RESTRICT,
  provider_refund_id text UNIQUE,
  idempotency_key text NOT NULL,
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  status text NOT NULL CHECK (status IN ('requested', 'processed', 'failed')),
  reason text NOT NULL,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  UNIQUE (payment_id, idempotency_key)
);

CREATE TABLE public.subscription_credit_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  credit_note_number text NOT NULL UNIQUE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  invoice_id uuid NOT NULL REFERENCES public.subscription_invoices(id) ON DELETE RESTRICT,
  refund_id uuid REFERENCES public.subscription_refunds(id) ON DELETE RESTRICT,
  reason text NOT NULL,
  taxable_amount numeric(14,2) NOT NULL CHECK (taxable_amount >= 0),
  cgst_amount numeric(14,2) NOT NULL CHECK (cgst_amount >= 0),
  sgst_amount numeric(14,2) NOT NULL CHECK (sgst_amount >= 0),
  igst_amount numeric(14,2) NOT NULL CHECK (igst_amount >= 0),
  total_amount numeric(14,2) NOT NULL CHECK (total_amount >= 0),
  snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.subscription_webhook_events (
  provider text NOT NULL CHECK (provider = 'razorpay'),
  event_id text NOT NULL,
  event_type text NOT NULL,
  provider_order_id text,
  provider_payment_id text,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  status text NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'processed', 'ignored', 'failed')),
  failure_code text,
  PRIMARY KEY (provider, event_id)
);

CREATE TABLE public.workspace_usage_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  metric text NOT NULL CHECK (metric ~ '^[a-z][a-z0-9_.]{1,63}$'),
  quantity bigint NOT NULL CHECK (quantity > 0),
  idempotency_key text NOT NULL,
  period_start date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  UNIQUE (organization_id, metric, idempotency_key)
);
CREATE INDEX workspace_usage_period_idx ON public.workspace_usage_events(organization_id, metric, period_start);

CREATE TABLE public.billing_audit_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE RESTRICT,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(details) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.record_workspace_member_usage()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.consume_workspace_usage(NEW.organization_id,'users',1,'membership:'||NEW.user_id::text);
  RETURN NEW;
END;
$$;

-- Preserve every current trial and its dates as a workspace subscription with the
-- Free entitlements. Trial status remains separately visible and expires to Free.
INSERT INTO public.workspace_subscriptions(
  organization_id, plan_id, plan_version, status, billing_interval,
  current_period_start, current_period_end, trial_ends_at
)
SELECT s.organization_id, 'free', 1,
       CASE WHEN s.status = 'trialing' THEN 'trialing'
            WHEN s.status = 'active' THEN 'active'
            WHEN s.status = 'pending_review' THEN 'pending_payment'
            ELSE 'free' END,
       'none', s.trial_started_at,
       CASE WHEN s.status = 'active' THEN s.paid_through ELSE s.trial_ends_at END,
       s.trial_ends_at
FROM public.organization_subscriptions s
ON CONFLICT (organization_id) DO NOTHING;

-- Treat each pre-existing business workspace as one already-consumed workspace
-- seat for plans which later configure a workspace count limit.
INSERT INTO public.workspace_usage_events(organization_id,metric,quantity,idempotency_key,period_start)
SELECT id,'workspaces',1,'workspace-backfill:'||id::text,
       DATE '0001-01-01'
FROM public.organizations;
INSERT INTO public.workspace_usage_events(organization_id,metric,quantity,idempotency_key,period_start)
SELECT organization_id,'users',count(*)::bigint,'users-backfill:'||organization_id::text,DATE '0001-01-01'
FROM public.organization_memberships GROUP BY organization_id;

CREATE TRIGGER organization_memberships_meter_user_seats
  AFTER INSERT ON public.organization_memberships
  FOR EACH ROW EXECUTE FUNCTION public.record_workspace_member_usage();

CREATE OR REPLACE FUNCTION public.initialize_workspace_subscription()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.workspace_subscriptions(organization_id, plan_id, plan_version, status, billing_interval, trial_ends_at)
  VALUES (NEW.organization_id, 'free', 1, CASE WHEN NEW.status = 'trialing' THEN 'trialing' ELSE 'free' END, 'none', NEW.trial_ends_at)
  ON CONFLICT (organization_id) DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER organization_trial_creates_workspace_subscription
  AFTER INSERT ON public.organization_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.initialize_workspace_subscription();

-- PostgreSQL executes same-event triggers alphabetically. Start the trial and its
-- Free workspace subscription before the Phase 2 trigger seeds entitled modules.
DROP TRIGGER organizations_start_trial ON public.organizations;
CREATE TRIGGER organizations_00_start_trial
  AFTER INSERT ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.start_organization_trial();
DROP TRIGGER organizations_initialize_configuration ON public.organizations;
CREATE TRIGGER organizations_zz_initialize_configuration
  AFTER INSERT ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.initialize_organization_configuration();

ALTER TABLE public.workspace_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plan_changes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_payment_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_credit_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_usage_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_billing_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY workspace_subscriptions_read_member ON public.workspace_subscriptions FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) OR public.is_platform_admin());
CREATE POLICY subscription_plan_changes_read_member ON public.subscription_plan_changes FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) OR public.is_platform_admin());
CREATE POLICY subscription_invoices_read_member ON public.subscription_invoices FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) OR public.is_platform_admin());
CREATE POLICY subscription_payment_attempts_read_member ON public.subscription_payment_attempts FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) OR public.is_platform_admin());
CREATE POLICY subscription_payments_read_member ON public.subscription_payments FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) OR public.is_platform_admin());
CREATE POLICY subscription_refunds_read_member ON public.subscription_refunds FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) OR public.is_platform_admin());
CREATE POLICY subscription_credit_notes_read_member ON public.subscription_credit_notes FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) OR public.is_platform_admin());
CREATE POLICY workspace_usage_read_member ON public.workspace_usage_events FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) OR public.is_platform_admin());
CREATE POLICY billing_audit_read_admin ON public.billing_audit_log FOR SELECT TO authenticated
  USING (public.is_platform_admin());
CREATE POLICY platform_billing_settings_read_admin ON public.platform_billing_settings FOR SELECT TO authenticated
  USING (public.is_platform_admin());

REVOKE ALL ON public.workspace_subscriptions, public.subscription_plan_changes, public.subscription_invoices,
  public.subscription_payment_attempts, public.subscription_payments, public.subscription_refunds,
  public.subscription_credit_notes, public.subscription_webhook_events, public.workspace_usage_events,
  public.billing_audit_log, public.platform_billing_settings FROM anon, authenticated;
GRANT SELECT ON public.workspace_subscriptions, public.subscription_plan_changes, public.subscription_invoices,
  public.subscription_payment_attempts, public.subscription_payments, public.subscription_refunds,
  public.subscription_credit_notes, public.workspace_usage_events TO authenticated;
GRANT SELECT ON public.billing_audit_log, public.platform_billing_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.workspace_usage_events TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.subscription_webhook_events TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.workspace_subscriptions TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.workspace_usage_events_id_seq TO service_role;

CREATE OR REPLACE FUNCTION public.workspace_feature_entitled_internal(p_organization_id uuid,p_capability text)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_access text; v_status text;
BEGIN
  SELECT s.status,v.feature_entitlements->>p_capability INTO v_status,v_access
  FROM public.workspace_subscriptions s
  JOIN public.subscription_plan_versions v ON (v.plan_id,v.version)=(s.plan_id,s.plan_version)
  WHERE s.organization_id=p_organization_id;
  IF NOT FOUND THEN RETURN false; END IF;
  IF v_status NOT IN ('free','trialing','active','contract') AND NOT (v_status='past_due' AND EXISTS(
    SELECT 1 FROM public.workspace_subscriptions WHERE organization_id=p_organization_id AND grace_period_ends_at>now()
  )) THEN RETURN false; END IF;
  IF v_status='trialing' AND EXISTS(SELECT 1 FROM public.workspace_subscriptions WHERE organization_id=p_organization_id AND trial_ends_at<=now()) THEN RETURN false; END IF;
  IF v_status IN ('active','contract') AND EXISTS(SELECT 1 FROM public.workspace_subscriptions WHERE organization_id=p_organization_id
      AND current_period_end<=now() AND coalesce(grace_period_ends_at,'-infinity')<=now()) THEN RETURN false; END IF;
  RETURN v_access IS NOT NULL AND lower(v_access) NOT IN ('no','false','0','disabled');
END;
$$;
REVOKE ALL ON FUNCTION public.workspace_feature_entitled_internal(uuid,text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.has_workspace_entitlement(p_organization_id uuid, p_capability text)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_platform_admin() AND NOT public.is_active_member(p_organization_id) THEN RETURN false; END IF;
  RETURN public.workspace_feature_entitled_internal(p_organization_id,p_capability);
END;
$$;
REVOKE ALL ON FUNCTION public.has_workspace_entitlement(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_workspace_entitlement(uuid,text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.can_access_workspace_application(p_organization_id uuid, p_application_id text)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_allowed boolean; v_modules text[];
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_platform_admin() AND NOT public.is_active_member(p_organization_id) THEN RETURN false; END IF;
  IF p_application_id IN ('core.dashboard','core.workspace_settings','core.workspace_configuration','core.help') THEN RETURN true; END IF;
  SELECT v.included_applications INTO v_modules FROM public.workspace_subscriptions s
    JOIN public.subscription_plan_versions v ON (v.plan_id,v.version)=(s.plan_id,s.plan_version)
    WHERE s.organization_id=p_organization_id;
  IF p_application_id=ANY(coalesce(v_modules,ARRAY[]::text[])) THEN RETURN true; END IF;
  v_allowed := CASE p_application_id
    WHEN 'mobile_shop.inventory_demo' THEN public.workspace_feature_entitled_internal(p_organization_id,'inventory')
    WHEN 'mobile_shop.stock_receiving_demo' THEN public.workspace_feature_entitled_internal(p_organization_id,'inventory')
    WHEN 'mobile_shop.stock_out_demo' THEN public.workspace_feature_entitled_internal(p_organization_id,'inventory')
    WHEN 'mobile_shop.billing_demo' THEN public.workspace_feature_entitled_internal(p_organization_id,'sales')
    WHEN 'mobile_shop.invoices_demo' THEN public.workspace_feature_entitled_internal(p_organization_id,'sales')
    WHEN 'mobile_shop.customers_demo' THEN public.workspace_feature_entitled_internal(p_organization_id,'crm')
    WHEN 'mobile_shop.reports_demo' THEN public.workspace_feature_entitled_internal(p_organization_id,'reports')
    WHEN 'mobile_shop.finance_partners_demo' THEN public.workspace_feature_entitled_internal(p_organization_id,'sales')
    ELSE public.workspace_feature_entitled_internal(p_organization_id,p_application_id)
  END;
  RETURN coalesce(v_allowed, false);
END;
$$;
REVOKE ALL ON FUNCTION public.can_access_workspace_application(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_workspace_application(uuid,text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.consume_workspace_usage(
  p_organization_id uuid, p_metric text, p_quantity bigint, p_idempotency_key text
)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_used bigint; v_limit bigint; v_period date; v_existing bigint;
BEGIN
  IF p_quantity <= 0 OR p_quantity > 1000000 OR p_metric !~ '^[a-z][a-z0-9_.]{1,63}$'
     OR char_length(p_idempotency_key) NOT BETWEEN 8 AND 128 THEN
    RAISE EXCEPTION 'Usage event parameters are invalid' USING ERRCODE = '22023';
  END IF;
  IF auth.uid() IS NOT NULL AND NOT public.is_platform_admin() AND NOT public.has_org_role(p_organization_id, ARRAY['owner','admin']) THEN
    RAISE EXCEPTION 'Workspace administration permission required' USING ERRCODE = '42501';
  END IF;
  v_period := CASE WHEN p_metric IN ('users','workspaces') THEN DATE '0001-01-01'
                   ELSE date_trunc('month', now() AT TIME ZONE 'UTC')::date END;
  SELECT quantity INTO v_existing FROM public.workspace_usage_events
  WHERE organization_id = p_organization_id AND metric = p_metric AND idempotency_key = p_idempotency_key;
  IF FOUND THEN RETURN (SELECT coalesce(sum(quantity),0) FROM public.workspace_usage_events WHERE organization_id=p_organization_id AND metric=p_metric AND period_start=v_period); END IF;
  SELECT CASE WHEN p_metric = 'users' THEN v.user_limit::bigint
              WHEN p_metric = 'workspaces' THEN v.workspace_limit::bigint
              WHEN p_metric = 'storage_bytes' THEN v.storage_limit_bytes
              WHEN p_metric = 'api_calls' THEN v.api_limit
              ELSE nullif(v.usage_limits ->> p_metric, 'null')::bigint END
    INTO v_limit
  FROM public.workspace_subscriptions s JOIN public.subscription_plan_versions v
    ON (v.plan_id, v.version) = (s.plan_id, s.plan_version)
  WHERE s.organization_id = p_organization_id AND s.status IN ('free','trialing','active','contract')
     OR (s.organization_id = p_organization_id AND s.status='past_due' AND s.grace_period_ends_at > now());
  IF NOT FOUND THEN RAISE EXCEPTION 'Workspace entitlement is unavailable' USING ERRCODE = '42501'; END IF;
  SELECT coalesce(sum(quantity),0) INTO v_used FROM public.workspace_usage_events
  WHERE organization_id=p_organization_id AND metric=p_metric AND period_start=v_period;
  IF v_limit IS NOT NULL AND v_used + p_quantity > v_limit THEN
    RAISE EXCEPTION 'Workspace usage limit exceeded for %', p_metric USING ERRCODE = '23514';
  END IF;
  INSERT INTO public.workspace_usage_events(organization_id, metric, quantity, idempotency_key, period_start, actor_id)
  VALUES (p_organization_id, p_metric, p_quantity, p_idempotency_key, v_period, auth.uid());
  RETURN v_used + p_quantity;
END;
$$;
REVOKE ALL ON FUNCTION public.consume_workspace_usage(uuid,text,bigint,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_workspace_usage(uuid,text,bigint,text) TO service_role;
REVOKE ALL ON FUNCTION public.record_workspace_member_usage() FROM PUBLIC, anon, authenticated;

-- Plan enforcement is layered with existing user and branch permissions.
DROP POLICY members_read_products ON public.products;
CREATE POLICY members_read_products ON public.products FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) AND public.has_workspace_entitlement(organization_id, 'inventory'));
DROP POLICY admins_manage_products ON public.products;
CREATE POLICY admins_manage_products ON public.products FOR INSERT TO authenticated
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin']) AND public.has_workspace_entitlement(organization_id, 'inventory'));
DROP POLICY admins_update_products ON public.products;
CREATE POLICY admins_update_products ON public.products FOR UPDATE TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner','admin']) AND public.has_workspace_entitlement(organization_id, 'inventory'))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin']) AND public.has_workspace_entitlement(organization_id, 'inventory'));
DROP POLICY owners_delete_products ON public.products;
CREATE POLICY owners_delete_products ON public.products FOR DELETE TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner']) AND public.has_workspace_entitlement(organization_id, 'inventory'));

DROP POLICY members_read_customers ON public.customers;
CREATE POLICY members_read_customers ON public.customers FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) AND public.has_workspace_entitlement(organization_id, 'crm'));
DROP POLICY store_users_create_customers ON public.customers;
CREATE POLICY store_users_create_customers ON public.customers FOR INSERT TO authenticated
  WITH CHECK (public.is_active_member(organization_id) AND public.has_workspace_entitlement(organization_id, 'crm'));
DROP POLICY store_users_update_customers ON public.customers;
CREATE POLICY store_users_update_customers ON public.customers FOR UPDATE TO authenticated
  USING (public.is_active_member(organization_id) AND public.has_workspace_entitlement(organization_id, 'crm'))
  WITH CHECK (public.is_active_member(organization_id) AND public.has_workspace_entitlement(organization_id, 'crm'));
DROP POLICY admins_delete_customers ON public.customers;
CREATE POLICY admins_delete_customers ON public.customers FOR DELETE TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner','admin']) AND public.has_workspace_entitlement(organization_id, 'crm'));

DROP POLICY members_read_suppliers ON public.suppliers;
CREATE POLICY members_read_suppliers ON public.suppliers FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) AND public.has_workspace_entitlement(organization_id, 'purchases'));
DROP POLICY admins_manage_suppliers ON public.suppliers;
CREATE POLICY admins_manage_suppliers ON public.suppliers FOR ALL TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner','admin']) AND public.has_workspace_entitlement(organization_id, 'purchases'))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin']) AND public.has_workspace_entitlement(organization_id, 'purchases'));

-- Existing purchases and shop-demo pricing share the purchase/inventory entitlement.
DROP POLICY assigned_users_read_store_inventory ON public.store_inventory;
CREATE POLICY assigned_users_read_store_inventory ON public.store_inventory FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) AND public.has_workspace_entitlement(organization_id, 'inventory'));
DROP POLICY assigned_users_read_stock_receipts ON public.stock_receipts;
CREATE POLICY assigned_users_read_stock_receipts ON public.stock_receipts FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) AND public.has_workspace_entitlement(organization_id, 'inventory'));
DROP POLICY assigned_users_read_receipt_lines ON public.stock_receipt_lines;
CREATE POLICY assigned_users_read_receipt_lines ON public.stock_receipt_lines FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) AND public.has_workspace_entitlement(organization_id, 'inventory'));
DROP POLICY assigned_users_read_inventory_units ON public.inventory_units;
CREATE POLICY assigned_users_read_inventory_units ON public.inventory_units FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) AND public.has_workspace_entitlement(organization_id, 'inventory'));
DROP POLICY assigned_users_read_stock_movements ON public.stock_movements;
CREATE POLICY assigned_users_read_stock_movements ON public.stock_movements FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) AND public.has_workspace_entitlement(organization_id, 'inventory'));
DROP POLICY assigned_users_read_sales ON public.sales;
CREATE POLICY assigned_users_read_sales ON public.sales FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) AND public.has_workspace_entitlement(organization_id, 'sales'));
DROP POLICY assigned_users_read_sale_lines ON public.sale_lines;
CREATE POLICY assigned_users_read_sale_lines ON public.sale_lines FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) AND public.has_workspace_entitlement(organization_id, 'sales'));
DROP POLICY assigned_users_read_sale_payments ON public.sale_payments;
CREATE POLICY assigned_users_read_sale_payments ON public.sale_payments FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) AND public.has_workspace_entitlement(organization_id, 'sales'));

CREATE OR REPLACE FUNCTION public.create_workspace_under_account(
  p_account_id uuid, p_workspace_name text, p_workspace_slug text,
  p_store_name text, p_store_code text, p_store_address text DEFAULT NULL, p_store_phone text DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_actor uuid := auth.uid(); v_org_id uuid; v_store_id uuid; v_account_owner boolean;
BEGIN
  IF v_actor IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000'; END IF;
  SELECT EXISTS (SELECT 1 FROM public.business_account_memberships
    WHERE account_id = p_account_id AND user_id = v_actor AND role = 'owner' AND status = 'active') INTO v_account_owner;
  IF NOT v_account_owner THEN RAISE EXCEPTION 'Active business account owner permission required' USING ERRCODE = '42501'; END IF;
  IF char_length(trim(p_workspace_name)) = 0 OR char_length(trim(p_store_name)) = 0
     OR char_length(trim(p_workspace_slug)) = 0 OR char_length(trim(p_store_code)) = 0 THEN
    RAISE EXCEPTION 'Workspace and first branch details are required' USING ERRCODE = '22023';
  END IF;
  PERFORM public.consume_workspace_usage(
    (SELECT organization_id FROM public.business_account_workspaces WHERE account_id=p_account_id ORDER BY created_at LIMIT 1),
    'workspaces', 1, 'create:' || gen_random_uuid()::text
  );
  INSERT INTO public.organizations(name, slug, created_by)
  VALUES (trim(p_workspace_name), lower(trim(p_workspace_slug)), v_actor) RETURNING id INTO v_org_id;
  INSERT INTO public.organization_memberships(organization_id,user_id,role,status)
  SELECT v_org_id, m.user_id, m.role, 'active'
  FROM public.business_account_memberships m
  WHERE m.account_id=p_account_id AND m.status='active' AND m.role IN ('owner','admin')
  ORDER BY (m.user_id=v_actor) DESC
  ON CONFLICT (organization_id,user_id) DO NOTHING;
  DELETE FROM public.business_account_workspaces WHERE organization_id=v_org_id;
  INSERT INTO public.business_account_workspaces(account_id, organization_id) VALUES (p_account_id, v_org_id);
  DELETE FROM public.business_accounts a WHERE NOT EXISTS (SELECT 1 FROM public.business_account_workspaces b WHERE b.account_id=a.id);
  INSERT INTO public.business_account_memberships(account_id,user_id,role,status)
  SELECT p_account_id,m.user_id,m.role,m.status FROM public.organization_memberships m
  WHERE m.organization_id=v_org_id AND m.role IN ('owner','admin')
  ON CONFLICT (account_id,user_id) DO UPDATE SET role=EXCLUDED.role,status=EXCLUDED.status;
  INSERT INTO public.stores(organization_id,name,code,address,phone,is_active)
  VALUES(v_org_id,trim(p_store_name),upper(trim(p_store_code)),p_store_address,p_store_phone,true) RETURNING id INTO v_store_id;
  INSERT INTO public.store_assignments(organization_id,store_id,user_id)
  SELECT v_org_id,v_store_id,m.user_id FROM public.organization_memberships m WHERE m.organization_id=v_org_id AND m.status='active'
  ON CONFLICT (store_id,user_id) DO NOTHING;
  RETURN jsonb_build_object('organization_id',v_org_id,'store_id',v_store_id,'account_id',p_account_id);
END;
$$;
REVOKE ALL ON FUNCTION public.create_workspace_under_account(uuid,text,text,text,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_workspace_under_account(uuid,text,text,text,text,text,text) TO authenticated;

-- Account grouping can discover a workspace, but every business-data request still
-- requires membership in that workspace's existing organization boundary.
CREATE OR REPLACE FUNCTION public.get_my_business_workspaces()
RETURNS TABLE(account_id uuid, account_name text, organization_id uuid, workspace_name text, role text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT a.id, a.name, o.id, o.name,
    coalesce((SELECT m.role FROM public.organization_memberships m WHERE m.organization_id=o.id AND m.user_id=auth.uid() AND m.status='active'), 'account_owner')
  FROM public.business_accounts a
  JOIN public.business_account_workspaces aw ON aw.account_id=a.id
  JOIN public.organizations o ON o.id=aw.organization_id
  JOIN public.business_account_memberships am ON am.account_id=a.id AND am.user_id=auth.uid() AND am.status='active'
  WHERE auth.uid() IS NOT NULL
  ORDER BY a.name,o.created_at;
$$;
REVOKE ALL ON FUNCTION public.get_my_business_workspaces() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_business_workspaces() TO authenticated;

CREATE OR REPLACE FUNCTION public.enforce_module_subscription_entitlement()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.module_id IN ('core.dashboard','core.workspace_settings','core.workspace_configuration','core.help') THEN RETURN NEW; END IF;
  IF NOT public.can_access_workspace_application(NEW.organization_id,NEW.module_id)
     AND NOT public.workspace_feature_entitled_internal(NEW.organization_id,CASE
       WHEN NEW.module_id IN ('mobile_shop.inventory_demo','mobile_shop.stock_receiving_demo','mobile_shop.stock_out_demo') THEN 'inventory'
       WHEN NEW.module_id IN ('mobile_shop.billing_demo','mobile_shop.invoices_demo','mobile_shop.finance_partners_demo') THEN 'sales'
       WHEN NEW.module_id='mobile_shop.customers_demo' THEN 'crm'
       WHEN NEW.module_id='mobile_shop.reports_demo' THEN 'reports'
       ELSE NEW.module_id END) THEN
    RAISE EXCEPTION 'The active workspace plan does not include application %', NEW.module_id USING ERRCODE='42501';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER workspace_modules_require_plan_entitlement
  BEFORE INSERT OR UPDATE OF module_id ON public.organization_enabled_modules
  FOR EACH ROW EXECUTE FUNCTION public.enforce_module_subscription_entitlement();
REVOKE ALL ON FUNCTION public.enforce_module_subscription_entitlement() FROM PUBLIC, anon, authenticated;

-- Service-only webhook functions and payment lifecycle functions are added by the
-- provider integration migration after the shared payment contract is present.
