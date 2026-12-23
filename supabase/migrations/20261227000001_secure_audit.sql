-- Harden append-only audit and internal helpers after the original engine migrations.
-- 1. Drop invalid updated_at triggers added by 20261223000001
DROP TRIGGER IF EXISTS update_stock_movements_updated_at ON public.stock_movements;
DROP TRIGGER IF EXISTS update_audit_events_updated_at ON public.audit_events;

-- 2. Make audit_events strictly append-only (UPDATE/DELETE rejected)
CREATE OR REPLACE FUNCTION public.prevent_audit_event_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'Audit events are immutable and cannot be modified or deleted'
    USING ERRCODE = '23514';
END;
$$;

DROP TRIGGER IF EXISTS audit_events_are_immutable ON public.audit_events;
CREATE TRIGGER audit_events_are_immutable
  BEFORE UPDATE OR DELETE ON public.audit_events
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_audit_event_mutation();

REVOKE ALL ON FUNCTION public.prevent_audit_event_mutation() FROM PUBLIC, anon, authenticated;

-- Also lock down record_audit_event so authenticated callers cannot forge
-- another actor_id or write arbitrary audit events for other organizations.
REVOKE ALL ON FUNCTION public.record_audit_event(uuid,uuid,uuid,text,uuid,text,jsonb,jsonb,text) FROM PUBLIC, anon, authenticated;

-- Internal helper for trusted SECURITY DEFINER RPCs (always logs real auth.uid() if present)
CREATE OR REPLACE FUNCTION public.append_audit_event(
  p_organization_id uuid,
  p_store_id uuid,
  p_entity_type text,
  p_entity_id uuid,
  p_action text,
  p_change_before jsonb DEFAULT NULL,
  p_change_after jsonb DEFAULT NULL,
  p_reason text DEFAULT NULL,
  p_actor_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := COALESCE(auth.uid(), p_actor_id);
  v_event_id uuid;
BEGIN
  IF v_actor IS NULL THEN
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
    p_organization_id, p_store_id, v_actor, trim(p_entity_type),
    p_entity_id, trim(p_action), p_change_before, p_change_after,
    NULLIF(trim(COALESCE(p_reason, '')), '')
  )
  RETURNING id INTO v_event_id;

  RETURN v_event_id;
END;
$$;

REVOKE ALL ON FUNCTION public.append_audit_event(uuid,uuid,text,uuid,text,jsonb,jsonb,text,uuid) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.with_advisory_lock(bigint,text,jsonb) FROM PUBLIC, anon, authenticated;
ALTER POLICY audit_events_select_member ON public.audit_events
  USING (
    public.is_platform_admin() OR
    (store_id IS NULL AND public.has_org_role(organization_id, ARRAY['owner','admin'])) OR
    (store_id IS NOT NULL AND public.has_store_access(organization_id, store_id))
  );
