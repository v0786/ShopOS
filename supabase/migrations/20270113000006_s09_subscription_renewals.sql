-- ==============================================================================
-- S09 (P13/E15): Subscription renewal tracking and early/expired renewal extension
-- Additive migration. No existing migrations, tables, or rows are edited.
--
-- Delivers:
--   1. `subscription_activation_events` — records each applied activation/renewal
--      event keyed by (organization_id, event_id) with unique constraint, so a
--      replayed (provider_payment_id, event_id) is idempotent and never
--      double-extends paid_through.
--   2. Replaces activate_subscription_on_capture so a NEW captured payment event:
--      - Early renewal (existing.active, same plan/version, paid_through > now()):
--        extends v_paid_through := existing.paid_through + interval '1 year'
--      - Expired/trial/new (paid_through <= now() or no row):
--        sets v_paid_through := now() + interval '1 year'
--      - Replay of an already-applied event_id: idempotent no-op (activated:false,
--        no date extension).
--
-- Depends on: 20270110000005_s09_subscription_activation.sql,
--             20270113000005_s09_activation_amount_check.sql
-- Idempotent: CREATE OR REPLACE function; CREATE TABLE IF NOT EXISTS.
-- Sandbox only: no live provider calls, no credentials, no production writes.
-- ==============================================================================

BEGIN;

-- 1. Track applied activation/renewal events for idempotent replay protection.
CREATE TABLE IF NOT EXISTS public.subscription_activation_events (
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  event_id text NOT NULL,
  provider_payment_id text NOT NULL,
  plan_id text NOT NULL,
  plan_version integer NOT NULL,
  paid_through timestamptz NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, event_id),
  UNIQUE (organization_id, provider_payment_id)
);

ALTER TABLE public.subscription_activation_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY subscription_activation_events_select_member
  ON public.subscription_activation_events FOR SELECT TO authenticated
  USING (public.is_platform_admin()
     OR EXISTS (
       SELECT 1 FROM public.organization_memberships m
       WHERE m.user_id = auth.uid()
         AND m.status = 'active'
         AND public.is_active_member(m.organization_id)
     ));
REVOKE ALL ON TABLE public.subscription_activation_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.subscription_activation_events TO authenticated;

