-- Branch-to-branch stock transfers.
-- Transfers are atomic: both branch balances and both immutable stock movements
-- are written in one transaction. No browser role can write transfer ledger rows.

CREATE TABLE public.stock_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  source_store_id uuid NOT NULL,
  destination_store_id uuid NOT NULL,
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL CHECK (char_length(trim(request_hash)) > 0),
  reason text NOT NULL CHECK (char_length(trim(reason)) > 0),
  transferred_by uuid NOT NULL REFERENCES auth.users(id),
  transferred_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, source_store_id, id),
  UNIQUE (organization_id, source_store_id, idempotency_key),
  FOREIGN KEY (organization_id, source_store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, destination_store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  CHECK (source_store_id <> destination_store_id)
);

CREATE TABLE public.stock_transfer_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  source_store_id uuid NOT NULL,
  transfer_id uuid NOT NULL,
  product_id uuid NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_cost_snapshot numeric(14,4) NOT NULL DEFAULT 0 CHECK (unit_cost_snapshot >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id, source_store_id, transfer_id)
    REFERENCES public.stock_transfers(organization_id, source_store_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, product_id)
    REFERENCES public.products(organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX stock_transfers_org_date_idx
  ON public.stock_transfers(organization_id, transferred_at DESC);
CREATE INDEX stock_transfer_lines_transfer_idx
  ON public.stock_transfer_lines(organization_id, source_store_id, transfer_id);

ALTER TABLE public.stock_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_transfer_lines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "assigned_users_read_stock_transfers"
  ON public.stock_transfers FOR SELECT TO authenticated
  USING (
    public.has_store_access(organization_id, source_store_id)
    AND public.has_store_access(organization_id, destination_store_id)
  );

CREATE POLICY "assigned_users_read_stock_transfer_lines"
  ON public.stock_transfer_lines FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.stock_transfers t
      WHERE t.organization_id = stock_transfer_lines.organization_id
        AND t.source_store_id = stock_transfer_lines.source_store_id
        AND t.id = stock_transfer_lines.transfer_id
        AND public.has_store_access(t.organization_id, t.source_store_id)
        AND public.has_store_access(t.organization_id, t.destination_store_id)
    )
  );

REVOKE ALL ON public.stock_transfers, public.stock_transfer_lines FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.stock_transfers, public.stock_transfer_lines TO authenticated;

