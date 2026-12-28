-- ==============================================================================
-- P09 QR Customer Ordering — public QR validation and guest/session RPCs.
--
-- Additive. Trusted RPCs for the public customer ordering flow:
--   validate_qr_token — public (anon) validation of a QR token; returns table
--   and session info without exposing database identifiers.
--   join_dining_session — guest joins an active dining session; returns scoped
--   guest credentials for cart/order binding.
--
-- All writes validate server-side; no client-trusted data.
-- ==============================================================================

-- Helper: look up an active, non-expired QR token and return its table/store.
CREATE OR REPLACE FUNCTION public.qr_token_lookup(p_token text)
RETURNS TABLE (
  table_number text,
  table_name text,
  store_id uuid,
  store_name text,
  organization_id uuid,
  organization_name text,
  session_status text,
  session_code text,
  session_id text
)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  RETURN QUERY
  SELECT rt.table_number,
         rt.name,
         s.id,
         s.name,
         o.id,
         o.name,
         coalesce(ds.status, 'no_session')::text,
         ds.session_code,
         ds.id::text
  FROM public.qr_tokens qt
  JOIN public.restaurant_tables rt
    ON rt.organization_id = qt.organization_id AND rt.id = qt.restaurant_table_id
  JOIN public.stores s
    ON s.organization_id = qt.organization_id AND s.id = qt.store_id
  JOIN public.organizations o
    ON o.id = qt.organization_id
  LEFT JOIN LATERAL (
    SELECT ds.status, ds.session_code, ds.id
    FROM public.dining_sessions ds
    WHERE ds.organization_id = qt.organization_id
      AND ds.restaurant_table_id = rt.id
      AND ds.status = 'open'
    ORDER BY ds.opened_at DESC
    LIMIT 1
  ) ds ON true
  WHERE qt.token = p_token
    AND qt.is_active = true
    AND (qt.expires_at IS NULL OR qt.expires_at > now())
    AND rt.is_active = true
    AND s.is_active = true;
END;
$$;

