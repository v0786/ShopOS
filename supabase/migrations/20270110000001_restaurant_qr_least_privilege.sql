-- ==============================================================================
-- P09 RQR — Least-privilege public authorization (additive).
--
-- Removes broad anonymous table grants and policies introduced for customer QR
-- ordering. Anonymous callers can no longer enumerate tenant tables, products,
-- QR tokens, organizations, stores, dining sessions, or guest sessions directly.
-- Public access is exclusively through token/session-bound SECURITY DEFINER
-- RPCs that project only the fields required by the customer ordering flow.
--
-- Preserves the Q02 authorization invariant: anon has zero tenant table grants.
-- ==============================================================================

-- 1. Drop the broad anonymous policies.
DROP POLICY IF EXISTS qr_tokens_public_read ON public.qr_tokens;
DROP POLICY IF EXISTS qr_public_tables_read ON public.restaurant_tables;
DROP POLICY IF EXISTS qr_public_stores_read ON public.stores;
DROP POLICY IF EXISTS qr_public_orgs_read ON public.organizations;
DROP POLICY IF EXISTS qr_public_sessions_read ON public.dining_sessions;
DROP POLICY IF EXISTS qr_public_guest_insert ON public.guest_sessions;
DROP POLICY IF EXISTS qr_public_guest_read ON public.guest_sessions;
DROP POLICY IF EXISTS public_products_menu_read ON public.products;
DROP POLICY IF EXISTS public_menu_categories_read ON public.menu_categories;
DROP POLICY IF EXISTS public_modifier_groups_menu_read ON public.modifier_groups;

-- 2. Revoke direct anonymous table privileges.
REVOKE ALL ON
  public.qr_tokens,
  public.restaurant_tables,
  public.stores,
  public.organizations,
  public.dining_sessions,
  public.guest_sessions,
  public.products,
  public.menu_categories,
  public.modifier_groups
FROM anon;

-- Keep staff reads within assigned branches. Guest credentials are issued and
-- refreshed exclusively through the session RPC, including for signed-in users.
ALTER POLICY restaurant_floors_read ON public.restaurant_floors
  USING (public.has_store_access(organization_id, store_id));
ALTER POLICY restaurant_tables_read ON public.restaurant_tables
  USING (public.has_store_access(organization_id, store_id));
ALTER POLICY qr_tokens_read ON public.qr_tokens
  USING (public.has_store_access(organization_id, store_id));
ALTER POLICY dining_sessions_read ON public.dining_sessions
  USING (public.has_store_access(organization_id, store_id));
ALTER POLICY dining_sessions_insert ON public.dining_sessions
  WITH CHECK (public.has_store_access(organization_id, store_id) AND opened_by = auth.uid());
ALTER POLICY dining_sessions_update ON public.dining_sessions
  USING (public.has_store_access(organization_id, store_id))
  WITH CHECK (public.has_store_access(organization_id, store_id));
DROP POLICY IF EXISTS qr_guest_insert ON public.guest_sessions;
REVOKE SELECT, INSERT ON public.guest_sessions FROM authenticated;
-- The existing update_guest_sessions_updated_at trigger needs this column
-- when a guest resumes a session and refreshes last_seen_at.
ALTER TABLE public.guest_sessions
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- 3. qr_token_lookup exposed internal store/organization identifiers and had no
--    production callers; remove all execute privileges.
REVOKE ALL ON FUNCTION public.qr_token_lookup(text) FROM PUBLIC, anon, authenticated;

CREATE INDEX qr_tokens_rotation_idx ON public.qr_tokens (organization_id, rotated_from)
  WHERE rotated_from IS NOT NULL;

