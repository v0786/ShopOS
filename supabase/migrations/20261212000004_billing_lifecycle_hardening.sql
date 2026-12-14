CREATE OR REPLACE FUNCTION public.process_razorpay_refund_webhook(
  p_event_id text,p_event_type text,p_refund_id text,p_payment_id text,p_amount_paise bigint,p_status text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_count integer; v_refund public.subscription_refunds; v_payment public.subscription_payments;
BEGIN
  IF p_status NOT IN ('processed','failed','pending') OR p_amount_paise <= 0 OR p_refund_id IS NULL OR p_payment_id IS NULL THEN
    RAISE EXCEPTION 'Refund webhook fields are invalid' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.subscription_webhook_events(provider,event_id,event_type,provider_payment_id)
  VALUES('razorpay',p_event_id,p_event_type,p_payment_id) ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_count=ROW_COUNT;
  IF v_count=0 THEN RETURN jsonb_build_object('status','duplicate'); END IF;
  SELECT * INTO v_refund FROM public.subscription_refunds WHERE provider_refund_id=p_refund_id FOR UPDATE;
  IF NOT FOUND THEN
    UPDATE public.subscription_webhook_events SET status='ignored',processed_at=now() WHERE provider='razorpay' AND event_id=p_event_id;
    RETURN jsonb_build_object('status','ignored');
  END IF;
  SELECT * INTO v_payment FROM public.subscription_payments WHERE id=v_refund.payment_id FOR UPDATE;
  IF v_payment.provider_payment_id <> p_payment_id OR v_refund.amount_paise <> p_amount_paise THEN
    RAISE EXCEPTION 'Refund webhook does not match the stored payment and amount' USING ERRCODE='23514';
  END IF;
  IF p_status='processed' THEN
    PERFORM public.apply_razorpay_refund(v_refund.id);
  ELSIF p_status='failed' THEN
    UPDATE public.subscription_refunds SET status='failed' WHERE id=v_refund.id AND status='requested';
  END IF;
  UPDATE public.subscription_webhook_events SET status=CASE WHEN p_status='pending' THEN 'received' ELSE 'processed' END,
    processed_at=CASE WHEN p_status='pending' THEN NULL ELSE now() END WHERE provider='razorpay' AND event_id=p_event_id;
  RETURN jsonb_build_object('status',p_status);
EXCEPTION WHEN OTHERS THEN
  UPDATE public.subscription_webhook_events SET status='failed',failure_code=SQLSTATE,processed_at=now()
    WHERE provider='razorpay' AND event_id=p_event_id;
  RAISE;
END;
$$;
REVOKE ALL ON FUNCTION public.process_razorpay_refund_webhook(text,text,text,text,bigint,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_razorpay_refund_webhook(text,text,text,text,bigint,text) TO service_role;

CREATE OR REPLACE FUNCTION public.run_subscription_maintenance()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_sub public.workspace_subscriptions; v_settings public.platform_billing_settings; v_change public.subscription_plan_changes;
  v_processed integer := 0; v_expire boolean;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Platform administrator authorization required' USING ERRCODE='42501'; END IF;
  SELECT * INTO v_settings FROM public.platform_billing_settings WHERE singleton=true;
  FOR v_sub IN SELECT * FROM public.workspace_subscriptions WHERE
    (status='trialing' AND trial_ends_at<=now()) OR (status IN ('active','contract') AND current_period_end<=now())
      OR (status='past_due' AND grace_period_ends_at<=now())
    FOR UPDATE SKIP LOCKED
  LOOP
    IF v_sub.status IN ('active','contract') AND NOT v_sub.cancel_at_period_end THEN
      UPDATE public.workspace_subscriptions SET status='past_due',grace_period_ends_at=now()+make_interval(days=>v_settings.grace_period_days),updated_at=now()
        WHERE organization_id=v_sub.organization_id;
    ELSE
      SELECT * INTO v_change FROM public.subscription_plan_changes WHERE organization_id=v_sub.organization_id
        AND status='pending' AND effective_at<=now() ORDER BY effective_at DESC LIMIT 1 FOR UPDATE;
      v_expire := v_sub.status='past_due' OR v_sub.cancel_at_period_end OR NOT FOUND;
      IF v_expire THEN
        UPDATE public.workspace_subscriptions SET plan_id='free',plan_version=1,status='free',billing_interval='none',
          current_period_start=NULL,current_period_end=NULL,renewal_at=NULL,grace_period_ends_at=NULL,trial_ends_at=NULL,
          commitment_ends_at=NULL,cancel_at_period_end=false,canceled_at=CASE WHEN v_sub.cancel_at_period_end THEN now() ELSE canceled_at END,updated_at=now()
          WHERE organization_id=v_sub.organization_id;
      ELSE
        IF v_change.to_plan_id <> 'free' THEN
          UPDATE public.workspace_subscriptions s SET plan_id=v_change.to_plan_id,plan_version=v_change.to_plan_version,
            status='past_due',billing_interval='annual',current_period_start=NULL,current_period_end=NULL,renewal_at=NULL,
            grace_period_ends_at=now()+make_interval(days=>v_settings.grace_period_days),trial_ends_at=NULL,
            commitment_ends_at=NULL,cancel_at_period_end=false,updated_at=now()
            WHERE s.organization_id=v_sub.organization_id;
        ELSE
        UPDATE public.workspace_subscriptions SET plan_id=v_change.to_plan_id,plan_version=v_change.to_plan_version,
          status='free',billing_interval='none',
          current_period_start=NULL,current_period_end=NULL,renewal_at=NULL,grace_period_ends_at=NULL,trial_ends_at=NULL,
          commitment_ends_at=NULL,cancel_at_period_end=false,updated_at=now()
          WHERE organization_id=v_sub.organization_id;
        END IF;
      END IF;
      UPDATE public.subscription_plan_changes SET status='applied',applied_at=now()
        WHERE organization_id=v_sub.organization_id AND status='pending' AND effective_at<=now();
    END IF;
    INSERT INTO public.billing_audit_log(organization_id,action,entity_type,entity_id,details)
      VALUES(v_sub.organization_id,'subscription_maintenance','workspace_subscription',v_sub.id::text,
        jsonb_build_object('previous_status',v_sub.status,'cancel_at_period_end',v_sub.cancel_at_period_end));
    v_processed := v_processed+1;
  END LOOP;
  RETURN v_processed;
END;
$$;
REVOKE ALL ON FUNCTION public.run_subscription_maintenance() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.run_subscription_maintenance() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.workspace_subscription_in_good_standing(p_organization_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(bool_or(
    (s.status IN ('free','active','contract') AND (s.status='free' OR s.current_period_end IS NULL OR s.current_period_end>now()))
    OR (s.status='trialing' AND s.trial_ends_at>now())
    OR (s.status='past_due' AND s.grace_period_ends_at>now())
  ),false)
  FROM public.workspace_subscriptions s WHERE s.organization_id=p_organization_id;
$$;
REVOKE ALL ON FUNCTION public.workspace_subscription_in_good_standing(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.can_access_workspace_application(p_organization_id uuid,p_application_id text)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_modules text[];
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_platform_admin() AND NOT public.is_active_member(p_organization_id) THEN RETURN false; END IF;
  IF p_application_id IN ('core.dashboard','core.workspace_settings','core.workspace_configuration','core.help') THEN RETURN true; END IF;
  IF NOT public.workspace_subscription_in_good_standing(p_organization_id) THEN RETURN false; END IF;
  SELECT v.included_applications INTO v_modules FROM public.workspace_subscriptions s
    JOIN public.subscription_plan_versions v ON (v.plan_id,v.version)=(s.plan_id,s.plan_version)
    WHERE s.organization_id=p_organization_id;
  IF p_application_id=ANY(coalesce(v_modules,ARRAY[]::text[])) THEN RETURN true; END IF;
  RETURN CASE p_application_id
    WHEN 'mobile_shop.inventory_demo' THEN public.workspace_feature_entitled_internal(p_organization_id,'inventory')
    WHEN 'mobile_shop.stock_receiving_demo' THEN public.workspace_feature_entitled_internal(p_organization_id,'inventory')
    WHEN 'mobile_shop.stock_out_demo' THEN public.workspace_feature_entitled_internal(p_organization_id,'inventory')
    WHEN 'mobile_shop.billing_demo' THEN public.workspace_feature_entitled_internal(p_organization_id,'sales')
    WHEN 'mobile_shop.invoices_demo' THEN public.workspace_feature_entitled_internal(p_organization_id,'sales')
    WHEN 'mobile_shop.customers_demo' THEN public.workspace_feature_entitled_internal(p_organization_id,'crm')
    WHEN 'mobile_shop.reports_demo' THEN public.workspace_feature_entitled_internal(p_organization_id,'reports')
    ELSE public.workspace_feature_entitled_internal(p_organization_id,p_application_id)
  END;
END;
$$;
REVOKE ALL ON FUNCTION public.can_access_workspace_application(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_workspace_application(uuid,text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.claim_razorpay_order_creation(p_attempt_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_attempt public.subscription_payment_attempts;
BEGIN
  SELECT * INTO v_attempt FROM public.subscription_payment_attempts WHERE id=p_attempt_id FOR UPDATE;
  IF NOT FOUND OR v_attempt.provider_order_id IS NOT NULL OR v_attempt.status NOT IN ('creating_order','creation_unknown') THEN RETURN false; END IF;
  IF v_attempt.failure_code='provider_order_claimed' AND v_attempt.updated_at>now()-interval '1 minute' THEN RETURN false; END IF;
  UPDATE public.subscription_payment_attempts SET failure_code='provider_order_claimed',updated_at=now() WHERE id=p_attempt_id;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_razorpay_order_creation(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_razorpay_order_creation(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.mark_razorpay_order_created(p_attempt_id uuid,p_order_id text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_attempt public.subscription_payment_attempts;
BEGIN
  IF char_length(coalesce(p_order_id,'')) NOT BETWEEN 8 AND 64 THEN RAISE EXCEPTION 'Provider order id is invalid' USING ERRCODE='22023'; END IF;
  SELECT * INTO v_attempt FROM public.subscription_payment_attempts WHERE id=p_attempt_id FOR UPDATE;
  IF NOT FOUND OR v_attempt.status NOT IN ('creating_order','creation_unknown','created') THEN RAISE EXCEPTION 'Payment attempt is not open' USING ERRCODE='23514'; END IF;
  IF v_attempt.provider_order_id IS NOT NULL AND v_attempt.provider_order_id<>p_order_id THEN RAISE EXCEPTION 'Provider order id cannot be replaced' USING ERRCODE='23514'; END IF;
  UPDATE public.subscription_payment_attempts SET provider_order_id=p_order_id,status='created',failure_code=NULL,updated_at=now() WHERE id=p_attempt_id;
END;
$$;
REVOKE ALL ON FUNCTION public.mark_razorpay_order_created(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_razorpay_order_created(uuid,text) TO service_role;

-- Subscription billing values are restricted to workspace owners/admins and platform admins.
DROP POLICY workspace_subscriptions_read_member ON public.workspace_subscriptions;
CREATE POLICY workspace_subscriptions_read_admin ON public.workspace_subscriptions FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id,ARRAY['owner','admin']) OR public.is_platform_admin());
DROP POLICY subscription_plan_changes_read_member ON public.subscription_plan_changes;
CREATE POLICY subscription_plan_changes_read_admin ON public.subscription_plan_changes FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id,ARRAY['owner','admin']) OR public.is_platform_admin());
DROP POLICY subscription_invoices_read_member ON public.subscription_invoices;
CREATE POLICY subscription_invoices_read_admin ON public.subscription_invoices FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id,ARRAY['owner','admin']) OR public.is_platform_admin());
DROP POLICY subscription_payment_attempts_read_member ON public.subscription_payment_attempts;
CREATE POLICY subscription_payment_attempts_read_admin ON public.subscription_payment_attempts FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id,ARRAY['owner','admin']) OR public.is_platform_admin());
DROP POLICY subscription_payments_read_member ON public.subscription_payments;
CREATE POLICY subscription_payments_read_admin ON public.subscription_payments FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id,ARRAY['owner','admin']) OR public.is_platform_admin());
DROP POLICY subscription_refunds_read_member ON public.subscription_refunds;
CREATE POLICY subscription_refunds_read_admin ON public.subscription_refunds FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id,ARRAY['owner','admin']) OR public.is_platform_admin());
DROP POLICY subscription_credit_notes_read_member ON public.subscription_credit_notes;
CREATE POLICY subscription_credit_notes_read_admin ON public.subscription_credit_notes FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id,ARRAY['owner','admin']) OR public.is_platform_admin());
