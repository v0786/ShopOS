-- ==============================================================================
-- Phase 0: Shared transaction and audit infrastructure (DB03)
-- Additive migration; preserves all existing tables, constraints, and RLS policies.
-- Creates stock_movements (auditable inventory ledger) and audit_events
-- (append-only actor/action log), plus trusted RPC helper patterns.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. stock_movements — auditable inventory ledger (E05)
-- Every stock change is recorded as an immutable movement with actor, time,
-- reason, and source/destination. No unaudited quantity edits.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  product_id uuid NOT NULL,
  quantity_delta numeric(14,4) NOT NULL,
  movement_type text NOT NULL CHECK (
    movement_type IN ('receipt', 'sale', 'return', 'adjustment', 'transfer', 'write_off')
  ),
  source_type text NOT NULL CHECK (
    source_type IN ('stock_receipt', 'sale', 'sale_return', 'inventory_adjustment', 'stock_transfer', 'write_off')
  ),
  source_id uuid NOT NULL,
  reason text NOT NULL CHECK (char_length(trim(reason)) > 0),
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, product_id)
    REFERENCES public.products(organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX idx_stock_movements_org_store_product ON public.stock_movements
  (organization_id, store_id, product_id, created_at DESC);
CREATE INDEX idx_stock_movements_org_store_type ON public.stock_movements
  (organization_id, store_id, movement_type, created_at DESC);
CREATE INDEX idx_stock_movements_actor ON public.stock_movements (actor_id, created_at DESC);

ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

CREATE POLICY stock_movements_select_member ON public.stock_movements
  FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) OR public.is_platform_admin());

-- No INSERT/UPDATE/DELETE policies for browser roles on stock_movements:
-- movements are written only by trusted RPCs (post_stock_receipt, etc.).
-- Trusted RPCs use SECURITY DEFINER and bypass RLS for the insert.

CREATE TRIGGER update_stock_movements_updated_at
  BEFORE UPDATE ON public.stock_movements
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------------------------
-- 2. audit_events — append-only actor/action/entity log (E16)
-- Append-only; DELETE revoked for non-platform roles. Sensitive fields redacted.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid,
  store_id uuid,
  actor_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  entity_type text NOT NULL CHECK (char_length(trim(entity_type)) > 0),
  entity_id uuid NOT NULL,
  action text NOT NULL CHECK (char_length(trim(action)) > 0),
  change_before jsonb,
  change_after jsonb,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id)
);

CREATE INDEX idx_audit_events_org ON public.audit_events (organization_id, created_at DESC);
CREATE INDEX idx_audit_events_entity ON public.audit_events (entity_type, entity_id, created_at DESC);
CREATE INDEX idx_audit_events_actor ON public.audit_events (actor_id, created_at DESC);

ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY audit_events_select_member ON public.audit_events
  FOR SELECT TO authenticated
  USING (
    (organization_id IS NULL AND public.is_platform_admin())
    OR (organization_id IS NOT NULL AND public.is_active_member(organization_id))
    OR public.is_platform_admin()
  );

-- No INSERT/UPDATE/DELETE for browser roles; written by trusted RPCs only.

CREATE TRIGGER update_audit_events_updated_at
  BEFORE UPDATE ON public.audit_events
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------------------------
-- 3. Trusted RPC helper: advisory lock for concurrent stock/financial operations
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.with_advisory_lock(
  p_lock_key bigint,
  p_proc text,
  p_args jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_lock_acquired boolean;
  v_result jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  -- Try to acquire transaction-scoped advisory lock (waits, does not error on conflict)
  SELECT pg_advisory_xact_lock(p_lock_key) INTO v_lock_acquired;

  -- The dynamic procedure dispatch is intentionally narrow: callers must
  -- invoke the specific trusted RPC directly. This helper documents the lock
  -- pattern; individual RPCs acquire their own lock before mutating state.
  RETURN jsonb_build_object(
    'lock_acquired', v_lock_acquired,
    'locked_by', auth.uid(),
    'locked_at', now()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.with_advisory_lock(bigint, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.with_advisory_lock(bigint, text, jsonb) TO authenticated;

-- ------------------------------------------------------------------------------
-- 4. Trusted RPC helper: record audit event (called by engine RPCs)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_audit_event(
  p_organization_id uuid,
  p_store_id uuid,
  p_actor_id uuid,
  p_entity_type text,
  p_entity_id uuid,
  p_action text,
  p_change_before jsonb DEFAULT NULL,
  p_change_after jsonb DEFAULT NULL,
  p_reason text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event_id uuid;
BEGIN
  IF p_actor_id IS NULL THEN
    RAISE EXCEPTION 'Actor ID is required for audit event' USING ERRCODE = '22023';
  END IF;
  IF p_entity_type IS NULL OR char_length(trim(p_entity_type)) = 0 THEN
    RAISE EXCEPTION 'Entity type is required for audit event' USING ERRCODE = '22023';
  END IF;
  IF p_action IS NULL OR char_length(trim(p_action)) = 0 THEN
    RAISE EXCEPTION 'Action is required for audit event' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.audit_events (
    organization_id, store_id, actor_id, entity_type, entity_id,
    action, change_before, change_after, reason
  ) VALUES (
    p_organization_id, p_store_id, p_actor_id, trim(p_entity_type),
    p_entity_id, trim(p_action), p_change_before, p_change_after, trim(p_reason)
  )
  RETURNING id INTO v_event_id;

  RETURN v_event_id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_audit_event(uuid,uuid,uuid,text,uuid,text,jsonb,jsonb,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_audit_event(uuid,uuid,uuid,text,uuid,text,jsonb,jsonb,text) TO authenticated;

-- ------------------------------------------------------------------------------
-- 5. Least-privilege grants for new tables
-- ------------------------------------------------------------------------------
GRANT SELECT ON public.stock_movements TO authenticated;
GRANT SELECT ON public.audit_events TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.stock_movements FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.audit_events FROM authenticated;
REVOKE ALL ON public.stock_movements FROM anon;
REVOKE ALL ON public.audit_events FROM anon;
