-- ==============================================================================
-- E09: CRM/customer ledger primitives
-- Additive migration. Extends existing customers table and adds append-only
-- customer_ledger_entries + trusted RPCs.
-- Policies:
--   - owners/admins manage business records within org (D-010)
--   - assigned staff access only records linked to their assigned branch (D-010)
--   - no permanent customer deletion; archive only (D-010)
--   - credit/outstanding balance only within owner-approved customer limit (D-008)
--   - reject overpayment (balance must not go below zero) (D-008)
-- ==============================================================================
BEGIN;

-- ------------------------------------------------------------------------------
-- 1. Extend customers (existing table from 20261210000002) — additive only
-- ------------------------------------------------------------------------------
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS store_id uuid,
  ADD COLUMN IF NOT EXISTS credit_limit numeric(14,2),
  ADD COLUMN IF NOT EXISTS notes text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS is_archived boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'customers_org_store_fkey'
  ) THEN
    ALTER TABLE public.customers
      ADD CONSTRAINT customers_org_store_fkey
      FOREIGN KEY (organization_id, store_id)
      REFERENCES public.stores(organization_id, id)
      ON DELETE RESTRICT;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'customers_credit_limit_non_negative'
  ) THEN
    ALTER TABLE public.customers
      ADD CONSTRAINT customers_credit_limit_non_negative
      CHECK (credit_limit IS NULL OR credit_limit >= 0);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'customers_archive_consistency'
  ) THEN
    ALTER TABLE public.customers
      ADD CONSTRAINT customers_archive_consistency
      CHECK (
        (is_archived = false AND archived_at IS NULL)
        OR (is_archived = true AND archived_at IS NOT NULL)
      );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS customers_org_store_idx
  ON public.customers (organization_id, store_id, is_archived, name);
CREATE INDEX IF NOT EXISTS customers_org_archived_idx
  ON public.customers (organization_id, is_archived, updated_at DESC);

-- ------------------------------------------------------------------------------
-- 2. Customer ledger entries (append-only primitives)
--    amount_signed: positive = charge/debit (customer owes more),
--                   negative = payment/credit/refund application (customer owes less).
--    Balance is derived as SUM(amount_signed) per customer. No stored mutable balance.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customer_ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  customer_id uuid NOT NULL,
  entry_type text NOT NULL CHECK (entry_type IN (
    'charge', 'payment', 'adjustment', 'refund', 'credit_note', 'write_off_reversal_guard'
  )),
  amount_signed numeric(14,2) NOT NULL CHECK (amount_signed <> 0),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  reference_type text,
  reference_id uuid,
  idempotency_key uuid NOT NULL,
  note text NOT NULL DEFAULT '',
  actor_id uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, id),
  UNIQUE (organization_id, store_id, idempotency_key),
  FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, customer_id)
    REFERENCES public.customers(organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS customer_ledger_customer_created_idx
  ON public.customer_ledger_entries (organization_id, customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS customer_ledger_store_created_idx
  ON public.customer_ledger_entries (organization_id, store_id, created_at DESC);

ALTER TABLE public.customer_ledger_entries ENABLE ROW LEVEL SECURITY;

-- Append-only: deny updates/deletes even for service contexts that might gain table grants.
CREATE OR REPLACE FUNCTION public.prevent_customer_ledger_mutation()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'Customer ledger entries are immutable; create a compensating entry instead' USING ERRCODE = '23514';
END;
$$;

DROP TRIGGER IF EXISTS customer_ledger_entries_immutable ON public.customer_ledger_entries;
CREATE TRIGGER customer_ledger_entries_immutable
  BEFORE UPDATE OR DELETE ON public.customer_ledger_entries
  FOR EACH ROW EXECUTE FUNCTION public.prevent_customer_ledger_mutation();

REVOKE ALL ON FUNCTION public.prevent_customer_ledger_mutation() FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------------------------
-- 3. RLS: customers (replace overly-broad policies with D-010 aligned ones)
--    Existing policies from 20261210000002 allowed any active member. We tighten:
--    - owners/admins: full manage within org (no permanent delete grant kept)
--    - staff: only linked branch records (store_id assigned to actor)
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "members_read_customers" ON public.customers;
DROP POLICY IF EXISTS "store_users_create_customers" ON public.customers;
DROP POLICY IF EXISTS "store_users_update_customers" ON public.customers;
DROP POLICY IF EXISTS "admins_delete_customers" ON public.customers;
DROP POLICY IF EXISTS "owners_admins_manage_customers" ON public.customers;
DROP POLICY IF EXISTS "owners_admins_read_customers" ON public.customers;
DROP POLICY IF EXISTS "staff_read_assigned_branch_customers" ON public.customers;
DROP POLICY IF EXISTS "staff_insert_assigned_branch_customers" ON public.customers;
DROP POLICY IF EXISTS "staff_update_assigned_branch_customers" ON public.customers;

CREATE POLICY "owners_admins_read_customers" ON public.customers
  FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']));

CREATE POLICY "owners_admins_insert_customers" ON public.customers
  FOR INSERT TO authenticated
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));

