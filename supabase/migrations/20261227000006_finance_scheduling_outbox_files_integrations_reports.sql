-- ==============================================================================
-- Phase 0: E11 Finance/Cash + E12 Scheduling + E13 Notifications/Outbox
--          + E14 Reporting + E17 Files + E18 Integrations/Automation
-- Additive migration.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. E11 Finance — expenses (auditable voids) & cash sessions
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  category text NOT NULL CHECK (char_length(trim(category)) > 0),
  description text NOT NULL DEFAULT '',
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  payment_method text NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'upi', 'card', 'bank_transfer', 'other')),
  expense_date date NOT NULL DEFAULT current_date,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'voided')),
  void_reason text,
  voided_by uuid REFERENCES auth.users(id),
  voided_at timestamptz,
  idempotency_key uuid NOT NULL,
  recorded_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, idempotency_key),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.cash_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  opening_cash numeric(14,2) NOT NULL CHECK (opening_cash >= 0),
  expected_closing_cash numeric(14,2),
  actual_closing_cash numeric(14,2),
  variance numeric(14,2),
  notes text NOT NULL DEFAULT '',
  opened_by uuid NOT NULL REFERENCES auth.users(id),
  closed_by uuid REFERENCES auth.users(id),
  opened_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_one_open_cash_session
  ON public.cash_sessions (organization_id, store_id) WHERE status = 'open';

ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY expenses_read ON public.expenses FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());
CREATE POLICY cash_sessions_read ON public.cash_sessions FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());
REVOKE ALL ON TABLE public.expenses, public.cash_sessions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.expenses, public.cash_sessions TO authenticated;

