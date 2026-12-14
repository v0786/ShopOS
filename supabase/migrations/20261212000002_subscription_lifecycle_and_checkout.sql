ALTER TABLE public.workspace_subscriptions
  ADD COLUMN contract_amount_annual numeric(14,2) CHECK (contract_amount_annual IS NULL OR contract_amount_annual >= 0),
  ADD COLUMN contract_terms jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(contract_terms) = 'object');
ALTER TABLE public.subscription_payment_attempts ADD COLUMN plan_change_id uuid REFERENCES public.subscription_plan_changes(id) ON DELETE RESTRICT;
ALTER TABLE public.subscription_payments ADD CONSTRAINT subscription_payments_org_id_unique UNIQUE (organization_id,id);
ALTER TABLE public.subscription_refunds ADD CONSTRAINT subscription_refunds_org_payment_fk
  FOREIGN KEY (organization_id,payment_id) REFERENCES public.subscription_payments(organization_id,id) ON DELETE RESTRICT;
ALTER TABLE public.subscription_credit_notes ADD CONSTRAINT subscription_credit_notes_org_invoice_fk
  FOREIGN KEY (organization_id,invoice_id) REFERENCES public.subscription_invoices(organization_id,id) ON DELETE RESTRICT;
CREATE UNIQUE INDEX subscription_plan_one_pending_change ON public.subscription_plan_changes(organization_id) WHERE status='pending';
CREATE UNIQUE INDEX subscription_credit_note_refund_unique ON public.subscription_credit_notes(refund_id) WHERE refund_id IS NOT NULL;

GRANT SELECT, INSERT, UPDATE ON public.subscription_invoices, public.subscription_payment_attempts,
  public.subscription_payments, public.subscription_refunds, public.subscription_credit_notes,
  public.subscription_plan_changes, public.billing_audit_log TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.subscription_invoice_number_seq, public.billing_audit_log_id_seq TO service_role;

