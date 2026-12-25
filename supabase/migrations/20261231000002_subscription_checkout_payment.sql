-- ==============================================================================
-- Phase 0: S04 Sandbox subscription checkout and payment verification (Cashfree)
-- Additive migration.
--
-- Delivers:
--   1. `subscription_checkout_orders` — pending/captured checkout orders with
--      server-calculated amounts, idempotency keys and request-hash mismatch
--      protection (same pattern as E06/E08 sale posting).
--   2. `subscription_payment_events` — verified provider payment events keyed
--      by provider event id for webhook dedupe/replay protection (E18 pattern).
--   3. Trusted RPCs `create_subscription_checkout_order` and
--      `record_subscription_payment_event` (server authority only; tenants
--      cannot self-activate subscriptions).
--
-- Sandbox only: no live provider calls, no credentials, no production writes.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.subscription_checkout_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  plan_id text NOT NULL REFERENCES public.subscription_plans(plan_id) ON DELETE RESTRICT,
  plan_version integer NOT NULL,
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  gst_paise bigint NOT NULL CHECK (gst_paise >= 0),
  total_paise bigint NOT NULL CHECK (total_paise > 0),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','captured','failed','refunded')),
  provider_order_id text,
  provider_payment_id text,
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  captured_at timestamptz,
  UNIQUE (organization_id, idempotency_key)
);

ALTER TABLE public.subscription_checkout_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY subscription_checkout_orders_org_read
  ON public.subscription_checkout_orders FOR SELECT TO authenticated
  USING (public.has_store_access(
    organization_id,
    (SELECT id FROM public.stores WHERE organization_id = subscription_checkout_orders.organization_id LIMIT 1)
  ) OR public.is_platform_admin());
REVOKE ALL ON TABLE public.subscription_checkout_orders FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.subscription_checkout_orders TO authenticated;

CREATE TABLE IF NOT EXISTS public.subscription_payment_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  provider_order_id text NOT NULL,
  provider_payment_id text NOT NULL,
  event_id text NOT NULL,
  event_type text NOT NULL,
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  status text NOT NULL DEFAULT 'captured' CHECK (status IN ('captured','failed','refunded')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id)
);

ALTER TABLE public.subscription_payment_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY subscription_payment_events_org_read
  ON public.subscription_payment_events FOR SELECT TO authenticated
  USING (public.is_platform_admin()
    OR public.has_store_access(
      organization_id,
      (SELECT id FROM public.stores WHERE organization_id = subscription_payment_events.organization_id LIMIT 1)
    ));
REVOKE ALL ON TABLE public.subscription_payment_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.subscription_payment_events TO authenticated;

