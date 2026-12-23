-- E13: Notifications and communication (tenant-scoped)
-- Adds notification templates, outbox/events, consent/opt-out records.
-- Sandbox adapters only; no real provider sends. No secrets.
-- D-010: owners/admins manage business records; staff only linked branch records.
-- Additive migration only. RLS default-deny.

BEGIN;

-- ------------------------------------------------------------------------------
-- 1. Notification templates (tenant-scoped; optional branch scope)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notification_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  channel text NOT NULL CHECK (channel IN ('sms', 'email', 'whatsapp', 'push')),
  subject_template text NOT NULL DEFAULT '',
  body_template text NOT NULL CHECK (char_length(trim(body_template)) > 0),
  is_active boolean NOT NULL DEFAULT true,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, store_id, name, channel),
  CONSTRAINT notification_templates_org_store_fkey
    FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS notification_templates_org_idx
  ON public.notification_templates (organization_id, store_id, is_active, channel);
CREATE INDEX IF NOT EXISTS notification_templates_org_name_idx
  ON public.notification_templates (organization_id, name);

CREATE TRIGGER update_notification_templates_updated_at
  BEFORE UPDATE ON public.notification_templates
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.notification_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY notification_templates_select_admin_owner ON public.notification_templates
  FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']));

CREATE POLICY notification_templates_select_staff_assigned_store ON public.notification_templates
  FOR SELECT TO authenticated
  USING (
    store_id IS NOT NULL
    AND public.has_org_role(organization_id, ARRAY['staff'])
    AND public.has_store_access(organization_id, store_id)
  );

CREATE POLICY notification_templates_insert_admin_owner ON public.notification_templates
  FOR INSERT TO authenticated
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));

CREATE POLICY notification_templates_update_admin_owner ON public.notification_templates
  FOR UPDATE TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));

-- No DELETE policy (archive/deactivate via is_active). Default deny covers DELETE.

REVOKE ALL ON TABLE public.notification_templates FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE ON TABLE public.notification_templates TO authenticated;
REVOKE DELETE ON TABLE public.notification_templates FROM authenticated;

-- ------------------------------------------------------------------------------
-- 2. Notification consent / opt-out records (tenant + branch scoped)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notification_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  channel text NOT NULL CHECK (channel IN ('sms', 'email', 'whatsapp', 'push')),
  recipient_address text NOT NULL CHECK (char_length(trim(recipient_address)) > 0),
  consent_status text NOT NULL CHECK (consent_status IN ('opted_in', 'opted_out')),
  source text NOT NULL DEFAULT 'manual' CHECK (char_length(trim(source)) > 0),
  reason text,
  recorded_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, store_id, channel, recipient_address),
  CONSTRAINT notification_consents_org_store_fkey
    FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS notification_consents_org_store_idx
  ON public.notification_consents (organization_id, store_id, channel, consent_status);
CREATE INDEX IF NOT EXISTS notification_consents_recipient_idx
  ON public.notification_consents (organization_id, channel, recipient_address);

CREATE TRIGGER update_notification_consents_updated_at
  BEFORE UPDATE ON public.notification_consents
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.notification_consents ENABLE ROW LEVEL SECURITY;

CREATE POLICY notification_consents_select_admin_owner ON public.notification_consents
  FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']));

CREATE POLICY notification_consents_select_staff_assigned_store ON public.notification_consents
  FOR SELECT TO authenticated
  USING (
    public.has_org_role(organization_id, ARRAY['staff'])
    AND public.has_store_access(organization_id, store_id)
  );

-- Writes via trusted RPC only (ensures audit + normalization). Default deny.

REVOKE ALL ON TABLE public.notification_consents FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.notification_consents TO authenticated;

