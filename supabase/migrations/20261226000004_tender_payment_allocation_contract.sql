-- ==============================================================================
-- E08A: Tender/payment allocation contract
-- Additive migration. Canonical tender + allocation primitives for sales.
-- Existing sale_payments table remains untouched for compatibility.
--
-- Decisions (D-008):
--   - verified mixed tenders allowed (cash/upi/card/bank/approved credit)
--   - reject overpayment
--   - partial payment allowed
--   - outstanding balances only within owner-approved customer credit limits
--   - reverse original tenders proportionally; cap refunds at remaining amount
--     (allocation structure supports this; full E08B flow comes later)
-- D-010:
--   - owners/admins manage business records; assigned staff only linked branch records
-- ==============================================================================
BEGIN;

-- ------------------------------------------------------------------------------
-- 1. Extend sales payment_status domain additively (keep existing values)
-- ------------------------------------------------------------------------------
ALTER TABLE public.sales DROP CONSTRAINT IF EXISTS sales_payment_status_check;
ALTER TABLE public.sales
  ADD CONSTRAINT sales_payment_status_check
  CHECK (payment_status IN (
    'recorded_unverified',
    'confirmed',
    'partially_refunded',
    'refunded',
    'unpaid',
    'partially_paid',
    'paid'
  ));

-- ------------------------------------------------------------------------------
-- 2. Payment tenders (money instrument captured for a sale)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_tenders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  sale_id uuid NOT NULL,
  customer_id uuid,
  method text NOT NULL CHECK (method IN ('cash', 'upi', 'card', 'bank', 'credit')),
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  settlement_status text NOT NULL DEFAULT 'settled'
    CHECK (settlement_status IN ('pending', 'settled', 'failed', 'reversed', 'partially_refunded')),
  external_reference text,
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL DEFAULT '',
  recorded_by uuid NOT NULL REFERENCES auth.users(id),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, id),
  UNIQUE (organization_id, store_id, idempotency_key),
  FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, store_id, sale_id)
    REFERENCES public.sales(organization_id, store_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, customer_id)
    REFERENCES public.customers(organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS payment_tenders_sale_idx
  ON public.payment_tenders (organization_id, store_id, sale_id, created_at DESC);
CREATE INDEX IF NOT EXISTS payment_tenders_customer_idx
  ON public.payment_tenders (organization_id, customer_id, created_at DESC)
  WHERE customer_id IS NOT NULL;

ALTER TABLE public.payment_tenders ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------------------
-- 3. Payment allocations (applies tender amounts to a sale or refund reversal)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  tender_id uuid NOT NULL,
  sale_id uuid NOT NULL,
  allocation_type text NOT NULL CHECK (allocation_type IN ('sale_payment', 'refund_reversal')),
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  reference_type text,
  reference_id uuid,
  idempotency_key uuid NOT NULL,
  actor_id uuid NOT NULL REFERENCES auth.users(id),
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, id),
  UNIQUE (organization_id, store_id, idempotency_key),
  FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, store_id, tender_id)
    REFERENCES public.payment_tenders(organization_id, store_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, store_id, sale_id)
    REFERENCES public.sales(organization_id, store_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS payment_allocations_tender_idx
  ON public.payment_allocations (organization_id, store_id, tender_id, created_at);
CREATE INDEX IF NOT EXISTS payment_allocations_sale_idx
  ON public.payment_allocations (organization_id, store_id, sale_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS payment_allocations_sale_payment_unique
  ON public.payment_allocations (organization_id, store_id, tender_id)
  WHERE allocation_type = 'sale_payment';

ALTER TABLE public.payment_allocations ENABLE ROW LEVEL SECURITY;

-- Allocation integrity: sale/tender must match; refund reversals capped at remaining tender amount.
CREATE OR REPLACE FUNCTION public.enforce_payment_allocation_integrity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_tender public.payment_tenders;
  v_reversed numeric(14,2);
BEGIN
  SELECT * INTO v_tender
  FROM public.payment_tenders
  WHERE id = NEW.tender_id
    AND organization_id = NEW.organization_id
    AND store_id = NEW.store_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tender not found for allocation' USING ERRCODE = '23503';
  END IF;

  IF v_tender.sale_id <> NEW.sale_id THEN
    RAISE EXCEPTION 'Allocation sale_id must match tender sale_id' USING ERRCODE = '22023';
  END IF;

  IF NEW.allocation_type = 'refund_reversal' THEN
    SELECT coalesce(sum(amount), 0)::numeric(14,2) INTO v_reversed
    FROM public.payment_allocations
    WHERE organization_id = NEW.organization_id
      AND store_id = NEW.store_id
      AND tender_id = NEW.tender_id
      AND allocation_type = 'refund_reversal'
      AND id <> NEW.id;

    IF (v_reversed + NEW.amount) > v_tender.amount THEN
      RAISE EXCEPTION 'Refund reversal exceeds remaining tender amount (remaining %)', (v_tender.amount - v_reversed)
        USING ERRCODE = '22023';
    END IF;

    UPDATE public.payment_tenders
    SET settlement_status = CASE
          WHEN (v_reversed + NEW.amount) >= v_tender.amount THEN 'reversed'
          ELSE 'partially_refunded'
        END,
        updated_at = now()
    WHERE id = v_tender.id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS payment_allocations_integrity ON public.payment_allocations;
CREATE TRIGGER payment_allocations_integrity
  BEFORE INSERT OR UPDATE ON public.payment_allocations
  FOR EACH ROW EXECUTE FUNCTION public.enforce_payment_allocation_integrity();

REVOKE ALL ON FUNCTION public.enforce_payment_allocation_integrity() FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------------------------
-- 4. Request idempotency log (payload-consistent replay for multi-tender calls)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_allocation_requests (
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  sale_id uuid NOT NULL,
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  result jsonb NOT NULL,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, store_id, idempotency_key),
  FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, store_id, sale_id)
    REFERENCES public.sales(organization_id, store_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.payment_allocation_requests ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------------------
-- 5. RLS (default-deny; explicit least-privilege)
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "owners_admins_read_payment_tenders" ON public.payment_tenders;
DROP POLICY IF EXISTS "staff_read_assigned_payment_tenders" ON public.payment_tenders;
CREATE POLICY "owners_admins_read_payment_tenders" ON public.payment_tenders
  FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']));
CREATE POLICY "staff_read_assigned_payment_tenders" ON public.payment_tenders
  FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id));

