-- Central SaaS plan catalog. Prices/entitlements are versioned so changes never
-- rewrite the commercial terms used by an existing subscription or invoice.
CREATE TABLE public.subscription_plans (
  plan_id text PRIMARY KEY CHECK (plan_id ~ '^[a-z][a-z0-9_]{1,39}$'),
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  description text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  current_version integer NOT NULL DEFAULT 1 CHECK (current_version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.subscription_plan_versions (
  plan_id text NOT NULL REFERENCES public.subscription_plans(plan_id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version > 0),
  monthly_equivalent_amount numeric(12,2),
  annual_base_amount numeric(12,2),
  monthly_checkout_amount numeric(12,2),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  gst_rate numeric(5,2) CHECK (gst_rate IS NULL OR gst_rate BETWEEN 0 AND 100),
  gst_treatment text NOT NULL DEFAULT 'exclusive' CHECK (gst_treatment IN ('exclusive', 'inclusive')),
  billing_interval text NOT NULL CHECK (billing_interval IN ('none', 'annual', 'contract')),
  minimum_commitment_months integer NOT NULL DEFAULT 12 CHECK (minimum_commitment_months >= 0),
  monthly_checkout_enabled boolean NOT NULL DEFAULT false,
  included_applications text[] NOT NULL DEFAULT '{}',
  feature_entitlements jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(feature_entitlements) = 'object'),
  usage_limits jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(usage_limits) = 'object'),
  storage_limit_bytes bigint CHECK (storage_limit_bytes IS NULL OR storage_limit_bytes >= 0),
  user_limit integer CHECK (user_limit IS NULL OR user_limit >= 0),
  workspace_limit integer CHECK (workspace_limit IS NULL OR workspace_limit >= 0),
  api_limit bigint CHECK (api_limit IS NULL OR api_limit >= 0),
  support_level text NOT NULL DEFAULT 'standard',
  trial_eligible boolean NOT NULL DEFAULT true,
  custom_pricing boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (plan_id, version),
  CHECK ((billing_interval = 'none' AND coalesce(annual_base_amount, 0) = 0)
    OR billing_interval <> 'none'),
  CHECK ((monthly_equivalent_amount IS NULL AND annual_base_amount IS NULL)
    OR (monthly_equivalent_amount IS NOT NULL AND annual_base_amount IS NOT NULL
      AND monthly_equivalent_amount >= 0 AND annual_base_amount >= 0)),
  CHECK (monthly_checkout_enabled = (monthly_checkout_amount IS NOT NULL))
);

CREATE INDEX subscription_plan_versions_recent_idx
  ON public.subscription_plan_versions(plan_id, created_at DESC);

CREATE TABLE public.subscription_admin_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  action text NOT NULL CHECK (action IN ('plan_created', 'plan_version_published', 'plan_status_changed')),
  plan_id text NOT NULL,
  previous_version integer,
  new_version integer,
  details jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(details) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plan_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_admin_audit ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public_read_active_subscription_plans"
  ON public.subscription_plans FOR SELECT TO anon, authenticated USING (is_active OR public.is_platform_admin());
CREATE POLICY "public_read_active_subscription_plan_versions"
  ON public.subscription_plan_versions FOR SELECT TO anon, authenticated
  USING (EXISTS (
    SELECT 1 FROM public.subscription_plans plan
    WHERE plan.plan_id = subscription_plan_versions.plan_id
      AND (plan.is_active OR public.is_platform_admin())
      AND (plan.current_version = subscription_plan_versions.version OR public.is_platform_admin())
  ));
CREATE POLICY "platform_admin_read_subscription_audit"
  ON public.subscription_admin_audit FOR SELECT TO authenticated USING (public.is_platform_admin());

REVOKE ALL ON TABLE public.subscription_plans, public.subscription_plan_versions, public.subscription_admin_audit
  FROM anon, authenticated;
GRANT SELECT ON TABLE public.subscription_plans, public.subscription_plan_versions TO anon, authenticated;
GRANT SELECT ON TABLE public.subscription_admin_audit TO authenticated;

