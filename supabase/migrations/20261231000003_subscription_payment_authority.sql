-- ==============================================================================
-- S04.01: Subscription checkout/payment authorization repair (additive).
--
-- Fixes critical Q07 findings:
--   1) create_subscription_checkout_order was callable by any active member and
--      trusted caller-controlled monetary/plan hash values.
--   2) record_subscription_payment_event was callable by tenant members and
--      trusted caller-controlled provider/payment fields with global event-id
--      replay that could disclose another tenant's metadata.
--   3) RLS exposed provider payloads to arbitrary branch staff.
--
-- Security model after this migration:
--   - Checkout creation is an authenticated OWNER-only RPC; all commercial
--     values are derived server-side from the published plan catalog.
--   - Payment event recording is a trusted service_role-only RPC (provider
--     verification / server boundary). No browser/tenant role can call it.
--   - SELECT remains available to platform admins and tenant owner/admin only.
--   - Sensitive payment payload column is not selectable by authenticated.
--   - No subscription entitlement activation is performed here (S09 owns it).
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Tighten RLS: owner/admin or platform admin only (no branch-staff exposure).
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS subscription_checkout_orders_org_read ON public.subscription_checkout_orders;
DROP POLICY IF EXISTS subscription_payment_events_org_read ON public.subscription_payment_events;

CREATE POLICY subscription_checkout_orders_owner_read
  ON public.subscription_checkout_orders FOR SELECT TO authenticated
  USING (
    public.is_platform_admin()
    OR public.has_org_role(organization_id, ARRAY['owner', 'admin'])
  );

CREATE POLICY subscription_payment_events_owner_read
  ON public.subscription_payment_events FOR SELECT TO authenticated
  USING (
    public.is_platform_admin()
    OR public.has_org_role(organization_id, ARRAY['owner', 'admin'])
  );

REVOKE ALL ON TABLE public.subscription_checkout_orders FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.subscription_checkout_orders TO authenticated;

REVOKE ALL ON TABLE public.subscription_payment_events FROM PUBLIC, anon, authenticated;
-- Minimize payload exposure: authenticated may read non-sensitive columns only.
GRANT SELECT (
  id, organization_id, provider_order_id, provider_payment_id, event_id,
  event_type, amount_paise, status, created_at
) ON TABLE public.subscription_payment_events TO authenticated;

-- Trusted service-role boundary may record integration dedupe markers when no
-- end-user actor exists (webhook verification path). Keep tenant read policy.
GRANT SELECT, INSERT ON TABLE public.integration_events TO service_role;

-- ------------------------------------------------------------------------------
-- 2. Additive integrity constraints.
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'subscription_checkout_orders_plan_version_fk'
      AND conrelid = 'public.subscription_checkout_orders'::regclass
  ) THEN
    ALTER TABLE public.subscription_checkout_orders
      ADD CONSTRAINT subscription_checkout_orders_plan_version_fk
      FOREIGN KEY (plan_id, plan_version)
      REFERENCES public.subscription_plan_versions(plan_id, version)
      ON DELETE RESTRICT;
  END IF;
END;
$$;

-- Replace global event_id uniqueness (cross-tenant collision/disclosure risk)
-- with tenant-scoped idempotency. Legacy table remains intact.
ALTER TABLE public.subscription_payment_events
  DROP CONSTRAINT IF EXISTS subscription_payment_events_event_id_key;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'subscription_payment_events_org_event_id_key'
      AND conrelid = 'public.subscription_payment_events'::regclass
  ) THEN
    ALTER TABLE public.subscription_payment_events
      ADD CONSTRAINT subscription_payment_events_org_event_id_key
      UNIQUE (organization_id, event_id);
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS subscription_payment_events_provider_order_idx
  ON public.subscription_payment_events (organization_id, provider_order_id);

-- ------------------------------------------------------------------------------
-- 3. Replace checkout RPC: owner-only, server-derived commercial values.
-- ------------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.create_subscription_checkout_order(uuid,text,integer,bigint,bigint,bigint,uuid,text);