DROP POLICY IF EXISTS "owners_admins_read_payment_allocations" ON public.payment_allocations;
DROP POLICY IF EXISTS "staff_read_assigned_payment_allocations" ON public.payment_allocations;
CREATE POLICY "owners_admins_read_payment_allocations" ON public.payment_allocations
  FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']));
CREATE POLICY "staff_read_assigned_payment_allocations" ON public.payment_allocations
  FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id));

DROP POLICY IF EXISTS "owners_admins_read_payment_requests" ON public.payment_allocation_requests;
DROP POLICY IF EXISTS "staff_read_assigned_payment_requests" ON public.payment_allocation_requests;
CREATE POLICY "owners_admins_read_payment_requests" ON public.payment_allocation_requests
  FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']));
CREATE POLICY "staff_read_assigned_payment_requests" ON public.payment_allocation_requests
  FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id));

REVOKE ALL ON TABLE public.payment_tenders FROM anon, authenticated;
REVOKE ALL ON TABLE public.payment_allocations FROM anon, authenticated;
REVOKE ALL ON TABLE public.payment_allocation_requests FROM anon, authenticated;
GRANT SELECT ON TABLE public.payment_tenders TO authenticated;
GRANT SELECT ON TABLE public.payment_allocations TO authenticated;
GRANT SELECT ON TABLE public.payment_allocation_requests TO authenticated;
-- writes only via trusted RPCs.


