-- ==============================================================================
-- PH04.01: Pharmacy dispense / stock authority repair (additive).
--
-- Q07: pharmacy_stock_batches and pharmacy_dispensing_events were directly
-- writable by browser roles and pharmacy_stock_batches.quantity formed a second
-- stock-quantity ledger parallel to the shared inventory_batches/store_inventory
-- truth. This migration:
--   * revokes direct client DML on pharmacy stock batches and dispensing events;
--   * makes pharmacy_stock_batches a descriptive metadata row linked to the
--     authoritative shared inventory_batches lot (quantity is synced/mirrored,
--     never client-writable);
--   * adds trusted RPCs for metadata receipt linkage and append-only dispensing
--     event recording, with tenant/branch/role/prescription/sale/lot eligibility
--     checks and audit.
--
-- Shared inventory truth remains E05/E05B: inventory_batches.quantity_remaining +
-- store_inventory.quantity_on_hand. This migration does NOT create a second
-- deduction path and does NOT activate regulated pharmacy workflows.
-- ==============================================================================

-- 1. Remove browser-direct DML on quantity/dispensing ledgers.
REVOKE INSERT, UPDATE, DELETE ON public.pharmacy_stock_batches FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.pharmacy_dispensing_events FROM authenticated;
-- Keep SELECT (granted earlier) for branch-scoped reads.

DROP POLICY IF EXISTS pharmacy_manage_stock_batches ON public.pharmacy_stock_batches;
DROP POLICY IF EXISTS pharmacy_manage_dispensing ON public.pharmacy_dispensing_events;
-- Preserve existing SELECT policies (pharmacy_members_read_stock_batches, pharmacy_members_read_dispensing).

-- 2. Link pharmacy stock-batch metadata to the authoritative shared inventory batch.
ALTER TABLE public.pharmacy_stock_batches
  ADD COLUMN IF NOT EXISTS inventory_batch_id uuid;

-- Composite FK ensures the linked lot belongs to the same org+store.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'pharmacy_stock_batches_inventory_batch_fk'
  ) THEN
    ALTER TABLE public.pharmacy_stock_batches
      ADD CONSTRAINT pharmacy_stock_batches_inventory_batch_fk
      FOREIGN KEY (organization_id, store_id, inventory_batch_id)
      REFERENCES public.inventory_batches(organization_id, store_id, id)
      ON DELETE RESTRICT;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS pharmacy_stock_batches_inventory_batch_idx
  ON public.pharmacy_stock_batches (organization_id, store_id, inventory_batch_id);

-- 3. Quantity is a mirrored projection of inventory_batches.quantity_remaining.
-- Clients have no DML grants; this trigger also blocks any privileged-role misuse.
CREATE OR REPLACE FUNCTION public.guard_pharmacy_stock_batch_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_remaining numeric(14,4);
  v_quarantined boolean;
  v_expiry date;
  v_batch_number text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'pharmacy_stock_batches is managed by trusted inventory RPCs; direct delete is not allowed'
      USING ERRCODE = '42501';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    -- Only the trusted sync/metadata path may change mirrored quantity/quarantine.
    IF current_setting('app.pharmacy_stock_batch_sync', true) <> 'on' THEN
      IF NEW.quantity IS DISTINCT FROM OLD.quantity
         OR NEW.inventory_batch_id IS DISTINCT FROM OLD.inventory_batch_id
         OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
         OR NEW.store_id IS DISTINCT FROM OLD.store_id
         OR NEW.medicine_id IS DISTINCT FROM OLD.medicine_id THEN
        RAISE EXCEPTION 'pharmacy_stock_batches quantity/link is derived from inventory_batches; direct mutation is not allowed'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  IF NEW.inventory_batch_id IS NOT NULL THEN
    SELECT b.quantity_remaining, b.is_quarantined, b.expiry_date, b.batch_number
      INTO v_remaining, v_quarantined, v_expiry, v_batch_number
    FROM public.inventory_batches b
    WHERE b.organization_id = NEW.organization_id
      AND b.store_id = NEW.store_id
      AND b.id = NEW.inventory_batch_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Linked inventory batch not found for this branch'
        USING ERRCODE = '22023';
    END IF;
    NEW.quantity := v_remaining;
    NEW.is_quarantined := v_quarantined;
    NEW.expiry_date := COALESCE(NEW.expiry_date, v_expiry);
    NEW.batch_number := COALESCE(NULLIF(trim(NEW.batch_number), ''), v_batch_number);
  END IF;

  IF TG_OP = 'INSERT' AND NEW.inventory_batch_id IS NULL AND current_setting('app.pharmacy_stock_batch_sync', true) <> 'on' THEN
    RAISE EXCEPTION 'pharmacy_stock_batches must be linked to an inventory_batches lot via trusted RPC'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_pharmacy_stock_batch_write ON public.pharmacy_stock_batches;
