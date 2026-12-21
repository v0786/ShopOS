-- Phase 4: shared transaction engine foundations.
-- Additive and backwards-compatible: existing organization/store/product IDs and
-- integer quantities are preserved while quantity columns gain fractional support.

CREATE TABLE public.measurement_units (
  code text PRIMARY KEY,
  display_name text NOT NULL,
  dimension text NOT NULL CHECK (dimension IN ('count', 'mass', 'volume', 'length', 'time', 'other')),
  decimal_places smallint NOT NULL DEFAULT 3 CHECK (decimal_places BETWEEN 0 AND 6),
  is_active boolean NOT NULL DEFAULT true
);

INSERT INTO public.measurement_units (code, display_name, dimension, decimal_places) VALUES
  ('piece', 'Piece', 'count', 0),
  ('pack', 'Pack', 'count', 0),
  ('dozen', 'Dozen', 'count', 0),
  ('kg', 'Kilogram', 'mass', 3),
  ('g', 'Gram', 'mass', 0),
  ('quintal', 'Quintal', 'mass', 3),
  ('tonne', 'Metric tonne', 'mass', 3),
  ('litre', 'Litre', 'volume', 3),
  ('ml', 'Millilitre', 'volume', 0),
  ('metre', 'Metre', 'length', 3),
  ('hour', 'Hour', 'time', 2),
  ('service', 'Service', 'other', 2)
ON CONFLICT (code) DO NOTHING;

ALTER TABLE public.products
  ADD COLUMN unit_code text NOT NULL DEFAULT 'piece'
    REFERENCES public.measurement_units(code),
  ADD COLUMN quantity_decimal_places smallint NOT NULL DEFAULT 0
    CHECK (quantity_decimal_places BETWEEN 0 AND 6);

-- Preserve existing unit labels when they map to a known unit; unknown legacy
-- labels remain in products.unit and use the safe count-based default.
UPDATE public.products
SET unit_code = CASE lower(trim(unit))
  WHEN 'kg' THEN 'kg' WHEN 'kilogram' THEN 'kg'
  WHEN 'g' THEN 'g' WHEN 'gram' THEN 'g'
  WHEN 'quintal' THEN 'quintal' WHEN 'qtl' THEN 'quintal'
  WHEN 'litre' THEN 'litre' WHEN 'liter' THEN 'litre' WHEN 'l' THEN 'litre'
  WHEN 'ml' THEN 'ml'
  WHEN 'metre' THEN 'metre' WHEN 'meter' THEN 'metre'
  WHEN 'pack' THEN 'pack' WHEN 'dozen' THEN 'dozen'
  WHEN 'service' THEN 'service'
  ELSE 'piece'
END,
quantity_decimal_places = CASE
  WHEN lower(trim(unit)) IN ('piece', 'pcs', 'pc', 'pack', 'dozen') THEN 0
  ELSE 3
END;

ALTER TABLE public.store_inventory
  ALTER COLUMN quantity_on_hand TYPE numeric(14,3) USING quantity_on_hand::numeric,
  ALTER COLUMN reorder_level TYPE numeric(14,3) USING reorder_level::numeric;

ALTER TABLE public.stock_receipt_lines
  ALTER COLUMN quantity TYPE numeric(14,3) USING quantity::numeric;

ALTER TABLE public.stock_movements
  ALTER COLUMN quantity_delta TYPE numeric(14,3) USING quantity_delta::numeric;

ALTER TABLE public.sale_lines
  ALTER COLUMN quantity TYPE numeric(14,3) USING quantity::numeric;

CREATE TABLE public.stock_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  source_store_id uuid NOT NULL,
  destination_store_id uuid NOT NULL,
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  status text NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'reversed')),
  reason text NOT NULL DEFAULT '',
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, source_store_id, idempotency_key),
  FOREIGN KEY (organization_id, source_store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, destination_store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  CHECK (source_store_id <> destination_store_id)
);

