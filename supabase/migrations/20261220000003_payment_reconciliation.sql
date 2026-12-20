-- Phase 7: explicit payment reconciliation for retail sales.
-- Payment entry is not proof of settlement; an owner/admin must confirm it.

ALTER TABLE public.sales
  DROP CONSTRAINT IF EXISTS sales_payment_status_check;

ALTER TABLE public.sales
  ADD CONSTRAINT sales_payment_status_check
  CHECK (payment_status IN (
    'recorded_unverified', 'partially_paid', 'confirmed', 'partially_refunded', 'refunded'
  ));

ALTER TABLE public.sale_payments
  ADD COLUMN confirmation_note text,
  ADD COLUMN confirmed_by uuid REFERENCES auth.users(id),
  ADD COLUMN confirmed_at timestamptz;

CREATE INDEX sale_payments_reconciliation_idx
  ON public.sale_payments (organization_id, store_id, sale_id, status);

CREATE OR REPLACE FUNCTION public.confirm_sale_payment(
  p_organization_id uuid,
  p_store_id uuid,
  p_payment_id uuid,
  p_confirmation_note text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payment public.sale_payments;
  v_sale public.sales;
  v_confirmed_total numeric(14,2);
  v_new_status text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Only active organization owners or admins can confirm payments' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.stores
    WHERE organization_id = p_organization_id
      AND id = p_store_id
      AND is_active = true
  ) OR NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_workspace_entitlement(p_organization_id, 'sales') THEN
    RAISE EXCEPTION 'Workspace sales entitlement is unavailable' USING ERRCODE = '42501';
  END IF;
  IF p_payment_id IS NULL THEN
    RAISE EXCEPTION 'Payment ID is required' USING ERRCODE = '22023';
  END IF;
  IF p_confirmation_note IS NULL OR char_length(trim(p_confirmation_note)) < 3 THEN
    RAISE EXCEPTION 'Confirmation note of at least 3 characters is required' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_payment
  FROM public.sale_payments
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND id = p_payment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found in store' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_sale
  FROM public.sales
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND id = v_payment.sale_id
  FOR UPDATE;

  IF v_sale.payment_status IN ('partially_refunded', 'refunded') THEN
    RAISE EXCEPTION 'Refunded sales cannot receive payment confirmation' USING ERRCODE = '22023';
  END IF;

  IF v_payment.status = 'refunded' THEN
    RAISE EXCEPTION 'Refunded payments cannot be confirmed' USING ERRCODE = '22023';
  END IF;

  IF v_payment.status = 'confirmed' THEN
    RETURN jsonb_build_object(
      'payment_id', v_payment.id,
      'sale_id', v_sale.id,
      'confirmed_amount', v_payment.amount,
      'sale_payment_status', v_sale.payment_status,
      'duplicate', true
    );
  END IF;

  UPDATE public.sale_payments
  SET status = 'confirmed',
      confirmation_note = trim(p_confirmation_note),
      confirmed_by = auth.uid(),
      confirmed_at = now()
  WHERE id = v_payment.id
  RETURNING * INTO v_payment;

  SELECT coalesce(sum(amount), 0)
  INTO v_confirmed_total
  FROM public.sale_payments
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND sale_id = v_sale.id
    AND status = 'confirmed';

  IF v_confirmed_total >= v_sale.total THEN
    v_new_status := 'confirmed';
  ELSIF v_confirmed_total > 0 THEN
    v_new_status := 'partially_paid';
  ELSE
    v_new_status := 'recorded_unverified';
  END IF;

  UPDATE public.sales
  SET payment_status = v_new_status
  WHERE id = v_sale.id;

  RETURN jsonb_build_object(
    'payment_id', v_payment.id,
    'sale_id', v_sale.id,
    'confirmed_amount', v_confirmed_total,
    'remaining_amount', greatest(v_sale.total - v_confirmed_total, 0),
    'sale_payment_status', v_new_status,
    'duplicate', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_sale_payment(uuid,uuid,uuid,text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_sale_payment(uuid,uuid,uuid,text)
  TO authenticated;

COMMENT ON FUNCTION public.confirm_sale_payment(uuid,uuid,uuid,text) IS
  'Owner/admin records manual evidence of a retail payment; does not call or verify a bank/payment gateway.';

NOTIFY pgrst, 'reload schema';
