CREATE OR REPLACE FUNCTION public.mark_razorpay_order_failure(p_attempt_id uuid,p_unknown boolean,p_code text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_attempt public.subscription_payment_attempts;
BEGIN
  SELECT * INTO v_attempt FROM public.subscription_payment_attempts WHERE id=p_attempt_id FOR UPDATE;
  IF NOT FOUND OR v_attempt.status NOT IN ('creating_order','created','creation_unknown') THEN RETURN; END IF;
  UPDATE public.subscription_payment_attempts SET status=CASE WHEN p_unknown THEN 'creation_unknown' ELSE 'failed' END,
    failure_code=left(coalesce(p_code,''),100),updated_at=now() WHERE id=p_attempt_id;
  IF NOT p_unknown THEN
    UPDATE public.subscription_invoices SET status='void' WHERE id=v_attempt.invoice_id AND status='issued';
    UPDATE public.subscription_plan_changes SET status='failed' WHERE id=v_attempt.plan_change_id AND status='pending';
  END IF;
  INSERT INTO public.billing_audit_log(actor_id,organization_id,action,entity_type,entity_id,details)
  VALUES(NULL,v_attempt.organization_id,CASE WHEN p_unknown THEN 'order_creation_unknown' ELSE 'order_creation_failed' END,
    'subscription_payment_attempt',p_attempt_id::text,jsonb_build_object('provider','razorpay','code',coalesce(p_code,'')));
END;
$$;
REVOKE ALL ON FUNCTION public.mark_razorpay_order_failure(uuid,boolean,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_razorpay_order_failure(uuid,boolean,text) TO service_role;

CREATE OR REPLACE FUNCTION public.request_subscription_refund(
  p_payment_id uuid,p_amount_paise bigint,p_reason text,p_idempotency_key text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_payment public.subscription_payments; v_refund public.subscription_refunds; v_already bigint;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Platform administrator authorization required' USING ERRCODE='42501'; END IF;
  IF p_amount_paise<=0 OR char_length(trim(coalesce(p_reason,''))) NOT BETWEEN 3 AND 500
     OR p_idempotency_key !~ '^[A-Za-z0-9_-]{10,128}$' THEN RAISE EXCEPTION 'Refund amount, reason or idempotency key is invalid' USING ERRCODE='22023'; END IF;
  SELECT * INTO v_payment FROM public.subscription_payments WHERE id=p_payment_id FOR UPDATE;
  IF NOT FOUND OR v_payment.status NOT IN ('captured','partially_refunded') THEN RAISE EXCEPTION 'Only captured subscription payments may be refunded' USING ERRCODE='23514'; END IF;
  SELECT * INTO v_refund FROM public.subscription_refunds WHERE payment_id=p_payment_id AND idempotency_key=p_idempotency_key;
  IF FOUND THEN RETURN jsonb_build_object('refund_id',v_refund.id,'status',v_refund.status,'provider_payment_id',v_payment.provider_payment_id,'amount_paise',v_refund.amount_paise); END IF;
  SELECT coalesce(sum(amount_paise),0) INTO v_already FROM public.subscription_refunds WHERE payment_id=p_payment_id AND status IN ('requested','processed');
  IF p_amount_paise > v_payment.amount_paise-v_already THEN RAISE EXCEPTION 'Refund exceeds the remaining captured amount' USING ERRCODE='23514'; END IF;
  INSERT INTO public.subscription_refunds(organization_id,payment_id,idempotency_key,amount_paise,status,reason,actor_id)
  VALUES(v_payment.organization_id,p_payment_id,p_idempotency_key,p_amount_paise,'requested',trim(p_reason),auth.uid())
  RETURNING * INTO v_refund;
  INSERT INTO public.billing_audit_log(actor_id,organization_id,action,entity_type,entity_id,details)
  VALUES(auth.uid(),v_payment.organization_id,'refund_requested','subscription_refund',v_refund.id::text,
    jsonb_build_object('amount_paise',p_amount_paise,'reason',trim(p_reason)));
  RETURN jsonb_build_object('refund_id',v_refund.id,'status',v_refund.status,'provider_payment_id',v_payment.provider_payment_id,'amount_paise',p_amount_paise);
END;
$$;
REVOKE ALL ON FUNCTION public.request_subscription_refund(uuid,bigint,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_subscription_refund(uuid,bigint,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.record_razorpay_refund_created(p_refund_id uuid,p_provider_refund_id text,p_status text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_status NOT IN ('pending','processed','failed') OR char_length(coalesce(p_provider_refund_id,'')) NOT BETWEEN 8 AND 64 THEN
    RAISE EXCEPTION 'Razorpay refund response is invalid' USING ERRCODE='22023';
  END IF;
  UPDATE public.subscription_refunds SET provider_refund_id=p_provider_refund_id,
    status=CASE WHEN p_status='failed' THEN 'failed' ELSE 'requested' END,
    processed_at=CASE WHEN p_status='processed' THEN now() ELSE NULL END
  WHERE id=p_refund_id AND status='requested';
  IF NOT FOUND THEN RAISE EXCEPTION 'Refund request is not open' USING ERRCODE='23514'; END IF;
  IF p_status='processed' THEN PERFORM public.apply_razorpay_refund(p_refund_id); END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.record_razorpay_refund_created(uuid,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_razorpay_refund_created(uuid,text,text) TO service_role;

CREATE OR REPLACE FUNCTION public.apply_razorpay_refund(p_refund_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_refund public.subscription_refunds; v_payment public.subscription_payments; v_invoice public.subscription_invoices;
  v_refunded bigint; v_taxable numeric(14,2); v_cgst numeric(14,2); v_sgst numeric(14,2); v_igst numeric(14,2);
  v_total numeric(14,2); v_credit_id uuid; v_credit_no text;
BEGIN
  SELECT * INTO v_refund FROM public.subscription_refunds WHERE id=p_refund_id FOR UPDATE;
  IF NOT FOUND OR v_refund.status<>'requested' THEN RETURN; END IF;
  SELECT * INTO v_payment FROM public.subscription_payments WHERE id=v_refund.payment_id FOR UPDATE;
  SELECT * INTO v_invoice FROM public.subscription_invoices WHERE id=v_payment.invoice_id FOR UPDATE;
  v_refunded:=v_payment.amount_refunded_paise+v_refund.amount_paise;
  IF v_refunded>v_payment.amount_paise THEN RAISE EXCEPTION 'Refund aggregate exceeds payment amount' USING ERRCODE='23514'; END IF;
  v_total:=round(v_refund.amount_paise/100.0,2);
  v_taxable:=round(v_invoice.taxable_amount*v_refund.amount_paise/v_invoice.amount_paise,2);
  v_cgst:=round(v_invoice.cgst_amount*v_refund.amount_paise/v_invoice.amount_paise,2);
  v_sgst:=round(v_invoice.sgst_amount*v_refund.amount_paise/v_invoice.amount_paise,2);
  v_igst:=v_total-v_taxable-v_cgst-v_sgst;
  IF v_invoice.igst_amount=0 THEN v_igst:=0; v_sgst:=v_total-v_taxable-v_cgst; END IF;
  UPDATE public.subscription_refunds SET status='processed',processed_at=coalesce(processed_at,now()) WHERE id=p_refund_id;
  UPDATE public.subscription_payments SET amount_refunded_paise=v_refunded,
    status=CASE WHEN v_refunded=amount_paise THEN 'refunded' ELSE 'partially_refunded' END WHERE id=v_payment.id;
  UPDATE public.subscription_payment_attempts SET status=CASE WHEN v_refunded=v_payment.amount_paise THEN 'refunded' ELSE 'partially_refunded' END,updated_at=now()
    WHERE id=v_payment.attempt_id;
  UPDATE public.subscription_invoices SET status=CASE WHEN v_refunded=v_payment.amount_paise THEN 'refunded' ELSE 'partially_refunded' END
    WHERE id=v_invoice.id;
  IF NOT EXISTS(SELECT 1 FROM public.subscription_credit_notes WHERE refund_id=p_refund_id) THEN
    v_credit_id:=gen_random_uuid();
    v_credit_no:='UOS-CN-'||to_char(now() AT TIME ZONE 'UTC','YYYY')||'-'||lpad(nextval('public.subscription_invoice_number_seq')::text,7,'0');
    INSERT INTO public.subscription_credit_notes(id,credit_note_number,organization_id,invoice_id,refund_id,reason,
      taxable_amount,cgst_amount,sgst_amount,igst_amount,total_amount,snapshot,created_by)
    VALUES(v_credit_id,v_credit_no,v_refund.organization_id,v_invoice.id,p_refund_id,v_refund.reason,v_taxable,v_cgst,v_sgst,v_igst,v_total,
      jsonb_build_object('invoice_number',v_invoice.invoice_number,'refund_id',p_refund_id,'amount_paise',v_refund.amount_paise),v_refund.actor_id);
  END IF;
  INSERT INTO public.billing_audit_log(actor_id,organization_id,action,entity_type,entity_id,details)
  VALUES(v_refund.actor_id,v_refund.organization_id,'refund_processed','subscription_refund',p_refund_id::text,
    jsonb_build_object('amount_paise',v_refund.amount_paise,'credit_note',v_credit_no));
END;
$$;
REVOKE ALL ON FUNCTION public.apply_razorpay_refund(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_razorpay_refund(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.process_razorpay_refund_webhook(
  p_event_id text,p_event_type text,p_refund_id text,p_payment_id text,p_amount_paise bigint,p_status text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_count integer; v_refund_id uuid;
BEGIN
  INSERT INTO public.subscription_webhook_events(provider,event_id,event_type,provider_payment_id)
  VALUES('razorpay',p_event_id,p_event_type,p_payment_id) ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_count=ROW_COUNT;
  IF v_count=0 THEN RETURN jsonb_build_object('status','duplicate'); END IF;
  SELECT id INTO v_refund_id FROM public.subscription_refunds WHERE provider_refund_id=p_refund_id FOR UPDATE;
  IF v_refund_id IS NULL THEN
    UPDATE public.subscription_webhook_events SET status='ignored',processed_at=now() WHERE provider='razorpay' AND event_id=p_event_id;
    RETURN jsonb_build_object('status','ignored');
  END IF;
  IF p_status='processed' THEN
    IF NOT EXISTS(SELECT 1 FROM public.subscription_refunds WHERE id=v_refund_id AND amount_paise=p_amount_paise) THEN
      RAISE EXCEPTION 'Refund webhook amount mismatch' USING ERRCODE='23514';
    END IF;
    PERFORM public.apply_razorpay_refund(v_refund_id);
  ELSIF p_status='failed' THEN
    UPDATE public.subscription_refunds SET status='failed' WHERE id=v_refund_id AND status='requested';
  END IF;
  UPDATE public.subscription_webhook_events SET status='processed',processed_at=now() WHERE provider='razorpay' AND event_id=p_event_id;
  RETURN jsonb_build_object('status',p_status);
EXCEPTION WHEN OTHERS THEN
  UPDATE public.subscription_webhook_events SET status='failed',failure_code=SQLSTATE,processed_at=now() WHERE provider='razorpay' AND event_id=p_event_id;
  RAISE;
END;
$$;
REVOKE ALL ON FUNCTION public.process_razorpay_refund_webhook(text,text,text,text,bigint,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_razorpay_refund_webhook(text,text,text,text,bigint,text) TO service_role;