CREATE OR REPLACE FUNCTION public.record_expense(
  p_organization_id uuid,
  p_store_id uuid,
  p_category text,
  p_amount numeric,
  p_payment_method text,
  p_expense_date date,
  p_description text,
  p_idempotency_key uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_id uuid;
BEGIN
  PERFORM public.require_workspace_access(p_organization_id,p_store_id,NULL);
  IF v_actor IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000'; END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Only owners or admins can record expenses' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR round(p_amount, 2) <> p_amount THEN
    RAISE EXCEPTION 'Amount must be a positive currency value' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.expenses (
    organization_id, store_id, category, description, amount, payment_method,
    expense_date, idempotency_key, recorded_by
  ) VALUES (
    p_organization_id, p_store_id, trim(p_category), trim(COALESCE(p_description, '')),
    p_amount, p_payment_method, COALESCE(p_expense_date, current_date), p_idempotency_key, v_actor
  )
  ON CONFLICT (organization_id, store_id, idempotency_key) DO NOTHING
  RETURNING id INTO v_id;

  IF v_id IS NULL THEN
    SELECT id INTO v_id FROM public.expenses
    WHERE organization_id = p_organization_id AND store_id = p_store_id AND idempotency_key = p_idempotency_key;
    RETURN jsonb_build_object('expense_id', v_id, 'duplicate', true);
  END IF;

  PERFORM public.append_audit_event(
    p_organization_id, p_store_id, 'expense', v_id, 'recorded',
    NULL, jsonb_build_object('category', trim(p_category), 'amount', p_amount, 'payment_method', p_payment_method),
    trim(COALESCE(p_description, 'Expense recorded')), v_actor
  );

  RETURN jsonb_build_object('expense_id', v_id, 'duplicate', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.void_expense(
  p_organization_id uuid,
  p_store_id uuid,
  p_expense_id uuid,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_exp public.expenses%ROWTYPE;
BEGIN
  PERFORM public.require_workspace_access(p_organization_id,p_store_id,NULL);
  IF v_actor IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000'; END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Only owners or admins can void expenses' USING ERRCODE = '42501';
  END IF;
  IF char_length(trim(COALESCE(p_reason, ''))) < 3 THEN
    RAISE EXCEPTION 'Void reason (at least 3 chars) is required' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_exp FROM public.expenses
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND id = p_expense_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Expense not found' USING ERRCODE = '22023'; END IF;
  IF v_exp.status = 'voided' THEN
    RETURN jsonb_build_object('expense_id', v_exp.id, 'status', 'voided', 'duplicate', true);
  END IF;

  UPDATE public.expenses
  SET status = 'voided', void_reason = trim(p_reason), voided_by = v_actor, voided_at = now()
  WHERE id = p_expense_id;

  PERFORM public.append_audit_event(
    p_organization_id, p_store_id, 'expense', p_expense_id, 'voided',
    jsonb_build_object('status', 'active', 'amount', v_exp.amount),
    jsonb_build_object('status', 'voided', 'void_reason', trim(p_reason)),
    trim(p_reason), v_actor
  );

  RETURN jsonb_build_object('expense_id', p_expense_id, 'status', 'voided', 'duplicate', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.open_cash_session(
  p_organization_id uuid,
  p_store_id uuid,
  p_opening_cash numeric,
  p_notes text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_id uuid;
BEGIN
  PERFORM public.require_workspace_access(p_organization_id,p_store_id,NULL);
  IF v_actor IS NULL OR NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF p_opening_cash IS NULL OR p_opening_cash < 0 THEN
    RAISE EXCEPTION 'Opening cash must be non-negative' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.cash_sessions (organization_id, store_id, opening_cash, notes, opened_by)
  VALUES (p_organization_id, p_store_id, round(p_opening_cash, 2), trim(COALESCE(p_notes, '')), v_actor)
  RETURNING id INTO v_id;

  PERFORM public.append_audit_event(
    p_organization_id, p_store_id, 'cash_session', v_id, 'opened',
    NULL, jsonb_build_object('opening_cash', round(p_opening_cash, 2)),
    'Cash session opened', v_actor
  );

  RETURN jsonb_build_object('session_id', v_id, 'status', 'open', 'opening_cash', round(p_opening_cash, 2));
END;
$$;

CREATE OR REPLACE FUNCTION public.close_cash_session(
  p_organization_id uuid,
  p_store_id uuid,
  p_session_id uuid,
  p_actual_closing_cash numeric,
  p_notes text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_session public.cash_sessions%ROWTYPE;
  v_cash_in numeric(14,2);
  v_cash_refunds numeric(14,2);
  v_cash_expenses numeric(14,2);
  v_expected numeric(14,2);
  v_variance numeric(14,2);
BEGIN
  PERFORM public.require_workspace_access(p_organization_id,p_store_id,NULL);
  IF v_actor IS NULL OR NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF p_actual_closing_cash IS NULL OR p_actual_closing_cash < 0 THEN
    RAISE EXCEPTION 'Actual closing cash must be non-negative' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_session FROM public.cash_sessions
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND id = p_session_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Cash session not found' USING ERRCODE = '22023'; END IF;
  IF v_session.status = 'closed' THEN
    RAISE EXCEPTION 'Cash session is already closed' USING ERRCODE = '23514';
  END IF;

  SELECT COALESCE(sum(amount), 0) INTO v_cash_in
  FROM public.sale_payments
  WHERE organization_id = p_organization_id AND store_id = p_store_id
    AND payment_method = 'cash' AND status IN ('confirmed', 'refunded')
    AND coalesce(confirmed_at,created_at) >= v_session.opened_at;

  SELECT COALESCE(sum(amount), 0) INTO v_cash_refunds
  FROM public.sale_refunds
  WHERE organization_id = p_organization_id AND store_id = p_store_id
    AND refund_method = 'cash' AND recorded_at >= v_session.opened_at;

  SELECT COALESCE(sum(amount), 0) INTO v_cash_expenses
  FROM public.expenses
  WHERE organization_id = p_organization_id AND store_id = p_store_id
    AND payment_method = 'cash' AND status = 'active' AND created_at >= v_session.opened_at;

  v_expected := round(v_session.opening_cash + v_cash_in - v_cash_refunds - v_cash_expenses, 2);
  v_variance := round(p_actual_closing_cash - v_expected, 2);

  UPDATE public.cash_sessions
  SET status = 'closed',
      expected_closing_cash = v_expected,
      actual_closing_cash = round(p_actual_closing_cash, 2),
      variance = v_variance,
      notes = COALESCE(NULLIF(trim(COALESCE(p_notes, '')), ''), notes),
      closed_by = v_actor,
      closed_at = now()
  WHERE id = p_session_id;

  PERFORM public.append_audit_event(
    p_organization_id, p_store_id, 'cash_session', p_session_id, 'closed',
    jsonb_build_object('opening_cash', v_session.opening_cash),
    jsonb_build_object('expected', v_expected, 'actual', round(p_actual_closing_cash, 2), 'variance', v_variance),
    'Cash session closed', v_actor
  );

  RETURN jsonb_build_object(
    'session_id', p_session_id,
    'status', 'closed',
    'opening_cash', v_session.opening_cash,
    'cash_sales_in', v_cash_in,
    'cash_refunds_out', v_cash_refunds,
    'cash_expenses_out', v_cash_expenses,
    'expected_closing_cash', v_expected,
    'actual_closing_cash', round(p_actual_closing_cash, 2),
    'variance', v_variance
  );
END;
$$;

-- ------------------------------------------------------------------------------
-- 2. E12 Appointments & reservations (overlap-safe)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.service_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  resource_type text NOT NULL DEFAULT 'staff' CHECK (resource_type IN ('staff', 'room', 'chair', 'table', 'doctor')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, id),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  resource_id uuid NOT NULL,
  customer_id uuid,
  service_product_id uuid,
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'booked' CHECK (status IN ('hold', 'booked', 'completed', 'cancelled', 'no_show')),
  notes text NOT NULL DEFAULT '',
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, store_id, resource_id) REFERENCES public.service_resources(organization_id, store_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, customer_id) REFERENCES public.customers(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, service_product_id) REFERENCES public.products(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_appointments_resource_time
  ON public.appointments (organization_id, store_id, resource_id, starts_at, ends_at)
  WHERE status IN ('hold', 'booked');

ALTER TABLE public.service_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
CREATE POLICY service_resources_read ON public.service_resources FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());
CREATE POLICY service_resources_manage ON public.service_resources FOR ALL TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));
CREATE POLICY appointments_read ON public.appointments FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());
REVOKE ALL ON TABLE public.service_resources, public.appointments FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.service_resources TO authenticated;
GRANT SELECT ON TABLE public.appointments TO authenticated;

CREATE OR REPLACE FUNCTION public.book_appointment(
  p_organization_id uuid,
  p_store_id uuid,
  p_resource_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_customer_id uuid DEFAULT NULL,
  p_service_product_id uuid DEFAULT NULL,
  p_status text DEFAULT 'booked',
  p_timezone text DEFAULT 'Asia/Kolkata',
  p_notes text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_id uuid;
BEGIN
  PERFORM public.require_workspace_access(p_organization_id,p_store_id,NULL);
  IF v_actor IS NULL OR NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF p_ends_at IS NULL OR p_starts_at IS NULL OR p_ends_at <= p_starts_at THEN
    RAISE EXCEPTION 'ends_at must be after starts_at' USING ERRCODE = '22023';
  END IF;
  IF p_status NOT IN ('hold', 'booked') THEN
    RAISE EXCEPTION 'Initial appointment status must be hold or booked' USING ERRCODE = '22023';
  END IF;

  -- Advisory lock per resource prevents concurrent double-booking
  PERFORM pg_advisory_xact_lock(hashtextextended(p_organization_id::text || ':res:' || p_resource_id::text, 0));

  IF EXISTS (
    SELECT 1 FROM public.appointments a
    WHERE a.organization_id = p_organization_id
      AND a.store_id = p_store_id
      AND a.resource_id = p_resource_id
      AND a.status IN ('hold', 'booked')
      AND a.starts_at < p_ends_at
      AND a.ends_at > p_starts_at
  ) THEN
    RAISE EXCEPTION 'Resource already has an overlapping hold or booking' USING ERRCODE = '23P01';
  END IF;

  INSERT INTO public.appointments (
    organization_id, store_id, resource_id, customer_id, service_product_id,
    timezone, starts_at, ends_at, status, notes, created_by
  ) VALUES (
    p_organization_id, p_store_id, p_resource_id, p_customer_id, p_service_product_id,
    COALESCE(NULLIF(trim(p_timezone), ''), 'Asia/Kolkata'), p_starts_at, p_ends_at,
    p_status, trim(COALESCE(p_notes, '')), v_actor
  ) RETURNING id INTO v_id;

  PERFORM public.append_audit_event(
    p_organization_id, p_store_id, 'appointment', v_id, p_status,
    NULL, jsonb_build_object('resource_id', p_resource_id, 'starts_at', p_starts_at, 'ends_at', p_ends_at),
    'Appointment created', v_actor
  );

  RETURN jsonb_build_object('appointment_id', v_id, 'status', p_status, 'starts_at', p_starts_at, 'ends_at', p_ends_at);
END;
$$;

CREATE OR REPLACE FUNCTION public.reschedule_appointment(
  p_organization_id uuid,
  p_store_id uuid,
  p_appointment_id uuid,
  p_new_starts_at timestamptz,
  p_new_ends_at timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_appt public.appointments%ROWTYPE;
BEGIN
  PERFORM public.require_workspace_access(p_organization_id,p_store_id,NULL);
  IF v_actor IS NULL OR NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF p_new_ends_at <= p_new_starts_at THEN
    RAISE EXCEPTION 'ends_at must be after starts_at' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_appt FROM public.appointments
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND id = p_appointment_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Appointment not found' USING ERRCODE = '22023'; END IF;
  IF v_appt.status NOT IN ('hold', 'booked') THEN
    RAISE EXCEPTION 'Only hold/booked appointments can be rescheduled' USING ERRCODE = '23514';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_organization_id::text || ':res:' || v_appt.resource_id::text, 0));

  IF EXISTS (
    SELECT 1 FROM public.appointments a
    WHERE a.organization_id = p_organization_id AND a.store_id = p_store_id
      AND a.resource_id = v_appt.resource_id AND a.id <> p_appointment_id
      AND a.status IN ('hold', 'booked')
      AND a.starts_at < p_new_ends_at AND a.ends_at > p_new_starts_at
  ) THEN
    RAISE EXCEPTION 'Reschedule conflicts with an existing booking' USING ERRCODE = '23P01';
  END IF;

  UPDATE public.appointments
  SET starts_at = p_new_starts_at, ends_at = p_new_ends_at, updated_at = now()
  WHERE id = p_appointment_id;

  PERFORM public.append_audit_event(
    p_organization_id, p_store_id, 'appointment', p_appointment_id, 'rescheduled',
    jsonb_build_object('starts_at', v_appt.starts_at, 'ends_at', v_appt.ends_at),
    jsonb_build_object('starts_at', p_new_starts_at, 'ends_at', p_new_ends_at),
    'Appointment rescheduled', v_actor
  );

  RETURN jsonb_build_object('appointment_id', p_appointment_id, 'starts_at', p_new_starts_at, 'ends_at', p_new_ends_at);
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_appointment(
  p_organization_id uuid,
  p_store_id uuid,
  p_appointment_id uuid,
  p_reason text DEFAULT 'Cancelled'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_appt public.appointments%ROWTYPE;
BEGIN
  PERFORM public.require_workspace_access(p_organization_id,p_store_id,NULL);
  IF v_actor IS NULL OR NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_appt FROM public.appointments
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND id = p_appointment_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Appointment not found' USING ERRCODE = '22023'; END IF;

  UPDATE public.appointments SET status = 'cancelled', updated_at = now() WHERE id = p_appointment_id;
  PERFORM public.append_audit_event(
    p_organization_id, p_store_id, 'appointment', p_appointment_id, 'cancelled',
    jsonb_build_object('status', v_appt.status), jsonb_build_object('status', 'cancelled'),
    trim(COALESCE(p_reason, 'Cancelled')), v_actor
  );
  RETURN jsonb_build_object('appointment_id', p_appointment_id, 'status', 'cancelled');
END;
$$;

-- ------------------------------------------------------------------------------
-- 3. E13 Notifications & communication outbox (sandbox only — no live sends)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notification_consents (
  organization_id uuid NOT NULL,
  customer_id uuid NOT NULL,
  channel text NOT NULL CHECK (channel IN ('whatsapp', 'sms', 'email')),
  opted_in boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, customer_id, channel),
  FOREIGN KEY (organization_id, customer_id) REFERENCES public.customers(organization_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.notification_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid,
  customer_id uuid,
  channel text NOT NULL CHECK (channel IN ('whatsapp', 'sms', 'email', 'in_app')),
  template_key text NOT NULL CHECK (char_length(trim(template_key)) > 0),
  recipient text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  dedupe_key text NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'sent_sandbox', 'failed', 'suppressed_no_consent')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts integer NOT NULL DEFAULT 3 CHECK (max_attempts > 0),
  last_error text,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, dedupe_key),
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, customer_id) REFERENCES public.customers(organization_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.notification_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_outbox ENABLE ROW LEVEL SECURITY;
CREATE POLICY notif_consents_read ON public.notification_consents FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.customers c WHERE c.id = customer_id AND c.organization_id = notification_consents.organization_id));
CREATE POLICY notif_consents_write ON public.notification_consents FOR ALL TO authenticated
  USING (public.has_org_role(organization_id,ARRAY['owner','admin']))
  WITH CHECK (public.has_org_role(organization_id,ARRAY['owner','admin']) AND public.has_workspace_entitlement(organization_id,'crm'));