CREATE OR REPLACE FUNCTION public.configure_platform_billing_settings(p_settings jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_actor uuid := auth.uid(); v_legal text; v_gstin text; v_state text; v_address text; v_grace integer; v_data_grace integer;
BEGIN
  IF v_actor IS NULL OR NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Platform administrator authorization required' USING ERRCODE='42501'; END IF;
  IF jsonb_typeof(p_settings) <> 'object' THEN RAISE EXCEPTION 'Billing settings must be an object' USING ERRCODE='22023'; END IF;
  v_legal := nullif(trim(p_settings->>'legal_name'),'');
  v_gstin := upper(coalesce(trim(p_settings->>'gstin'),''));
  v_state := coalesce(trim(p_settings->>'state_code'),'');
  v_address := coalesce(trim(p_settings->>'billing_address'),'');
  v_grace := coalesce((p_settings->>'grace_period_days')::integer,7);
  v_data_grace := coalesce((p_settings->>'data_access_grace_days')::integer,365);
  IF v_gstin <> '' AND v_gstin !~ '^[0-9]{2}[A-Z0-9]{13}$' THEN RAISE EXCEPTION 'GSTIN format is invalid' USING ERRCODE='22023'; END IF;
  IF v_state <> '' AND v_state !~ '^[0-9]{2}$' THEN RAISE EXCEPTION 'State code must contain two digits' USING ERRCODE='22023'; END IF;
  IF v_grace NOT BETWEEN 0 AND 90 OR v_data_grace NOT BETWEEN 0 AND 3650 THEN RAISE EXCEPTION 'Configured grace periods are out of range' USING ERRCODE='22023'; END IF;
  UPDATE public.platform_billing_settings SET legal_name=coalesce(v_legal,''),gstin=v_gstin,state_code=v_state,
    billing_address=v_address,grace_period_days=v_grace,data_access_grace_days=v_data_grace,updated_by=v_actor,updated_at=now()
  WHERE singleton=true;
  INSERT INTO public.billing_audit_log(actor_id,action,entity_type,entity_id,details)
  VALUES(v_actor,'platform_billing_settings_updated','platform_billing_settings','singleton',jsonb_build_object('state_code',v_state,'grace_period_days',v_grace));
END;
$$;
REVOKE ALL ON FUNCTION public.configure_platform_billing_settings(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.configure_platform_billing_settings(jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.start_subscription_checkout(
  p_organization_id uuid, p_plan_id text, p_billing_interval text, p_idempotency_key text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_actor uuid := auth.uid(); v_plan public.subscription_plans; v_version public.subscription_plan_versions;
  v_sub public.workspace_subscriptions; v_settings public.platform_billing_settings; v_buyer public.organization_business_settings;
  v_base numeric(14,2); v_taxable numeric(14,2); v_tax numeric(14,2); v_total numeric(14,2);
  v_cgst numeric(14,2); v_sgst numeric(14,2); v_igst numeric(14,2); v_amount_paise bigint;
  v_attempt uuid; v_invoice uuid; v_change uuid; v_invoice_number text; v_change_type text;
  v_existing public.subscription_payment_attempts; v_item_name text;
BEGIN
  IF v_actor IS NULL OR NOT public.has_org_role(p_organization_id,ARRAY['owner','admin']) THEN
    RAISE EXCEPTION 'Active workspace owner or admin permission required' USING ERRCODE='42501';
  END IF;
  IF p_idempotency_key IS NULL OR char_length(p_idempotency_key) NOT BETWEEN 8 AND 128 THEN
    RAISE EXCEPTION 'A valid idempotency key is required' USING ERRCODE='22023';
  END IF;
  -- Serialize all checkout requests for the workspace before inspecting open attempts.
  SELECT * INTO v_sub FROM public.workspace_subscriptions WHERE organization_id=p_organization_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Workspace subscription is not initialized' USING ERRCODE='23503'; END IF;
  SELECT * INTO v_existing FROM public.subscription_payment_attempts
    WHERE organization_id=p_organization_id AND idempotency_key=p_idempotency_key;
  IF FOUND THEN
    RETURN jsonb_build_object('attempt_id',v_existing.id,'invoice_id',v_existing.invoice_id,'status',v_existing.status,
      'provider_order_id',v_existing.provider_order_id,'amount_paise',v_existing.amount_paise,'currency',v_existing.currency,
      'receipt',v_existing.provider_receipt,'created_at',v_existing.created_at);
  END IF;
  IF EXISTS (SELECT 1 FROM public.subscription_payment_attempts a WHERE a.organization_id=p_organization_id AND a.status IN ('creating_order','created','authorized','creation_unknown')) THEN
    RAISE EXCEPTION 'A checkout is already pending for this workspace' USING ERRCODE='55P03';
  END IF;
  SELECT * INTO v_plan FROM public.subscription_plans WHERE plan_id=p_plan_id AND is_active=true;
  IF NOT FOUND THEN RAISE EXCEPTION 'Selected plan is unavailable' USING ERRCODE='22023'; END IF;
  SELECT * INTO v_version FROM public.subscription_plan_versions WHERE plan_id=v_plan.plan_id AND version=v_plan.current_version;
  IF v_version.billing_interval <> 'annual' OR p_billing_interval NOT IN ('annual','monthly') THEN
    RAISE EXCEPTION 'This plan uses contract or no-payment billing' USING ERRCODE='22023';
  END IF;
  IF p_billing_interval='monthly' AND (NOT v_version.monthly_checkout_enabled OR v_version.monthly_checkout_amount IS NULL
      OR p_plan_id='startup') THEN RAISE EXCEPTION 'Monthly checkout is not enabled for this plan' USING ERRCODE='22023'; END IF;
  IF p_billing_interval='annual' AND (v_version.annual_base_amount IS NULL OR v_version.annual_base_amount <= 0) THEN
    RAISE EXCEPTION 'Annual pricing is not configured for this plan' USING ERRCODE='22023';
  END IF;
  IF p_billing_interval='monthly' AND v_version.monthly_checkout_amount <= 0 THEN RAISE EXCEPTION 'Monthly price must be positive' USING ERRCODE='22023'; END IF;
  IF p_billing_interval='annual' AND v_version.minimum_commitment_months < 12 THEN RAISE EXCEPTION 'Annual plans require at least a 12-month commitment' USING ERRCODE='22023'; END IF;
  IF v_version.gst_rate IS NULL THEN RAISE EXCEPTION 'Plan GST configuration is incomplete' USING ERRCODE='22023'; END IF;
  IF EXISTS (SELECT 1 FROM public.subscription_plan_changes c WHERE c.organization_id=p_organization_id AND c.status='pending') THEN
    RAISE EXCEPTION 'A plan change is already pending' USING ERRCODE='55P03';
  END IF;
  SELECT * INTO v_settings FROM public.platform_billing_settings WHERE singleton=true;
  IF v_settings.legal_name='' OR v_settings.gstin='' OR v_settings.state_code='' OR v_settings.billing_address='' THEN
    RAISE EXCEPTION 'Platform legal name, GSTIN, state and billing address must be configured before checkout' USING ERRCODE='23514';
  END IF;
  SELECT * INTO v_buyer FROM public.organization_business_settings WHERE organization_id=p_organization_id;
  IF coalesce(v_buyer.state_code,'') !~ '^[0-9]{2}$' OR trim(coalesce(v_buyer.address,''))='' THEN
    RAISE EXCEPTION 'Workspace billing address and state code are required before checkout' USING ERRCODE='23514';
  END IF;

  v_base := CASE WHEN p_billing_interval='monthly' THEN v_version.monthly_checkout_amount ELSE v_version.annual_base_amount END;
  IF v_version.gst_treatment='inclusive' AND v_version.gst_rate>0 THEN
    v_taxable := round(v_base/(1+v_version.gst_rate/100),2);
    v_tax := v_base-v_taxable;
    v_total := v_base;
  ELSE
    v_taxable := v_base;
    v_tax := round(v_taxable*v_version.gst_rate/100,2);
    v_total := v_taxable+v_tax;
  END IF;
  IF v_settings.state_code=v_buyer.state_code THEN
    v_cgst := round(v_tax/2,2); v_sgst := v_tax-v_cgst; v_igst := 0;
  ELSE v_cgst := 0; v_sgst := 0; v_igst := v_tax;
  END IF;
  v_amount_paise := round(v_total*100)::bigint;
  v_change_type := CASE WHEN v_sub.plan_id=p_plan_id THEN 'renewal'
    WHEN v_sub.plan_id='free' THEN 'initial'
    ELSE 'upgrade' END;
  v_attempt := gen_random_uuid();
  v_invoice := gen_random_uuid();
  v_invoice_number := 'UOS-'||to_char(now() AT TIME ZONE 'UTC','YYYY')||'-'||lpad(nextval('public.subscription_invoice_number_seq')::text,7,'0');
  v_item_name := v_plan.name||CASE WHEN p_billing_interval='annual' THEN ' annual subscription' ELSE ' monthly subscription' END;

  INSERT INTO public.subscription_invoices(
    id,invoice_number,organization_id,subscription_id,plan_id,plan_version,status,billing_interval,
    taxable_amount,gst_rate,cgst_amount,sgst_amount,igst_amount,total_amount,amount_paise,tax_snapshot,
    line_snapshot,seller_snapshot,buyer_snapshot,created_by
  ) VALUES (
    v_invoice,v_invoice_number,p_organization_id,v_sub.id,p_plan_id,v_version.version,'issued',p_billing_interval,
    v_taxable,v_version.gst_rate,v_cgst,v_sgst,v_igst,v_total,v_amount_paise,
    jsonb_build_object('rate',v_version.gst_rate,'treatment',v_version.gst_treatment,'place_of_supply',v_buyer.state_code,
      'seller_state',v_settings.state_code,'cgst',v_cgst,'sgst',v_sgst,'igst',v_igst),
    jsonb_build_array(jsonb_build_object('description',v_item_name,'plan_id',p_plan_id,'plan_version',v_version.version,
      'billing_interval',p_billing_interval,'quantity',1,'taxable_amount',v_taxable,'total',v_total)),
    jsonb_build_object('legal_name',v_settings.legal_name,'gstin',v_settings.gstin,'state_code',v_settings.state_code,'address',v_settings.billing_address),
    jsonb_build_object('legal_name',coalesce(nullif(trim(v_buyer.legal_name),''),nullif(trim(v_buyer.shop_name),''),v_plan.name),
      'gstin',coalesce(v_buyer.gstin,''),'state_code',v_buyer.state_code,'address',v_buyer.address),v_actor
  );
  INSERT INTO public.subscription_plan_changes(organization_id,from_plan_id,from_plan_version,to_plan_id,to_plan_version,
    change_type,effective_at,status,actor_id)
  VALUES(p_organization_id,v_sub.plan_id,v_sub.plan_version,p_plan_id,v_version.version,v_change_type,now(),'pending',v_actor)
  RETURNING id INTO v_change;
  INSERT INTO public.subscription_payment_attempts(
    id,organization_id,invoice_id,plan_id,plan_version,change_type,status,idempotency_key,
    provider_receipt,amount_paise,currency,created_by,plan_change_id
  ) VALUES(
    v_attempt,p_organization_id,v_invoice,p_plan_id,v_version.version,v_change_type,'creating_order',p_idempotency_key,
    'UOS'||replace(v_attempt::text,'-',''),v_amount_paise,'INR',v_actor,v_change
  );
  INSERT INTO public.billing_audit_log(actor_id,organization_id,action,entity_type,entity_id,details)
  VALUES(v_actor,p_organization_id,'checkout_started','subscription_payment_attempt',v_attempt::text,
    jsonb_build_object('plan_id',p_plan_id,'plan_version',v_version.version,'interval',p_billing_interval,'amount_paise',v_amount_paise));
  RETURN jsonb_build_object('attempt_id',v_attempt,'invoice_id',v_invoice,'status','creating_order',
    'amount_paise',v_amount_paise,'currency','INR','receipt','UOS'||replace(v_attempt::text,'-',''));
END;
$$;
REVOKE ALL ON FUNCTION public.start_subscription_checkout(uuid,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_subscription_checkout(uuid,text,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.mark_razorpay_order_created(p_attempt_id uuid,p_order_id text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_attempt public.subscription_payment_attempts;
BEGIN
  IF char_length(coalesce(p_order_id,'')) NOT BETWEEN 8 AND 64 THEN RAISE EXCEPTION 'Provider order id is invalid' USING ERRCODE='22023'; END IF;
  SELECT * INTO v_attempt FROM public.subscription_payment_attempts WHERE id=p_attempt_id FOR UPDATE;
  IF NOT FOUND OR v_attempt.status NOT IN ('creating_order','created') THEN RAISE EXCEPTION 'Payment attempt is not open' USING ERRCODE='23514'; END IF;
  IF v_attempt.provider_order_id IS NOT NULL AND v_attempt.provider_order_id<>p_order_id THEN RAISE EXCEPTION 'Provider order id cannot be replaced' USING ERRCODE='23514'; END IF;
  UPDATE public.subscription_payment_attempts SET provider_order_id=p_order_id,status='created',updated_at=now() WHERE id=p_attempt_id;
END;
$$;
REVOKE ALL ON FUNCTION public.mark_razorpay_order_created(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_razorpay_order_created(uuid,text) TO service_role;

CREATE OR REPLACE FUNCTION public.record_razorpay_payment(
  p_attempt_id uuid,p_order_id text,p_payment_id text,p_amount_paise bigint,p_currency text,
  p_payment_status text,p_method text,p_captured_at timestamptz,p_provider_snapshot jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_attempt public.subscription_payment_attempts; v_invoice public.subscription_invoices; v_sub public.workspace_subscriptions;
  v_version public.subscription_plan_versions; v_end timestamptz; v_paid uuid;
BEGIN
  IF p_payment_status<>'captured' OR p_currency<>'INR' OR p_amount_paise<=0 OR jsonb_typeof(p_provider_snapshot)<>'object' THEN
    RAISE EXCEPTION 'Provider payment has not been verified as a captured INR payment' USING ERRCODE='22023';
  END IF;
  SELECT * INTO v_attempt FROM public.subscription_payment_attempts WHERE id=p_attempt_id FOR UPDATE;
  IF NOT FOUND OR v_attempt.provider_order_id IS DISTINCT FROM p_order_id THEN RAISE EXCEPTION 'Payment does not match a pending workspace order' USING ERRCODE='23514'; END IF;
  IF v_attempt.status='paid' THEN
    SELECT id INTO v_paid FROM public.subscription_payments WHERE attempt_id=p_attempt_id;
    IF v_attempt.provider_payment_id=p_payment_id THEN RETURN jsonb_build_object('status','paid','payment_id',v_paid,'duplicate',true); END IF;
    RAISE EXCEPTION 'This order already has a successful payment' USING ERRCODE='23514';
  END IF;
  IF v_attempt.status NOT IN ('created','authorized') OR v_attempt.amount_paise<>p_amount_paise OR v_attempt.currency<>p_currency THEN
    RAISE EXCEPTION 'Provider payment amount, currency, or state does not match the local order' USING ERRCODE='23514';
  END IF;
  SELECT * INTO v_invoice FROM public.subscription_invoices WHERE id=v_attempt.invoice_id FOR UPDATE;
  IF v_invoice.amount_paise<>p_amount_paise THEN RAISE EXCEPTION 'Payment amount differs from invoice snapshot' USING ERRCODE='23514'; END IF;
  SELECT * INTO v_sub FROM public.workspace_subscriptions WHERE organization_id=v_attempt.organization_id FOR UPDATE;
  SELECT * INTO v_version FROM public.subscription_plan_versions WHERE plan_id=v_attempt.plan_id AND version=v_attempt.plan_version;
  v_end := now() + CASE WHEN v_invoice.billing_interval='monthly' THEN interval '1 month' ELSE interval '1 year' END;
  INSERT INTO public.subscription_payments(organization_id,invoice_id,attempt_id,provider,provider_payment_id,provider_order_id,
    amount_paise,currency,status,method,captured_at,provider_snapshot)
  VALUES(v_attempt.organization_id,v_attempt.invoice_id,v_attempt.id,'razorpay',p_payment_id,p_order_id,p_amount_paise,
    p_currency,'captured',CASE WHEN p_method IN ('upi','card','netbanking','wallet') THEN p_method ELSE 'other' END,
    coalesce(p_captured_at,now()),p_provider_snapshot) RETURNING id INTO v_paid;
  UPDATE public.subscription_payment_attempts SET status='paid',provider_payment_id=p_payment_id,
    payment_method=p_method,updated_at=now() WHERE id=p_attempt_id;
  UPDATE public.subscription_invoices SET status='paid',paid_at=now() WHERE id=v_invoice.id;
  UPDATE public.workspace_subscriptions SET plan_id=v_attempt.plan_id,plan_version=v_attempt.plan_version,
    status='active',billing_interval=v_invoice.billing_interval,current_period_start=now(),current_period_end=v_end,
    trial_ends_at=NULL,grace_period_ends_at=NULL,commitment_ends_at=now()+make_interval(months=>v_version.minimum_commitment_months),
    renewal_at=v_end,cancel_at_period_end=false,canceled_at=NULL,updated_at=now()
  WHERE organization_id=v_attempt.organization_id;
  UPDATE public.subscription_plan_changes SET status='applied',effective_at=now(),applied_at=now()
    WHERE id=v_attempt.plan_change_id AND status='pending';
  INSERT INTO public.billing_audit_log(organization_id,action,entity_type,entity_id,details)
    VALUES(v_attempt.organization_id,'payment_captured','subscription_payment',v_paid::text,
      jsonb_build_object('invoice_id',v_invoice.id,'amount_paise',p_amount_paise,'provider','razorpay'));
  RETURN jsonb_build_object('status','paid','payment_id',v_paid,'duplicate',false);
END;
$$;
REVOKE ALL ON FUNCTION public.record_razorpay_payment(uuid,text,text,bigint,text,text,text,timestamptz,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_razorpay_payment(uuid,text,text,bigint,text,text,text,timestamptz,jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.process_razorpay_webhook(
  p_event_id text,p_event_type text,p_order_id text,p_payment_id text,p_amount_paise bigint,
  p_currency text,p_payment_status text,p_method text,p_captured_at timestamptz,p_payload_summary jsonb
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_inserted integer; v_attempt_id uuid; v_result jsonb;
BEGIN
  IF p_event_id IS NULL OR char_length(p_event_id) NOT BETWEEN 1 AND 128 OR jsonb_typeof(p_payload_summary)<>'object' THEN
    RAISE EXCEPTION 'Webhook event metadata is invalid' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.subscription_webhook_events(provider,event_id,event_type,provider_order_id,provider_payment_id)
  VALUES('razorpay',p_event_id,p_event_type,p_order_id,p_payment_id) ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  IF v_inserted=0 THEN RETURN jsonb_build_object('status','duplicate'); END IF;
  IF p_event_type IN ('payment.captured','order.paid') AND p_payment_status='captured' THEN
    SELECT id INTO v_attempt_id FROM public.subscription_payment_attempts WHERE provider_order_id=p_order_id;
    IF v_attempt_id IS NULL THEN
      UPDATE public.subscription_webhook_events SET status='ignored',processed_at=now() WHERE provider='razorpay' AND event_id=p_event_id;
      RETURN jsonb_build_object('status','ignored');
    END IF;
    v_result := public.record_razorpay_payment(v_attempt_id,p_order_id,p_payment_id,p_amount_paise,p_currency,
      p_payment_status,p_method,p_captured_at,p_payload_summary);
  ELSIF p_event_type='payment.failed' THEN
    -- A Razorpay order can be retried after one declined payment. Keep the
    -- workspace attempt open so the same order remains resumable.
    UPDATE public.subscription_payment_attempts SET failure_description='A provider payment attempt failed; order remains open.',updated_at=now()
    WHERE provider_order_id=p_order_id AND status IN ('created','authorized');
    INSERT INTO public.billing_audit_log(organization_id,action,entity_type,entity_id,details)
      SELECT organization_id,'provider_payment_failed','subscription_payment_attempt',id::text,
        jsonb_build_object('provider','razorpay','event_id',p_event_id,'payment_id',p_payment_id)
      FROM public.subscription_payment_attempts WHERE provider_order_id=p_order_id;
    v_result := jsonb_build_object('status','failed');
  ELSE
    v_result := jsonb_build_object('status','ignored');
  END IF;
  UPDATE public.subscription_webhook_events SET status=CASE WHEN v_result->>'status'='ignored' THEN 'ignored' ELSE 'processed' END,
    processed_at=now() WHERE provider='razorpay' AND event_id=p_event_id;
  RETURN v_result;
EXCEPTION WHEN OTHERS THEN
  UPDATE public.subscription_webhook_events SET status='failed',failure_code=SQLSTATE,processed_at=now()
    WHERE provider='razorpay' AND event_id=p_event_id;
  RAISE;
END;
$$;
REVOKE ALL ON FUNCTION public.process_razorpay_webhook(text,text,text,text,bigint,text,text,text,timestamptz,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_razorpay_webhook(text,text,text,text,bigint,text,text,text,timestamptz,jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.request_subscription_cancellation(p_organization_id uuid)
RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_sub public.workspace_subscriptions; v_effective timestamptz;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_org_role(p_organization_id,ARRAY['owner','admin']) THEN RAISE EXCEPTION 'Workspace owner/admin permission required' USING ERRCODE='42501'; END IF;
  SELECT * INTO v_sub FROM public.workspace_subscriptions WHERE organization_id=p_organization_id FOR UPDATE;
  IF v_sub.status NOT IN ('active','trialing','contract','past_due') THEN RAISE EXCEPTION 'Subscription cannot be canceled in its current state' USING ERRCODE='23514'; END IF;
  IF v_sub.commitment_ends_at>now() AND v_sub.current_period_end<v_sub.commitment_ends_at THEN
    RAISE EXCEPTION 'The minimum subscription commitment ends on %',v_sub.commitment_ends_at USING ERRCODE='23514';
  END IF;
  v_effective := coalesce(v_sub.current_period_end,v_sub.trial_ends_at,now());
  UPDATE public.workspace_subscriptions SET cancel_at_period_end=true,updated_at=now() WHERE organization_id=p_organization_id;
  INSERT INTO public.billing_audit_log(actor_id,organization_id,action,entity_type,entity_id,details)
    VALUES(auth.uid(),p_organization_id,'cancellation_scheduled','workspace_subscription',v_sub.id::text,jsonb_build_object('effective_at',v_effective));
  RETURN v_effective;
END;
$$;
REVOKE ALL ON FUNCTION public.request_subscription_cancellation(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_subscription_cancellation(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.schedule_workspace_downgrade(p_organization_id uuid,p_plan_id text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_sub public.workspace_subscriptions; v_plan public.subscription_plans; v_change uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_org_role(p_organization_id,ARRAY['owner','admin']) THEN RAISE EXCEPTION 'Workspace owner/admin permission required' USING ERRCODE='42501'; END IF;
  SELECT * INTO v_sub FROM public.workspace_subscriptions WHERE organization_id=p_organization_id FOR UPDATE;
  SELECT * INTO v_plan FROM public.subscription_plans WHERE plan_id=p_plan_id AND is_active=true;
  IF NOT FOUND OR (v_plan.display_order >= (SELECT display_order FROM public.subscription_plans WHERE plan_id=v_sub.plan_id)) THEN
    RAISE EXCEPTION 'Downgrade target must be an active lower tier' USING ERRCODE='22023';
  END IF;
  IF v_sub.status NOT IN ('active','contract','trialing','past_due') THEN RAISE EXCEPTION 'Subscription cannot be downgraded in its current state' USING ERRCODE='23514'; END IF;
  IF EXISTS (SELECT 1 FROM public.subscription_plan_changes WHERE organization_id=p_organization_id AND status='pending') THEN
    RAISE EXCEPTION 'A plan change is already pending' USING ERRCODE='55P03';
  END IF;
  INSERT INTO public.subscription_plan_changes(organization_id,from_plan_id,from_plan_version,to_plan_id,to_plan_version,
    change_type,effective_at,status,actor_id)
  VALUES(p_organization_id,v_sub.plan_id,v_sub.plan_version,p_plan_id,v_plan.current_version,'downgrade',
    coalesce(v_sub.current_period_end,v_sub.trial_ends_at,now()),'pending',auth.uid()) RETURNING id INTO v_change;
  INSERT INTO public.billing_audit_log(actor_id,organization_id,action,entity_type,entity_id,details)
  VALUES(auth.uid(),p_organization_id,'downgrade_scheduled','subscription_plan_change',v_change::text,jsonb_build_object('plan_id',p_plan_id));
  RETURN v_change;
END;
$$;
REVOKE ALL ON FUNCTION public.schedule_workspace_downgrade(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.schedule_workspace_downgrade(uuid,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.run_subscription_maintenance()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_sub public.workspace_subscriptions; v_settings public.platform_billing_settings; v_processed integer := 0;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Platform administrator authorization required' USING ERRCODE='42501'; END IF;
  SELECT * INTO v_settings FROM public.platform_billing_settings WHERE singleton=true;
  FOR v_sub IN SELECT * FROM public.workspace_subscriptions WHERE
    (status='trialing' AND trial_ends_at<=now()) OR (status IN ('active','contract') AND current_period_end<=now())
      OR (status='past_due' AND grace_period_ends_at<=now())
    FOR UPDATE SKIP LOCKED
  LOOP
    IF v_sub.status='active' AND NOT v_sub.cancel_at_period_end THEN
      UPDATE public.workspace_subscriptions SET status='past_due',grace_period_ends_at=now()+make_interval(days=>v_settings.grace_period_days),updated_at=now()
      WHERE organization_id=v_sub.organization_id;
    ELSE
      UPDATE public.workspace_subscriptions SET plan_id='free',plan_version=1,status='free',billing_interval='none',
        current_period_start=NULL,current_period_end=NULL,renewal_at=NULL,grace_period_ends_at=NULL,trial_ends_at=NULL,
        commitment_ends_at=NULL,cancel_at_period_end=false,updated_at=now()
      WHERE organization_id=v_sub.organization_id;
      UPDATE public.subscription_plan_changes SET status='applied',applied_at=now()
        WHERE organization_id=v_sub.organization_id AND status='pending' AND effective_at<=now();
    END IF;
    INSERT INTO public.billing_audit_log(organization_id,action,entity_type,entity_id,details)
      VALUES(v_sub.organization_id,'subscription_maintenance','workspace_subscription',v_sub.id::text,jsonb_build_object('previous_status',v_sub.status));
    v_processed := v_processed+1;
  END LOOP;
  RETURN v_processed;
END;
$$;
REVOKE ALL ON FUNCTION public.run_subscription_maintenance() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.run_subscription_maintenance() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.assign_workspace_enterprise_contract(
  p_organization_id uuid,p_annual_base numeric,p_gst_rate numeric,p_contract_reference text,
  p_period_start timestamptz,p_period_end timestamptz,p_terms jsonb
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_actor uuid:=auth.uid(); v_sub public.workspace_subscriptions; v_plan public.subscription_plans;
  v_settings public.platform_billing_settings; v_buyer public.organization_business_settings;
  v_taxable numeric(14,2); v_tax numeric(14,2); v_cgst numeric(14,2); v_sgst numeric(14,2); v_igst numeric(14,2);
  v_total numeric(14,2); v_invoice uuid; v_invoice_no text; v_change uuid;
BEGIN
  IF v_actor IS NULL OR NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Platform administrator authorization required' USING ERRCODE='42501'; END IF;
  IF p_annual_base<=0 OR p_gst_rate NOT BETWEEN 0 AND 100 OR char_length(trim(p_contract_reference))=0
     OR p_period_end<=p_period_start OR jsonb_typeof(p_terms)<>'object' THEN RAISE EXCEPTION 'Enterprise contract details are invalid' USING ERRCODE='22023'; END IF;
  SELECT * INTO v_plan FROM public.subscription_plans WHERE plan_id='enterprise' AND is_active;
  SELECT * INTO v_sub FROM public.workspace_subscriptions WHERE organization_id=p_organization_id FOR UPDATE;
  SELECT * INTO v_settings FROM public.platform_billing_settings WHERE singleton=true;
  SELECT * INTO v_buyer FROM public.organization_business_settings WHERE organization_id=p_organization_id;
  IF v_settings.legal_name='' OR v_settings.gstin='' OR v_settings.state_code='' OR v_buyer.state_code !~ '^[0-9]{2}$' THEN
    RAISE EXCEPTION 'Seller and workspace tax details must be configured before contract invoicing' USING ERRCODE='23514';
  END IF;
  v_taxable:=p_annual_base; v_tax:=round(v_taxable*p_gst_rate/100,2); v_total:=v_taxable+v_tax;
  IF v_settings.state_code=v_buyer.state_code THEN v_cgst:=round(v_tax/2,2);v_sgst:=v_tax-v_cgst;v_igst:=0;
  ELSE v_cgst:=0;v_sgst:=0;v_igst:=v_tax; END IF;
  v_invoice:=gen_random_uuid();
  v_invoice_no:='UOS-'||to_char(now() AT TIME ZONE 'UTC','YYYY')||'-'||lpad(nextval('public.subscription_invoice_number_seq')::text,7,'0');
  INSERT INTO public.subscription_invoices(id,invoice_number,organization_id,subscription_id,plan_id,plan_version,status,billing_interval,
    taxable_amount,gst_rate,cgst_amount,sgst_amount,igst_amount,total_amount,amount_paise,tax_snapshot,line_snapshot,
    seller_snapshot,buyer_snapshot,created_by)
  VALUES(v_invoice,v_invoice_no,p_organization_id,v_sub.id,'enterprise',v_plan.current_version,'issued','contract',v_taxable,p_gst_rate,
    v_cgst,v_sgst,v_igst,v_total,round(v_total*100)::bigint,
    jsonb_build_object('rate',p_gst_rate,'treatment','exclusive','place_of_supply',v_buyer.state_code,'seller_state',v_settings.state_code,'cgst',v_cgst,'sgst',v_sgst,'igst',v_igst),
    jsonb_build_array(jsonb_build_object('description','Enterprise contract subscription','annual_base',v_taxable,'terms',p_terms)),
    jsonb_build_object('legal_name',v_settings.legal_name,'gstin',v_settings.gstin,'state_code',v_settings.state_code,'address',v_settings.billing_address),
    jsonb_build_object('legal_name',coalesce(nullif(v_buyer.legal_name,''),v_buyer.shop_name),'gstin',v_buyer.gstin,'state_code',v_buyer.state_code,'address',v_buyer.address),v_actor);
  INSERT INTO public.subscription_plan_changes(organization_id,from_plan_id,from_plan_version,to_plan_id,to_plan_version,
    change_type,effective_at,status,actor_id,applied_at)
  VALUES(p_organization_id,v_sub.plan_id,v_sub.plan_version,'enterprise',v_plan.current_version,'admin_contract',p_period_start,'applied',v_actor,now())
  RETURNING id INTO v_change;
  UPDATE public.workspace_subscriptions SET plan_id='enterprise',plan_version=v_plan.current_version,status='contract',billing_interval='contract',
    current_period_start=p_period_start,current_period_end=p_period_end,renewal_at=p_period_end,grace_period_ends_at=NULL,
    commitment_ends_at=p_period_end,contract_reference=trim(p_contract_reference),contract_amount_annual=p_annual_base,contract_terms=p_terms,updated_at=now()
  WHERE organization_id=p_organization_id;
  INSERT INTO public.billing_audit_log(actor_id,organization_id,action,entity_type,entity_id,details)
  VALUES(v_actor,p_organization_id,'enterprise_contract_assigned','workspace_subscription',v_sub.id::text,
    jsonb_build_object('invoice_id',v_invoice,'contract_reference',p_contract_reference,'annual_base',p_annual_base));
  RETURN v_invoice;
END;
$$;
REVOKE ALL ON FUNCTION public.assign_workspace_enterprise_contract(uuid,numeric,numeric,text,timestamptz,timestamptz,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_workspace_enterprise_contract(uuid,numeric,numeric,text,timestamptz,timestamptz,jsonb) TO authenticated;

-- Change an organization-scoped configuration through existing authority; account
-- membership alone never satisfies these membership checks or grants data access.