CREATE OR REPLACE FUNCTION public.publish_subscription_plan(p_plan jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_plan_id text;
  v_name text;
  v_description text;
  v_is_active boolean;
  v_display_order integer;
  v_monthly numeric(12,2);
  v_annual numeric(12,2);
  v_monthly_checkout_amount numeric(12,2);
  v_gst numeric(5,2);
  v_gst_treatment text;
  v_interval text;
  v_commitment integer;
  v_monthly_checkout boolean;
  v_applications text[];
  v_features jsonb;
  v_limits jsonb;
  v_storage bigint;
  v_users integer;
  v_workspaces integer;
  v_api bigint;
  v_support text;
  v_trial boolean;
  v_custom boolean;
  v_current_version integer;
  v_next_version integer;
  v_previous_active boolean;
BEGIN
  IF v_actor IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Platform administrator authorization required' USING ERRCODE = '42501';
  END IF;
  IF p_plan IS NULL OR jsonb_typeof(p_plan) <> 'object' THEN
    RAISE EXCEPTION 'Plan configuration must be a JSON object' USING ERRCODE = '22023';
  END IF;

  v_plan_id := p_plan->>'plan_id';
  v_name := nullif(trim(p_plan->>'name'), '');
  v_description := coalesce(p_plan->>'description', '');
  v_is_active := coalesce((p_plan->>'is_active')::boolean, true);
  v_display_order := coalesce((p_plan->>'display_order')::integer, 0);
  v_monthly := nullif(p_plan->>'monthly_equivalent_amount', '')::numeric;
  v_annual := nullif(p_plan->>'annual_base_amount', '')::numeric;
  v_monthly_checkout_amount := nullif(p_plan->>'monthly_checkout_amount', '')::numeric;
  v_gst := nullif(p_plan->>'gst_rate', '')::numeric;
  v_gst_treatment := coalesce(p_plan->>'gst_treatment', 'exclusive');
  v_interval := p_plan->>'billing_interval';
  v_commitment := (p_plan->>'minimum_commitment_months')::integer;
  v_monthly_checkout := coalesce((p_plan->>'monthly_checkout_enabled')::boolean, false);
  v_features := coalesce(p_plan->'feature_entitlements', '{}'::jsonb);
  v_limits := coalesce(p_plan->'usage_limits', '{}'::jsonb);
  v_storage := nullif(p_plan->>'storage_limit_bytes', '')::bigint;
  v_users := nullif(p_plan->>'user_limit', '')::integer;
  v_workspaces := nullif(p_plan->>'workspace_limit', '')::integer;
  v_api := nullif(p_plan->>'api_limit', '')::bigint;
  v_support := coalesce(nullif(trim(p_plan->>'support_level'), ''), 'standard');
  v_trial := coalesce((p_plan->>'trial_eligible')::boolean, false);
  v_custom := coalesce((p_plan->>'custom_pricing')::boolean, false);

  IF v_plan_id IS NULL OR v_plan_id !~ '^[a-z][a-z0-9_]{1,39}$' OR v_name IS NULL THEN
    RAISE EXCEPTION 'A valid plan id and name are required' USING ERRCODE = '22023';
  END IF;
  IF v_interval NOT IN ('none', 'annual', 'contract') OR v_interval IS NULL
     OR v_gst_treatment NOT IN ('exclusive', 'inclusive') OR v_commitment IS NULL THEN
    RAISE EXCEPTION 'Billing interval, GST treatment, and commitment are invalid' USING ERRCODE = '22023';
  END IF;
  IF jsonb_typeof(v_features) <> 'object' OR jsonb_typeof(v_limits) <> 'object'
     OR jsonb_typeof(p_plan->'included_applications') <> 'array' THEN
    RAISE EXCEPTION 'Entitlements, usage limits, and included applications have invalid types' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_plan->'included_applications') app WHERE jsonb_typeof(app) <> 'string') THEN
    RAISE EXCEPTION 'Included application identifiers must be strings' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_each(v_features) feature WHERE jsonb_typeof(feature.value) NOT IN ('string', 'boolean', 'number', 'object')) THEN
    RAISE EXCEPTION 'Feature entitlement values have unsupported JSON types' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_each(v_limits) limit_item WHERE jsonb_typeof(limit_item.value) NOT IN ('number', 'null')) THEN
    RAISE EXCEPTION 'Usage limits must be numeric or null' USING ERRCODE = '22023';
  END IF;
  IF v_monthly < 0 OR v_annual < 0 OR v_monthly_checkout_amount < 0 OR v_gst NOT BETWEEN 0 AND 100
     OR v_storage < 0 OR v_users < 0 OR v_workspaces < 0 OR v_api < 0 THEN
    RAISE EXCEPTION 'Prices, tax rate, and limits cannot be negative' USING ERRCODE = '22023';
  END IF;
  IF v_interval = 'annual' AND (v_commitment < 12
      OR (v_annual IS NOT NULL AND v_monthly IS DISTINCT FROM round(v_annual / 12, 2))) THEN
    RAISE EXCEPTION 'Annual paid plans require a 12-month commitment and a matching monthly equivalent' USING ERRCODE = '22023';
  END IF;

  IF v_plan_id = 'free' AND (v_interval <> 'none' OR coalesce(v_monthly, -1) <> 0
      OR coalesce(v_annual, -1) <> 0 OR coalesce(v_gst, -1) <> 0 OR v_commitment <> 0
      OR v_monthly_checkout OR v_monthly_checkout_amount IS NOT NULL) THEN
    RAISE EXCEPTION 'Free plan must have zero price, no billing, no GST, and no commitment' USING ERRCODE = '22023';
  END IF;
  IF v_plan_id = 'startup' AND (v_interval <> 'annual' OR v_monthly IS DISTINCT FROM 499
      OR v_annual IS DISTINCT FROM 5988 OR v_gst IS DISTINCT FROM 18 OR v_commitment <> 12 OR v_monthly_checkout
      OR v_monthly_checkout_amount IS NOT NULL OR v_custom) THEN
    RAISE EXCEPTION 'Startup terms are fixed at ₹499/month equivalent, ₹5,988 annually plus 18%% GST with 12-month annual billing' USING ERRCODE = '22023';
  END IF;
  IF v_plan_id IN ('professional', 'business') AND (v_interval <> 'annual' OR v_commitment < 12
      OR (v_annual IS NOT NULL AND v_monthly IS DISTINCT FROM round(v_annual / 12, 2))
      OR (v_monthly_checkout AND v_monthly_checkout_amount IS NULL)
      OR (NOT v_monthly_checkout AND v_monthly_checkout_amount IS NOT NULL)) THEN
    RAISE EXCEPTION 'Professional and Business plans require annual billing and a 12-month minimum commitment by default' USING ERRCODE = '22023';
  END IF;
  IF v_plan_id = 'enterprise' AND (v_interval <> 'contract' OR NOT v_custom) THEN
    RAISE EXCEPTION 'Enterprise plans require contract billing and custom pricing' USING ERRCODE = '22023';
  END IF;

  SELECT current_version, is_active INTO v_current_version, v_previous_active
  FROM public.subscription_plans WHERE plan_id = v_plan_id FOR UPDATE;
  IF NOT FOUND THEN
    v_current_version := 0;
    INSERT INTO public.subscription_plans(plan_id, name, description, is_active, display_order, current_version)
    VALUES (v_plan_id, v_name, v_description, v_is_active, v_display_order, 1);
    v_next_version := 1;
  ELSE
    v_next_version := v_current_version + 1;
    UPDATE public.subscription_plans
    SET name = v_name, description = v_description, is_active = v_is_active,
        display_order = v_display_order, current_version = v_next_version, updated_at = now()
    WHERE plan_id = v_plan_id;
  END IF;

  SELECT coalesce(array_agg(value), ARRAY[]::text[]) INTO v_applications
  FROM jsonb_array_elements_text(p_plan->'included_applications') AS value;

  INSERT INTO public.subscription_plan_versions (
    plan_id, version, monthly_equivalent_amount, annual_base_amount, monthly_checkout_amount, gst_rate, gst_treatment,
    billing_interval, minimum_commitment_months, monthly_checkout_enabled, included_applications,
    feature_entitlements, usage_limits, storage_limit_bytes, user_limit, workspace_limit, api_limit,
    support_level, trial_eligible, custom_pricing, created_by
  ) VALUES (
    v_plan_id, v_next_version, v_monthly, v_annual, v_monthly_checkout_amount, v_gst, v_gst_treatment,
    v_interval, v_commitment, v_monthly_checkout, v_applications,
    v_features, v_limits, v_storage, v_users, v_workspaces, v_api,
    v_support, v_trial, v_custom, v_actor
  );

  INSERT INTO public.subscription_admin_audit(actor_id, action, plan_id, previous_version, new_version, details)
  VALUES (v_actor,
    CASE WHEN v_current_version = 0 THEN 'plan_created'
         WHEN v_previous_active IS DISTINCT FROM v_is_active THEN 'plan_status_changed'
         ELSE 'plan_version_published' END,
    v_plan_id, nullif(v_current_version, 0), v_next_version,
    jsonb_build_object('name', v_name, 'active', v_is_active));

  RETURN jsonb_build_object('plan_id', v_plan_id, 'version', v_next_version, 'is_active', v_is_active);