CREATE POLICY notif_outbox_read ON public.notification_outbox FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id,ARRAY['owner','admin']) OR
    (store_id IS NOT NULL AND public.has_store_access(organization_id,store_id)));
REVOKE ALL ON TABLE public.notification_consents, public.notification_outbox FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.notification_consents TO authenticated;
GRANT SELECT ON TABLE public.notification_outbox TO authenticated;

CREATE OR REPLACE FUNCTION public.enqueue_notification(
  p_organization_id uuid,
  p_store_id uuid,
  p_customer_id uuid,
  p_channel text,
  p_template_key text,
  p_recipient text,
  p_payload jsonb,
  p_dedupe_key text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_existing record;
  v_opted_in boolean := true;
  v_status text := 'pending';
  v_id uuid;
BEGIN
  PERFORM public.require_workspace_access(p_organization_id,p_store_id,NULL);
  IF v_actor IS NULL OR NOT public.is_active_member(p_organization_id) THEN
    RAISE EXCEPTION 'Active organization membership required' USING ERRCODE = '42501';
  END IF;
  IF p_channel NOT IN ('whatsapp', 'sms', 'email', 'in_app') THEN
    RAISE EXCEPTION 'Invalid notification channel' USING ERRCODE = '22023';
  END IF;
  IF NULLIF(trim(COALESCE(p_dedupe_key, '')), '') IS NULL THEN
    RAISE EXCEPTION 'dedupe_key is required' USING ERRCODE = '22023';
  END IF;

  IF p_store_id IS NULL AND NOT public.has_org_role(p_organization_id, ARRAY['owner','admin']) THEN
    RAISE EXCEPTION 'Store scope required' USING ERRCODE = '42501';
  END IF;
  IF p_customer_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.customers c WHERE c.id = p_customer_id AND c.organization_id = p_organization_id
      AND NOT c.is_archived AND (c.store_id = p_store_id OR public.has_org_role(p_organization_id,ARRAY['owner','admin']))
  ) THEN RAISE EXCEPTION 'Customer unavailable' USING ERRCODE = '42501'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_organization_id::text || ':notify:' || trim(p_dedupe_key),0));
  SELECT * INTO v_existing
  FROM public.notification_outbox
  WHERE organization_id = p_organization_id AND dedupe_key = trim(p_dedupe_key);
  IF FOUND THEN
    IF (v_existing.store_id,v_existing.customer_id,v_existing.channel,v_existing.template_key,v_existing.recipient,v_existing.payload)
      IS DISTINCT FROM (p_store_id,p_customer_id,p_channel,trim(p_template_key),trim(p_recipient),coalesce(p_payload,'{}'::jsonb)) THEN
      RAISE EXCEPTION 'Notification key reused with different payload' USING ERRCODE = '23505';
    END IF;
    RETURN jsonb_build_object('notification_id', v_existing.id, 'status', v_existing.status, 'duplicate', true);
  END IF;

  -- Check consent/opt-out for external channels when linked to a customer
  IF p_channel IN ('whatsapp', 'sms', 'email') THEN
    SELECT opted_in INTO v_opted_in
    FROM public.notification_consents
    WHERE organization_id = p_organization_id AND customer_id = p_customer_id AND channel = p_channel;
    IF NOT FOUND OR NOT v_opted_in OR NOT EXISTS (
      SELECT 1 FROM public.customers c WHERE c.id = p_customer_id AND c.organization_id = p_organization_id
        AND nullif(trim(p_recipient),'') IS NOT NULL
        AND CASE WHEN p_channel = 'email' THEN lower(trim(c.email)) = lower(trim(p_recipient))
                 ELSE trim(c.phone) = trim(p_recipient) END
    ) THEN
      v_status := 'suppressed_no_consent';
    END IF;
  END IF;

  INSERT INTO public.notification_outbox (
    organization_id, store_id, customer_id, channel, template_key, recipient,
    payload, dedupe_key, status, created_by
  ) VALUES (
    p_organization_id, p_store_id, p_customer_id, p_channel, trim(p_template_key),
    trim(p_recipient), COALESCE(p_payload, '{}'::jsonb), trim(p_dedupe_key), v_status, v_actor
  ) RETURNING id INTO v_id;

  RETURN jsonb_build_object('notification_id', v_id, 'status', v_status, 'duplicate', false);
