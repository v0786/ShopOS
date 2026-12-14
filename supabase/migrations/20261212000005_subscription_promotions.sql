CREATE TABLE public.subscription_promotions (
  code text PRIMARY KEY CHECK (code ~ '^[A-Z0-9_-]{4,32}$'),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 120),
  description text NOT NULL DEFAULT '',
  discount_type text NOT NULL CHECK (discount_type IN ('percent','fixed')),
  discount_value numeric(12,2) NOT NULL CHECK (discount_value > 0),
  plan_ids text[] NOT NULL CHECK (cardinality(plan_ids)>0),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  max_redemptions integer CHECK (max_redemptions IS NULL OR max_redemptions>0),
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at>starts_at),
  CHECK (discount_type<>'percent' OR discount_value<100),
  CHECK (discount_type<>'fixed' OR discount_value<=10000000)
);

CREATE TABLE public.subscription_promotion_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL REFERENCES public.subscription_promotions(code) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  attempt_id uuid NOT NULL UNIQUE REFERENCES public.subscription_payment_attempts(id) ON DELETE RESTRICT,
  discount_amount numeric(14,2) NOT NULL CHECK (discount_amount>0),
  status text NOT NULL CHECK (status IN ('reserved','redeemed','released')),
  created_at timestamptz NOT NULL DEFAULT now(),
  redeemed_at timestamptz,
  UNIQUE (code,organization_id,attempt_id)
);
CREATE INDEX subscription_promotion_active_idx ON public.subscription_promotions(starts_at,ends_at) WHERE is_active;
CREATE INDEX subscription_promotion_redemption_code_idx ON public.subscription_promotion_redemptions(code,status);
ALTER TABLE public.subscription_promotions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_promotion_redemptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY subscription_promotions_admin_read ON public.subscription_promotions FOR SELECT TO authenticated USING (public.is_platform_admin());
CREATE POLICY subscription_promotion_redemptions_admin_read ON public.subscription_promotion_redemptions FOR SELECT TO authenticated USING (public.is_platform_admin());
REVOKE ALL ON public.subscription_promotions,public.subscription_promotion_redemptions FROM anon,authenticated;
GRANT SELECT ON public.subscription_promotions,public.subscription_promotion_redemptions TO authenticated;
GRANT SELECT,INSERT,UPDATE ON public.subscription_promotions,public.subscription_promotion_redemptions TO service_role;

CREATE OR REPLACE FUNCTION public.publish_subscription_promotion(p_promotion jsonb)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_actor uuid:=auth.uid(); v_code text; v_name text; v_type text; v_value numeric; v_plans text[]; v_starts timestamptz; v_ends timestamptz; v_max integer;
BEGIN
  IF v_actor IS NULL OR NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Platform administrator authorization required' USING ERRCODE='42501'; END IF;
  IF jsonb_typeof(p_promotion)<>'object' THEN RAISE EXCEPTION 'Promotion configuration must be an object' USING ERRCODE='22023'; END IF;
  v_code:=upper(trim(p_promotion->>'code'));v_name:=trim(p_promotion->>'name');v_type:=p_promotion->>'discount_type';
  v_value:=(p_promotion->>'discount_value')::numeric;v_starts:=(p_promotion->>'starts_at')::timestamptz;v_ends:=(p_promotion->>'ends_at')::timestamptz;
  v_max:=nullif(p_promotion->>'max_redemptions','')::integer;
  SELECT array_agg(x) INTO v_plans FROM jsonb_array_elements_text(p_promotion->'plan_ids') x;
  IF v_code !~ '^[A-Z0-9_-]{4,32}$' OR char_length(v_name) NOT BETWEEN 2 AND 120 OR v_type NOT IN ('percent','fixed')
     OR v_value<=0 OR (v_type='percent' AND v_value>=100) OR (v_type='fixed' AND v_value>10000000)
     OR v_starts IS NULL OR v_ends<=v_starts OR coalesce(cardinality(v_plans),0)=0
     OR EXISTS(SELECT 1 FROM unnest(v_plans) p WHERE NOT EXISTS(SELECT 1 FROM public.subscription_plans WHERE plan_id=p AND is_active))
     OR (v_max IS NOT NULL AND v_max<=0) THEN RAISE EXCEPTION 'Promotion terms are invalid' USING ERRCODE='22023'; END IF;
  INSERT INTO public.subscription_promotions(code,name,description,discount_type,discount_value,plan_ids,starts_at,ends_at,max_redemptions,created_by)
  VALUES(v_code,v_name,coalesce(p_promotion->>'description',''),v_type,v_value,v_plans,v_starts,v_ends,v_max,v_actor);
  INSERT INTO public.billing_audit_log(actor_id,action,entity_type,entity_id,details)
  VALUES(v_actor,'promotion_published','subscription_promotion',v_code,jsonb_build_object('discount_type',v_type,'discount_value',v_value,'plan_ids',v_plans,'max_redemptions',v_max));
  RETURN v_code;
