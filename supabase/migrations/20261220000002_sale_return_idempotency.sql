-- Phase 6: idempotent sale returns.
-- A durable request ledger prevents retries from restoring stock more than once.

CREATE TABLE public.sale_return_requests (
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL CHECK (char_length(trim(request_hash)) > 0),
  sale_id uuid NOT NULL,
  returned_units integer,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, store_id, idempotency_key),
  CONSTRAINT sale_return_requests_org_store_fkey
    FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT
);

REVOKE ALL ON TABLE public.sale_return_requests FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.create_sale_return_idempotent(
  p_organization_id uuid,
  p_store_id uuid,
  p_sale_id uuid,
  p_reason text,
  p_idempotency_key uuid,
  p_request_hash text,
  p_lines jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request public.sale_return_requests;
  v_result jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'Return idempotency key is required' USING ERRCODE = '22023';
  END IF;
  IF p_request_hash IS NULL OR char_length(trim(p_request_hash)) = 0 THEN
    RAISE EXCEPTION 'Return request hash is required' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.sale_return_requests (
    organization_id, store_id, idempotency_key, request_hash, sale_id, created_by
  ) VALUES (
    p_organization_id, p_store_id, p_idempotency_key, trim(p_request_hash), p_sale_id, auth.uid()
  )
  ON CONFLICT (organization_id, store_id, idempotency_key) DO NOTHING;

  SELECT * INTO v_request
  FROM public.sale_return_requests
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND idempotency_key = p_idempotency_key
  FOR UPDATE;

  IF v_request.request_hash <> trim(p_request_hash) OR v_request.sale_id <> p_sale_id THEN
    RAISE EXCEPTION 'Return idempotency key reused with a different payload' USING ERRCODE = '23505';
  END IF;

  IF v_request.returned_units IS NOT NULL THEN
    RETURN jsonb_build_object(
      'sale_id', v_request.sale_id,
      'returned_units', v_request.returned_units,
      'duplicate', true
    );
  END IF;

  -- The existing transactional return RPC performs all stock, unit, and access checks.
  v_result := public.create_sale_return(
    p_organization_id, p_store_id, p_sale_id, p_reason, p_lines
  );

  UPDATE public.sale_return_requests
  SET returned_units = (v_result->>'returned_units')::integer
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND idempotency_key = p_idempotency_key;

  RETURN v_result || jsonb_build_object('duplicate', false);
END;
$$;

REVOKE ALL ON FUNCTION public.create_sale_return_idempotent(uuid,uuid,uuid,text,uuid,text,jsonb)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_sale_return_idempotent(uuid,uuid,uuid,text,uuid,text,jsonb)
  TO authenticated;

COMMENT ON FUNCTION public.create_sale_return_idempotent(uuid,uuid,uuid,text,uuid,text,jsonb) IS
  'Idempotent wrapper for sale returns; duplicate requests do not reapply stock movements.';

NOTIFY pgrst, 'reload schema';