END;
$$;

-- ------------------------------------------------------------------------------
-- E17 already uses the private business-files bucket and file_objects.
-- Do not create a second object registry. Guard every registered write, even
-- if it comes through the earlier registration API.
CREATE OR REPLACE FUNCTION public.guard_file_registration()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  PERFORM public.require_workspace_access(NEW.organization_id, NEW.store_id, NULL);
  IF NEW.storage_path ~ '(^|/)[.]{1,2}(/|$)|//|/$' OR position(chr(92) in NEW.storage_path) > 0 THEN
    RAISE EXCEPTION 'Invalid private file path' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_file_registration() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER file_registration_guard BEFORE INSERT ON public.file_objects
  FOR EACH ROW EXECUTE FUNCTION public.guard_file_registration();

-- 5. E18 Integration & automation boundaries (outbox/inbound dedupe, sandbox)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.integration_adapters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  adapter_key text NOT NULL CHECK (char_length(trim(adapter_key)) > 0),
  provider text NOT NULL CHECK (char_length(trim(provider)) > 0),
  mode text NOT NULL DEFAULT 'disabled' CHECK (mode IN ('disabled', 'sandbox')),
  config_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, adapter_key)
);

CREATE TABLE IF NOT EXISTS public.integration_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  adapter_key text NOT NULL,
  direction text NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  event_type text NOT NULL,
  dedupe_key text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processed', 'failed', 'dead_letter')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, direction, dedupe_key)
);

