-- Shared, append-only customer refund ledger for every vertical using sales.
-- Refunds reference a confirmed payment; stock restoration remains the separate sale-return workflow.

CREATE UNIQUE INDEX IF NOT EXISTS sale_payments_org_store_id_uidx
  ON public.sale_payments(organization_id,store_id,id);

CREATE TABLE public.sale_refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  sale_id uuid NOT NULL,
  payment_id uuid NOT NULL,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  refund_method text NOT NULL CHECK (refund_method IN ('cash','upi','card','bank_transfer','other')),
  external_reference text NOT NULL DEFAULT '',
  reason text NOT NULL CHECK (length(trim(reason)) BETWEEN 3 AND 500),
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  recorded_by uuid NOT NULL REFERENCES auth.users(id),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id,store_id,id),
  UNIQUE (organization_id,store_id,idempotency_key),
  FOREIGN KEY (organization_id,store_id,sale_id)
    REFERENCES public.sales(organization_id,store_id,id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id,store_id,payment_id)
    REFERENCES public.sale_payments(organization_id,store_id,id) ON DELETE RESTRICT
);

CREATE INDEX sale_refunds_sale_date_idx
  ON public.sale_refunds(organization_id,store_id,sale_id,recorded_at DESC);
CREATE INDEX sale_refunds_payment_idx
  ON public.sale_refunds(organization_id,store_id,payment_id);

ALTER TABLE public.sale_refunds ENABLE ROW LEVEL SECURITY;
CREATE POLICY sale_refunds_branch_read ON public.sale_refunds
  FOR SELECT TO authenticated USING (public.has_store_access(organization_id,store_id));
REVOKE ALL ON TABLE public.sale_refunds FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.sale_refunds TO authenticated;

CREATE OR REPLACE FUNCTION public.prevent_sale_refund_mutation()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  RAISE EXCEPTION 'Refund ledger entries are immutable; record a compensating entry instead'
    USING ERRCODE='23514';
END $$;
CREATE TRIGGER sale_refunds_are_immutable
  BEFORE UPDATE OR DELETE ON public.sale_refunds
  FOR EACH ROW EXECUTE FUNCTION public.prevent_sale_refund_mutation();
