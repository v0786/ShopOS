-- ==============================================================================
-- E05B.01: Eligible-lot stock consumption safety (additive).
--
-- Problem (Q07): consume_stock_batches() allocated FEFO lots by expiry ordering
-- but only filtered quantity_remaining > 0, so expired or quarantined batches
-- could be consumed by sales. Sales also deducted aggregate store_inventory
-- before lot allocation, so an ineligible-lot failure had to be atomic.
--
-- Contract (single shared stock engine; no duplicate inventory truth):
--   * inventory_batches gains is_quarantined (default false, NOT NULL).
--   * SALE consumption (post_sale) may allocate ONLY lots that are not
--     quarantined AND (expiry_date IS NULL OR expiry_date >= IST business date).
--     When eligible FEFO stock is insufficient the function raises 23514 with a
--     clear message; the calling post_sale transaction rolls back atomically
--     (no aggregate deduction, no stock_movement, no sale_batch_allocations).
--   * Non-sale consumption (adjustment/write-off, transfer, purchase return
--     disposal paths that use consume_stock_batches) remains permitted for
--     expired/quarantined lots so legitimate disposal and movement still work.
--   * Transfers copy quarantine/expiry attributes faithfully; an
--     expired/quarantined source lot stays expired/quarantined at destination
--     and therefore remains ineligible for sale.
--   * Sale-return restocking continues to restore the original sale_batch_allocations
--     rows (explicit lot identity) and is not routed through FEFO consumption.
--
-- Mechanism: a BEFORE INSERT trigger on public.sales sets a transaction-local
-- GUC (app.stock_purpose='sale'). consume_stock_batches() reads that GUC and
-- enforces eligibility only in a sale context. This keeps the existing post_sale
-- function/migration untouched while making the real post_sale path safe.
-- ==============================================================================
ALTER TABLE public.inventory_batches
  ADD COLUMN IF NOT EXISTS is_quarantined boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.inventory_batches.is_quarantined IS
  'E05B.01: quarantined lots are physically present but MUST NOT be allocated to sales. '
  'They may still be written off/disposed, transferred (carrying quarantine), or returned to supplier per policy.';

-- Preserve fast FEFO scans; eligibility is enforced in consume_stock_batches().
CREATE INDEX IF NOT EXISTS idx_inventory_batches_fefo_eligible
  ON public.inventory_batches (organization_id, store_id, product_id, expiry_date ASC NULLS LAST, created_at, id)
  WHERE quantity_remaining > 0 AND is_quarantined = false;