-- Internal check shared by all three public RPCs. Never expose tenant IDs
-- or accept the caller's claim about workspace access. Older subscriptions
-- without an explicit QR feature use the existing sales entitlement.
CREATE FUNCTION public.qr_table_enabled(p_org uuid, p_store uuid, p_table uuid, p_token_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.qr_tokens qt
    JOIN public.restaurant_tables rt
      ON rt.organization_id = qt.organization_id AND rt.store_id = qt.store_id
     AND rt.id = qt.restaurant_table_id AND rt.is_active
     AND (rt.qr_token_id IS NULL OR rt.qr_token_id = qt.id)
    JOIN public.stores st
      ON st.organization_id = qt.organization_id AND st.id = qt.store_id AND st.is_active
    JOIN public.organization_subscriptions sub ON sub.organization_id = qt.organization_id
    JOIN public.subscription_plan_versions pv
      ON pv.plan_id = sub.plan_id AND pv.version = sub.plan_version
    LEFT JOIN public.platform_workspace_controls wc ON wc.organization_id = qt.organization_id
    WHERE qt.id = p_token_id AND qt.organization_id = p_org
      AND qt.store_id = p_store AND qt.restaurant_table_id = p_table
      AND qt.is_active AND qt.disabled_at IS NULL
      AND (qt.expires_at IS NULL OR qt.expires_at > now())
      AND NOT EXISTS (
        SELECT 1 FROM public.qr_tokens replacement
        WHERE replacement.organization_id = qt.organization_id AND replacement.rotated_from = qt.id
      )
      AND public.workspace_enabled(qt.organization_id)
      AND public.subscription_effective_status(sub) IN ('active', 'trialing')
      AND NOT (coalesce(wc.disabled_features, '{}'::text[]) && ARRAY['sales','restaurant.qr_ordering'])
      AND CASE WHEN pv.feature_entitlements ? 'restaurant.qr_ordering'
        THEN 'restaurant.qr_ordering' = ANY(public.platform_plan_features(pv.feature_entitlements))
        ELSE 'sales' = ANY(public.platform_plan_features(pv.feature_entitlements))
      END
  );
$$;
REVOKE ALL ON FUNCTION public.qr_table_enabled(uuid,uuid,uuid,uuid) FROM PUBLIC, anon, authenticated;

-- 4. Token-bound QR validation — exact-token projection only.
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
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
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
   AND rt.is_active = true
  JOIN public.stores s
    ON s.organization_id = qt.organization_id AND s.id = qt.store_id
   AND s.is_active = true
  JOIN public.organizations o
    ON o.id = qt.organization_id
  LEFT JOIN LATERAL (
    SELECT ds.status, ds.session_code
    FROM public.dining_sessions ds
    WHERE ds.organization_id = qt.organization_id
      AND ds.store_id = qt.store_id AND ds.restaurant_table_id = rt.id
      AND ds.qr_token_id = qt.id
      AND ds.status = 'open' AND ds.closed_at IS NULL
      AND (ds.expires_at IS NULL OR ds.expires_at > now())
    ORDER BY ds.opened_at DESC, ds.id
    LIMIT 1
  ) ds ON true
  WHERE qt.token = p_token
    AND public.qr_table_enabled(qt.organization_id, qt.store_id, rt.id, qt.id);

  -- Never expose whether an arbitrary candidate token exists; only return
  -- context for the exact, active token that matched above.