-- 2. Replace the activation RPC with renewal-aware + idempotent replay logic.
CREATE OR REPLACE FUNCTION public.activate_subscription_on_capture(
  p_organization_id uuid,
  p_provider_payment_id text,
  p_event_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_event record;
  v_order record;
  v_consent record;
  v_existing record;
  v_paid_through timestamptz;
BEGIN
  -- Trusted server/provider boundary only. Prevents tenant/browser self-assertion.
  IF current_setting('role', true) IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Only trusted service role may activate a subscription'
      USING ERRCODE = '42501';
  END IF;
  IF p_organization_id IS NULL THEN
    RAISE EXCEPTION 'Organization is required' USING ERRCODE = '22023';
  END IF;
  IF nullif(btrim(coalesce(p_provider_payment_id, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Provider payment id is required' USING ERRCODE = '22023';
  END IF;
  IF nullif(btrim(coalesce(p_event_id, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Event id is required' USING ERRCODE = '22023';
  END IF;

  -- 1. Verify a captured payment event exists for this org/payment/event.
  SELECT * INTO v_event
  FROM public.subscription_payment_events
  WHERE organization_id = p_organization_id
    AND provider_payment_id = p_provider_payment_id
    AND event_id = p_event_id
    AND status = 'captured'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No captured payment event found for organization'
      USING ERRCODE = '22023';
  END IF;

  -- Idempotent replay: already-applied (organization, event_id) is a no-op.
  SELECT * INTO v_existing
  FROM public.subscription_activation_events
  WHERE organization_id = p_organization_id
    AND event_id = p_event_id;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'organization_id', p_organization_id,
      'status', 'active',
      'plan_id', v_existing.plan_id,
      'plan_version', v_existing.plan_version,
      'paid_through', v_existing.paid_through,
      'activated', false
    );
  END IF;

  -- 2. Link the event to its checkout order to learn the purchased plan.
  SELECT * INTO v_order
  FROM public.subscription_checkout_orders
  WHERE organization_id = p_organization_id
    AND provider_order_id = v_event.provider_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Checkout order not found for payment event'
      USING ERRCODE = '22023';
  END IF;
  IF v_order.status <> 'captured' THEN
    RAISE EXCEPTION 'Checkout order is not captured' USING ERRCODE = '22023';
  END IF;

  -- 3. Verify captured amount matches the checkout order total.
  IF v_event.amount_paise IS DISTINCT FROM v_order.total_paise THEN
    RAISE EXCEPTION 'Captured amount does not match checkout order total'
      USING ERRCODE = '22023';
  END IF;

  -- 4. Require current merchant consent on record (S08) for the purchased plan/version.
  SELECT * INTO v_consent
  FROM public.get_merchant_consent_state(p_organization_id)
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No current merchant consent on record; activation denied'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.merchant_agreements a
    JOIN public.merchant_disclosure_versions d ON d.disclosure_id = a.disclosure_id
    WHERE a.organization_id = p_organization_id
      AND d.plan_id = v_order.plan_id
      AND d.plan_version = v_order.plan_version
      AND d.is_current = true
  ) THEN
    RAISE EXCEPTION 'No current merchant consent on record for this plan version; activation denied'
      USING ERRCODE = '42501';
  END IF;

  -- Renewal logic: early renewal extends from existing paid_through;
  -- expired/trial/new sets +1 year from now().
  SELECT * INTO v_existing
  FROM public.organization_subscriptions
  WHERE organization_id = p_organization_id
    AND status = 'active'
    AND plan_id = v_order.plan_id
    AND plan_version = v_order.plan_version;

  IF FOUND AND v_existing.paid_through > now() THEN
    -- Early renewal: extend 1 year from the current paid_through.
    v_paid_through := v_existing.paid_through + interval '1 year';
  ELSE
    -- Expired / trial / new: +1 year from now().
    v_paid_through := now() + interval '1 year';
  END IF;

  -- Upsert the active subscription row.
  INSERT INTO public.organization_subscriptions(
    organization_id, status, plan_id, plan_version, paid_through, updated_at
  ) VALUES (
    p_organization_id, 'active', v_order.plan_id, v_order.plan_version,
    v_paid_through, now()
  )
  ON CONFLICT (organization_id) DO UPDATE
  SET status = 'active',
      plan_id = EXCLUDED.plan_id,
      plan_version = EXCLUDED.plan_version,
      paid_through = EXCLUDED.paid_through,
      updated_at = now();

  -- Record the applied activation/renewal event for idempotent replay protection.
  INSERT INTO public.subscription_activation_events(
    organization_id, event_id, provider_payment_id, plan_id, plan_version, paid_through
  ) VALUES (
    p_organization_id, p_event_id, p_provider_payment_id,
    v_order.plan_id, v_order.plan_version, v_paid_through
  );

  -- service_role webhooks may not carry an end-user JWT; attribute the audit
  -- event to an active member of the organization (owner preferred).
  IF v_actor IS NULL THEN
    SELECT user_id INTO v_actor
    FROM public.organization_memberships
    WHERE organization_id = p_organization_id
      AND status = 'active'
    ORDER BY (role = 'owner') DESC, created_at ASC
    LIMIT 1;
  END IF;
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'No active organization member to attribute activation'
      USING ERRCODE = '42501';
  END IF;

  PERFORM public.append_audit_event(
    p_organization_id, NULL, 'subscription_activation', p_organization_id, 'activated',
    NULL,
    jsonb_build_object(
      'plan_id', v_order.plan_id,
      'plan_version', v_order.plan_version,
      'paid_through', v_paid_through,
      'provider_payment_id', p_provider_payment_id,
      'event_id', p_event_id,
      'recorded_by_role', 'service_role'
    ),
    'Subscription activated/renewed on verified payment capture (trusted service boundary)',
    v_actor
  );

  RETURN jsonb_build_object(
    'organization_id', p_organization_id,
    'status', 'active',
    'plan_id', v_order.plan_id,
    'plan_version', v_order.plan_version,
    'paid_through', v_paid_through,
    'activated', true
  );
END;
$$;

REVOKE ALL ON FUNCTION public.activate_subscription_on_capture(uuid, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.activate_subscription_on_capture(uuid, text, text)
  TO service_role;

COMMIT;