-- Trusted quarantine toggle (owner/admin, branch-scoped, audited). No direct client DML.
CREATE OR REPLACE FUNCTION public.set_inventory_batch_quarantine(
  p_organization_id uuid,
  p_store_id uuid,
  p_batch_id uuid,
  p_quarantined boolean,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := public.inventory_manager(p_organization_id, p_store_id);
  v_batch public.inventory_batches%ROWTYPE;
  v_before boolean;
BEGIN
  IF char_length(trim(COALESCE(p_reason, ''))) < 3 THEN
    RAISE EXCEPTION 'Quarantine reason must be at least 3 characters' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_batch
  FROM public.inventory_batches
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND id = p_batch_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inventory batch not found for this branch' USING ERRCODE = '22023';
  END IF;
  v_before := v_batch.is_quarantined;
  UPDATE public.inventory_batches
  SET is_quarantined = p_quarantined, updated_at = now()
  WHERE id = v_batch.id;

  PERFORM public.append_audit_event(
    p_organization_id, p_store_id, 'inventory_batch', v_batch.id,
    CASE WHEN p_quarantined THEN 'quarantine' ELSE 'release_quarantine' END,
    jsonb_build_object('is_quarantined', v_before, 'quantity_remaining', v_batch.quantity_remaining, 'expiry_date', v_batch.expiry_date),
    jsonb_build_object('is_quarantined', p_quarantined, 'quantity_remaining', v_batch.quantity_remaining, 'expiry_date', v_batch.expiry_date, 'reason', trim(p_reason)),
    trim(p_reason),
    v_actor
  );

  RETURN jsonb_build_object(
    'batch_id', v_batch.id,
    'organization_id', p_organization_id,
    'store_id', p_store_id,
    'product_id', v_batch.product_id,
    'is_quarantined', p_quarantined,
    'previously_quarantined', v_before
  );
END;
$$;

REVOKE ALL ON FUNCTION public.set_inventory_batch_quarantine(uuid,uuid,uuid,boolean,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_inventory_batch_quarantine(uuid,uuid,uuid,boolean,text) TO authenticated;
-- Transaction-local sale purpose marker. The existing post_sale() INSERTs into
-- public.sales before calling consume_stock_batches(); this trigger marks the
-- current transaction so only SALE allocations are eligibility-filtered.
CREATE OR REPLACE FUNCTION public.mark_sale_stock_purpose()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  PERFORM set_config('app.stock_purpose', 'sale', true);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_mark_sale_stock_purpose ON public.sales;
CREATE TRIGGER trg_mark_sale_stock_purpose
BEFORE INSERT ON public.sales
FOR EACH ROW
EXECUTE FUNCTION public.mark_sale_stock_purpose();

REVOKE ALL ON FUNCTION public.mark_sale_stock_purpose() FROM PUBLIC, anon, authenticated;
-- ------------------------------------------------------------------------------
-- Replace consume_stock_batches with an eligibility-aware implementation.
--
-- Signature is unchanged so existing callers (post_sale, adjustment, transfer,
-- purchase return / legacy paths) keep working without migration edits.
--
-- Rules:
--   - p_to_store_id IS NULL  => consumption (sale, adjustment/write-off, return).
--       * When app.stock_purpose = 'sale' (set by trg_mark_sale_stock_purpose),
--         ONLY non-quarantined, non-expired lots are eligible
--         (expiry_date IS NULL OR expiry_date >= IST business date). If the
--         requested quantity cannot be fully satisfied by eligible lots, raise
--         23514 "No eligible non-expired stock..." so post_sale rolls back
--         atomically (no aggregate deduction / movement / allocation).
--       * For non-sale consumption (write-off/disposal/adjustment), expired and
--         quarantined lots MAY be consumed so operators can dispose bad stock.
--   - p_to_store_id IS NOT NULL => transfer move.
--       * Expired/quarantined lots may be moved (physical reality) but the
--         destination lot MUST preserve is_quarantined and expiry_date so it
--         remains ineligible for sale at destination.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.consume_stock_batches(
  p_organization_id uuid, p_store_id uuid, p_product_id uuid,
  p_quantity numeric, p_to_store_id uuid DEFAULT NULL
)
RETURNS TABLE(batch_id uuid, consumed numeric)
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
  v_batch public.inventory_batches%ROWTYPE;
  v_remaining numeric(14,4) := public.stock_amount(p_quantity);
  v_purpose text := current_setting('app.stock_purpose', true);
  v_business_date date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_is_sale boolean := (p_to_store_id IS NULL AND v_purpose = 'sale');
  v_eligible_available numeric(14,4);
  v_tracked_remaining numeric(14,4);
  v_ineligible_tracked numeric(14,4) := 0;
BEGIN
  IF v_is_sale THEN
    -- Only enforce against TRACKED lot evidence. Aggregate-only inventory with no
    -- batch rows has no expiry/quarantine evidence and keeps legacy behavior.
    SELECT
      COALESCE(sum(b.quantity_remaining), 0),
      COALESCE(sum(b.quantity_remaining) FILTER (
        WHERE b.is_quarantined = false
          AND (b.expiry_date IS NULL OR b.expiry_date >= v_business_date)
      ), 0)
    INTO v_tracked_remaining, v_eligible_available
    FROM public.inventory_batches b
    WHERE b.organization_id = p_organization_id
      AND b.store_id = p_store_id
      AND b.product_id = p_product_id
      AND b.quantity_remaining > 0;

    v_ineligible_tracked := v_tracked_remaining - v_eligible_available;

    -- Block when ineligible tracked lots exist and fulfilling the request would
    -- require consuming them (or would be ambiguous against ineligible stock).
    -- This prevents silent aggregate deduction from expired/quarantined lots.
    IF v_ineligible_tracked > 0 AND v_remaining > v_eligible_available THEN
      RAISE EXCEPTION 'No eligible non-expired stock available for sale (required %, eligible tracked %, ineligible tracked %)', v_remaining, v_eligible_available, v_ineligible_tracked
        USING ERRCODE = '23514';
    END IF;
  END IF;

  FOR v_batch IN
    SELECT * FROM public.inventory_batches b
    WHERE b.organization_id = p_organization_id
      AND b.store_id = p_store_id
      AND b.product_id = p_product_id
      AND b.quantity_remaining > 0
      AND (
        NOT v_is_sale
        OR (b.is_quarantined = false AND (b.expiry_date IS NULL OR b.expiry_date >= v_business_date))
      )
    ORDER BY b.expiry_date ASC NULLS LAST, b.created_at, b.id
    FOR UPDATE
  LOOP
    batch_id := v_batch.id;
    consumed := LEAST(v_remaining, v_batch.quantity_remaining);
    UPDATE public.inventory_batches
    SET quantity_remaining = quantity_remaining - consumed,
        updated_at = now()
    WHERE id = v_batch.id;

    IF p_to_store_id IS NOT NULL THEN
      -- The source receipt belongs to its original branch. Never reparent it.
      -- Preserve quarantine/expiry so an ineligible lot cannot become sale-eligible
      -- by being transferred to another branch.
      INSERT INTO public.inventory_batches (
        organization_id, store_id, product_id, batch_number, expiry_date,
        quantity_received, quantity_remaining, unit_cost, is_quarantined
      ) VALUES (
        p_organization_id, p_to_store_id, p_product_id, v_batch.batch_number, v_batch.expiry_date,
        consumed, consumed, v_batch.unit_cost, v_batch.is_quarantined
      );
    END IF;

    RETURN NEXT;
    v_remaining := v_remaining - consumed;
    EXIT WHEN v_remaining = 0;
  END LOOP;

  -- Defensive: for sale we prechecked. If only untracked aggregate stock remains
  -- (no ineligible tracked lots), do not allocate phantom lots; post_sale's
  -- aggregate inventory check/movement remains authoritative for that deficit.
  IF v_is_sale AND v_remaining > 0 AND v_ineligible_tracked > 0 THEN
    RAISE EXCEPTION 'No eligible non-expired stock available for sale (unallocated %)', v_remaining
      USING ERRCODE = '23514';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_stock_batches(uuid,uuid,uuid,numeric,uuid) FROM PUBLIC, anon, authenticated;

COMMENT ON FUNCTION public.consume_stock_batches(uuid,uuid,uuid,numeric,uuid) IS
  'E05B/E05B.01: FEFO lot allocator. Sale-purpose allocations (app.stock_purpose=sale, set by sales insert trigger) '
  'only consume non-quarantined lots with expiry_date null or >= IST business date and fail atomically when eligible '
  'stock is insufficient. Non-sale consumption may dispose expired/quarantined lots. Transfers preserve quarantine/expiry.';
-- ------------------------------------------------------------------------------
-- Keep get_expiring_batches() owner/admin/platform-admin only and exclude
-- quarantined lots from the "expiring soon" operational alert (they are already
-- quarantined; a separate disposal queue can be added later). This is additive
-- to behavior but keeps alerts actionable.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_expiring_batches(
  p_organization_id uuid,
  p_store_id uuid,
  p_within_days integer DEFAULT 30
)
RETURNS TABLE (
  batch_id uuid,
  product_id uuid,
  product_name text,
  batch_number text,
  expiry_date date,
  quantity_remaining numeric(14,4)
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT b.id, b.product_id, p.name, b.batch_number, b.expiry_date, b.quantity_remaining
  FROM public.inventory_batches b
  JOIN public.products p ON p.organization_id = b.organization_id AND p.id = b.product_id
  WHERE b.organization_id = p_organization_id
    AND b.store_id = p_store_id
    AND b.quantity_remaining > 0
    AND b.is_quarantined = false
    AND b.expiry_date IS NOT NULL
    AND b.expiry_date <= ((now() AT TIME ZONE 'Asia/Kolkata')::date + p_within_days)
  ORDER BY b.expiry_date ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_expiring_batches(uuid,uuid,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_expiring_batches(uuid,uuid,integer) TO authenticated;