END;
$$;
REVOKE ALL ON FUNCTION public.validate_qr_token(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.validate_qr_token(text) TO anon, authenticated;

-- 5. Session-bound guest join — inserts only through the trusted RPC.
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
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_session public.dining_sessions%ROWTYPE;
  v_table_number text;
  v_guest_token text;
BEGIN
  SELECT ds.* INTO v_session
  FROM public.dining_sessions ds
  WHERE ds.session_code = trim(p_session_code)
    AND ds.status = 'open' AND ds.closed_at IS NULL
    AND (ds.expires_at IS NULL OR ds.expires_at > now())
    AND public.qr_table_enabled(ds.organization_id, ds.store_id, ds.restaurant_table_id, ds.qr_token_id)
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, NULL::text, NULL::text, NULL::text, 'Session unavailable'::text;
    RETURN;
  END IF;

  SELECT rt.table_number INTO v_table_number
  FROM public.restaurant_tables rt
  WHERE rt.organization_id = v_session.organization_id AND rt.store_id = v_session.store_id
    AND rt.id = v_session.restaurant_table_id;

  IF p_guest_token IS NOT NULL THEN
    -- A supplied credential may only resume its own active guest. Never use it
    -- to create a new guest or reveal where an unknown credential belongs.
    UPDATE public.guest_sessions gs SET last_seen_at = now()
    WHERE gs.guest_token = trim(p_guest_token)
      AND gs.organization_id = v_session.organization_id AND gs.store_id = v_session.store_id
      AND gs.dining_session_id = v_session.id AND gs.status = 'active'
      AND (gs.expires_at IS NULL OR gs.expires_at > now())
    RETURNING gs.guest_token INTO v_guest_token;

    IF NOT FOUND THEN
      RETURN QUERY SELECT false, NULL::text, NULL::text, NULL::text, 'Guest unavailable'::text;
      RETURN;
    END IF;
  ELSE
    IF v_session.max_guests IS NOT NULL AND v_session.max_guests <= (
      SELECT count(*) FROM public.guest_sessions gs
      WHERE gs.dining_session_id = v_session.id AND gs.status = 'active'
        AND (gs.expires_at IS NULL OR gs.expires_at > now())
    ) THEN
      RETURN QUERY SELECT false, NULL::text, NULL::text, NULL::text, 'Session full'::text;
      RETURN;
    END IF;
    v_guest_token := gen_random_uuid()::text;
    INSERT INTO public.guest_sessions (
      organization_id, store_id, dining_session_id, guest_token, display_name,
      table_number, status, last_seen_at, expires_at
    ) VALUES (
      v_session.organization_id, v_session.store_id, v_session.id, v_guest_token,
      coalesce(nullif(trim(p_display_name), ''), 'Guest'), v_table_number,
      'active', now(), v_session.expires_at
    );
  END IF;

  RETURN QUERY SELECT true, v_guest_token, v_table_number, v_session.session_code, NULL::text;
END;
$$;
REVOKE ALL ON FUNCTION public.join_dining_session(text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.join_dining_session(text,text,text) TO anon, authenticated;

-- 6. Session-bound public menu — server-derived prices and modifier groups.
CREATE OR REPLACE FUNCTION public.get_public_menu(p_session_code text)
RETURNS TABLE (
  product_id text,
  name text,
  description text,
  category text,
  price_paise numeric,
  available boolean,
  prep_time_minutes integer,
  modifier_groups jsonb
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  RETURN QUERY
  SELECT
    p.id::text,
    p.name,
    coalesce(p.description, ''),
    mc.name,
    round(p.default_selling_price * 100) AS price_paise,
    p.available,
    p.prep_time_minutes,
    coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', mg.id,
          'name', mg.name,
          'required', mg.required,
          'minSelection', mg.min_selection,
          'maxSelection', mg.max_selection,
          'options', mg.options
        )
        ORDER BY mg.name
      ) FILTER (WHERE mg.id IS NOT NULL)
      FROM public.modifier_groups mg
      WHERE mg.organization_id = p.organization_id
        AND mg.menu_item_id = p.id
    ), '[]'::jsonb) AS modifier_groups
  FROM public.dining_sessions ds
  JOIN public.products p
    ON p.organization_id = ds.organization_id
   AND p.store_id = ds.store_id
   AND p.is_active = true
   AND p.available = true
  LEFT JOIN public.menu_categories mc
    ON mc.organization_id = p.organization_id
   AND mc.id = p.menu_category_id AND mc.is_active
   AND (mc.store_id IS NULL OR mc.store_id = p.store_id)
  WHERE ds.session_code = trim(p_session_code)
    AND public.qr_table_enabled(ds.organization_id, ds.store_id, ds.restaurant_table_id, ds.qr_token_id)
    AND ds.status = 'open' AND ds.closed_at IS NULL
    AND (ds.expires_at IS NULL OR ds.expires_at > now());
END;
$$;
REVOKE ALL ON FUNCTION public.get_public_menu(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_menu(text) TO anon, authenticated;