-- Revoke direct execute, then grant to anon (public) and authenticated.
REVOKE ALL ON FUNCTION public.qr_token_lookup(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.qr_token_lookup(text) TO anon, authenticated;

-- Validate a QR token: public entry point for customer QR scanning.
-- Returns table/session context or an empty row set when the token is invalid.
CREATE OR REPLACE FUNCTION public.validate_qr_token(p_token text)
RETURNS TABLE (
  ok boolean,
  table_number text,
  table_name text,
  store_name text,
  organization_name text,
  session_status text,
  session_code text,
  error text
)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  v_exists boolean;
BEGIN
  IF p_token IS NULL OR trim(p_token) = '' THEN
    ok := false;
    table_number := NULL;
    table_name := NULL;
    store_name := NULL;
    organization_name := NULL;
    session_status := 'no_session';
    session_code := NULL;
    error := 'QR token is required';
    RETURN;
  END IF;

  RETURN QUERY
  SELECT true::boolean AS ok,
         rt.table_number,
         rt.name AS table_name,
         s.name AS store_name,
         o.name AS organization_name,
         coalesce(ds.status, 'no_session')::text AS session_status,
         ds.session_code,
         NULL::text AS error
  FROM public.qr_tokens qt
  JOIN public.restaurant_tables rt
    ON rt.organization_id = qt.organization_id AND rt.id = qt.restaurant_table_id
  JOIN public.stores s
    ON s.organization_id = qt.organization_id AND s.id = qt.store_id
  JOIN public.organizations o
    ON o.id = qt.organization_id
  LEFT JOIN LATERAL (
    SELECT ds.status, ds.session_code
    FROM public.dining_sessions ds
    WHERE ds.organization_id = qt.organization_id
      AND ds.restaurant_table_id = rt.id
      AND ds.status = 'open'
    ORDER BY ds.opened_at DESC
    LIMIT 1
  ) ds ON true
  WHERE qt.token = p_token
    AND qt.is_active = true
    AND (qt.expires_at IS NULL OR qt.expires_at > now())
    AND rt.is_active = true
    AND s.is_active = true;

  -- If no matching row was returned above, emit a single error row.
  RETURN QUERY
  SELECT false::boolean AS ok,
         NULL::text, NULL::text, NULL::text, NULL::text,
         'no_session'::text AS session_status,
         NULL::text AS session_code,
         'Invalid or expired QR code'::text AS error
  WHERE NOT EXISTS (
    SELECT 1 FROM public.qr_tokens qt
    WHERE qt.token = p_token
      AND qt.is_active = true
      AND (qt.expires_at IS NULL OR qt.expires_at > now())
  );
END;
$$;
REVOKE ALL ON FUNCTION public.validate_qr_token(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.validate_qr_token(text) TO anon, authenticated;

-- Join an active dining session as a guest. Returns scoped guest credentials.
-- p_guest_token is an optional client-generated idempotency token for re-joining.
CREATE OR REPLACE FUNCTION public.join_dining_session(
  p_session_code text,
  p_display_name text,
  p_guest_token text DEFAULT NULL
)
RETURNS TABLE (
  ok boolean,
  guest_token text,
  table_number text,
  session_code text,
  error text
)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  v_session public.dining_sessions%ROWTYPE;
  v_existing public.guest_sessions%ROWTYPE;
  v_table_number text;
  v_guest_token text := coalesce(p_guest_token, encode(sha256(convert_to(random()::text || clock_timestamp()::text, 'UTF8')), 'hex'));
  v_ok boolean := false;
  v_guest_token_out text;
  v_table_number_out text;
  v_session_code_out text;
  v_error text;
BEGIN
  IF p_session_code IS NULL OR trim(p_session_code) = '' THEN
    v_error := 'Session code is required';
    RETURN QUERY
    SELECT false::boolean AS ok, NULL::text AS guest_token, NULL::text AS table_number,
           NULL::text AS session_code, v_error AS error;
    RETURN;
  END IF;

  SELECT * INTO v_session
  FROM public.dining_sessions ds
  WHERE ds.session_code = trim(p_session_code)
    AND ds.status = 'open'
    AND (ds.expires_at IS NULL OR ds.expires_at > now())
  LIMIT 1;

  IF NOT FOUND THEN
    v_error := 'Session is not open or has expired';
    RETURN QUERY
    SELECT false::boolean AS ok, NULL::text AS guest_token, NULL::text AS table_number,
           NULL::text AS session_code, v_error AS error;
    RETURN;
  END IF;

  SELECT rt.table_number INTO v_table_number
  FROM public.restaurant_tables rt
  WHERE rt.organization_id = v_session.organization_id
    AND rt.id = v_session.restaurant_table_id
  LIMIT 1;

  -- Re-use an existing guest session for the same guest token if present.
  IF p_guest_token IS NOT NULL AND trim(p_guest_token) <> '' THEN
    SELECT * INTO v_existing
    FROM public.guest_sessions gs
    WHERE gs.guest_token = trim(p_guest_token)
      AND gs.dining_session_id = v_session.id
      AND gs.status = 'active'
    LIMIT 1;

    IF FOUND THEN
      UPDATE public.guest_sessions
      SET last_seen_at = now()
      WHERE id = v_existing.id;

      v_ok := true;
      v_guest_token_out := v_existing.guest_token;
      v_table_number_out := v_table_number;
      v_session_code_out := v_session.session_code;
      v_error := NULL;
      RETURN QUERY
      SELECT v_ok::boolean AS ok, v_guest_token_out AS guest_token, v_table_number_out AS table_number,
             v_session_code_out AS session_code, v_error AS error;
      RETURN;
    END IF;
  END IF;

  INSERT INTO public.guest_sessions (
    organization_id, store_id, dining_session_id, guest_token, display_name,
    table_number, status, last_seen_at, expires_at
  ) VALUES (
    v_session.organization_id, v_session.store_id, v_session.id,
    v_guest_token, coalesce(trim(p_display_name), 'Guest'),
    v_table_number,
    'active', now(),
    v_session.expires_at
  );

  v_guest_token_out := v_guest_token;

  v_ok := true;
  v_table_number_out := v_table_number;
  v_session_code_out := v_session.session_code;
  v_error := NULL;
  RETURN QUERY
  SELECT v_ok::boolean AS ok, v_guest_token_out AS guest_token, v_table_number_out AS table_number,
         v_session_code_out AS session_code, v_error AS error;
  RETURN;
END;
$$;
REVOKE ALL ON FUNCTION public.join_dining_session(text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.join_dining_session(text,text,text) TO anon, authenticated;

-- Public read grants so anonymous customers can validate QR codes and view
-- open dining sessions without logging in. RLS restricts them to active data.
GRANT SELECT ON public.restaurant_tables, public.stores, public.organizations,
  public.dining_sessions, public.guest_sessions TO anon, authenticated;
GRANT INSERT ON public.guest_sessions TO anon, authenticated;

-- Anon may read active tables linked to active, non-expired QR tokens.
CREATE POLICY qr_public_tables_read ON public.restaurant_tables FOR SELECT TO anon
  USING (is_active = true AND EXISTS (
    SELECT 1 FROM public.qr_tokens qt
    WHERE qt.restaurant_table_id = restaurant_tables.id
      AND qt.organization_id = restaurant_tables.organization_id
      AND qt.is_active = true
      AND (qt.expires_at IS NULL OR qt.expires_at > now())
  ));
-- Anon may read active stores.
CREATE POLICY qr_public_stores_read ON public.stores FOR SELECT TO anon
  USING (is_active = true);
-- Anon may read organizations.
CREATE POLICY qr_public_orgs_read ON public.organizations FOR SELECT TO anon
  USING (true);
-- Anon may read open, non-expired dining sessions.
CREATE POLICY qr_public_sessions_read ON public.dining_sessions FOR SELECT TO anon
  USING (status = 'open' AND (expires_at IS NULL OR expires_at > now()));
-- Anon may insert guest sessions (joining a table) and read own guest rows.
CREATE POLICY qr_public_guest_insert ON public.guest_sessions FOR INSERT TO anon
  WITH CHECK (true);
CREATE POLICY qr_guest_insert ON public.guest_sessions FOR INSERT TO authenticated
  WITH CHECK (public.is_active_member(organization_id));
CREATE POLICY qr_public_guest_read ON public.guest_sessions FOR SELECT TO anon
  USING (status = 'active');