ALTER TABLE public.integration_adapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY integration_adapters_read ON public.integration_adapters FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']) OR public.is_platform_admin());
CREATE POLICY integration_events_read ON public.integration_events FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']) OR public.is_platform_admin());
REVOKE ALL ON TABLE public.integration_adapters, public.integration_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.integration_adapters, public.integration_events TO authenticated;

CREATE OR REPLACE FUNCTION public.record_integration_event(
  p_organization_id uuid,
  p_adapter_key text,
  p_direction text,
  p_event_type text,
  p_dedupe_key text,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_existing record;
  v_id uuid;
BEGIN
  IF v_actor IS NULL OR NOT public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Owner/admin role required for integration events' USING ERRCODE = '42501';
  END IF;
  PERFORM public.require_workspace_access(p_organization_id,NULL,'integrations');
  IF p_direction NOT IN ('inbound', 'outbound') THEN
    RAISE EXCEPTION 'Invalid direction' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_organization_id::text || ':integration:' || trim(p_dedupe_key),0));
  SELECT * INTO v_existing
  FROM public.integration_events
  WHERE organization_id = p_organization_id AND direction = p_direction AND dedupe_key = trim(p_dedupe_key);
  IF FOUND THEN
    IF (v_existing.adapter_key,v_existing.event_type,v_existing.payload)
       IS DISTINCT FROM (trim(p_adapter_key),trim(p_event_type),coalesce(p_payload,'{}'::jsonb)) THEN
      RAISE EXCEPTION 'Integration key reused with different payload' USING ERRCODE = '23505';
    END IF;
    RETURN jsonb_build_object('event_id', v_existing.id, 'status', v_existing.status, 'duplicate', true);
  END IF;

  INSERT INTO public.integration_events (
    organization_id, adapter_key, direction, event_type, dedupe_key, payload
  ) VALUES (
    p_organization_id, trim(p_adapter_key), p_direction, trim(p_event_type),
    trim(p_dedupe_key), COALESCE(p_payload, '{}'::jsonb)
  ) RETURNING id INTO v_id;

  PERFORM public.append_audit_event(
    p_organization_id, NULL, 'integration_event', v_id, p_direction,
    NULL, jsonb_build_object('adapter_key', trim(p_adapter_key), 'event_type', trim(p_event_type)),
    'Integration event recorded', v_actor
  );

  RETURN jsonb_build_object('event_id', v_id, 'status', 'pending', 'duplicate', false);