CREATE POLICY "owners_admins_update_customers" ON public.customers
  FOR UPDATE TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));

-- No DELETE policy for customers (archive only). Existing admins_delete_customers removed.

CREATE POLICY "staff_read_assigned_branch_customers" ON public.customers
  FOR SELECT TO authenticated
  USING (
    store_id IS NOT NULL
    AND public.has_store_access(organization_id, store_id)
  );

CREATE POLICY "staff_insert_assigned_branch_customers" ON public.customers
  FOR INSERT TO authenticated
  WITH CHECK (
    store_id IS NOT NULL
    AND public.has_store_access(organization_id, store_id)
    AND public.is_active_member(organization_id)
  );

CREATE POLICY "staff_update_assigned_branch_customers" ON public.customers
  FOR UPDATE TO authenticated
  USING (
    store_id IS NOT NULL
    AND public.has_store_access(organization_id, store_id)
  )
  WITH CHECK (
    store_id IS NOT NULL
    AND public.has_store_access(organization_id, store_id)
    AND public.is_active_member(organization_id)
  );

-- Ledger RLS: read follows same access as customer; writes only via trusted RPC.
DROP POLICY IF EXISTS "owners_admins_read_customer_ledger" ON public.customer_ledger_entries;
DROP POLICY IF EXISTS "staff_read_assigned_branch_customer_ledger" ON public.customer_ledger_entries;

CREATE POLICY "owners_admins_read_customer_ledger" ON public.customer_ledger_entries
  FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']));

CREATE POLICY "staff_read_assigned_branch_customer_ledger" ON public.customer_ledger_entries
  FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id));

REVOKE ALL ON TABLE public.customers FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.customers TO authenticated;
-- DELETE intentionally not granted (archive only).

REVOKE ALL ON TABLE public.customer_ledger_entries FROM anon, authenticated;
GRANT SELECT ON TABLE public.customer_ledger_entries TO authenticated;
-- INSERT/UPDATE/DELETE intentionally not granted; use trusted RPC for inserts.

