-- Phase 2 Shared Business Engine: customer ledger and branch-scoped customers.
-- Adds store_id to customers for branch scoping, creates customer_ledger_entries
-- for tracking customer balances/transactions, and enforces branch-scoped RLS.

-- Add store_id to customers for branch scoping (nullable for backward compatibility).
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS store_id uuid;

-- Composite FK to stores (organization_id, store_id) prevents cross-tenant references.
ALTER TABLE public.customers
  ADD CONSTRAINT customers_store_fkey
  FOREIGN KEY (organization_id, store_id)
  REFERENCES public.stores(organization_id, id)
  ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS customers_store_idx ON public.customers (organization_id, store_id);

-- Customer ledger: append-only record of customer balances, payments, credits, and adjustments.
CREATE TABLE IF NOT EXISTS public.customer_ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  customer_id uuid NOT NULL,
  entry_type text NOT NULL CHECK (entry_type IN ('sale','payment','adjustment','refund','credit')),
  source_type text NOT NULL,
  source_id uuid NOT NULL,
  amount numeric(14,2) NOT NULL CHECK (amount <> 0),
  reference text NOT NULL DEFAULT '',
  idempotency_key uuid,
  request_hash text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, idempotency_key),
  UNIQUE (organization_id, store_id, source_type, source_id, entry_type),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, customer_id) REFERENCES public.customers(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX customer_ledger_customer_date_idx
  ON public.customer_ledger_entries(organization_id, store_id, customer_id, created_at DESC);
CREATE INDEX customer_ledger_source_idx
  ON public.customer_ledger_entries(organization_id, store_id, source_type, source_id);

ALTER TABLE public.customer_ledger_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY customer_ledger_branch_read ON public.customer_ledger_entries
  FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) AND public.has_store_access(organization_id, store_id));

REVOKE ALL ON TABLE public.customer_ledger_entries FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.customer_ledger_entries TO authenticated;

-- Customer ledger RPC: idempotent recording of customer ledger entries.
CREATE OR REPLACE FUNCTION public.record_customer_ledger_entry(
  p_organization_id uuid,
  p_store_id uuid,
  p_customer_id uuid,
  p_entry_type text,
  p_source_type text,
  p_source_id uuid,
  p_amount numeric,
  p_reference text,
  p_idempotency_key uuid,
  p_request_hash text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing public.customer_ledger_entries%ROWTYPE;
  v_hash text;
  v_customer public.customers%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.has_store_access(p_organization_id, p_store_id)
     OR NOT EXISTS(SELECT 1 FROM public.stores WHERE organization_id=p_organization_id AND id=p_store_id AND is_active=true) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF p_customer_id IS NULL OR p_entry_type IS NULL OR p_source_type IS NULL OR p_source_id IS NULL
     OR p_amount IS NULL OR p_amount = 0 OR p_idempotency_key IS NULL
     OR nullif(trim(p_request_hash), '') IS NULL THEN
    RAISE EXCEPTION 'Customer ledger entry details are invalid' USING ERRCODE = '22023';
  END IF;
  IF p_entry_type NOT IN ('sale','payment','adjustment','refund','credit') THEN
    RAISE EXCEPTION 'Invalid customer ledger entry type' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_customer
  FROM public.customers
  WHERE organization_id = p_organization_id AND id = p_customer_id
    AND (store_id IS NULL OR store_id = p_store_id)
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer not found in this branch' USING ERRCODE = '22023';
  END IF;

  v_hash := md5(jsonb_build_object('customer',p_customer_id,'type',p_entry_type,'source',p_source_type,'source_id',p_source_id,'amount',p_amount,'reference',coalesce(p_reference,''))::text);

  PERFORM pg_advisory_xact_lock(hashtextextended(
    p_organization_id::text||':'||p_store_id::text||':'||p_idempotency_key::text,0
  ));

  SELECT * INTO v_existing
  FROM public.customer_ledger_entries
  WHERE organization_id=p_organization_id AND store_id=p_store_id AND idempotency_key=p_idempotency_key;
  IF FOUND THEN
    IF v_existing.request_hash IS DISTINCT FROM trim(p_request_hash)
       OR v_existing.customer_id<>p_customer_id OR v_existing.amount<>p_amount THEN
      RAISE EXCEPTION 'Customer ledger idempotency key reused with a different payload' USING ERRCODE='23505';
    END IF;
    RETURN jsonb_build_object('ledger_id',v_existing.id,'amount',v_existing.amount,'duplicate',true);
  END IF;

  INSERT INTO public.customer_ledger_entries(
    organization_id,store_id,customer_id,entry_type,source_type,source_id,amount,reference,
    idempotency_key,request_hash,created_by
  ) VALUES (
    p_organization_id,p_store_id,p_customer_id,p_entry_type,p_source_type,p_source_id,p_amount,
    coalesce(trim(p_reference),''),p_idempotency_key,trim(p_request_hash),auth.uid()
  ) RETURNING id INTO v_existing.id;

  RETURN jsonb_build_object(
    'ledger_id',v_existing.id,'customer_id',p_customer_id,'amount',p_amount,
    'entry_type',p_entry_type,'duplicate',false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_customer_ledger_entry(uuid,uuid,uuid,text,text,uuid,numeric,text,uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_customer_ledger_entry(uuid,uuid,uuid,text,text,uuid,numeric,text,uuid,text) TO authenticated;

COMMENT ON TABLE public.customer_ledger_entries IS
  'Append-only customer ledger. Each entry records a customer-facing financial movement (sale, payment, adjustment, refund, credit) capped by idempotency key.';
NOTIFY pgrst,'reload schema';
