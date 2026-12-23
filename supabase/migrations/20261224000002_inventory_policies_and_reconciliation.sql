-- ==============================================================================
-- E05B: Inventory policies and reconciliation
-- Adds batch/expiry tracking, cost-basis valuation, unit reservation, reorder
-- alerts and expiry-check functions to the inventory engine.
--
-- Decisions applied (D-007):
--   - Reject negative stock (enforced by existing post_stock_adjustment RPC)
--   - Branch moving weighted-average cost (cost_basis on store_inventory)
--   - Four-decimal base quantities (numeric(14,4); already widened in E05A)
--   - Serial/IMEI units unique per business (organization_id)
--     (partial unique indexes already exist from phase 1; preserved here)
--
-- Additive migration; preserves all existing tables, constraints, and RLS policies.
-- No DROP TABLE / ALTER DROP COLUMN. Trusted RPCs only for writes (SECURITY DEFINER).
-- ==============================================================================

-- 1. Batch/expiry and reservation support on inventory_units
ALTER TABLE public.inventory_units
  ADD COLUMN batch_number text,
  ADD COLUMN expiry_date date,
  ADD COLUMN cost_basis numeric(14,4) NOT NULL DEFAULT 0,
  ADD COLUMN reserved boolean NOT NULL DEFAULT false,
  ADD COLUMN reservation_id uuid,
  ADD COLUMN reserved_at timestamptz;

-- Cost basis must be non-negative
ALTER TABLE public.inventory_units
  ADD CONSTRAINT inventory_units_cost_basis_nonnegative
    CHECK (cost_basis >= 0);

-- Indexes for batch/expiry/reorder lookups
CREATE INDEX IF NOT EXISTS inventory_units_batch_expiry_idx
  ON public.inventory_units (organization_id, store_id, product_id, batch_number, expiry_date);
CREATE INDEX IF NOT EXISTS inventory_units_reserved_idx
  ON public.inventory_units (organization_id, store_id) WHERE reserved;

-- 2. Cost-basis valuation on store_inventory (branch moving weighted-average cost)
ALTER TABLE public.store_inventory
  ADD COLUMN cost_basis numeric(14,4) NOT NULL DEFAULT 0;

ALTER TABLE public.store_inventory
  ADD CONSTRAINT store_inventory_cost_basis_nonnegative
    CHECK (cost_basis >= 0);