END;
$$;

REVOKE ALL ON FUNCTION public.publish_subscription_plan(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.publish_subscription_plan(jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.protect_subscription_plan_history()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'Subscription plan versions and audit records are immutable' USING ERRCODE = '23514';
END;
$$;
CREATE TRIGGER subscription_plan_versions_immutable
  BEFORE UPDATE OR DELETE ON public.subscription_plan_versions
  FOR EACH ROW EXECUTE FUNCTION public.protect_subscription_plan_history();
CREATE TRIGGER subscription_admin_audit_immutable
  BEFORE UPDATE OR DELETE ON public.subscription_admin_audit
  FOR EACH ROW EXECUTE FUNCTION public.protect_subscription_plan_history();
REVOKE ALL ON FUNCTION public.protect_subscription_plan_history() FROM PUBLIC, anon, authenticated;

-- Seed the official tiers. Prices for Professional and Business and usage quotas
-- remain unset until an authorized platform administrator configures them.
INSERT INTO public.subscription_plans(plan_id, name, description, display_order, current_version) VALUES
  ('free', 'Free', 'Explore Universal OS with limited applications and usage.', 10, 1),
  ('startup', 'Startup', 'Annual plan for early-stage businesses.', 20, 1),
  ('professional', 'Professional', 'Advanced reporting, automation, and business capabilities.', 30, 1),
  ('business', 'Business', 'Advanced applications, teams, operations, and integrations.', 40, 1),
  ('enterprise', 'Enterprise', 'Custom contract pricing and enterprise capabilities.', 50, 1);

INSERT INTO public.subscription_plan_versions (
  plan_id, version, monthly_equivalent_amount, annual_base_amount, gst_rate, billing_interval,
  minimum_commitment_months, included_applications, feature_entitlements, usage_limits,
  support_level, trial_eligible, custom_pricing
) VALUES
  ('free', 1, 0, 0, 0, 'none', 0, ARRAY['core.dashboard'],
    '{"core.dashboard":"limited","crm":"limited","inventory":"limited","sales":"limited","reports":"basic","automation":"limited","integrations":"limited","ai":"limited","advanced_administration":"no","priority_support":"no"}',
    '{"users":null,"workspaces":null,"storage_bytes":null,"api_calls":null}', 'community', true, false),
  ('startup', 1, 499, 5988, 18, 'annual', 12,
    ARRAY['core.dashboard','mobile_shop.inventory_demo','mobile_shop.billing_demo','mobile_shop.customers_demo'],
    '{"core.dashboard":"yes","crm":"yes","inventory":"yes","sales":"yes","reports":"basic","automation":"basic","integrations":"basic","ai":"configurable","advanced_administration":"limited","priority_support":"no"}',
    '{"users":null,"workspaces":null,"storage_bytes":null,"api_calls":null}', 'standard', true, false),
  ('professional', 1, NULL, NULL, NULL, 'annual', 12, ARRAY['core.dashboard'],
    '{"core.dashboard":"yes","crm":"yes","inventory":"yes","sales":"yes","reports":"advanced","automation":"advanced","integrations":"advanced","ai":"configurable","advanced_administration":"yes","priority_support":"standard"}',
    '{"users":null,"workspaces":null,"storage_bytes":null,"api_calls":null}', 'standard', true, false),
  ('business', 1, NULL, NULL, NULL, 'annual', 12, ARRAY['core.dashboard'],
    '{"core.dashboard":"yes","crm":"yes","inventory":"yes","sales":"yes","reports":"advanced","automation":"advanced","integrations":"advanced","ai":"configurable","advanced_administration":"yes","priority_support":"priority"}',
    '{"users":null,"workspaces":null,"storage_bytes":null,"api_calls":null}', 'priority', true, false),
  ('enterprise', 1, NULL, NULL, NULL, 'contract', 12, ARRAY['core.dashboard'],
    '{"core.dashboard":"yes","crm":"yes","inventory":"yes","sales":"yes","reports":"custom","automation":"custom","integrations":"custom","ai":"custom","advanced_administration":"yes","priority_support":"dedicated"}',
    '{"users":null,"workspaces":null,"storage_bytes":null,"api_calls":null}', 'dedicated', false, true);

ALTER TABLE public.subscription_plans
  ADD CONSTRAINT subscription_plans_current_version_fk
  FOREIGN KEY (plan_id, current_version)
  REFERENCES public.subscription_plan_versions(plan_id, version)
  DEFERRABLE INITIALLY DEFERRED;