-- ------------------------------------------------------------------------------
-- 6. Read helper: sale payment summary
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_sale_payment_summary(
  p_organization_id uuid,
  p_sale_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_sale public.sales;
  v_paid numeric(14,2);
  v_reversed numeric(14,2);
  v_net_paid numeric(14,2);
  v_due numeric(14,2);
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_sale
  FROM public.sales
  WHERE id = p_sale_id AND organization_id = p_organization_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sale not found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT public.has_store_access(p_organization_id, v_sale.store_id) THEN
    RAISE EXCEPTION 'No access to this sale' USING ERRCODE = '42501';
  END IF;

  SELECT
    coalesce(sum(CASE WHEN allocation_type = 'sale_payment' THEN amount ELSE 0 END), 0)::numeric(14,2),
    coalesce(sum(CASE WHEN allocation_type = 'refund_reversal' THEN amount ELSE 0 END), 0)::numeric(14,2)
  INTO v_paid, v_reversed
  FROM public.payment_allocations
  WHERE organization_id = p_organization_id
    AND sale_id = p_sale_id;

  v_net_paid := (v_paid - v_reversed)::numeric(14,2);
  v_due := GREATEST((v_sale.total - v_net_paid)::numeric(14,2), 0);

  RETURN jsonb_build_object(
    'sale_id', v_sale.id,
    'sale_total', v_sale.total,
    'paid_amount', v_paid,
    'reversed_amount', v_reversed,
    'net_paid_amount', v_net_paid,
    'due_amount', v_due,
    'payment_status', v_sale.payment_status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_sale_payment_summary(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_sale_payment_summary(uuid,uuid) TO authenticated;

-- ------------------------------------------------------------------------------
-- 7. Trusted RPC: record_sale_tenders
--    p_tenders items: { method, amount, external_reference?, note?, idempotency_key?, customer_id? }
--    - method: cash|upi|card|bank|credit
--    - amount > 0
--    - credit requires sale.customer_id (or item customer_id matching sale)
--    - mixed tenders allowed; partial allowed; overpayment rejected (D-008)
--    - credit tender posts a customer_ledger_entry charge (approved limit enforced by E09 RPC)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_sale_tenders(
  p_organization_id uuid,
  p_store_id uuid,
  p_sale_id uuid,
  p_request_idempotency_key uuid,
  p_tenders jsonb,
  p_note text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_sale public.sales;
  v_existing_req public.payment_allocation_requests;
  v_payload_hash text;
  v_tender jsonb;
  v_method text;
  v_amount numeric(14,2);
  v_external_ref text;
  v_tender_note text;
  v_tender_idempotency_key uuid;
  v_customer_id uuid;
  v_sale_paid numeric(14,2);
  v_sale_reversed numeric(14,2);
  v_sale_outstanding numeric(14,2);
  v_request_total numeric(14,2) := 0;
  v_new_paid numeric(14,2);
  v_tender_row public.payment_tenders;
  v_existing_tender public.payment_tenders;
  v_alloc_row public.payment_allocations;
  v_result_tenders jsonb := '[]'::jsonb;
  v_status text;
  v_tender_status text;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF p_organization_id IS NULL OR p_store_id IS NULL OR p_sale_id IS NULL THEN
    RAISE EXCEPTION 'organization_id, store_id, and sale_id are required' USING ERRCODE = '22023';
  END IF;
  IF p_request_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'request idempotency key is required' USING ERRCODE = '22023';
  END IF;
  IF p_tenders IS NULL OR jsonb_typeof(p_tenders) <> 'array' OR jsonb_array_length(p_tenders) = 0 THEN
    RAISE EXCEPTION 'At least one tender is required' USING ERRCODE = '22023';
  END IF;

  IF NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'No access to this store' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_sale
  FROM public.sales
  WHERE id = p_sale_id AND organization_id = p_organization_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sale not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_sale.store_id <> p_store_id THEN
    RAISE EXCEPTION 'Sale does not belong to store' USING ERRCODE = '22023';
  END IF;

  v_payload_hash := md5(
    coalesce(p_tenders::text, '[]') || '|' || coalesce(trim(p_note), '') || '|' || p_sale_id::text
  );

  SELECT * INTO v_existing_req
  FROM public.payment_allocation_requests
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND idempotency_key = p_request_idempotency_key;

  IF FOUND THEN
    IF v_existing_req.request_hash <> v_payload_hash OR v_existing_req.sale_id <> p_sale_id THEN
      RAISE EXCEPTION 'Idempotency key reused with different payload' USING ERRCODE = '23505';
    END IF;
    RETURN v_existing_req.result;
  END IF;

  SELECT
    coalesce(sum(CASE WHEN allocation_type = 'sale_payment' THEN amount ELSE 0 END), 0)::numeric(14,2),
    coalesce(sum(CASE WHEN allocation_type = 'refund_reversal' THEN amount ELSE 0 END), 0)::numeric(14,2)
  INTO v_sale_paid, v_sale_reversed
  FROM public.payment_allocations
  WHERE organization_id = p_organization_id AND sale_id = p_sale_id;

  v_sale_outstanding := GREATEST((v_sale.total - (v_sale_paid - v_sale_reversed))::numeric(14,2), 0);

  -- Validate and compute request total first (no partial side effects before checks).
  FOR v_tender IN
    SELECT value, ordinality AS ord
    FROM jsonb_array_elements(p_tenders) WITH ORDINALITY
  LOOP
    v_method := lower(trim(coalesce(v_tender.value->>'method', '')));
    v_amount := (v_tender.value->>'amount')::numeric(14,2);
    IF v_method NOT IN ('cash', 'upi', 'card', 'bank', 'credit') THEN
      RAISE EXCEPTION 'Invalid tender method: %', v_method USING ERRCODE = '22023';
    END IF;
    IF v_amount IS NULL OR v_amount <= 0 THEN
      RAISE EXCEPTION 'Tender amount must be positive' USING ERRCODE = '22023';
    END IF;
    IF v_method = 'credit' THEN
      v_customer_id := COALESCE((v_tender.value->>'customer_id')::uuid, v_sale.customer_id);
      IF v_customer_id IS NULL THEN
        RAISE EXCEPTION 'Credit tender requires a customer' USING ERRCODE = '22023';
      END IF;
    END IF;
    v_request_total := (v_request_total + v_amount)::numeric(14,2);
  END LOOP;

  -- D-008: reject overpayment.
  IF v_request_total > v_sale_outstanding THEN
    RAISE EXCEPTION 'Overpayment rejected: tender total % exceeds outstanding %', v_request_total, v_sale_outstanding
      USING ERRCODE = '22023';
  END IF;

  -- Apply tenders.
  v_result_tenders := '[]'::jsonb;
  FOR v_tender IN
    SELECT value, ordinality AS ord
    FROM jsonb_array_elements(p_tenders) WITH ORDINALITY
  LOOP
    v_method := lower(trim(v_tender.value->>'method'));
    v_amount := (v_tender.value->>'amount')::numeric(14,2);
    v_external_ref := nullif(trim(coalesce(v_tender.value->>'external_reference', '')), '');
    v_tender_note := nullif(trim(coalesce(v_tender.value->>'note', '')), '');
    v_customer_id := CASE
      WHEN v_method = 'credit' THEN COALESCE((v_tender.value->>'customer_id')::uuid, v_sale.customer_id)
      ELSE (v_tender.value->>'customer_id')::uuid
    END;
    v_tender_idempotency_key := COALESCE(
      (v_tender.value->>'idempotency_key')::uuid,
      (md5(p_request_idempotency_key::text || ':' || v_tender.ord::text || ':' || v_method || ':' || v_amount::text))::uuid
    );

    -- Per-tender idempotency (same store scope).
    SELECT * INTO v_existing_tender
    FROM public.payment_tenders
    WHERE organization_id = p_organization_id
      AND store_id = p_store_id
      AND idempotency_key = v_tender_idempotency_key;

    IF FOUND THEN
      IF v_existing_tender.sale_id <> p_sale_id
         OR v_existing_tender.method <> v_method
         OR v_existing_tender.amount <> v_amount
         OR coalesce(v_existing_tender.external_reference, '') <> coalesce(v_external_ref, '')
         OR v_existing_tender.customer_id IS DISTINCT FROM v_customer_id THEN
        RAISE EXCEPTION 'Tender idempotency key reused with different payload' USING ERRCODE = '23505';
      END IF;
      v_tender_row := v_existing_tender;
    ELSE
      -- Credit tender: enforce approved customer limit by posting ledger charge.
      -- The E09 RPC locks customer row and checks balance+amount <= limit; also rejects archived.
      IF v_method = 'credit' THEN
        PERFORM public.post_customer_ledger_entry(
          p_organization_id,
          p_store_id,
          v_customer_id,
          'charge',
          v_amount,
          (md5(v_tender_idempotency_key::text || ':credit-ledger'))::uuid,
          'sale_tender',
          p_sale_id,
          coalesce(v_tender_note, 'Credit tender for sale')
        );
      END IF;

      v_tender_status := CASE
        WHEN v_method IN ('cash', 'bank') THEN 'settled'
        WHEN v_method = 'credit' THEN 'settled'
        ELSE 'pending' -- upi/card treated as pending until verified by reconciliation flow
      END;

      INSERT INTO public.payment_tenders (
        organization_id, store_id, sale_id, customer_id, method, amount, currency,
        settlement_status, external_reference, idempotency_key, request_hash, recorded_by, metadata
      ) VALUES (
        p_organization_id, p_store_id, p_sale_id, v_customer_id, v_method, v_amount, 'INR',
        v_tender_status, v_external_ref, v_tender_idempotency_key, v_payload_hash, v_actor,
        jsonb_build_object('source', 'record_sale_tenders')
      )
      RETURNING * INTO v_tender_row;

      INSERT INTO public.payment_allocations (
        organization_id, store_id, tender_id, sale_id, allocation_type, amount,
        reference_type, reference_id, idempotency_key, actor_id, note
      ) VALUES (
        p_organization_id, p_store_id, v_tender_row.id, p_sale_id, 'sale_payment', v_amount,
        'sale', p_sale_id,
        (md5(v_tender_idempotency_key::text || ':alloc:sale_payment'))::uuid,
        v_actor, coalesce(v_tender_note, '')
      )
      RETURNING * INTO v_alloc_row;

      PERFORM public.record_audit_event(
        p_organization_id, p_store_id, v_actor,
        'payment_tender', v_tender_row.id, 'create',
        NULL,
        jsonb_build_object(
          'sale_id', p_sale_id,
          'method', v_method,
          'amount', v_amount,
          'settlement_status', v_tender_status,
          'allocation_id', v_alloc_row.id
        ),
        coalesce(v_tender_note, p_note, 'Sale tender recorded')
      );
    END IF;

    v_result_tenders := v_result_tenders || jsonb_build_object(
      'tender_id', v_tender_row.id,
      'method', v_tender_row.method,
      'amount', v_tender_row.amount,
      'settlement_status', v_tender_row.settlement_status,
      'idempotency_key', v_tender_row.idempotency_key
    );
  END LOOP;

  -- Refresh totals and update sale payment status.
  SELECT
    coalesce(sum(CASE WHEN allocation_type = 'sale_payment' THEN amount ELSE 0 END), 0)::numeric(14,2),
    coalesce(sum(CASE WHEN allocation_type = 'refund_reversal' THEN amount ELSE 0 END), 0)::numeric(14,2)
  INTO v_sale_paid, v_sale_reversed
  FROM public.payment_allocations
  WHERE organization_id = p_organization_id AND sale_id = p_sale_id;

  v_new_paid := (v_sale_paid - v_sale_reversed)::numeric(14,2);
  v_status := CASE
    WHEN v_new_paid <= 0 THEN 'unpaid'
    WHEN v_new_paid < v_sale.total THEN 'partially_paid'
    ELSE 'paid'
  END;

  UPDATE public.sales
  SET payment_status = v_status
  WHERE id = p_sale_id AND organization_id = p_organization_id;

  -- Return/store request result for idempotent replay.
  INSERT INTO public.payment_allocation_requests (
    organization_id, store_id, sale_id, idempotency_key, request_hash, result, created_by
  ) VALUES (
    p_organization_id, p_store_id, p_sale_id, p_request_idempotency_key, v_payload_hash,
    jsonb_build_object(
      'sale_id', p_sale_id,
      'sale_total', v_sale.total,
      'paid_amount', v_sale_paid,
      'reversed_amount', v_sale_reversed,
      'net_paid_amount', v_new_paid,
      'due_amount', GREATEST((v_sale.total - v_new_paid)::numeric(14,2), 0),
      'payment_status', v_status,
      'tenders', v_result_tenders
    ),
    v_actor
  )
  ON CONFLICT (organization_id, store_id, idempotency_key) DO NOTHING;

  SELECT * INTO v_existing_req
  FROM public.payment_allocation_requests
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND idempotency_key = p_request_idempotency_key;

  RETURN v_existing_req.result;
END;
$$;

REVOKE ALL ON FUNCTION public.record_sale_tenders(uuid,uuid,uuid,uuid,jsonb,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_sale_tenders(uuid,uuid,uuid,uuid,jsonb,text) TO authenticated;

COMMIT;