CREATE TRIGGER guard_pharmacy_stock_batch_write
BEFORE INSERT OR UPDATE OR DELETE ON public.pharmacy_stock_batches
FOR EACH ROW EXECUTE FUNCTION public.guard_pharmacy_stock_batch_write();

REVOKE ALL ON FUNCTION public.guard_pharmacy_stock_batch_write() FROM PUBLIC, anon, authenticated;

-- Sync mirrored quantity/quarantine when the authoritative lot changes.
CREATE OR REPLACE FUNCTION public.sync_pharmacy_stock_batch_from_inventory()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM set_config('app.pharmacy_stock_batch_sync', 'on', true);
  UPDATE public.pharmacy_stock_batches
  SET quantity = NEW.quantity_remaining,
      is_quarantined = NEW.is_quarantined,
      expiry_date = COALESCE(expiry_date, NEW.expiry_date),
      batch_number = COALESCE(NULLIF(trim(batch_number), ''), NEW.batch_number),
      updated_at = now()
  WHERE organization_id = NEW.organization_id
    AND store_id = NEW.store_id
    AND inventory_batch_id = NEW.id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_pharmacy_stock_batch_from_inventory ON public.inventory_batches;
CREATE TRIGGER sync_pharmacy_stock_batch_from_inventory
AFTER UPDATE OF quantity_remaining, is_quarantined, expiry_date, batch_number ON public.inventory_batches
FOR EACH ROW EXECUTE FUNCTION public.sync_pharmacy_stock_batch_from_inventory();

REVOKE ALL ON FUNCTION public.sync_pharmacy_stock_batch_from_inventory() FROM PUBLIC, anon, authenticated;