CREATE OR REPLACE FUNCTION public.create_subscription_checkout_order(
  p_organization_id uuid,
  p_plan_id text,
  p_plan_version integer,
  p_idempotency_key uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_plan record;
  v_existing record;
  v_order uuid;
  v_amount_paise bigint;
  v_gst_paise bigint;
  v_total_paise bigint;
  v_request_hash text;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner']) THEN
    RAISE EXCEPTION 'Owner authorization required for subscription checkout' USING ERRCODE = '42501';
  END IF;
  IF p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'Idempotency key is required' USING ERRCODE = '22023';
  END IF;
  IF p_plan_id IS NULL OR btrim(p_plan_id) = '' OR p_plan_version IS NULL OR p_plan_version <= 0 THEN
    RAISE EXCEPTION 'A valid plan and version are required' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_organization_id::text || ':checkout:' || p_idempotency_key::text, 0));

  SELECT p.plan_id, p.name, p.is_active, p.current_version,
         v.version, v.annual_base_amount, v.gst_rate, v.currency,
         v.billing_interval, v.custom_pricing
  INTO v_plan
  FROM public.subscription_plans p
  JOIN public.subscription_plan_versions v
    ON v.plan_id = p.plan_id AND v.version = p_plan_version
  WHERE p.plan_id = p_plan_id
  FOR SHARE OF p;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Subscription plan version not found' USING ERRCODE = '22023';
  END IF;
  IF NOT v_plan.is_active THEN
    RAISE EXCEPTION 'Subscription plan is not active' USING ERRCODE = '22023';
  END IF;
  IF v_plan.current_version IS DISTINCT FROM p_plan_version THEN
    RAISE EXCEPTION 'Only the current published plan version can be purchased' USING ERRCODE = '22023';
  END IF;
  IF v_plan.billing_interval <> 'annual' THEN
    RAISE EXCEPTION 'Only annual subscription checkout is supported by this RPC' USING ERRCODE = '22023';
  END IF;
  IF v_plan.custom_pricing THEN
    RAISE EXCEPTION 'Custom-priced plans require a quotation/contract flow' USING ERRCODE = '22023';
  END IF;
  IF v_plan.annual_base_amount IS NULL OR v_plan.annual_base_amount <= 0 THEN
    RAISE EXCEPTION 'Subscription plan price is not configured' USING ERRCODE = '22023';
  END IF;
  IF v_plan.gst_rate IS NULL OR v_plan.gst_rate < 0 THEN
    RAISE EXCEPTION 'Subscription plan GST rate is not configured' USING ERRCODE = '22023';
  END IF;
  IF v_plan.currency IS DISTINCT FROM 'INR' THEN
    RAISE EXCEPTION 'Only INR subscription checkout is supported' USING ERRCODE = '22023';
  END IF;

  -- Server-authoritative exact paise math (half-up), no client monetary input.
  v_amount_paise := round((v_plan.annual_base_amount * 100)::numeric)::bigint;
  v_gst_paise := round((v_amount_paise::numeric * v_plan.gst_rate) / 100)::bigint;
  v_total_paise := v_amount_paise + v_gst_paise;
  IF v_amount_paise <= 0 OR v_total_paise <= 0 OR v_gst_paise < 0 THEN
    RAISE EXCEPTION 'Calculated subscription amount is invalid' USING ERRCODE = '22023';
  END IF;

  v_request_hash := md5(
    jsonb_build_object(
      'organizationId', p_organization_id::text,
      'planId', p_plan_id,
      'planVersion', p_plan_version,
      'amountPaise', v_amount_paise,
      'gstPaise', v_gst_paise,
      'totalPaise', v_total_paise,
      'idempotencyKey', p_idempotency_key::text,
      'currency', 'INR'
    )::text
  );

  SELECT * INTO v_existing
  FROM public.subscription_checkout_orders
  WHERE organization_id = p_organization_id
    AND idempotency_key = p_idempotency_key
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing.request_hash = v_request_hash
       AND v_existing.plan_id = p_plan_id
       AND v_existing.plan_version = p_plan_version
       AND v_existing.amount_paise = v_amount_paise
       AND v_existing.gst_paise = v_gst_paise
       AND v_existing.total_paise = v_total_paise THEN
      RETURN jsonb_build_object(
        'order_id', v_existing.id,
        'status', v_existing.status,
        'amount_paise', v_existing.amount_paise,
        'gst_paise', v_existing.gst_paise,
        'total_paise', v_existing.total_paise,
        'provider_order_id', v_existing.provider_order_id,
        'idempotent_replay', true
      );
    END IF;
    RAISE EXCEPTION 'Request hash mismatch for idempotency key' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.subscription_checkout_orders (
    organization_id, plan_id, plan_version, amount_paise, gst_paise, total_paise,
    currency, status, idempotency_key, request_hash
  ) VALUES (
    p_organization_id, p_plan_id, p_plan_version, v_amount_paise, v_gst_paise, v_total_paise,
    'INR', 'pending', p_idempotency_key, v_request_hash
  )
  RETURNING id INTO v_order;

  PERFORM public.append_audit_event(
    p_organization_id, NULL, 'subscription_checkout_order', p_organization_id, 'created',
    NULL,
    jsonb_build_object(
      'order_id', v_order,
      'plan_id', p_plan_id,
      'plan_version', p_plan_version,
      'amount_paise', v_amount_paise,
      'gst_paise', v_gst_paise,
      'total_paise', v_total_paise,
      'idempotency_key', p_idempotency_key
    ),
    'Subscription checkout order created with server-derived commercial terms',
    v_actor
  );

  RETURN jsonb_build_object(
    'order_id', v_order,
    'status', 'pending',
    'amount_paise', v_amount_paise,
    'gst_paise', v_gst_paise,
    'total_paise', v_total_paise,
    'idempotent_replay', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_subscription_checkout_order(uuid,text,integer,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_subscription_checkout_order(uuid,text,integer,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.create_subscription_checkout_order(uuid,text,integer,uuid) TO authenticated;

-- ------------------------------------------------------------------------------
-- 4. Replace payment event RPC: trusted service_role only, verified capture.
-- ------------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.record_subscription_payment_event(uuid,text,text,text,text,bigint,text,jsonb);

CREATE OR REPLACE FUNCTION public.record_subscription_payment_event(
  p_organization_id uuid,
  p_provider_order_id text,
  p_provider_payment_id text,
  p_event_id text,
  p_event_type text,
  p_amount_paise bigint,
  p_status text,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing record;
  v_order record;
  v_event_id bigint;
  v_normalized_status text := lower(btrim(coalesce(p_status, '')));
  v_normalized_event_type text := lower(btrim(coalesce(p_event_type, '')));
  v_actor uuid := auth.uid();
BEGIN
  -- Trusted server/provider boundary only. Prevents tenant/browser self-assertion.
  IF current_setting('role', true) IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Only trusted service role may record subscription payment events' USING ERRCODE = '42501';
  END IF;
  IF p_organization_id IS NULL THEN
    RAISE EXCEPTION 'Organization is required' USING ERRCODE = '22023';
  END IF;
  IF nullif(btrim(coalesce(p_event_id, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Provider event id is required' USING ERRCODE = '22023';
  END IF;
  IF nullif(btrim(coalesce(p_provider_order_id, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Provider order id is required' USING ERRCODE = '22023';
  END IF;
  IF nullif(btrim(coalesce(p_provider_payment_id, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Provider payment id is required' USING ERRCODE = '22023';
  END IF;
  IF v_normalized_status NOT IN ('captured', 'failed', 'refunded') THEN
    RAISE EXCEPTION 'Unsupported payment status' USING ERRCODE = '22023';
  END IF;
  IF v_normalized_event_type = '' THEN
    RAISE EXCEPTION 'Provider event type is required' USING ERRCODE = '22023';
  END IF;
  IF p_amount_paise IS NULL OR p_amount_paise <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be positive' USING ERRCODE = '22023';
  END IF;
  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION 'Payment payload must be a JSON object' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_organization_id::text || ':payment-event:' || p_event_id, 0));

  SELECT * INTO v_existing
  FROM public.subscription_payment_events
  WHERE organization_id = p_organization_id
    AND event_id = p_event_id
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing.provider_order_id IS DISTINCT FROM p_provider_order_id
       OR v_existing.provider_payment_id IS DISTINCT FROM p_provider_payment_id
       OR v_existing.amount_paise IS DISTINCT FROM p_amount_paise
       OR v_existing.status IS DISTINCT FROM v_normalized_status
       OR v_existing.event_type IS DISTINCT FROM v_normalized_event_type THEN
      RAISE EXCEPTION 'Payment event replay payload mismatch' USING ERRCODE = 'P0001';
    END IF;
    RETURN jsonb_build_object(
      'event_id', v_existing.id,
      'provider_payment_id', v_existing.provider_payment_id,
      'amount_paise', v_existing.amount_paise,
      'status', v_existing.status,
      'idempotent_replay', true
    );
  END IF;

  SELECT * INTO v_order
  FROM public.subscription_checkout_orders
  WHERE organization_id = p_organization_id
    AND provider_order_id = p_provider_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Checkout order not found for provider order' USING ERRCODE = '22023';
  END IF;
  IF v_order.status <> 'pending' AND NOT (v_order.status = 'captured' AND v_order.provider_payment_id = p_provider_payment_id) THEN
    RAISE EXCEPTION 'Checkout order is not in a capturable state' USING ERRCODE = '22023';
  END IF;
  IF v_order.total_paise IS DISTINCT FROM p_amount_paise THEN
    RAISE EXCEPTION 'Payment amount does not match checkout order total' USING ERRCODE = '22023';
  END IF;
  IF v_order.provider_payment_id IS NOT NULL AND v_order.provider_payment_id IS DISTINCT FROM p_provider_payment_id THEN
    RAISE EXCEPTION 'Provider payment id does not match checkout order' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.subscription_payment_events (
    organization_id, provider_order_id, provider_payment_id, event_id, event_type,
    amount_paise, status, payload
  ) VALUES (
    p_organization_id, p_provider_order_id, p_provider_payment_id, p_event_id, v_normalized_event_type,
    p_amount_paise, v_normalized_status, p_payload
  )
  RETURNING id INTO v_event_id;

  IF v_normalized_status = 'captured' THEN
    UPDATE public.subscription_checkout_orders
    SET status = 'captured',
        provider_payment_id = p_provider_payment_id,
        captured_at = COALESCE(captured_at, now())
    WHERE id = v_order.id;
  ELSIF v_normalized_status = 'failed' THEN
    UPDATE public.subscription_checkout_orders
    SET status = 'failed',
        provider_payment_id = COALESCE(provider_payment_id, p_provider_payment_id)
    WHERE id = v_order.id;
  ELSIF v_normalized_status = 'refunded' THEN
    UPDATE public.subscription_checkout_orders
    SET status = 'refunded',
        provider_payment_id = COALESCE(provider_payment_id, p_provider_payment_id)
    WHERE id = v_order.id;
  END IF;

  -- service_role webhooks may not carry end-user JWT; attribute to org owner
  -- for immutable audit FK while reason marks trusted server verification.
  IF v_actor IS NULL THEN
    SELECT user_id INTO v_actor
    FROM public.organization_memberships
    WHERE organization_id = p_organization_id
      AND role = 'owner'
      AND status = 'active'
    ORDER BY created_at ASC
    LIMIT 1;
  END IF;

  PERFORM public.append_audit_event(
    p_organization_id, NULL, 'subscription_payment_event', p_organization_id, 'recorded',
    NULL,
    jsonb_build_object(
      'event_row_id', v_event_id,
      'provider_order_id', p_provider_order_id,
      'provider_payment_id', p_provider_payment_id,
      'event_id', p_event_id,
      'event_type', v_normalized_event_type,
      'amount_paise', p_amount_paise,
      'status', v_normalized_status,
      'recorded_by_role', 'service_role'
    ),
    'Subscription payment event recorded by trusted service boundary',
    v_actor
  );

  RETURN jsonb_build_object(
    'event_id', v_event_id,
    'provider_payment_id', p_provider_payment_id,
    'amount_paise', p_amount_paise,
    'status', v_normalized_status,
    'idempotent_replay', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_subscription_payment_event(uuid,text,text,text,text,bigint,text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_subscription_payment_event(uuid,text,text,text,text,bigint,text,jsonb) TO service_role;