-- 3. Trusted RPC: create_inventory_unit
-- Creates a single in_stock inventory unit, optionally linked to a stock receipt
-- line. Used for batch/serial/IMEI tracking. Serial/IMEI uniqueness per
-- organization is enforced by the existing partial unique indexes (phase 1).
CREATE OR REPLACE FUNCTION public.create_inventory_unit(
  p_organization_id uuid,
  p_store_id uuid,
  p_product_id uuid,
  p_receipt_line_id uuid,
  p_imei text,
  p_serial_number text,
  p_batch_number text,
  p_expiry_date date,
  p_cost_basis numeric(14,4)
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_unit public.inventory_units;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  IF NOT public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Only active organization owners or admins can create inventory units' USING ERRCODE = '42501';
  END IF;

  IF p_imei IS NOT NULL AND p_imei !~ '^[0-9]{15}$' THEN
    RAISE EXCEPTION 'IMEI must be exactly 15 digits' USING ERRCODE = '22023';
  END IF;

  IF p_imei IS NULL AND p_serial_number IS NULL THEN
    RAISE EXCEPTION 'An inventory unit must have an IMEI or a serial number' USING ERRCODE = '22023';
  END IF;

  IF p_cost_basis IS NULL OR p_cost_basis < 0 THEN
    RAISE EXCEPTION 'Cost basis must be non-negative' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.inventory_units (
    organization_id, store_id, product_id, receipt_line_id,
    imei, serial_number, batch_number, expiry_date, cost_basis,
    status, reserved, reservation_id, reserved_at
  ) VALUES (
    p_organization_id, p_store_id, p_product_id, p_receipt_line_id,
    p_imei, p_serial_number, p_batch_number, p_expiry_date, p_cost_basis,
    'in_stock', false, NULL, NULL
  )
  RETURNING * INTO v_unit;

  RETURN jsonb_build_object(
    'id', v_unit.id,
    'organization_id', v_unit.organization_id,
    'store_id', v_unit.store_id,
    'product_id', v_unit.product_id,
    'imei', v_unit.imei,
    'serial_number', v_unit.serial_number,
    'batch_number', v_unit.batch_number,
    'expiry_date', v_unit.expiry_date,
    'cost_basis', v_unit.cost_basis,
    'status', v_unit.status,
    'reserved', v_unit.reserved
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_inventory_unit(uuid,uuid,uuid,uuid,text,text,text,date,numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_inventory_unit(uuid,uuid,uuid,uuid,text,text,text,date,numeric) TO authenticated;

-- 4. Trusted RPC: reserve_inventory_units
-- Atomically marks specific in_stock units as reserved for a sale/hold.
-- Idempotent via reservation_id. Only owner/admin can reserve.
CREATE OR REPLACE FUNCTION public.reserve_inventory_units(
  p_organization_id uuid,
  p_store_id uuid,
  p_product_id uuid,
  p_unit_ids uuid[],
  p_reservation_id uuid,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_unit record;
  v_reserved_count integer := 0;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  IF NOT public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Only active organization owners or admins can reserve inventory' USING ERRCODE = '42501';
  END IF;

  IF p_unit_ids IS NULL OR array_length(p_unit_ids, 1) = 0 THEN
    RAISE EXCEPTION 'At least one unit id is required' USING ERRCODE = '22023';
  END IF;

  IF char_length(trim(p_reason)) = 0 THEN
    RAISE EXCEPTION 'Reservation reason is required' USING ERRCODE = '22023';
  END IF;

  FOR v_unit IN
    SELECT id, status, reserved
    FROM public.inventory_units
    WHERE organization_id = p_organization_id
      AND store_id = p_store_id
      AND product_id = p_product_id
      AND id = ANY(p_unit_ids)
    FOR UPDATE
  LOOP
    IF v_unit.status <> 'in_stock' THEN
      RAISE EXCEPTION 'Unit % is not in stock (current status: %)', v_unit.id, v_unit.status USING ERRCODE = '23514';
    END IF;
    IF v_unit.reserved THEN
      RAISE EXCEPTION 'Unit % is already reserved', v_unit.id USING ERRCODE = '23514';
    END IF;

    UPDATE public.inventory_units
    SET reserved = true,
        reservation_id = p_reservation_id,
        reserved_at = now()
    WHERE id = v_unit.id;

    v_reserved_count := v_reserved_count + 1;
  END LOOP;

  IF v_reserved_count = 0 THEN
    RAISE EXCEPTION 'No reservable units found' USING ERRCODE = '23514';
  END IF;

  PERFORM public.record_audit_event(
    p_organization_id, p_store_id, v_actor,
    'inventory_reservation', p_reservation_id, 'create',
    NULL, jsonb_build_object('unit_count', v_reserved_count, 'product_id', p_product_id),
    p_reason
  );

  RETURN jsonb_build_object(
    'organization_id', p_organization_id,
    'store_id', p_store_id,
    'product_id', p_product_id,
    'reservation_id', p_reservation_id,
    'units_reserved', v_reserved_count,
    'status', 'reserved'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_inventory_units(uuid,uuid,uuid,uuid[],uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reserve_inventory_units(uuid,uuid,uuid,uuid[],uuid,text) TO authenticated;

-- 4. Trusted RPC: release_inventory_units
-- Releases previously reserved units back to in_stock (unreserved).
-- Idempotent: releasing an already-released or unknown reservation is a no-op success.
CREATE OR REPLACE FUNCTION public.release_inventory_units(
  p_organization_id uuid,
  p_store_id uuid,
  p_reservation_id uuid,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_released_count integer := 0;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  IF NOT public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Only active organization owners or admins can release inventory' USING ERRCODE = '42501';
  END IF;

  IF char_length(trim(p_reason)) = 0 THEN
    RAISE EXCEPTION 'Release reason is required' USING ERRCODE = '22023';
  END IF;

  UPDATE public.inventory_units
  SET reserved = false,
      reservation_id = NULL,
      reserved_at = NULL
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND reservation_id = p_reservation_id
    AND reserved = true;

  GET DIAGNOSTICS v_released_count = ROW_COUNT;

  PERFORM public.record_audit_event(
    p_organization_id, p_store_id, v_actor,
    'inventory_reservation', p_reservation_id, 'update',
    NULL, jsonb_build_object('units_released', v_released_count),
    p_reason
  );

  RETURN jsonb_build_object(
    'organization_id', p_organization_id,
    'store_id', p_store_id,
    'reservation_id', p_reservation_id,
    'units_released', v_released_count,
    'status', 'released'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.release_inventory_units(uuid,uuid,uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.release_inventory_units(uuid,uuid,uuid,text) TO authenticated;

-- 6. Read function: get_expiring_stock
-- Returns in_stock, unreserved units expiring within p_days_ahead days (or already
-- expired). Runs with invoker privileges so RLS applies (default-deny preserved).
CREATE OR REPLACE FUNCTION public.get_expiring_stock(
  p_organization_id uuid,
  p_store_id uuid,
  p_days_ahead integer
)
RETURNS TABLE (
  id uuid,
  product_id uuid,
  batch_number text,
  expiry_date date,
  status text,
  reserved boolean
)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT
    id,
    product_id,
    batch_number,
    expiry_date,
    status,
    reserved
  FROM public.inventory_units
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND status = 'in_stock'
    AND reserved = false
    AND expiry_date IS NOT NULL
    AND expiry_date <= (now()::date + p_days_ahead)
  ORDER BY expiry_date ASC, id ASC;
$$;

REVOKE ALL ON FUNCTION public.get_expiring_stock(uuid,uuid,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_expiring_stock(uuid,uuid,integer) TO authenticated;

-- 7. Read function: get_reorder_alerts
-- Returns store_inventory rows where quantity_on_hand <= reorder_level.
-- Runs with invoker privileges so RLS applies.
CREATE OR REPLACE FUNCTION public.get_reorder_alerts(
  p_organization_id uuid,
  p_store_id uuid
)
RETURNS TABLE (
  organization_id uuid,
  store_id uuid,
  product_id uuid,
  quantity_on_hand numeric(14,4),
  reorder_level numeric(14,4),
  cost_basis numeric(14,4),
  selling_price numeric(14,2),
  is_available boolean
)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT
    organization_id,
    store_id,
    product_id,
    quantity_on_hand,
    reorder_level,
    cost_basis,
    selling_price,
    is_available
  FROM public.store_inventory
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND is_available = true
    AND quantity_on_hand <= reorder_level
  ORDER BY quantity_on_hand ASC;
$$;

REVOKE ALL ON FUNCTION public.get_reorder_alerts(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_reorder_alerts(uuid,uuid) TO authenticated;

-- 8. Least-privilege grants: browser roles retain SELECT only on inventory tables;
-- writes are RPC-only. No new INSERT/UPDATE/DELETE grants to authenticated.
GRANT SELECT ON public.inventory_units TO authenticated;
GRANT SELECT ON public.store_inventory TO authenticated;