REVOKE ALL ON FUNCTION public.prevent_sale_refund_mutation() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.record_sale_refund(
  p_organization_id uuid,
  p_store_id uuid,
  p_sale_id uuid,
  p_payment_id uuid,
  p_amount numeric,
  p_refund_method text,
  p_external_reference text,
  p_reason text,
  p_idempotency_key uuid,
  p_request_hash text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=public
AS $$
DECLARE
  v_sale public.sales%ROWTYPE;
  v_payment public.sale_payments%ROWTYPE;
  v_existing public.sale_refunds%ROWTYPE;
  v_refunded_payment numeric(14,2);
  v_refunded_sale numeric(14,2);
  v_confirmed_sale numeric(14,2);
  v_remaining_payment numeric(14,2);
  v_refund_id uuid;
  v_status text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE='28000';
  END IF;
  IF NOT public.has_org_role(p_organization_id,ARRAY['owner','admin']) THEN
    RAISE EXCEPTION 'Only active organization owners or admins can record refunds' USING ERRCODE='42501';
  END IF;
  IF NOT public.has_store_access(p_organization_id,p_store_id)
     OR NOT EXISTS(SELECT 1 FROM public.stores WHERE organization_id=p_organization_id AND id=p_store_id AND is_active) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE='42501';
  END IF;
  IF NOT public.has_workspace_entitlement(p_organization_id,'sales') THEN
    RAISE EXCEPTION 'Sales entitlement is unavailable' USING ERRCODE='42501';
  END IF;
  IF p_sale_id IS NULL OR p_payment_id IS NULL OR p_idempotency_key IS NULL
     OR nullif(trim(p_request_hash),'') IS NULL OR p_amount IS NULL OR p_amount<=0
     OR round(p_amount,2)<>p_amount
     OR p_refund_method IS NULL OR p_refund_method NOT IN ('cash','upi','card','bank_transfer','other')
     OR length(trim(coalesce(p_reason,''))) NOT BETWEEN 3 AND 500 THEN
    RAISE EXCEPTION 'Refund details are invalid' USING ERRCODE='22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(
    p_organization_id::text||':'||p_store_id::text||':'||p_idempotency_key::text,0
  ));

  SELECT * INTO v_existing FROM public.sale_refunds
  WHERE organization_id=p_organization_id AND store_id=p_store_id
    AND idempotency_key=p_idempotency_key;
  IF FOUND THEN
    IF v_existing.request_hash<>trim(p_request_hash)
       OR v_existing.sale_id<>p_sale_id OR v_existing.payment_id<>p_payment_id
       OR v_existing.amount<>p_amount THEN
      RAISE EXCEPTION 'Refund idempotency key reused with a different payload' USING ERRCODE='23505';
    END IF;
    SELECT coalesce(sum(amount),0) INTO v_refunded_payment
      FROM public.sale_refunds
      WHERE organization_id=p_organization_id AND store_id=p_store_id AND payment_id=p_payment_id;
    RETURN jsonb_build_object('refund_id',v_existing.id,'amount',v_existing.amount,
      'payment_remaining',greatest((SELECT amount FROM public.sale_payments WHERE id=p_payment_id)-v_refunded_payment,0),
      'duplicate',true);
  END IF;

  SELECT * INTO v_sale FROM public.sales
  WHERE organization_id=p_organization_id AND store_id=p_store_id AND id=p_sale_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Original invoice not found' USING ERRCODE='P0002'; END IF;

  SELECT * INTO v_payment FROM public.sale_payments
  WHERE organization_id=p_organization_id AND store_id=p_store_id
    AND id=p_payment_id AND sale_id=p_sale_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment does not belong to this invoice' USING ERRCODE='22023'; END IF;
  IF v_payment.status<>'confirmed' THEN
    RAISE EXCEPTION 'Only confirmed/settled payments can be refunded' USING ERRCODE='23514';
  END IF;

  SELECT coalesce(sum(amount),0) INTO v_refunded_payment
    FROM public.sale_refunds
    WHERE organization_id=p_organization_id AND store_id=p_store_id AND payment_id=p_payment_id;
  v_remaining_payment:=v_payment.amount-v_refunded_payment;
  IF p_amount>v_remaining_payment THEN
    RAISE EXCEPTION 'Refund exceeds the confirmed payment remaining amount (%)',v_remaining_payment
      USING ERRCODE='23514';
  END IF;

  INSERT INTO public.sale_refunds(
    organization_id,store_id,sale_id,payment_id,amount,refund_method,
    external_reference,reason,idempotency_key,request_hash,recorded_by
  ) VALUES (
    p_organization_id,p_store_id,p_sale_id,p_payment_id,p_amount,p_refund_method,
    coalesce(trim(p_external_reference),''),trim(p_reason),p_idempotency_key,trim(p_request_hash),auth.uid()
  ) RETURNING id INTO v_refund_id;

  SELECT coalesce(sum(amount),0) INTO v_refunded_sale
    FROM public.sale_refunds
    WHERE organization_id=p_organization_id AND store_id=p_store_id AND sale_id=p_sale_id;
  SELECT coalesce(sum(amount),0) INTO v_confirmed_sale
    FROM public.sale_payments
    WHERE organization_id=p_organization_id AND store_id=p_store_id
      AND sale_id=p_sale_id AND status='confirmed';

  v_status:=CASE WHEN v_refunded_sale>=v_confirmed_sale AND v_confirmed_sale>0
    THEN 'refunded' ELSE 'partially_refunded' END;
  UPDATE public.sales SET payment_status=v_status
    WHERE organization_id=p_organization_id AND store_id=p_store_id AND id=p_sale_id;

  RETURN jsonb_build_object(
    'refund_id',v_refund_id,'amount',p_amount,
    'payment_remaining',v_remaining_payment-p_amount,
    'sale_refunded_total',v_refunded_sale,
    'sale_payment_status',v_status,'duplicate',false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_sale_refund(uuid,uuid,uuid,uuid,numeric,text,text,text,uuid,text)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.record_sale_refund(uuid,uuid,uuid,uuid,numeric,text,text,text,uuid,text)
  TO authenticated;

COMMENT ON TABLE public.sale_refunds IS
  'Append-only refund ledger. Each refund is capped against one confirmed original sale payment; stock returns are recorded separately.';
NOTIFY pgrst,'reload schema';