CREATE TABLE public.stock_transfer_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  transfer_id uuid NOT NULL,
  product_id uuid NOT NULL,
  quantity numeric(14,3) NOT NULL CHECK (quantity > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id, transfer_id) REFERENCES public.stock_transfers(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, product_id) REFERENCES public.products(organization_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.stock_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_transfer_lines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "assigned_users_read_stock_transfers" ON public.stock_transfers
  FOR SELECT TO authenticated
  USING (
    public.has_store_access(organization_id, source_store_id)
    OR public.has_store_access(organization_id, destination_store_id)
  );
CREATE POLICY "assigned_users_read_stock_transfer_lines" ON public.stock_transfer_lines
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.stock_transfers t
      WHERE t.organization_id = stock_transfer_lines.organization_id
        AND t.id = stock_transfer_lines.transfer_id
        AND (
          public.has_store_access(t.organization_id, t.source_store_id)
          OR public.has_store_access(t.organization_id, t.destination_store_id)
        )
    )
  );

REVOKE ALL ON TABLE public.stock_transfers, public.stock_transfer_lines FROM anon, authenticated;
GRANT SELECT ON TABLE public.stock_transfers, public.stock_transfer_lines TO authenticated;

-- All inventory writes are transactional SECURITY DEFINER RPCs. The caller's
-- JWT is still required and store access is checked inside every function.
CREATE OR REPLACE FUNCTION public.post_stock_receipt(
  p_organization_id uuid,
  p_store_id uuid,
  p_idempotency_key uuid,
  p_supplier_id uuid,
  p_supplier_name text,
  p_invoice_number text,
  p_invoice_date date,
  p_intake_method text,
  p_lines jsonb
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_receipt_id uuid;
  v_existing_hash text;
  v_hash text;
  v_line jsonb;
  v_product public.products%ROWTYPE;
  v_quantity numeric(14,3);
  v_unit_cost numeric(14,2);
  v_line_count integer := 0;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000'; END IF;
  IF NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'You do not have access to this branch' USING ERRCODE = '42501';
  END IF;
  IF p_supplier_name IS NULL OR trim(p_supplier_name) = ''
    OR p_invoice_number IS NULL OR trim(p_invoice_number) = ''
    OR p_idempotency_key IS NULL
    OR p_intake_method NOT IN ('manual', 'tally', 'scan')
    OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) = 0 THEN
    RAISE EXCEPTION 'Valid supplier, invoice, intake method, idempotency key and receipt lines are required' USING ERRCODE = '22023';
  END IF;

  v_hash := md5(jsonb_build_object(
    'supplier_id', p_supplier_id, 'supplier_name', trim(p_supplier_name),
    'invoice_number', trim(p_invoice_number), 'invoice_date', p_invoice_date,
    'intake_method', p_intake_method, 'lines', p_lines
  )::text);

  SELECT id, request_hash INTO v_receipt_id, v_existing_hash
  FROM public.stock_receipts
  WHERE organization_id = p_organization_id AND store_id = p_store_id
    AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existing_hash <> v_hash THEN
      RAISE EXCEPTION 'Idempotency key was already used for a different receipt' USING ERRCODE = '23505';
    END IF;
    RETURN v_receipt_id;
  END IF;

  INSERT INTO public.stock_receipts (
    organization_id, store_id, supplier_id, supplier_name, invoice_number,
    invoice_date, intake_method, idempotency_key, request_hash, posted_by
  ) VALUES (
    p_organization_id, p_store_id, p_supplier_id, trim(p_supplier_name),
    trim(p_invoice_number), p_invoice_date, p_intake_method, p_idempotency_key,
    v_hash, auth.uid()
  ) RETURNING id INTO v_receipt_id;

  FOR v_line IN SELECT value FROM jsonb_array_elements(p_lines)
  LOOP
    v_line_count := v_line_count + 1;
    SELECT * INTO v_product FROM public.products
    WHERE id = (v_line->>'product_id')::uuid
      AND organization_id = p_organization_id AND is_active = true
    FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Receipt contains an unknown or inactive product' USING ERRCODE = '23503'; END IF;

    v_quantity := (v_line->>'quantity')::numeric;
    v_unit_cost := (v_line->>'unit_cost')::numeric;
    IF v_quantity <= 0 OR v_unit_cost < 0
      OR round(v_quantity, v_product.quantity_decimal_places) <> v_quantity THEN
      RAISE EXCEPTION 'Receipt quantity or unit cost is invalid for product %', v_product.name USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.stock_receipt_lines (
      organization_id, store_id, receipt_id, product_id,
      product_name_snapshot, variant_snapshot, quantity, unit_cost
    ) VALUES (
      p_organization_id, p_store_id, v_receipt_id, v_product.id,
      v_product.name, v_product.variant, v_quantity, v_unit_cost
    );

    INSERT INTO public.store_inventory (
      organization_id, store_id, product_id, quantity_on_hand,
      reorder_level, selling_price, purchase_price, is_available
    ) VALUES (
      p_organization_id, p_store_id, v_product.id, v_quantity,
      0, v_product.default_selling_price, v_unit_cost, true
    )
    ON CONFLICT (organization_id, store_id, product_id) DO UPDATE
      SET quantity_on_hand = public.store_inventory.quantity_on_hand + EXCLUDED.quantity_on_hand,
          purchase_price = EXCLUDED.purchase_price,
          is_available = true,
          updated_at = now();

    INSERT INTO public.stock_movements (
      organization_id, store_id, product_id, quantity_delta,
      movement_type, source_type, source_id, reason, actor_id
    ) VALUES (
      p_organization_id, p_store_id, v_product.id, v_quantity,
      'receipt', 'stock_receipt', v_receipt_id, 'Supplier receipt ' || trim(p_invoice_number), auth.uid()
    );
  END LOOP;

  RETURN v_receipt_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.adjust_store_inventory(
  p_organization_id uuid,
  p_store_id uuid,
  p_product_id uuid,
  p_quantity_delta numeric,
  p_reason text
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_product public.products%ROWTYPE;
  v_current numeric(14,3);
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000'; END IF;
  IF NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'You do not have access to this branch' USING ERRCODE = '42501';
  END IF;
  IF p_quantity_delta = 0 OR p_reason IS NULL OR length(trim(p_reason)) < 3 THEN
    RAISE EXCEPTION 'A non-zero adjustment and a reason of at least 3 characters are required' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_product FROM public.products
  WHERE id = p_product_id AND organization_id = p_organization_id AND is_active = true;
  IF NOT FOUND THEN RAISE EXCEPTION 'Product not found' USING ERRCODE = '23503'; END IF;
  IF round(p_quantity_delta, v_product.quantity_decimal_places) <> p_quantity_delta THEN
    RAISE EXCEPTION 'Adjustment precision exceeds the product unit precision' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.store_inventory (
    organization_id, store_id, product_id, quantity_on_hand,
    reorder_level, selling_price, purchase_price, is_available
  ) VALUES (
    p_organization_id, p_store_id, p_product_id, 0,
    0, v_product.default_selling_price, v_product.default_purchase_price, true
  ) ON CONFLICT DO NOTHING;

  SELECT quantity_on_hand INTO v_current FROM public.store_inventory
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND product_id = p_product_id
  FOR UPDATE;
  IF v_current + p_quantity_delta < 0 THEN
    RAISE EXCEPTION 'Adjustment would make stock negative' USING ERRCODE = '23514';
  END IF;

  UPDATE public.store_inventory
  SET quantity_on_hand = quantity_on_hand + p_quantity_delta, updated_at = now()
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND product_id = p_product_id;

  INSERT INTO public.stock_movements (
    organization_id, store_id, product_id, quantity_delta,
    movement_type, source_type, source_id, reason, actor_id
  ) VALUES (
    p_organization_id, p_store_id, p_product_id, p_quantity_delta,
    'adjustment', 'manual_adjustment', gen_random_uuid(), trim(p_reason), auth.uid()
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.transfer_store_stock(
  p_organization_id uuid,
  p_source_store_id uuid,
  p_destination_store_id uuid,
  p_idempotency_key uuid,
  p_reason text,
  p_lines jsonb
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_transfer_id uuid;
  v_existing_hash text;
  v_hash text;
  v_line jsonb;
  v_product public.products%ROWTYPE;
  v_quantity numeric(14,3);
  v_source_quantity numeric(14,3);
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000'; END IF;
  IF p_source_store_id = p_destination_store_id
    OR NOT public.has_store_access(p_organization_id, p_source_store_id)
    OR NOT public.has_store_access(p_organization_id, p_destination_store_id) THEN
    RAISE EXCEPTION 'Access to both different branches is required' USING ERRCODE = '42501';
  END IF;
  IF p_idempotency_key IS NULL OR jsonb_typeof(p_lines) <> 'array'
    OR jsonb_array_length(p_lines) = 0 THEN
    RAISE EXCEPTION 'A transfer idempotency key and at least one line are required' USING ERRCODE = '22023';
  END IF;

  v_hash := md5(jsonb_build_object(
    'destination_store_id', p_destination_store_id,
    'reason', coalesce(p_reason, ''), 'lines', p_lines
  )::text);
  SELECT id, request_hash INTO v_transfer_id, v_existing_hash
  FROM public.stock_transfers
  WHERE organization_id = p_organization_id
    AND source_store_id = p_source_store_id
    AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existing_hash <> v_hash THEN
      RAISE EXCEPTION 'Idempotency key was already used for a different transfer' USING ERRCODE = '23505';
    END IF;
    RETURN v_transfer_id;
  END IF;

  INSERT INTO public.stock_transfers (
    organization_id, source_store_id, destination_store_id,
    idempotency_key, request_hash, reason, created_by
  ) VALUES (
    p_organization_id, p_source_store_id, p_destination_store_id,
    p_idempotency_key, v_hash, coalesce(trim(p_reason), ''), auth.uid()
  ) RETURNING id INTO v_transfer_id;

  FOR v_line IN SELECT value FROM jsonb_array_elements(p_lines)
  LOOP
    SELECT * INTO v_product FROM public.products
    WHERE id = (v_line->>'product_id')::uuid
      AND organization_id = p_organization_id AND is_active = true;
    IF NOT FOUND THEN RAISE EXCEPTION 'Transfer contains an unknown or inactive product' USING ERRCODE = '23503'; END IF;
    v_quantity := (v_line->>'quantity')::numeric;
    IF v_quantity <= 0 OR round(v_quantity, v_product.quantity_decimal_places) <> v_quantity THEN
      RAISE EXCEPTION 'Transfer quantity is invalid for product %', v_product.name USING ERRCODE = '22023';
    END IF;

    SELECT quantity_on_hand INTO v_source_quantity
    FROM public.store_inventory
    WHERE organization_id = p_organization_id
      AND store_id = p_source_store_id AND product_id = v_product.id
    FOR UPDATE;
    IF NOT FOUND OR v_source_quantity < v_quantity THEN
      RAISE EXCEPTION 'Insufficient source stock for product %', v_product.name USING ERRCODE = '23514';
    END IF;

    UPDATE public.store_inventory
    SET quantity_on_hand = quantity_on_hand - v_quantity, updated_at = now()
    WHERE organization_id = p_organization_id AND store_id = p_source_store_id AND product_id = v_product.id;

    INSERT INTO public.store_inventory (
      organization_id, store_id, product_id, quantity_on_hand,
      reorder_level, selling_price, purchase_price, is_available
    ) VALUES (
      p_organization_id, p_destination_store_id, v_product.id, v_quantity,
      0, v_product.default_selling_price, v_product.default_purchase_price, true
    )
    ON CONFLICT (organization_id, store_id, product_id) DO UPDATE
      SET quantity_on_hand = public.store_inventory.quantity_on_hand + EXCLUDED.quantity_on_hand,
          is_available = true, updated_at = now();

    INSERT INTO public.stock_transfer_lines (organization_id, transfer_id, product_id, quantity)
    VALUES (p_organization_id, v_transfer_id, v_product.id, v_quantity);

    INSERT INTO public.stock_movements (
      organization_id, store_id, product_id, quantity_delta,
      movement_type, source_type, source_id, reason, actor_id
    ) VALUES
      (p_organization_id, p_source_store_id, v_product.id, -v_quantity,
       'transfer_out', 'stock_transfer', v_transfer_id, coalesce(trim(p_reason), ''), auth.uid()),
      (p_organization_id, p_destination_store_id, v_product.id, v_quantity,
       'transfer_in', 'stock_transfer', v_transfer_id, coalesce(trim(p_reason), ''), auth.uid());
  END LOOP;

  RETURN v_transfer_id;
END;
$$;

REVOKE ALL ON FUNCTION public.post_stock_receipt(uuid,uuid,uuid,uuid,text,text,date,text,jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.adjust_store_inventory(uuid,uuid,uuid,numeric,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.transfer_store_stock(uuid,uuid,uuid,uuid,text,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.post_stock_receipt(uuid,uuid,uuid,uuid,text,text,date,text,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.adjust_store_inventory(uuid,uuid,uuid,numeric,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.transfer_store_stock(uuid,uuid,uuid,uuid,text,jsonb) TO authenticated;