-- ------------------------------------------------------------------------------
-- 4. Trusted RPC: upsert_customer
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.upsert_customer(
  p_organization_id uuid,
  p_store_id uuid,
  p_customer_id uuid DEFAULT NULL,
  p_name text DEFAULT NULL,
  p_phone text DEFAULT '',
  p_email text DEFAULT '',
  p_address text DEFAULT '',
  p_state_code text DEFAULT '',
  p_gstin text DEFAULT '',
  p_credit_limit numeric DEFAULT NULL,
  p_notes text DEFAULT ''
)
RETURNS public.customers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_customer public.customers;
  v_is_admin boolean;
  v_existing public.customers;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  IF p_organization_id IS NULL OR p_store_id IS NULL THEN
    RAISE EXCEPTION 'organization_id and store_id are required' USING ERRCODE = '22023';
  END IF;

  v_is_admin := public.has_org_role(p_organization_id, ARRAY['owner', 'admin']);
  IF NOT v_is_admin AND NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'No access to this store' USING ERRCODE = '42501';
  END IF;

  IF p_name IS NULL OR char_length(trim(p_name)) = 0 THEN
    RAISE EXCEPTION 'Customer name is required' USING ERRCODE = '22023';
  END IF;

  IF p_credit_limit IS NOT NULL AND p_credit_limit < 0 THEN
    RAISE EXCEPTION 'Credit limit must be non-negative' USING ERRCODE = '22023';
  END IF;

  -- Only owners/admins may set/change credit limit (policy decision D-008/D-010).
  IF p_credit_limit IS DISTINCT FROM NULL AND p_credit_limit <> 0 AND NOT v_is_admin THEN
    RAISE EXCEPTION 'Only owners/admins can approve a customer credit limit' USING ERRCODE = '42501';
  END IF;

  IF p_customer_id IS NULL THEN
    INSERT INTO public.customers (
      organization_id, store_id, name, phone, email, address, state_code, gstin,
      credit_limit, notes, created_by, updated_by
    ) VALUES (
      p_organization_id, p_store_id, trim(p_name), coalesce(trim(p_phone), ''),
      coalesce(trim(p_email), ''), coalesce(trim(p_address), ''),
      coalesce(trim(p_state_code), ''), coalesce(trim(p_gstin), ''),
      p_credit_limit, coalesce(trim(p_notes), ''), v_actor, v_actor
    )
    RETURNING * INTO v_customer;

    PERFORM public.record_audit_event(
      p_organization_id, p_store_id, v_actor,
      'customer', v_customer.id, 'create',
      NULL,
      jsonb_build_object('name', v_customer.name, 'phone', v_customer.phone, 'store_id', v_customer.store_id, 'credit_limit', v_customer.credit_limit),
      'Customer created'
    );
  ELSE
    SELECT * INTO v_existing
    FROM public.customers
    WHERE id = p_customer_id AND organization_id = p_organization_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Customer not found' USING ERRCODE = 'P0002';
    END IF;

    IF v_existing.is_archived THEN
      RAISE EXCEPTION 'Archived customer cannot be modified; restore via admin workflow if approved' USING ERRCODE = '22023';
    END IF;

    IF NOT v_is_admin AND NOT public.has_store_access(p_organization_id, v_existing.store_id) THEN
      RAISE EXCEPTION 'No access to this customer branch' USING ERRCODE = '42501';
    END IF;

    -- Staff cannot move a customer across branches or change credit limit.
    IF NOT v_is_admin AND (p_store_id IS DISTINCT FROM v_existing.store_id) THEN
      RAISE EXCEPTION 'Only owners/admins can move a customer to another branch' USING ERRCODE = '42501';
    END IF;
    IF NOT v_is_admin AND (p_credit_limit IS DISTINCT FROM v_existing.credit_limit) THEN
      RAISE EXCEPTION 'Only owners/admins can change a customer credit limit' USING ERRCODE = '42501';
    END IF;

    UPDATE public.customers
    SET
      store_id = CASE WHEN v_is_admin THEN p_store_id ELSE store_id END,
      name = trim(p_name),
      phone = coalesce(trim(p_phone), ''),
      email = coalesce(trim(p_email), ''),
      address = coalesce(trim(p_address), ''),
      state_code = coalesce(trim(p_state_code), ''),
      gstin = coalesce(trim(p_gstin), ''),
      credit_limit = CASE WHEN v_is_admin THEN p_credit_limit ELSE credit_limit END,
      notes = coalesce(trim(p_notes), ''),
      updated_by = v_actor,
      updated_at = now()
    WHERE id = p_customer_id AND organization_id = p_organization_id
    RETURNING * INTO v_customer;

    PERFORM public.record_audit_event(
      p_organization_id, v_customer.store_id, v_actor,
      'customer', v_customer.id, 'update',
      jsonb_build_object('name', v_existing.name, 'phone', v_existing.phone, 'store_id', v_existing.store_id, 'credit_limit', v_existing.credit_limit, 'is_archived', v_existing.is_archived),
      jsonb_build_object('name', v_customer.name, 'phone', v_customer.phone, 'store_id', v_customer.store_id, 'credit_limit', v_customer.credit_limit, 'is_archived', v_customer.is_archived),
      'Customer updated'
    );
  END IF;

  RETURN v_customer;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_customer(uuid,uuid,uuid,text,text,text,text,text,text,numeric,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_customer(uuid,uuid,uuid,text,text,text,text,text,text,numeric,text) TO authenticated;

-- ------------------------------------------------------------------------------
-- 5. Trusted RPC: archive_customer (no permanent deletion)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.archive_customer(
  p_organization_id uuid,
  p_customer_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS public.customers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_customer public.customers;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  IF NOT public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Only owners/admins can archive customers' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_customer
  FROM public.customers
  WHERE id = p_customer_id AND organization_id = p_organization_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_customer.is_archived THEN
    RETURN v_customer;
  END IF;

  UPDATE public.customers
  SET is_archived = true,
      archived_at = now(),
      archived_by = v_actor,
      updated_by = v_actor,
      updated_at = now()
  WHERE id = p_customer_id AND organization_id = p_organization_id
  RETURNING * INTO v_customer;

  PERFORM public.record_audit_event(
    p_organization_id, v_customer.store_id, v_actor,
    'customer', v_customer.id, 'archive',
    jsonb_build_object('is_archived', false),
    jsonb_build_object('is_archived', true, 'archived_at', v_customer.archived_at),
    coalesce(nullif(trim(p_reason), ''), 'Customer archived')
  );

  RETURN v_customer;
END;
$$;

REVOKE ALL ON FUNCTION public.archive_customer(uuid,uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.archive_customer(uuid,uuid,text) TO authenticated;

-- ------------------------------------------------------------------------------
-- 6. Trusted RPC: post_customer_ledger_entry
--    Enforces:
--      - auth + store access
--      - customer belongs to org/store and is not archived
--      - idempotency via unique (org, store, idempotency_key)
--      - D-008: reject overpayment (balance must not go below zero)
--      - D-008: allow outstanding balances only within owner-approved limit
--        (positive balance may not exceed credit_limit; null/0 means no credit)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.post_customer_ledger_entry(
  p_organization_id uuid,
  p_store_id uuid,
  p_customer_id uuid,
  p_entry_type text,
  p_amount_signed numeric,
  p_idempotency_key uuid,
  p_reference_type text DEFAULT NULL,
  p_reference_id uuid DEFAULT NULL,
  p_note text DEFAULT ''
)
RETURNS public.customer_ledger_entries
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_customer public.customers;
  v_existing public.customer_ledger_entries;
  v_entry public.customer_ledger_entries;
  v_balance numeric(14,2);
  v_new_balance numeric(14,2);
  v_limit numeric(14,2);
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  IF p_organization_id IS NULL OR p_store_id IS NULL OR p_customer_id IS NULL THEN
    RAISE EXCEPTION 'organization_id, store_id, and customer_id are required' USING ERRCODE = '22023';
  END IF;

  IF NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'No access to this store' USING ERRCODE = '42501';
  END IF;

  IF p_entry_type NOT IN ('charge', 'payment', 'adjustment', 'refund', 'credit_note', 'write_off_reversal_guard') THEN
    RAISE EXCEPTION 'Invalid ledger entry type' USING ERRCODE = '22023';
  END IF;

  IF p_amount_signed IS NULL OR p_amount_signed = 0 THEN
    RAISE EXCEPTION 'amount_signed must be non-zero' USING ERRCODE = '22023';
  END IF;

  IF p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'idempotency_key is required' USING ERRCODE = '22023';
  END IF;

  -- Idempotent replay: return existing row for same org/store/key.
  SELECT * INTO v_existing
  FROM public.customer_ledger_entries
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    IF v_existing.customer_id <> p_customer_id
      OR v_existing.entry_type <> p_entry_type
      OR v_existing.amount_signed <> p_amount_signed
      OR coalesce(v_existing.reference_type, '') <> coalesce(p_reference_type, '')
      OR v_existing.reference_id IS DISTINCT FROM p_reference_id THEN
      RAISE EXCEPTION 'Idempotency key reused with different payload' USING ERRCODE = '23505';
    END IF;
    RETURN v_existing;
  END IF;

  SELECT * INTO v_customer
  FROM public.customers
  WHERE id = p_customer_id AND organization_id = p_organization_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_customer.is_archived THEN
    RAISE EXCEPTION 'Cannot post ledger entry for archived customer' USING ERRCODE = '22023';
  END IF;

  -- Staff can only post for the assigned branch customer; also require store match.
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    IF v_customer.store_id IS DISTINCT FROM p_store_id THEN
      RAISE EXCEPTION 'Customer is not linked to this branch' USING ERRCODE = '42501';
    END IF;
  ELSE
    -- Admin/owner must still post against the customer's linked branch to avoid ambiguity.
    IF v_customer.store_id IS DISTINCT FROM p_store_id THEN
      RAISE EXCEPTION 'Ledger entry store must match customer linked branch' USING ERRCODE = '22023';
    END IF;
  END IF;

  SELECT coalesce(sum(amount_signed), 0)::numeric(14,2)
  INTO v_balance
  FROM public.customer_ledger_entries
  WHERE organization_id = p_organization_id
    AND customer_id = p_customer_id;

  v_new_balance := (v_balance + p_amount_signed)::numeric(14,2);

  -- D-008: reject overpayment / negative customer balance.
  IF v_new_balance < 0 THEN
    RAISE EXCEPTION 'Overpayment rejected: resulting balance would be negative' USING ERRCODE = '22023';
  END IF;

  -- D-008: outstanding balance only within owner-approved customer limit.
  -- null or 0 limit means no credit allowed (any positive balance rejected).
  v_limit := coalesce(v_customer.credit_limit, 0);
  IF v_new_balance > v_limit THEN
    RAISE EXCEPTION 'Credit limit exceeded: approved limit %, resulting balance %', v_limit, v_new_balance USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.customer_ledger_entries (
    organization_id, store_id, customer_id, entry_type, amount_signed, currency,
    reference_type, reference_id, idempotency_key, note, actor_id
  ) VALUES (
    p_organization_id, p_store_id, p_customer_id, p_entry_type, p_amount_signed, 'INR',
    nullif(trim(p_reference_type), ''), p_reference_id, p_idempotency_key,
    coalesce(trim(p_note), ''), v_actor
  )
  RETURNING * INTO v_entry;

  PERFORM public.record_audit_event(
    p_organization_id, p_store_id, v_actor,
    'customer_ledger_entry', v_entry.id, 'create',
    jsonb_build_object('balance_before', v_balance),
    jsonb_build_object('balance_after', v_new_balance, 'amount_signed', v_entry.amount_signed, 'entry_type', v_entry.entry_type, 'customer_id', p_customer_id),
    coalesce(nullif(trim(p_note), ''), 'Customer ledger entry posted')
  );

  RETURN v_entry;
END;
$$;

REVOKE ALL ON FUNCTION public.post_customer_ledger_entry(uuid,uuid,uuid,text,numeric,uuid,text,uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.post_customer_ledger_entry(uuid,uuid,uuid,text,numeric,uuid,text,uuid,text) TO authenticated;

-- ------------------------------------------------------------------------------
-- 7. Read helper: customer balance (security definer to avoid leaking other rows;
--    still enforces same access checks).
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_customer_balance(
  p_organization_id uuid,
  p_customer_id uuid
)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_customer public.customers;
  v_balance numeric(14,2);
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_customer
  FROM public.customers
  WHERE id = p_customer_id AND organization_id = p_organization_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer not found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    IF v_customer.store_id IS NULL OR NOT public.has_store_access(p_organization_id, v_customer.store_id) THEN
      RAISE EXCEPTION 'No access to this customer' USING ERRCODE = '42501';
    END IF;
  END IF;

  SELECT coalesce(sum(amount_signed), 0)::numeric(14,2)
  INTO v_balance
  FROM public.customer_ledger_entries
  WHERE organization_id = p_organization_id AND customer_id = p_customer_id;

  RETURN v_balance;
END;
$$;

REVOKE ALL ON FUNCTION public.get_customer_balance(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_customer_balance(uuid,uuid) TO authenticated;

COMMIT;