-- ------------------------------------------------------------------------------
-- 3. Notification outbox / events (tenant + branch scoped)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notification_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  template_id uuid,
  channel text NOT NULL CHECK (channel IN ('sms', 'email', 'whatsapp', 'push')),
  recipient_address text NOT NULL CHECK (char_length(trim(recipient_address)) > 0),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'cancelled', 'opted_out', 'suppressed_no_consent')),
  provider text NOT NULL DEFAULT 'sandbox' CHECK (provider = 'sandbox'),
  dedupe_key text NOT NULL CHECK (char_length(trim(dedupe_key)) > 0),
  idempotency_key uuid NOT NULL,
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  max_attempts integer NOT NULL DEFAULT 3 CHECK (max_attempts > 0),
  next_retry_at timestamptz,
  last_error text,
  last_attempt_at timestamptz,
  sent_at timestamptz,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, store_id, dedupe_key),
  UNIQUE (organization_id, store_id, idempotency_key),
  CONSTRAINT notification_outbox_org_store_fkey
    FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT notification_outbox_template_fkey
    FOREIGN KEY (organization_id, template_id)
    REFERENCES public.notification_templates(organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT notification_outbox_status_timestamps CHECK (
    (status = 'sent' AND sent_at IS NOT NULL)
    OR (status <> 'sent')
  )
);

CREATE INDEX IF NOT EXISTS notification_outbox_org_store_status_idx
  ON public.notification_outbox (organization_id, store_id, status, next_retry_at, created_at DESC);