END;
$$;
REVOKE ALL ON FUNCTION public.publish_subscription_promotion(jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.publish_subscription_promotion(jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.apply_subscription_promotion(p_attempt_id uuid,p_code text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_attempt public.subscription_payment_attempts;v_invoice public.subscription_invoices;v_promo public.subscription_promotions;
  v_redemption public.subscription_promotion_redemptions;v_discount numeric(14,2);v_taxable numeric(14,2);v_tax numeric(14,2);
  v_cgst numeric(14,2);v_sgst numeric(14,2);v_igst numeric(14,2);v_total numeric(14,2);v_rate numeric(5,2);v_snapshot jsonb;
BEGIN
  SELECT * INTO v_attempt FROM public.subscription_payment_attempts WHERE id=p_attempt_id FOR UPDATE;
  IF NOT FOUND OR NOT public.has_org_role(v_attempt.organization_id,ARRAY['owner','admin']) OR v_attempt.created_by<>auth.uid() THEN
    RAISE EXCEPTION 'Checkout owner/admin permission required' USING ERRCODE='42501';
  END IF;
  SELECT * INTO v_redemption FROM public.subscription_promotion_redemptions WHERE attempt_id=p_attempt_id FOR UPDATE;
  IF FOUND THEN
    IF v_redemption.code<>upper(trim(p_code)) THEN RAISE EXCEPTION 'A different promotion is already applied to this checkout' USING ERRCODE='23514'; END IF;
    RETURN jsonb_build_object('code',v_redemption.code,'discount_amount',v_redemption.discount_amount,'amount_paise',v_attempt.amount_paise);
  END IF;
  IF v_attempt.status<>'creating_order' OR v_attempt.provider_order_id IS NOT NULL THEN RAISE EXCEPTION 'Promotion must be applied before provider order creation' USING ERRCODE='23514'; END IF;
  SELECT * INTO v_promo FROM public.subscription_promotions WHERE code=upper(trim(p_code)) FOR UPDATE;
  IF NOT FOUND OR NOT v_promo.is_active OR now()<v_promo.starts_at OR now()>=v_promo.ends_at
     OR NOT v_attempt.plan_id=ANY(v_promo.plan_ids) THEN RAISE EXCEPTION 'Promotion is not valid for this plan or time' USING ERRCODE='22023'; END IF;
  IF v_promo.max_redemptions IS NOT NULL AND (SELECT count(*) FROM public.subscription_promotion_redemptions WHERE code=v_promo.code AND status IN ('reserved','redeemed'))>=v_promo.max_redemptions THEN
    RAISE EXCEPTION 'Promotion redemption limit has been reached' USING ERRCODE='23514';
  END IF;
  SELECT * INTO v_invoice FROM public.subscription_invoices WHERE id=v_attempt.invoice_id FOR UPDATE;
  v_discount:=CASE WHEN v_promo.discount_type='percent' THEN round(v_invoice.taxable_amount*v_promo.discount_value/100,2) ELSE least(v_invoice.taxable_amount,v_promo.discount_value) END;
  v_taxable:=v_invoice.taxable_amount-v_discount;v_rate:=v_invoice.gst_rate;v_tax:=round(v_taxable*v_rate/100,2);
  IF v_invoice.tax_snapshot->>'seller_state'=v_invoice.tax_snapshot->>'place_of_supply' THEN
    v_cgst:=round(v_tax/2,2);v_sgst:=v_tax-v_cgst;v_igst:=0;
  ELSE v_cgst:=0;v_sgst:=0;v_igst:=v_tax; END IF;
  v_total:=v_taxable+v_tax;v_snapshot:=v_invoice.tax_snapshot||jsonb_build_object('promotion_code',v_promo.code,'discount_amount',v_discount);
  UPDATE public.subscription_invoices SET taxable_amount=v_taxable,cgst_amount=v_cgst,sgst_amount=v_sgst,igst_amount=v_igst,
    total_amount=v_total,amount_paise=round(v_total*100)::bigint,tax_snapshot=v_snapshot,
    line_snapshot=jsonb_set(jsonb_set(jsonb_set(jsonb_set(v_invoice.line_snapshot,'{0,discount_amount}',to_jsonb(v_discount),true),
      '{0,promotion_code}',to_jsonb(v_promo.code),true),'{0,taxable_amount}',to_jsonb(v_taxable),true),'{0,total}',to_jsonb(v_total),true)
    WHERE id=v_invoice.id;
  UPDATE public.subscription_payment_attempts SET amount_paise=round(v_total*100)::bigint WHERE id=p_attempt_id;
  INSERT INTO public.subscription_promotion_redemptions(code,organization_id,attempt_id,discount_amount,status)
    VALUES(v_promo.code,v_attempt.organization_id,p_attempt_id,v_discount,'reserved') RETURNING * INTO v_redemption;
  INSERT INTO public.billing_audit_log(actor_id,organization_id,action,entity_type,entity_id,details)
    VALUES(auth.uid(),v_attempt.organization_id,'promotion_applied','subscription_promotion_redemption',v_redemption.id::text,
      jsonb_build_object('code',v_promo.code,'discount_amount',v_discount,'attempt_id',p_attempt_id));
  RETURN jsonb_build_object('code',v_promo.code,'discount_amount',v_discount,'amount_paise',round(v_total*100)::bigint);
END;
$$;
REVOKE ALL ON FUNCTION public.apply_subscription_promotion(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.apply_subscription_promotion(uuid,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.release_failed_promotion_redemption(p_attempt_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  UPDATE public.subscription_promotion_redemptions SET status='released' WHERE attempt_id=p_attempt_id AND status='reserved';
END;
$$;
REVOKE ALL ON FUNCTION public.release_failed_promotion_redemption(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.release_failed_promotion_redemption(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.redeem_subscription_promotion(p_attempt_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  UPDATE public.subscription_promotion_redemptions SET status='redeemed',redeemed_at=coalesce(redeemed_at,now())
    WHERE attempt_id=p_attempt_id AND status='reserved';
END;
$$;
REVOKE ALL ON FUNCTION public.redeem_subscription_promotion(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_subscription_promotion(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.release_attempt_promotion_on_failure()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NEW.status='failed' AND OLD.status IS DISTINCT FROM NEW.status THEN
    UPDATE public.subscription_promotion_redemptions SET status='released'
    WHERE attempt_id=NEW.id AND status='reserved';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER subscription_attempt_release_promotion
  AFTER UPDATE OF status ON public.subscription_payment_attempts
  FOR EACH ROW EXECUTE FUNCTION public.release_attempt_promotion_on_failure();
REVOKE ALL ON FUNCTION public.release_attempt_promotion_on_failure() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.redeem_attempt_promotion_on_payment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  UPDATE public.subscription_promotion_redemptions SET status='redeemed',redeemed_at=coalesce(redeemed_at,now())
  WHERE attempt_id=NEW.attempt_id AND status='reserved';
  RETURN NEW;
END;
$$;
CREATE TRIGGER subscription_payment_redeem_promotion
  AFTER INSERT ON public.subscription_payments
  FOR EACH ROW EXECUTE FUNCTION public.redeem_attempt_promotion_on_payment();
REVOKE ALL ON FUNCTION public.redeem_attempt_promotion_on_payment() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.set_subscription_promotion_status(p_code text,p_active boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Platform administrator authorization required' USING ERRCODE='42501'; END IF;
  UPDATE public.subscription_promotions SET is_active=p_active WHERE code=upper(trim(p_code));
  IF NOT FOUND THEN RAISE EXCEPTION 'Promotion not found' USING ERRCODE='P0002'; END IF;
  INSERT INTO public.billing_audit_log(actor_id,action,entity_type,entity_id,details)
    VALUES(auth.uid(),CASE WHEN p_active THEN 'promotion_activated' ELSE 'promotion_deactivated' END,
      'subscription_promotion',upper(trim(p_code)),jsonb_build_object('active',p_active));
END;
$$;
REVOKE ALL ON FUNCTION public.set_subscription_promotion_status(text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.set_subscription_promotion_status(text,boolean) TO authenticated;