END;
$$;

-- ------------------------------------------------------------------------------
-- 6. E14 Reporting & reconciliation RPCs (branch-filtered, exact source sums)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_finance_reconciliation(
  p_organization_id uuid,
  p_store_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  v_gross_sales numeric(14,2);
  v_tax_collected numeric(14,2);
  v_returns_total numeric(14,2);
  v_returns_tax numeric(14,2);
  v_refunds_total numeric(14,2);
  v_expenses_total numeric(14,2);
  v_cogs_total numeric(14,2);
  v_customer_dues numeric(14,2);
  v_supplier_dues numeric(14,2);
  v_stock_value numeric(14,2);
BEGIN
  PERFORM public.require_workspace_access(p_organization_id,p_store_id,'reports');
  IF auth.uid() IS NULL OR NOT public.is_active_member(p_organization_id) THEN
    RAISE EXCEPTION 'Active organization membership required' USING ERRCODE = '42501';
  END IF;
  IF p_store_id IS NOT NULL AND NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(sum(total), 0), COALESCE(sum(tax_total), 0), COALESCE(sum(cogs_total), 0)
  INTO v_gross_sales, v_tax_collected, v_cogs_total
  FROM public.sales
  WHERE organization_id = p_organization_id
    AND (p_store_id IS NULL OR store_id = p_store_id)
    AND public.has_store_access(organization_id, store_id)
    AND payment_status <> 'cancelled';

  SELECT COALESCE(sum(return_total), 0), COALESCE(sum(tax_total), 0)
  INTO v_returns_total, v_returns_tax
  FROM public.sale_returns
  WHERE organization_id = p_organization_id
    AND (p_store_id IS NULL OR store_id = p_store_id)
    AND public.has_store_access(organization_id, store_id);

  SELECT COALESCE(sum(amount), 0) INTO v_refunds_total
  FROM public.sale_refunds
  WHERE organization_id = p_organization_id
    AND (p_store_id IS NULL OR store_id = p_store_id)
    AND public.has_store_access(organization_id, store_id);

  SELECT COALESCE(sum(amount), 0) INTO v_expenses_total
  FROM public.expenses
  WHERE organization_id = p_organization_id
    AND (p_store_id IS NULL OR store_id = p_store_id)
    AND public.has_store_access(organization_id, store_id)
    AND status = 'active';

  SELECT COALESCE(sum(amount_signed), 0) INTO v_customer_dues
  FROM public.customer_ledger_entries
  WHERE organization_id = p_organization_id
    AND (p_store_id IS NULL OR store_id = p_store_id)
    AND public.has_store_access(organization_id, store_id);

  SELECT COALESCE(sum(amount_delta), 0) INTO v_supplier_dues
  FROM public.supplier_ledger_entries
  WHERE organization_id = p_organization_id
    AND (p_store_id IS NULL OR store_id = p_store_id)
    AND public.has_store_access(organization_id, store_id);

  SELECT COALESCE(round(sum(quantity_on_hand * average_cost), 2), 0) INTO v_stock_value
  FROM public.store_inventory
  WHERE organization_id = p_organization_id
    AND (p_store_id IS NULL OR store_id = p_store_id)
    AND public.has_store_access(organization_id, store_id);

  RETURN jsonb_build_object(
    'organization_id', p_organization_id,
    'store_id', p_store_id,
    'gross_sales', v_gross_sales,
    'tax_collected', v_tax_collected,
    'returns_total', v_returns_total,
    'returns_tax', v_returns_tax,
    'net_sales', round(v_gross_sales - v_returns_total, 2),
    'net_tax', round(v_tax_collected - v_returns_tax, 2),
    'refunds_total', v_refunds_total,
    'expenses_active_total', v_expenses_total,
    'cogs_total', v_cogs_total,
    'cogs_basis', 'receipt_weighted_average_snapshot',
    'customer_dues_receivable', v_customer_dues,
    'supplier_dues_payable', v_supplier_dues,
    'stock_valuation', v_stock_value
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_collections_report(
  p_organization_id uuid,
  p_store_id uuid DEFAULT NULL
)
RETURNS TABLE (
  payment_method text,
  gross_collected numeric(14,2),
  refunded numeric(14,2),
  net_collected numeric(14,2)
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
BEGIN
  PERFORM public.require_workspace_access(p_organization_id,p_store_id,'reports');
  IF auth.uid() IS NULL OR NOT public.is_active_member(p_organization_id) THEN
    RAISE EXCEPTION 'Active organization membership required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  WITH pay AS (
    SELECT sp.payment_method AS method, sum(sp.amount) AS total
    FROM public.sale_payments sp
    WHERE sp.organization_id = p_organization_id
      AND (p_store_id IS NULL OR sp.store_id = p_store_id)
      AND public.has_store_access(sp.organization_id, sp.store_id)
      AND sp.payment_method <> 'credit' AND sp.status IN ('confirmed','refunded')
    GROUP BY sp.payment_method
  ),
  ref AS (
    SELECT sr.refund_method AS method, sum(sr.amount) AS total
    FROM public.sale_refunds sr
    WHERE sr.organization_id = p_organization_id
      AND (p_store_id IS NULL OR sr.store_id = p_store_id)
      AND public.has_store_access(sr.organization_id, sr.store_id)
    GROUP BY sr.refund_method
  )
  SELECT
    COALESCE(pay.method, ref.method),
    COALESCE(pay.total, 0)::numeric(14,2),
    COALESCE(ref.total, 0)::numeric(14,2),
    (COALESCE(pay.total, 0) - COALESCE(ref.total, 0))::numeric(14,2)
  FROM pay FULL OUTER JOIN ref ON pay.method = ref.method
  ORDER BY 1;
END;
$$;

REVOKE ALL ON FUNCTION public.record_expense(uuid,uuid,text,numeric,text,date,text,uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.void_expense(uuid,uuid,uuid,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.open_cash_session(uuid,uuid,numeric,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.close_cash_session(uuid,uuid,uuid,numeric,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.book_appointment(uuid,uuid,uuid,timestamptz,timestamptz,uuid,uuid,text,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reschedule_appointment(uuid,uuid,uuid,timestamptz,timestamptz) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cancel_appointment(uuid,uuid,uuid,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.enqueue_notification(uuid,uuid,uuid,text,text,text,jsonb,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.record_integration_event(uuid,text,text,text,text,jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_finance_reconciliation(uuid,uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_collections_report(uuid,uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.record_expense(uuid,uuid,text,numeric,text,date,text,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.void_expense(uuid,uuid,uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.open_cash_session(uuid,uuid,numeric,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.close_cash_session(uuid,uuid,uuid,numeric,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.book_appointment(uuid,uuid,uuid,timestamptz,timestamptz,uuid,uuid,text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reschedule_appointment(uuid,uuid,uuid,timestamptz,timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_appointment(uuid,uuid,uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_notification(uuid,uuid,uuid,text,text,text,jsonb,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_integration_event(uuid,text,text,text,text,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_finance_reconciliation(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_collections_report(uuid,uuid) TO authenticated;
