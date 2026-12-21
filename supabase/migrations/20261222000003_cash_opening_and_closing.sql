-- Phase 2 Shared Business Engine: cash opening and closing.
-- Cash sessions track per-store cash drawer opening/closing with counts and reconciliation.

CREATE TABLE IF NOT EXISTS public.cash_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  opening_cash numeric(14,2) NOT NULL CHECK (opening_cash >= 0),
  closing_cash numeric(14,2),
  expected_cash numeric(14,2),
  variance numeric(14,2),
  opened_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  notes text NOT NULL DEFAULT '',
  UNIQUE (organization_id, store_id, id),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX cash_sessions_store_status_idx ON public.cash_sessions(organization_id, store_id, status);
CREATE INDEX cash_sessions_user_idx ON public.cash_sessions(organization_id, user_id);

ALTER TABLE public.cash_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY cash_sessions_branch_read ON public.cash_sessions
  FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) AND public.has_store_access(organization_id, store_id));

REVOKE ALL ON TABLE public.cash_sessions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.cash_sessions TO authenticated;

-- Open a cash session: only one open session per store at a time.
CREATE OR REPLACE FUNCTION public.open_cash_session(
  p_organization_id uuid,
  p_store_id uuid,
  p_opening_cash numeric,
  p_notes text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session_id uuid;
  v_existing record;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.has_store_access(p_organization_id, p_store_id)
     OR NOT EXISTS(SELECT 1 FROM public.stores WHERE organization_id=p_organization_id AND id=p_store_id AND is_active=true) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF p_opening_cash IS NULL OR p_opening_cash < 0 THEN
    RAISE EXCEPTION 'Opening cash must be non-negative' USING ERRCODE = '22023';
  END IF;

  -- Prevent opening a second session while one is already open for this store.
  SELECT id INTO v_existing
  FROM public.cash_sessions
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND status = 'open'
  FOR UPDATE;
  IF FOUND THEN
    RAISE EXCEPTION 'A cash session is already open for this store' USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.cash_sessions (
    organization_id, store_id, user_id, status, opening_cash, notes, opened_at
  ) VALUES (
    p_organization_id, p_store_id, auth.uid(), 'open', p_opening_cash,
    coalesce(trim(p_notes), ''), now()
  ) RETURNING id INTO v_session_id;

  RETURN jsonb_build_object(
    'session_id', v_session_id,
    'status', 'open',
    'opening_cash', p_opening_cash,
    'opened_at', now()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.open_cash_session(uuid,uuid,numeric,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.open_cash_session(uuid,uuid,numeric,text) TO authenticated;

-- Close a cash session: records closing cash, computes variance against expected.
CREATE OR REPLACE FUNCTION public.close_cash_session(
  p_organization_id uuid,
  p_store_id uuid,
  p_session_id uuid,
  p_closing_cash numeric,
  p_expected_cash numeric,
  p_notes text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.cash_sessions%ROWTYPE;
  v_variance numeric(14,2);
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF p_closing_cash IS NULL OR p_closing_cash < 0 THEN
    RAISE EXCEPTION 'Closing cash must be non-negative' USING ERRCODE = '22023';
  END IF;
  IF p_expected_cash IS NULL OR p_expected_cash < 0 THEN
    RAISE EXCEPTION 'Expected cash must be non-negative' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_session
  FROM public.cash_sessions
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND id = p_session_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cash session not found in this store' USING ERRCODE = '22023';
  END IF;
  IF v_session.status <> 'open' THEN
    RAISE EXCEPTION 'Cash session is not open' USING ERRCODE = '23514';
  END IF;
  IF v_session.user_id <> auth.uid() AND NOT public.has_org_role(p_organization_id, ARRAY['owner','admin']) THEN
    RAISE EXCEPTION 'Only the session opener or an owner/admin can close this cash session' USING ERRCODE = '42501';
  END IF;

  v_variance := round(p_closing_cash - p_expected_cash, 2);

  UPDATE public.cash_sessions
  SET status = 'closed',
      closing_cash = p_closing_cash,
      expected_cash = p_expected_cash,
      variance = v_variance,
      closed_at = now(),
      notes = coalesce(trim(p_notes), v_session.notes)
  WHERE id = p_session_id;

  RETURN jsonb_build_object(
    'session_id', p_session_id,
    'status', 'closed',
    'opening_cash', v_session.opening_cash,
    'closing_cash', p_closing_cash,
    'expected_cash', p_expected_cash,
    'variance', v_variance,
    'closed_at', now()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.close_cash_session(uuid,uuid,uuid,numeric,numeric,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.close_cash_session(uuid,uuid,uuid,numeric,numeric,text) TO authenticated;

COMMENT ON TABLE public.cash_sessions IS
  'Cash sessions track per-store cash drawer opening and closing with opening/closing counts and variance.';
NOTIFY pgrst,'reload schema';