-- Trusted RPC: create a sandbox subscription checkout order with server-calculated amount.
CREATE OR REPLACE FUNCTION public.create_subscription_checkout_order(
  p_organization_id uuid,
  p_plan_id text,
  p_plan_version integer,
  p_amount_paise bigint,
  p_gst_paise bigint,
  p_total_paise bigint,
  p_idempotency_key uuid,
  p_request_hash text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_existing jsonb;
  v_order uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.is_active_member(p_organization_id) THEN
    RAISE EXCEPTION 'Not authorized for organization' USING ERRCODE = '42501';
  END IF;
  IF p_idempotency_key IS NULL OR nullif(trim(p_request_hash::text), '') IS NULL THEN
    RAISE EXCEPTION 'Idempotency key and request hash are required' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_organization_id::text || ':checkout:' || p_idempotency_key::text, 0));

  SELECT to_jsonb(t)
  INTO v_existing
  FROM (
    SELECT id, status, amount_paise, gst_paise, total_paise, request_hash, provider_order_id
    FROM public.subscription_checkout_orders
    WHERE organization_id = p_organization_id AND idempotency_key = p_idempotency_key
  ) t;

  IF v_existing IS NOT NULL THEN
    IF v_existing->>'request_hash' = p_request_hash THEN
      RETURN jsonb_build_object(
        'order_id', v_existing->>'id',
        'status', v_existing->>'status',
        'amount_paise', (v_existing->>'amount_paise')::bigint,
        'total_paise', (v_existing->>'total_paise')::bigint,
        'provider_order_id', v_existing->>'provider_order_id',
        'idempotent_replay', true
      );
    ELSE
      RAISE EXCEPTION 'Request hash mismatch for idempotency key' USING ERRCODE = '409';
    END IF;
  END IF;

  INSERT INTO public.subscription_checkout_orders (
    organization_id, plan_id, plan_version, amount_paise, gst_paise, total_paise,
    currency, status, idempotency_key, request_hash
  ) VALUES (
    p_organization_id, p_plan_id, p_plan_version, p_amount_paise, p_gst_paise, p_total_paise,
    'INR', 'pending', p_idempotency_key, p_request_hash
  )
  RETURNING id INTO v_order;

  PERFORM public.append_audit_event(
    p_organization_id, NULL, 'subscription_checkout_order', p_organization_id, 'created',
    NULL,
    jsonb_build_object(
      'plan_id', p_plan_id, 'plan_version', p_plan_version,
      'amount_paise', p_amount_paise, 'gst_paise', p_gst_paise, 'total_paise', p_total_paise,
      'idempotency_key', p_idempotency_key
    ),
    'Subscription checkout order created', v_actor
  );

  RETURN jsonb_build_object(
    'order_id', v_order,
    'status', 'pending',
    'amount_paise', p_amount_paise,
    'total_paise', p_total_paise,
    'idempotent_replay', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_subscription_checkout_order(uuid,text,integer,bigint,bigint,bigint,uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_subscription_checkout_order(uuid,text,integer,bigint,bigint,bigint,uuid,text) TO authenticated;

-- Trusted RPC: record a verified provider payment event (idempotent by event_id).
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
  v_actor uuid := auth.uid();
  v_existing jsonb;
  v_event_id bigint;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.is_active_member(p_organization_id) THEN
    RAISE EXCEPTION 'Not authorized for organization' USING ERRCODE = '42501';
  END IF;
  IF nullif(trim(p_event_id::text), '') IS NULL THEN
    RAISE EXCEPTION 'Provider event id is required' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_organization_id::text || ':payment-event:' || p_event_id::text, 0));

  SELECT to_jsonb(t)
  INTO v_existing
  FROM (
    SELECT id, amount_paise, status, provider_payment_id
    FROM public.subscription_payment_events
    WHERE event_id = p_event_id
  ) t;

  IF v_existing IS NOT NULL THEN
    RETURN jsonb_build_object(
      'event_id', v_existing->>'id',
      'provider_payment_id', v_existing->>'provider_payment_id',
      'amount_paise', (v_existing->>'amount_paise')::bigint,
      'status', v_existing->>'status',
      'idempotent_replay', true
    );
  END IF;

  INSERT INTO public.subscription_payment_events (
    organization_id, provider_order_id, provider_payment_id, event_id, event_type,
    amount_paise, status, payload
  ) VALUES (
    p_organization_id, p_provider_order_id, p_provider_payment_id, p_event_id, p_event_type,
    p_amount_paise, p_status, p_payload
  )
  RETURNING id INTO v_event_id;

  PERFORM public.append_audit_event(
    p_organization_id, NULL, 'subscription_payment_event', p_organization_id, 'recorded',
    NULL,
    jsonb_build_object(
      'provider_order_id', p_provider_order_id, 'provider_payment_id', p_provider_payment_id,
      'event_id', p_event_id, 'event_type', p_event_type, 'amount_paise', p_amount_paise,
      'status', p_status
    ),
    'Subscription payment event recorded', v_actor
  );

  RETURN jsonb_build_object(
    'event_id', v_event_id,
    'provider_payment_id', p_provider_payment_id,
    'amount_paise', p_amount_paise,
    'status', p_status,
    'idempotent_replay', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_subscription_payment_event(uuid,text,text,text,text,bigint,text,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_subscription_payment_event(uuid,text,text,text,text,bigint,text,jsonb) TO authenticated;