-- 4. Trusted metadata linkage: bind a pharmacy medicine to an authoritative inventory lot.
-- The lot itself must be created via post_stock_receipt (shared E05A authority).
CREATE OR REPLACE FUNCTION public.record_pharmacy_stock_batch_metadata(
  p_organization_id uuid,
  p_store_id uuid,
  p_medicine_id uuid,
  p_inventory_batch_id uuid,
  p_manufacture_date date DEFAULT NULL,
  p_cost_basis numeric(14,4) DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := public.inventory_manager(p_organization_id, p_store_id);
  v_batch public.inventory_batches%ROWTYPE;
  v_medicine_org uuid;
  v_medicine_store uuid;
  v_row public.pharmacy_stock_batches%ROWTYPE;
BEGIN
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner','admin','pharmacist']) THEN
    RAISE EXCEPTION 'Pharmacist/admin access required for pharmacy stock metadata'
      USING ERRCODE = '42501';
  END IF;

  SELECT organization_id, store_id INTO v_medicine_org, v_medicine_store
  FROM public.pharmacy_medicines
  WHERE id = p_medicine_id;
  IF NOT FOUND OR v_medicine_org <> p_organization_id OR v_medicine_store <> p_store_id THEN
    RAISE EXCEPTION 'Medicine not found for this branch' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_batch
  FROM public.inventory_batches
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND id = p_inventory_batch_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inventory batch not found for this branch' USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('app.pharmacy_stock_batch_sync', 'on', true);
  INSERT INTO public.pharmacy_stock_batches (
    organization_id, store_id, medicine_id, inventory_batch_id, batch_number,
    manufacture_date, expiry_date, quantity, cost_basis, is_quarantined, is_recalled
  ) VALUES (
    p_organization_id, p_store_id, p_medicine_id, v_batch.id, v_batch.batch_number,
    p_manufacture_date, v_batch.expiry_date, v_batch.quantity_remaining, p_cost_basis,
    v_batch.is_quarantined, false
  )
  ON CONFLICT (organization_id, medicine_id, batch_number) DO UPDATE
    SET inventory_batch_id = EXCLUDED.inventory_batch_id,
        manufacture_date = COALESCE(EXCLUDED.manufacture_date, public.pharmacy_stock_batches.manufacture_date),
        expiry_date = EXCLUDED.expiry_date,
        quantity = EXCLUDED.quantity,
        cost_basis = COALESCE(EXCLUDED.cost_basis, public.pharmacy_stock_batches.cost_basis),
        is_quarantined = EXCLUDED.is_quarantined,
        updated_at = now()
  RETURNING * INTO v_row;

  PERFORM public.append_audit_event(
    p_organization_id, p_store_id, 'pharmacy_stock_batch', v_row.id, 'link_inventory_batch',
    NULL,
    jsonb_build_object(
      'medicine_id', p_medicine_id,
      'inventory_batch_id', v_batch.id,
      'batch_number', v_batch.batch_number,
      'quantity_remaining', v_batch.quantity_remaining,
      'is_quarantined', v_batch.is_quarantined,
      'expiry_date', v_batch.expiry_date
    ),
    'Pharmacy stock batch metadata linked to authoritative inventory batch',
    v_actor
  );

  RETURN jsonb_build_object(
    'id', v_row.id,
    'inventory_batch_id', v_row.inventory_batch_id,
    'batch_number', v_row.batch_number,
    'quantity', v_row.quantity,
    'is_quarantined', v_row.is_quarantined
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_pharmacy_stock_batch_metadata(uuid,uuid,uuid,uuid,date,numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_pharmacy_stock_batch_metadata(uuid,uuid,uuid,uuid,date,numeric) TO authenticated;

-- 5. Trusted append-only pharmacy dispensing record.
-- Requires an existing verified sale (shared E05/E06 authority) so quantity/tax/money
-- cannot be fabricated by the browser. This records the regulated dispensing event and
-- audit; it does NOT deduct stock (stock deduction is owned by post_sale / shared flows).
CREATE OR REPLACE FUNCTION public.record_pharmacy_dispensing_event(
  p_organization_id uuid,
  p_store_id uuid,
  p_prescription_id uuid,
  p_sale_id uuid,
  p_medicine_name text,
  p_batch_number text,
  p_quantity_dispensed numeric(14,4),
  p_expiry_date date DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_sale public.sales%ROWTYPE;
  v_prescription public.pharmacy_prescriptions%ROWTYPE;
  v_batch public.inventory_batches%ROWTYPE;
  v_medicine public.pharmacy_medicines%ROWTYPE;
  v_event_id uuid;
  v_business_date date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_allocated numeric(14,4);
  v_dispensed_total numeric(14,4);
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner','admin','pharmacist']) THEN
    RAISE EXCEPTION 'Pharmacist/admin access required for dispensing' USING ERRCODE = '42501';
  END IF;
  IF p_sale_id IS NULL THEN
    RAISE EXCEPTION 'Verified sale_id is required for dispensing; create the sale through the shared sales authority first'
      USING ERRCODE = '22023';
  END IF;
  IF NULLIF(trim(p_medicine_name), '') IS NULL THEN
    RAISE EXCEPTION 'Medicine name is required' USING ERRCODE = '22023';
  END IF;
  IF NULLIF(trim(p_batch_number), '') IS NULL THEN
    RAISE EXCEPTION 'Batch number is required' USING ERRCODE = '22023';
  END IF;
  IF p_quantity_dispensed IS NULL OR p_quantity_dispensed <= 0 THEN
    RAISE EXCEPTION 'Quantity dispensed must be greater than zero' USING ERRCODE = '22023';
  END IF;
  IF p_quantity_dispensed <> trunc(p_quantity_dispensed * 10000) / 10000 THEN
    -- keep numeric(14,4) sane
    NULL;
  END IF;

  SELECT * INTO v_sale
  FROM public.sales
  WHERE id = p_sale_id
  FOR SHARE;
  IF NOT FOUND
     OR v_sale.organization_id <> p_organization_id
     OR v_sale.store_id <> p_store_id THEN
    RAISE EXCEPTION 'Sale not found for this branch' USING ERRCODE = '22023';
  END IF;
  -- Sales are authoritative when posted; cancelled/fully refunded sales are not valid for dispensing.
  IF v_sale.payment_status IN ('cancelled', 'refunded') THEN
    RAISE EXCEPTION 'Dispensing cannot reference a cancelled or refunded sale' USING ERRCODE = '23514';
  END IF;

  SELECT * INTO v_prescription
  FROM public.pharmacy_prescriptions
  WHERE id = p_prescription_id
  FOR SHARE;
  IF NOT FOUND
     OR v_prescription.organization_id <> p_organization_id
     OR v_prescription.store_id <> p_store_id THEN
    RAISE EXCEPTION 'Prescription not found for this branch' USING ERRCODE = '22023';
  END IF;
  IF v_prescription.status NOT IN ('active', 'partially_dispensed') THEN
    RAISE EXCEPTION 'Prescription is not active for dispensing' USING ERRCODE = '23514';
  END IF;
  IF lower(trim(v_prescription.medicine_name)) <> lower(trim(p_medicine_name)) THEN
    RAISE EXCEPTION 'Prescription medicine does not match dispensing medicine' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_batch
  FROM public.inventory_batches
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND batch_number = trim(p_batch_number)
  ORDER BY updated_at DESC, created_at DESC
  LIMIT 1
  FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inventory batch not found for this branch' USING ERRCODE = '22023';
  END IF;
  IF v_batch.is_quarantined THEN
    RAISE EXCEPTION 'Quarantined batch cannot be dispensed' USING ERRCODE = '23514';
  END IF;
  IF v_batch.expiry_date IS NOT NULL AND v_batch.expiry_date < v_business_date THEN
    RAISE EXCEPTION 'Expired batch cannot be dispensed' USING ERRCODE = '23514';
  END IF;
  IF p_expiry_date IS NOT NULL AND v_batch.expiry_date IS DISTINCT FROM p_expiry_date THEN
    RAISE EXCEPTION 'Expiry date does not match the authoritative inventory batch' USING ERRCODE = '22023';
  END IF;

  -- If a pharmacy medicine record exists for this name/product, ensure it belongs to same branch.
  SELECT * INTO v_medicine
  FROM public.pharmacy_medicines
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND lower(trim(name)) = lower(trim(p_medicine_name))
  ORDER BY is_active DESC, updated_at DESC
  LIMIT 1;
  IF FOUND THEN
    IF v_medicine.product_id IS NOT NULL AND v_medicine.product_id <> v_batch.product_id THEN
      RAISE EXCEPTION 'Medicine product does not match the inventory batch product' USING ERRCODE = '22023';
    END IF;
  END IF;

  -- Require evidence that the verified sale actually allocated this batch.
  SELECT COALESCE(sum(sba.quantity), 0) INTO v_allocated
  FROM public.sale_batch_allocations sba
  JOIN public.sale_lines sl ON sl.id = sba.sale_line_id
  WHERE sl.sale_id = p_sale_id
    AND sba.batch_id = v_batch.id;
  IF v_allocated <= 0 THEN
    RAISE EXCEPTION 'Sale has no allocation for the selected batch; dispensing must match a verified sale allocation'
      USING ERRCODE = '23514';
  END IF;

  SELECT COALESCE(sum(quantity_dispensed), 0) INTO v_dispensed_total
  FROM public.pharmacy_dispensing_events
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND sale_id = p_sale_id
    AND batch_number = v_batch.batch_number;
  IF v_dispensed_total + p_quantity_dispensed > v_allocated + 0.0001 THEN
    RAISE EXCEPTION 'Dispensed quantity exceeds the sale allocation for this batch'
      USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.pharmacy_dispensing_events (
    organization_id, store_id, prescription_id, sale_id, medicine_name,
    batch_number, expiry_date, quantity_dispensed, dispensed_by
  ) VALUES (
    p_organization_id, p_store_id, p_prescription_id, p_sale_id, trim(p_medicine_name),
    v_batch.batch_number, v_batch.expiry_date, p_quantity_dispensed, v_actor
  ) RETURNING id INTO v_event_id;

  UPDATE public.pharmacy_prescriptions
  SET status = CASE
        WHEN v_dispensed_total + p_quantity_dispensed >= v_allocated - 0.0001 THEN 'dispensed'
        ELSE 'partially_dispensed'
      END,
      updated_at = now()
  WHERE id = p_prescription_id
    AND organization_id = p_organization_id
    AND store_id = p_store_id;

  PERFORM public.append_audit_event(
    p_organization_id, p_store_id, 'pharmacy_dispensing_event', v_event_id, 'create',
    NULL,
    jsonb_build_object(
      'prescription_id', p_prescription_id,
      'sale_id', p_sale_id,
      'medicine_name', trim(p_medicine_name),
      'batch_number', v_batch.batch_number,
      'inventory_batch_id', v_batch.id,
      'quantity_dispensed', p_quantity_dispensed,
      'dispensed_by', v_actor,
      'notes', NULLIF(trim(COALESCE(p_notes, '')), '')
    ),
    'Pharmacy dispensing recorded against verified sale allocation',
    v_actor
  );

  RETURN jsonb_build_object(
    'event_id', v_event_id,
    'prescription_id', p_prescription_id,
    'sale_id', p_sale_id,
    'batch_number', v_batch.batch_number,
    'inventory_batch_id', v_batch.id,
    'quantity_dispensed', p_quantity_dispensed,
    'dispensed_by', v_actor
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_pharmacy_dispensing_event(uuid,uuid,uuid,uuid,text,text,numeric,date,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_pharmacy_dispensing_event(uuid,uuid,uuid,uuid,text,text,numeric,date,text) TO authenticated;