CREATE OR REPLACE FUNCTION public.transfer_stock_between_stores(
  p_organization_id uuid,
  p_source_store_id uuid,
  p_destination_store_id uuid,
  p_idempotency_key uuid,
  p_request_hash text,
  p_reason text,
  p_lines jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing record;
  v_transfer_id uuid;
  v_line record;
  v_source_qty integer;
  v_source_cost numeric(14,4);
  v_destination_qty integer;
  v_destination_cost numeric(14,4);
  v_new_qty integer;
  v_line_count integer := 0;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.is_active_member(p_organization_id) THEN
    RAISE EXCEPTION 'Active organization membership required' USING ERRCODE = '42501';
  END IF;
  IF p_source_store_id IS NULL OR p_destination_store_id IS NULL
     OR p_source_store_id = p_destination_store_id THEN
    RAISE EXCEPTION 'Choose two different branches' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.stores
    WHERE organization_id = p_organization_id
      AND id IN (p_source_store_id, p_destination_store_id)
      AND is_active = true
    GROUP BY organization_id
    HAVING count(*) = 2
  ) THEN
    RAISE EXCEPTION 'Both branches must be active and belong to this organization' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_store_access(p_organization_id, p_source_store_id)
     OR NOT public.has_store_access(p_organization_id, p_destination_store_id) THEN
    RAISE EXCEPTION 'Access to both branches is required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_workspace_entitlement(p_organization_id, 'inventory') THEN
    RAISE EXCEPTION 'Workspace inventory entitlement is unavailable' USING ERRCODE = '42501';
  END IF;
  IF p_idempotency_key IS NULL OR p_request_hash IS NULL
     OR char_length(trim(p_request_hash)) = 0 THEN
    RAISE EXCEPTION 'Idempotency key and request hash are required' USING ERRCODE = '22023';
  END IF;
  IF p_reason IS NULL OR char_length(trim(p_reason)) = 0 THEN
    RAISE EXCEPTION 'Transfer reason is required' USING ERRCODE = '22023';
  END IF;
  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array'
     OR jsonb_array_length(p_lines) = 0 THEN
    RAISE EXCEPTION 'Transfer lines must be a non-empty array' USING ERRCODE = '22023';
  END IF;

  -- Serialize retries for the same organization/source-branch/idempotency key.
  -- This makes a concurrent replay return the first committed transfer instead
  -- of surfacing a unique-constraint error to the second request.
  PERFORM pg_advisory_xact_lock(hashtextextended(
    p_organization_id::text || ':' || p_source_store_id::text || ':' || p_idempotency_key::text,
    0
  ));

  SELECT id, request_hash INTO v_existing
  FROM public.stock_transfers
  WHERE organization_id = p_organization_id
    AND source_store_id = p_source_store_id
    AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    IF v_existing.request_hash = p_request_hash THEN
      RETURN jsonb_build_object('transfer_id', v_existing.id, 'duplicate', true);
    END IF;
    RAISE EXCEPTION 'Idempotency key reused with a different payload' USING ERRCODE = '23505';
  END IF;

  -- Aggregate duplicate product lines so every product is locked and moved once.
  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_lines) AS line
    WHERE nullif(line->>'product_id', '') IS NULL
       OR coalesce((line->>'quantity')::integer, 0) <= 0
  ) THEN
    RAISE EXCEPTION 'Each line requires a product_id and positive integer quantity' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.stock_transfers (
    organization_id, source_store_id, destination_store_id,
    idempotency_key, request_hash, reason, transferred_by
  ) VALUES (
    p_organization_id, p_source_store_id, p_destination_store_id,
    p_idempotency_key, p_request_hash, trim(p_reason), auth.uid()
  ) RETURNING id INTO v_transfer_id;

  FOR v_line IN
    SELECT (item->>'product_id')::uuid AS product_id,
           sum((item->>'quantity')::integer)::integer AS quantity
    FROM jsonb_array_elements(p_lines) AS item
    GROUP BY (item->>'product_id')::uuid
    ORDER BY (item->>'product_id')::uuid
  LOOP
    SELECT quantity_on_hand, average_cost
      INTO v_source_qty, v_source_cost
    FROM public.store_inventory
    WHERE organization_id = p_organization_id
      AND store_id = p_source_store_id
      AND product_id = v_line.product_id
    FOR UPDATE;

    IF NOT FOUND OR v_source_qty < v_line.quantity THEN
      RAISE EXCEPTION 'Insufficient source stock for product %', v_line.product_id
        USING ERRCODE = '23514';
    END IF;

    -- Lock the destination row too, so concurrent receipts/transfers cannot
    -- overwrite its quantity or weighted-average valuation.
    SELECT quantity_on_hand, average_cost
      INTO v_destination_qty, v_destination_cost
    FROM public.store_inventory
    WHERE organization_id = p_organization_id
      AND store_id = p_destination_store_id
      AND product_id = v_line.product_id
    FOR UPDATE;

    INSERT INTO public.stock_transfer_lines (
      organization_id, source_store_id, transfer_id, product_id,
      quantity, unit_cost_snapshot
    ) VALUES (
      p_organization_id, p_source_store_id, v_transfer_id, v_line.product_id,
      v_line.quantity, coalesce(v_source_cost, 0)
    );

    UPDATE public.store_inventory
    SET quantity_on_hand = quantity_on_hand - v_line.quantity,
        updated_at = now()
    WHERE organization_id = p_organization_id
      AND store_id = p_source_store_id
      AND product_id = v_line.product_id;

    v_new_qty := coalesce(v_destination_qty, 0) + v_line.quantity;
    INSERT INTO public.store_inventory (
      organization_id, store_id, product_id, quantity_on_hand,
      average_cost, average_cost_source, selling_price, purchase_price, is_available
    )
    SELECT p_organization_id, p_destination_store_id, p.id, v_new_qty,
           coalesce(v_source_cost, 0), 'receipt_weighted_average',
           p.default_selling_price, p.default_purchase_price, true
    FROM public.products p
    WHERE p.organization_id = p_organization_id AND p.id = v_line.product_id
    ON CONFLICT (organization_id, store_id, product_id) DO UPDATE
    SET quantity_on_hand = v_new_qty,
        average_cost = CASE
          WHEN v_new_qty = 0 THEN 0
          ELSE round(
            (coalesce(public.store_inventory.quantity_on_hand, 0)
              * coalesce(public.store_inventory.average_cost, 0)
              + v_line.quantity * coalesce(v_source_cost, 0)) / v_new_qty, 4
          )
        END,
        average_cost_source = 'receipt_weighted_average',
        updated_at = now();

    INSERT INTO public.stock_movements (
      organization_id, store_id, product_id, quantity_delta,
      movement_type, source_type, source_id, reason, actor_id
    ) VALUES
      (p_organization_id, p_source_store_id, v_line.product_id, -v_line.quantity,
       'transfer_out', 'stock_transfer', v_transfer_id, trim(p_reason), auth.uid()),
      (p_organization_id, p_destination_store_id, v_line.product_id, v_line.quantity,
       'transfer_in', 'stock_transfer', v_transfer_id, trim(p_reason), auth.uid());

    v_line_count := v_line_count + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'transfer_id', v_transfer_id,
    'duplicate', false,
    'line_count', v_line_count
  );
END;
$$;

REVOKE ALL ON FUNCTION public.transfer_stock_between_stores(uuid,uuid,uuid,uuid,text,text,jsonb)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transfer_stock_between_stores(uuid,uuid,uuid,uuid,text,text,jsonb)
  TO authenticated;

COMMENT ON FUNCTION public.transfer_stock_between_stores(uuid,uuid,uuid,uuid,text,text,jsonb) IS
  'Atomically transfers stock between two accessible branches, recording paired immutable movements and preserving moving-average cost.';