CREATE INDEX IF NOT EXISTS notification_outbox_org_created_idx
  ON public.notification_outbox (organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS notification_outbox_recipient_idx
  ON public.notification_outbox (organization_id, store_id, channel, recipient_address, created_at DESC);

CREATE TRIGGER update_notification_outbox_updated_at
  BEFORE UPDATE ON public.notification_outbox
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.notification_outbox ENABLE ROW LEVEL SECURITY;

CREATE POLICY notification_outbox_select_admin_owner ON public.notification_outbox
  FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']));

CREATE POLICY notification_outbox_select_staff_assigned_store ON public.notification_outbox
  FOR SELECT TO authenticated
  USING (
    public.has_org_role(organization_id, ARRAY['staff'])
    AND public.has_store_access(organization_id, store_id)
  );

-- Writes via trusted RPC only. Default deny.

REVOKE ALL ON TABLE public.notification_outbox FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.notification_outbox TO authenticated;

-- ------------------------------------------------------------------------------
-- 4. Helper: resolve/manage permission for notification scope
--    D-010: owners/admins manage business records; staff only linked branch records.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.can_manage_notification_scope(
  p_organization_id uuid,
  p_store_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.is_platform_admin()
    OR public.has_org_role(p_organization_id, ARRAY['owner', 'admin'])
    OR (
      p_store_id IS NOT NULL
      AND public.has_org_role(p_organization_id, ARRAY['staff'])
      AND public.has_store_access(p_organization_id, p_store_id)
    );
$$;

REVOKE ALL ON FUNCTION public.can_manage_notification_scope(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_notification_scope(uuid, uuid) TO authenticated;

-- ------------------------------------------------------------------------------
-- 5. Trusted RPC: record_notification_consent
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_notification_consent(
  p_organization_id uuid,
  p_store_id uuid,
  p_channel text,
  p_recipient_address text,
  p_consent_status text,
  p_source text DEFAULT 'manual',
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_channel text := lower(trim(coalesce(p_channel, '')));
  v_recipient text := lower(trim(coalesce(p_recipient_address, '')));
  v_status text := lower(trim(coalesce(p_consent_status, '')));
  v_source text := coalesce(nullif(trim(p_source), ''), 'manual');
  v_row public.notification_consents%ROWTYPE;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.can_manage_notification_scope(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Actor does not have permission to manage notification consent for this scope' USING ERRCODE = '42501';
  END IF;
  IF v_channel NOT IN ('sms', 'email', 'whatsapp', 'push') THEN
    RAISE EXCEPTION 'Invalid notification channel' USING ERRCODE = '22023';
  END IF;
  IF v_recipient = '' THEN
    RAISE EXCEPTION 'Recipient address is required' USING ERRCODE = '22023';
  END IF;
  IF v_status NOT IN ('opted_in', 'opted_out') THEN
    RAISE EXCEPTION 'Invalid consent status' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.notification_consents (
    organization_id, store_id, channel, recipient_address, consent_status, source, reason, recorded_by
  ) VALUES (
    p_organization_id, p_store_id, v_channel, v_recipient, v_status, v_source, nullif(trim(p_reason), ''), v_actor
  )
  ON CONFLICT (organization_id, store_id, channel, recipient_address)
  DO UPDATE SET
    consent_status = EXCLUDED.consent_status,
    source = EXCLUDED.source,
    reason = EXCLUDED.reason,
    recorded_by = EXCLUDED.recorded_by,
    updated_at = now()
  RETURNING * INTO v_row;

  PERFORM public.record_audit_event(
    p_organization_id, p_store_id, v_actor,
    'notification_consent', v_row.id, 'upsert',
    NULL,
    jsonb_build_object(
      'channel', v_row.channel,
      'recipient_address', v_row.recipient_address,
      'consent_status', v_row.consent_status,
      'source', v_row.source
    ),
    coalesce(nullif(trim(p_reason), ''), 'Notification consent recorded')
  );

  RETURN jsonb_build_object(
    'consent_id', v_row.id,
    'organization_id', v_row.organization_id,
    'store_id', v_row.store_id,
    'channel', v_row.channel,
    'recipient_address', v_row.recipient_address,
    'consent_status', v_row.consent_status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_notification_consent(uuid, uuid, text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_notification_consent(uuid, uuid, text, text, text, text, text) TO authenticated;

-- ------------------------------------------------------------------------------
-- 6. Trusted RPC: enqueue_notification_outbox
--    Dedupe by (org, store, dedupe_key). Respects opt-out (marks opted_out).
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enqueue_notification_outbox(
  p_organization_id uuid,
  p_store_id uuid,
  p_channel text,
  p_recipient_address text,
  p_payload jsonb,
  p_dedupe_key text,
  p_idempotency_key uuid,
  p_template_id uuid DEFAULT NULL,
  p_provider text DEFAULT 'sandbox',
  p_max_attempts integer DEFAULT 3
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_channel text := lower(trim(coalesce(p_channel, '')));
  v_recipient text := lower(trim(coalesce(p_recipient_address, '')));
  v_dedupe text := trim(coalesce(p_dedupe_key, ''));
  v_provider text := lower(trim(coalesce(p_provider, 'sandbox')));
  v_max_attempts integer := coalesce(p_max_attempts, 3);
  v_existing public.notification_outbox%ROWTYPE;
  v_row public.notification_outbox%ROWTYPE;
  v_opted_out boolean := false;
  v_status text := 'pending';
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.can_manage_notification_scope(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Actor does not have permission to enqueue notifications for this scope' USING ERRCODE = '42501';
  END IF;
  IF v_channel NOT IN ('sms', 'email', 'whatsapp', 'push') THEN
    RAISE EXCEPTION 'Invalid notification channel' USING ERRCODE = '22023';
  END IF;
  IF v_recipient = '' THEN
    RAISE EXCEPTION 'Recipient address is required' USING ERRCODE = '22023';
  END IF;
  IF v_dedupe = '' THEN
    RAISE EXCEPTION 'Dedupe key is required' USING ERRCODE = '22023';
  END IF;
  IF p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'Idempotency key is required' USING ERRCODE = '22023';
  END IF;
  IF v_provider <> 'sandbox' THEN
    RAISE EXCEPTION 'Only sandbox notification provider is allowed in Phase 0' USING ERRCODE = '22023';
  END IF;
  IF v_max_attempts <= 0 THEN
    RAISE EXCEPTION 'max_attempts must be positive' USING ERRCODE = '22023';
  END IF;

  IF p_template_id IS NOT NULL THEN
    PERFORM 1
    FROM public.notification_templates t
    WHERE t.id = p_template_id
      AND t.organization_id = p_organization_id
      AND (t.store_id IS NULL OR t.store_id = p_store_id)
      AND t.is_active = true;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Template not found or inactive for this scope' USING ERRCODE = '22023';
    END IF;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.notification_consents c
    WHERE c.organization_id = p_organization_id
      AND c.store_id = p_store_id
      AND c.channel = v_channel
      AND c.recipient_address = v_recipient
      AND c.consent_status = 'opted_out'
  ) INTO v_opted_out;

  IF v_opted_out THEN
    v_status := 'opted_out';
  ELSE
    -- Check if recipient has explicitly opted in
    SELECT EXISTS (
      SELECT 1 FROM public.notification_consents c
      WHERE c.organization_id = p_organization_id
        AND c.store_id = p_store_id
        AND c.channel = v_channel
        AND c.recipient_address = v_recipient
        AND c.consent_status = 'opted_in'
    ) INTO v_opted_out; -- reuse variable
    IF NOT v_opted_out THEN
      v_status := 'suppressed_no_consent';
    END IF;
  END IF;

  SELECT * INTO v_existing
  FROM public.notification_outbox
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND dedupe_key = v_dedupe
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'outbox_id', v_existing.id,
      'status', v_existing.status,
      'deduped', true,
      'provider', v_existing.provider
    );
  END IF;

  INSERT INTO public.notification_outbox (
    organization_id, store_id, template_id, channel, recipient_address, payload,
    status, provider, dedupe_key, idempotency_key, attempt_count, max_attempts,
    next_retry_at, last_error, created_by, updated_by
  ) VALUES (
    p_organization_id, p_store_id, p_template_id, v_channel, v_recipient, coalesce(p_payload, '{}'::jsonb),
    v_status, 'sandbox', v_dedupe, p_idempotency_key, 0, v_max_attempts,
    CASE WHEN v_status = 'pending' THEN now() ELSE NULL END,
    CASE WHEN v_status = 'opted_out' THEN 'Recipient opted out' ELSE NULL END,
    v_actor, v_actor
  )
  RETURNING * INTO v_row;

  PERFORM public.record_audit_event(
    p_organization_id, p_store_id, v_actor,
    'notification_outbox', v_row.id, 'enqueue',
    NULL,
    jsonb_build_object(
      'channel', v_row.channel,
      'recipient_address', v_row.recipient_address,
      'status', v_row.status,
      'provider', v_row.provider,
      'dedupe_key', v_row.dedupe_key
    ),
    CASE WHEN v_row.status = 'opted_out' THEN 'Notification blocked by opt-out' ELSE 'Notification enqueued (sandbox)' END
  );

  RETURN jsonb_build_object(
    'outbox_id', v_row.id,
    'status', v_row.status,
    'deduped', false,
    'provider', v_row.provider
  );
END;
$$;

REVOKE ALL ON FUNCTION public.enqueue_notification_outbox(uuid, uuid, text, text, jsonb, text, uuid, uuid, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enqueue_notification_outbox(uuid, uuid, text, text, jsonb, text, uuid, uuid, text, integer) TO authenticated;

-- ------------------------------------------------------------------------------
-- 7. Trusted RPC: mark_notification_sent (sandbox adapter result)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.mark_notification_sent(
  p_organization_id uuid,
  p_store_id uuid,
  p_outbox_id uuid,
  p_provider_message_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_row public.notification_outbox%ROWTYPE;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.can_manage_notification_scope(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Actor does not have permission to manage notifications for this scope' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row
  FROM public.notification_outbox
  WHERE id = p_outbox_id
    AND organization_id = p_organization_id
    AND store_id = p_store_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Notification outbox record not found' USING ERRCODE = '22023';
  END IF;

  IF v_row.status IN ('sent', 'cancelled', 'opted_out') THEN
    RETURN jsonb_build_object(
      'outbox_id', v_row.id,
      'status', v_row.status,
      'changed', false
    );
  END IF;

  UPDATE public.notification_outbox
  SET
    status = 'sent',
    attempt_count = v_row.attempt_count + 1,
    last_attempt_at = now(),
    sent_at = now(),
    next_retry_at = NULL,
    last_error = NULL,
    updated_by = v_actor,
    payload = CASE
      WHEN p_provider_message_id IS NULL OR btrim(p_provider_message_id) = '' THEN payload
      ELSE payload || jsonb_build_object('sandbox_provider_message_id', btrim(p_provider_message_id))
    END
  WHERE id = v_row.id
  RETURNING * INTO v_row;

  PERFORM public.record_audit_event(
    p_organization_id, p_store_id, v_actor,
    'notification_outbox', v_row.id, 'mark_sent',
    NULL,
    jsonb_build_object('status', v_row.status, 'attempt_count', v_row.attempt_count, 'provider', v_row.provider),
    'Notification marked sent (sandbox)'
  );

  RETURN jsonb_build_object(
    'outbox_id', v_row.id,
    'status', v_row.status,
    'changed', true,
    'attempt_count', v_row.attempt_count
  );
END;
$$;

REVOKE ALL ON FUNCTION public.mark_notification_sent(uuid, uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_notification_sent(uuid, uuid, uuid, text) TO authenticated;

-- ------------------------------------------------------------------------------
-- 8. Trusted RPC: mark_notification_failed (sandbox adapter result, retry/dedupe)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.mark_notification_failed(
  p_organization_id uuid,
  p_store_id uuid,
  p_outbox_id uuid,
  p_error text DEFAULT NULL,
  p_retry boolean DEFAULT true,
  p_retry_delay_seconds integer DEFAULT 60
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_row public.notification_outbox%ROWTYPE;
  v_new_attempt_count integer;
  v_new_status text;
  v_next_retry_at timestamptz;
  v_delay integer := GREATEST(0, coalesce(p_retry_delay_seconds, 60));
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.can_manage_notification_scope(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Actor does not have permission to manage notifications for this scope' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row
  FROM public.notification_outbox
  WHERE id = p_outbox_id
    AND organization_id = p_organization_id
    AND store_id = p_store_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Notification outbox record not found' USING ERRCODE = '22023';
  END IF;

  IF v_row.status IN ('sent', 'cancelled', 'opted_out') THEN
    RETURN jsonb_build_object(
      'outbox_id', v_row.id,
      'status', v_row.status,
      'changed', false
    );
  END IF;

  v_new_attempt_count := v_row.attempt_count + 1;
  IF coalesce(p_retry, true) AND v_new_attempt_count < v_row.max_attempts THEN
    v_new_status := 'pending';
    v_next_retry_at := now() + make_interval(secs => v_delay);
  ELSE
    v_new_status := 'failed';
    v_next_retry_at := NULL;
  END IF;

  UPDATE public.notification_outbox
  SET
    status = v_new_status,
    attempt_count = v_new_attempt_count,
    last_attempt_at = now(),
    next_retry_at = v_next_retry_at,
    last_error = nullif(trim(coalesce(p_error, '')), ''),
    updated_by = v_actor
  WHERE id = v_row.id
  RETURNING * INTO v_row;

  PERFORM public.record_audit_event(
    p_organization_id, p_store_id, v_actor,
    'notification_outbox', v_row.id,
    CASE WHEN v_new_status = 'pending' THEN 'mark_retry' ELSE 'mark_failed' END,
    NULL,
    jsonb_build_object(
      'status', v_row.status,
      'attempt_count', v_row.attempt_count,
      'max_attempts', v_row.max_attempts,
      'next_retry_at', v_row.next_retry_at,
      'error', v_row.last_error
    ),
    CASE WHEN v_new_status = 'pending' THEN 'Notification scheduled for retry (sandbox)' ELSE 'Notification marked failed (sandbox)' END
  );

  RETURN jsonb_build_object(
    'outbox_id', v_row.id,
    'status', v_row.status,
    'changed', true,
    'attempt_count', v_row.attempt_count,
    'next_retry_at', v_row.next_retry_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.mark_notification_failed(uuid, uuid, uuid, text, boolean, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_notification_failed(uuid, uuid, uuid, text, boolean, integer) TO authenticated;

-- ------------------------------------------------------------------------------
-- 9. Trusted RPC: cancel_notification_outbox
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cancel_notification_outbox(
  p_organization_id uuid,
  p_store_id uuid,
  p_outbox_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_row public.notification_outbox%ROWTYPE;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.can_manage_notification_scope(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Actor does not have permission to manage notifications for this scope' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row
  FROM public.notification_outbox
  WHERE id = p_outbox_id
    AND organization_id = p_organization_id
    AND store_id = p_store_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Notification outbox record not found' USING ERRCODE = '22023';
  END IF;

  IF v_row.status IN ('sent', 'cancelled', 'opted_out') THEN
    RETURN jsonb_build_object('outbox_id', v_row.id, 'status', v_row.status, 'changed', false);
  END IF;

  UPDATE public.notification_outbox
  SET
    status = 'cancelled',
    next_retry_at = NULL,
    last_error = coalesce(nullif(trim(p_reason), ''), last_error),
    updated_by = v_actor
  WHERE id = v_row.id
  RETURNING * INTO v_row;

  PERFORM public.record_audit_event(
    p_organization_id, p_store_id, v_actor,
    'notification_outbox', v_row.id, 'cancel',
    NULL,
    jsonb_build_object('status', v_row.status, 'reason', p_reason),
    coalesce(nullif(trim(p_reason), ''), 'Notification cancelled')
  );

  RETURN jsonb_build_object('outbox_id', v_row.id, 'status', v_row.status, 'changed', true);
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_notification_outbox(uuid, uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_notification_outbox(uuid, uuid, uuid, text) TO authenticated;

-- Duplicate enqueue_notification_outbox function removed (original at line 305)
-- COMMIT; was incorrectly placed here

-- ------------------------------------------------------------------------------
-- 7. Trusted RPC: mark_notification_sent (sandbox adapter outcome)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.mark_notification_sent(
  p_organization_id uuid,
  p_store_id uuid,
  p_outbox_id uuid,
  p_provider_message_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_row public.notification_outbox%ROWTYPE;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.can_manage_notification_scope(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Actor does not have permission to manage notifications for this scope' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row
  FROM public.notification_outbox
  WHERE id = p_outbox_id
    AND organization_id = p_organization_id
    AND store_id = p_store_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Notification outbox record not found' USING ERRCODE = '22023';
  END IF;

  IF v_row.status = 'sent' THEN
    RETURN jsonb_build_object('outbox_id', v_row.id, 'status', v_row.status, 'changed', false);
  END IF;
  IF v_row.status IN ('cancelled', 'opted_out') THEN
    RAISE EXCEPTION 'Cannot mark % notification as sent', v_row.status USING ERRCODE = '22023';
  END IF;

  UPDATE public.notification_outbox
  SET
    status = 'sent',
    attempt_count = v_row.attempt_count + 1,
    last_attempt_at = now(),
    sent_at = now(),
    next_retry_at = NULL,
    last_error = NULL,
    updated_by = v_actor,
    payload = CASE
      WHEN nullif(trim(p_provider_message_id), '') IS NULL THEN v_row.payload
      ELSE v_row.payload || jsonb_build_object('provider_message_id', trim(p_provider_message_id))
    END
  WHERE id = v_row.id
  RETURNING * INTO v_row;

  PERFORM public.record_audit_event(
    p_organization_id, p_store_id, v_actor,
    'notification_outbox', v_row.id, 'mark_sent',
    NULL,
    jsonb_build_object('status', v_row.status, 'provider', v_row.provider, 'attempt_count', v_row.attempt_count),
    'Notification marked sent (sandbox)'
  );

  RETURN jsonb_build_object('outbox_id', v_row.id, 'status', v_row.status, 'changed', true);
END;
$$;

REVOKE ALL ON FUNCTION public.mark_notification_sent(uuid, uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_notification_sent(uuid, uuid, uuid, text) TO authenticated;

-- Duplicate mark_notification_failed function removed (original at line 522)

COMMIT;
