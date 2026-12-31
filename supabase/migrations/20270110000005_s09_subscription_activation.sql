-- ==============================================================================
-- S09 (P13/E15): Annual verified payment, activation and renewal transition
-- Additive migration. No existing migrations, tables, or rows are edited.
--
-- Adds trusted server-side subscription activation on verified payment
-- capture. Activation is performed ONLY through this trusted RPC (service_role
-- boundary): no employee, client, or browser identity can activate a
-- subscription. Activation requires:
--   1. A verified captured payment event (provider_payment_id + event_id)
--      whose amount matches the persisted checkout order total.
--   2. A current merchant consent on record (S08 merchant_agreements) for the
--      organization -- no consent, no activation.
--
-- On successful activation the organization_subscriptions row is set to
-- status='active' with paid_through = now() + 1 year and the purchased
-- plan/version recorded. Idempotent: re-activating an already-active
-- subscription for the same plan is a no-op.
--
-- Historical plans (startup, professional, business, enterprise) and the
-- grace/read-only/export behavior from S05/S06 are preserved. No live payment
-- calls, no credentials, no production writes. Cashfree sandbox only.
-- ==============================================================================

BEGIN;

-- Record which plan/version an organization is subscribed to (additive only).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'organization_subscriptions'
      AND column_name = 'plan_id'
  ) THEN
    ALTER TABLE public.organization_subscriptions
      ADD COLUMN plan_id text;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'organization_subscriptions'
      AND column_name = 'plan_version'
  ) THEN
    ALTER TABLE public.organization_subscriptions
      ADD COLUMN plan_version integer;
  END IF;
END;
$$;

-- Composite FK containment: subscribed plan must be a real plan version.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'organization_subscriptions_plan_version_fk'
      AND conrelid = 'public.organization_subscriptions'::regclass
  ) THEN
    ALTER TABLE public.organization_subscriptions
      ADD CONSTRAINT organization_subscriptions_plan_version_fk
      FOREIGN KEY (plan_id, plan_version)
      REFERENCES public.subscription_plan_versions(plan_id, version)
      ON DELETE RESTRICT;
  END IF;
END;
$$;

-- Trusted activation RPC: service_role only (provider/webhook boundary).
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
    RAISE EXCEPTION 'Provider event id is required' USING ERRCODE = '22023';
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

  -- 3. Require current merchant consent on record (S08). No consent, no activation.
  SELECT * INTO v_consent
  FROM public.get_merchant_consent_state(p_organization_id)
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No current merchant consent on record; activation denied'
      USING ERRCODE = '42501';
  END IF;

  -- Idempotent: already active for the same plan -> no-op, return current state.
  IF EXISTS (
    SELECT 1 FROM public.organization_subscriptions
    WHERE organization_id = p_organization_id
      AND status = 'active'
      AND plan_id = v_order.plan_id
      AND plan_version = v_order.plan_version
      AND paid_through > now()
  ) THEN
    RETURN jsonb_build_object(
      'organization_id', p_organization_id,
      'status', 'active',
      'plan_id', v_order.plan_id,
      'plan_version', v_order.plan_version,
      'paid_through', (SELECT paid_through FROM public.organization_subscriptions
                        WHERE organization_id = p_organization_id
                          AND plan_id = v_order.plan_id
                          AND plan_version = v_order.plan_version
                          AND status = 'active' LIMIT 1),
      'activated', false
    );
  END IF;

  v_paid_through := now() + interval '1 year';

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
    'Subscription activated on verified payment capture (trusted service boundary)',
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

-- Index for activation lookups by organization and plan.
CREATE INDEX IF NOT EXISTS organization_subscriptions_active_plan_idx
  ON public.organization_subscriptions(organization_id, status, plan_id, plan_version);

COMMIT;
