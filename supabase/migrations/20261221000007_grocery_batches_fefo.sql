-- Grocery batch / expiry tracking with atomic FEFO stock allocation.
-- Existing stock is migrated into non-expiring opening batches. New receipt batches
-- carry expiry metadata; sales can only consume batches that are not expired.

CREATE TABLE public.stock_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  product_id uuid NOT NULL,
  receipt_id uuid,
  receipt_line_id uuid,
  batch_code text NOT NULL DEFAULT '',
  supplier_lot text NOT NULL DEFAULT '',
  is_sellable boolean NOT NULL DEFAULT true,
  source_type text NOT NULL CHECK (source_type IN ('receipt','opening_balance','adjustment','return','transfer_in')),
  source_id uuid NOT NULL,
  received_quantity numeric(14,3) NOT NULL CHECK (received_quantity > 0),
  remaining_quantity numeric(14,3) NOT NULL CHECK (remaining_quantity >= 0 AND remaining_quantity <= received_quantity),
  unit_cost numeric(14,4) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  manufactured_on date,
  expires_on date,
  received_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, product_id) REFERENCES public.products(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, store_id, receipt_id) REFERENCES public.stock_receipts(organization_id, store_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, store_id, receipt_line_id) REFERENCES public.stock_receipt_lines(organization_id, store_id, id) ON DELETE RESTRICT,
  CHECK (manufactured_on IS NULL OR expires_on IS NULL OR expires_on >= manufactured_on),
  UNIQUE (organization_id, store_id, receipt_line_id)
);

CREATE INDEX stock_batches_fefo_idx
  ON public.stock_batches (organization_id, store_id, product_id, expires_on, received_at)
  WHERE remaining_quantity > 0;
CREATE INDEX stock_batches_expiry_idx
  ON public.stock_batches (organization_id, store_id, expires_on)
  WHERE remaining_quantity > 0 AND expires_on IS NOT NULL;

-- Transfer allocations preserve the exact source lot and expiry at the destination.
CREATE TABLE public.stock_batch_transfer_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  transfer_id uuid NOT NULL,
  source_store_id uuid NOT NULL,
  destination_store_id uuid NOT NULL,
  product_id uuid NOT NULL,
  source_batch_id uuid NOT NULL REFERENCES public.stock_batches(id) ON DELETE RESTRICT,
  destination_batch_id uuid REFERENCES public.stock_batches(id) ON DELETE RESTRICT,
  batch_code text NOT NULL DEFAULT '',
  supplier_lot text NOT NULL DEFAULT '',
  is_sellable boolean NOT NULL,
  quantity numeric(14,3) NOT NULL CHECK (quantity > 0),
  unit_cost numeric(14,4) NOT NULL CHECK (unit_cost >= 0),
  manufactured_on date,
  expires_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id, source_store_id, transfer_id)
    REFERENCES public.stock_transfers(organization_id, source_store_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, destination_store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, product_id)
    REFERENCES public.products(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX stock_batch_transfer_allocations_pending_idx
  ON public.stock_batch_transfer_allocations(organization_id, transfer_id, destination_store_id, product_id)
  WHERE destination_batch_id IS NULL;
REVOKE ALL ON public.stock_batch_transfer_allocations FROM PUBLIC, anon, authenticated;

-- Immutable batch-level audit trail: each invoice/receipt/transfer/write-off can
-- be traced to the exact lot quantities it consumed or introduced.
CREATE TABLE public.stock_batch_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  product_id uuid NOT NULL,
  stock_movement_id uuid NOT NULL REFERENCES public.stock_movements(id) ON DELETE RESTRICT,
  stock_batch_id uuid NOT NULL REFERENCES public.stock_batches(id) ON DELETE RESTRICT,
  quantity_delta numeric(14,3) NOT NULL CHECK (quantity_delta <> 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (stock_movement_id, stock_batch_id),
  FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, product_id)
    REFERENCES public.products(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX stock_batch_movements_batch_idx
  ON public.stock_batch_movements(organization_id, store_id, stock_batch_id, created_at DESC);
CREATE INDEX stock_batch_movements_source_idx
  ON public.stock_batch_movements(stock_movement_id);
ALTER TABLE public.stock_batch_movements ENABLE ROW LEVEL SECURITY;
CREATE POLICY stock_batch_movements_branch_read ON public.stock_batch_movements
  FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) AND public.has_store_access(organization_id, store_id));
REVOKE ALL ON public.stock_batch_movements FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.stock_batch_movements TO authenticated;

CREATE TABLE public.stock_batch_writeoffs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  batch_id uuid NOT NULL REFERENCES public.stock_batches(id) ON DELETE RESTRICT,
  stock_movement_id uuid NOT NULL REFERENCES public.stock_movements(id) ON DELETE RESTRICT,
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  quantity numeric(14,3) NOT NULL CHECK (quantity > 0),
  reason text NOT NULL CHECK (length(trim(reason)) >= 3),
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id,store_id,idempotency_key),
  FOREIGN KEY (organization_id,store_id)
    REFERENCES public.stores(organization_id,id) ON DELETE RESTRICT
);
ALTER TABLE public.stock_batch_writeoffs ENABLE ROW LEVEL SECURITY;
CREATE POLICY stock_batch_writeoffs_manager_read ON public.stock_batch_writeoffs
  FOR SELECT TO authenticated
  USING (public.has_org_role(organization_id,ARRAY['owner','admin']) AND public.has_store_access(organization_id,store_id));
REVOKE ALL ON public.stock_batch_writeoffs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.stock_batch_writeoffs TO authenticated;


ALTER TABLE public.stock_batches ENABLE ROW LEVEL SECURITY;
CREATE POLICY stock_batches_branch_read ON public.stock_batches
  FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) AND public.has_store_access(organization_id, store_id));
REVOKE ALL ON public.stock_batches FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.stock_batches TO authenticated;

-- Existing stock has no lot provenance. Preserve its quantity as a non-expiring
-- opening batch rather than fabricating an expiry date.
INSERT INTO public.stock_batches (
  organization_id, store_id, product_id, source_type, source_id,
  received_quantity, remaining_quantity, unit_cost, received_at
)
SELECT si.organization_id, si.store_id, si.product_id, 'opening_balance', gen_random_uuid(),
       si.quantity_on_hand, si.quantity_on_hand, coalesce(si.average_cost, si.purchase_price, 0), si.updated_at
FROM public.store_inventory si
WHERE si.quantity_on_hand > 0
  AND NOT EXISTS (
    SELECT 1 FROM public.stock_batches b
    WHERE b.organization_id = si.organization_id
      AND b.store_id = si.store_id AND b.product_id = si.product_id
  );

-- Direct opening-balance inserts (for imported counts and test fixtures) receive
-- one non-expiring opening batch only when no receipt/transfer batch exists yet.
CREATE OR REPLACE FUNCTION public.ensure_opening_stock_batch()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  IF NEW.quantity_on_hand > 0 AND NOT EXISTS (
    SELECT 1 FROM public.stock_batches
    WHERE organization_id=NEW.organization_id AND store_id=NEW.store_id AND product_id=NEW.product_id
  ) AND NOT EXISTS (
    -- The transfer RPC creates the destination balance before it writes the
    -- paired movement rows. Do not mistake that in-flight quantity for opening stock.
    SELECT 1
    FROM public.stock_transfer_lines tl
    JOIN public.stock_transfers t
      ON t.organization_id=tl.organization_id
      AND t.source_store_id=tl.source_store_id
      AND t.id=tl.transfer_id
    WHERE t.organization_id=NEW.organization_id
      AND t.destination_store_id=NEW.store_id
      AND tl.product_id=NEW.product_id
      AND NOT EXISTS (
        SELECT 1 FROM public.stock_movements sm
        WHERE sm.organization_id=t.organization_id
          AND sm.store_id=t.destination_store_id
          AND sm.source_type='stock_transfer'
          AND sm.source_id=t.id
          AND sm.movement_type='transfer_in'
      )
  ) THEN
    INSERT INTO public.stock_batches (
      organization_id,store_id,product_id,source_type,source_id,
      received_quantity,remaining_quantity,unit_cost,received_at
    ) VALUES (
      NEW.organization_id,NEW.store_id,NEW.product_id,'opening_balance',gen_random_uuid(),
      NEW.quantity_on_hand,NEW.quantity_on_hand,coalesce(NEW.average_cost,NEW.purchase_price,0),NEW.updated_at
    );
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER store_inventory_opening_batch
AFTER INSERT ON public.store_inventory
FOR EACH ROW EXECUTE FUNCTION public.ensure_opening_stock_batch();

CREATE OR REPLACE FUNCTION public.create_stock_batch_from_receipt_line()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_receipt public.stock_receipts%ROWTYPE;
  v_cost numeric(14,4);
BEGIN
  SELECT * INTO v_receipt
  FROM public.stock_receipts
  WHERE organization_id = NEW.organization_id
    AND store_id = NEW.store_id AND id = NEW.receipt_id;
  SELECT coalesce(average_cost, purchase_price, 0) INTO v_cost
  FROM public.store_inventory
  WHERE organization_id = NEW.organization_id
    AND store_id = NEW.store_id AND product_id = NEW.product_id;

  INSERT INTO public.stock_batches (
    organization_id, store_id, product_id, receipt_id, receipt_line_id,
    batch_code, supplier_lot, source_type, source_id,
    received_quantity, remaining_quantity, unit_cost, received_at, created_by
  ) VALUES (
    NEW.organization_id, NEW.store_id, NEW.product_id, NEW.receipt_id, NEW.id,
    v_receipt.invoice_number, '', 'receipt', NEW.receipt_id,
    NEW.quantity, NEW.quantity, NEW.unit_cost, coalesce(v_receipt.posted_at, now()), v_receipt.posted_by
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER stock_receipt_line_create_batch
AFTER INSERT ON public.stock_receipt_lines
FOR EACH ROW EXECUTE FUNCTION public.create_stock_batch_from_receipt_line();

CREATE OR REPLACE FUNCTION public.apply_stock_movement_to_batches()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_needed numeric(14,3);
  v_take numeric(14,3);
  v_batch record;
  v_destination_store_id uuid;
  v_destination_batch_id uuid;
  v_transfer_in_movement_id uuid;
  v_include_expired boolean := false;
BEGIN
  IF NEW.movement_type = 'receipt' AND NEW.source_type = 'stock_receipt' THEN
    INSERT INTO public.stock_batch_movements (
      organization_id,store_id,product_id,stock_movement_id,stock_batch_id,quantity_delta
    )
    SELECT NEW.organization_id,NEW.store_id,NEW.product_id,NEW.id,b.id,b.received_quantity
    FROM public.stock_batches b
    WHERE b.organization_id=NEW.organization_id AND b.store_id=NEW.store_id
      AND b.product_id=NEW.product_id AND b.receipt_id=NEW.source_id;
    RETURN NEW; -- Receipt-line trigger already created the batch records.
  END IF;

  IF NEW.quantity_delta < 0 THEN
    v_needed := abs(NEW.quantity_delta);
    v_include_expired := NEW.movement_type = 'adjustment';

    IF NEW.movement_type = 'adjustment' AND NEW.source_type = 'batch_wastage' THEN
      -- Wastage must decrement the exact spoiled/damaged lot selected by the
      -- manager, not an unrelated earlier-expiring batch.
      SELECT id,remaining_quantity INTO v_batch
      FROM public.stock_batches
      WHERE organization_id=NEW.organization_id AND store_id=NEW.store_id
        AND product_id=NEW.product_id AND id=NEW.source_id
      FOR UPDATE;
      IF NOT FOUND OR v_batch.remaining_quantity < v_needed THEN
        RAISE EXCEPTION 'Selected batch does not contain the requested wastage quantity'
          USING ERRCODE = '23514';
      END IF;
      UPDATE public.stock_batches
      SET remaining_quantity=remaining_quantity-v_needed
      WHERE id=v_batch.id;
      INSERT INTO public.stock_batch_movements (
        organization_id,store_id,product_id,stock_movement_id,stock_batch_id,quantity_delta
      ) VALUES (
        NEW.organization_id,NEW.store_id,NEW.product_id,NEW.id,v_batch.id,-v_needed
      );
      v_needed := 0;
    ELSE
      -- Sales and transfers consume FEFO; generic negative adjustments consume
      -- expired/earliest batches first for count corrections and write-offs.
      FOR v_batch IN
        SELECT id, remaining_quantity, batch_code, supplier_lot, is_sellable, unit_cost, manufactured_on, expires_on
        FROM public.stock_batches
        WHERE organization_id = NEW.organization_id
          AND store_id = NEW.store_id
          AND product_id = NEW.product_id
          AND remaining_quantity > 0
          AND (v_include_expired OR is_sellable = true)
          AND (v_include_expired OR expires_on IS NULL OR expires_on >= current_date)
        ORDER BY
          CASE WHEN expires_on IS NULL THEN 1 ELSE 0 END,
          expires_on ASC NULLS LAST,
          received_at ASC,
          id ASC
        FOR UPDATE
      LOOP
        EXIT WHEN v_needed <= 0;
        v_take := least(v_needed, v_batch.remaining_quantity);
        IF NEW.movement_type = 'transfer_out' THEN
          SELECT destination_store_id INTO v_destination_store_id
          FROM public.stock_transfers
          WHERE organization_id=NEW.organization_id
            AND source_store_id=NEW.store_id AND id=NEW.source_id;
          IF v_destination_store_id IS NULL THEN
            RAISE EXCEPTION 'Transfer record not found for batch allocation' USING ERRCODE = '23503';
          END IF;
          INSERT INTO public.stock_batches (
            organization_id,store_id,product_id,batch_code,supplier_lot,is_sellable,
            source_type,source_id,received_quantity,remaining_quantity,unit_cost,
            manufactured_on,expires_on,received_at,created_by
          ) VALUES (
            NEW.organization_id,v_destination_store_id,NEW.product_id,v_batch.batch_code,v_batch.supplier_lot,v_batch.is_sellable,
            'transfer_in',NEW.source_id,v_take,v_take,v_batch.unit_cost,
            v_batch.manufactured_on,v_batch.expires_on,NEW.created_at,NEW.actor_id
          ) RETURNING id INTO v_destination_batch_id;
          INSERT INTO public.stock_batch_transfer_allocations (
            organization_id,transfer_id,source_store_id,destination_store_id,product_id,
            source_batch_id,destination_batch_id,batch_code,supplier_lot,is_sellable,quantity,unit_cost,manufactured_on,expires_on
          ) VALUES (
            NEW.organization_id,NEW.source_id,NEW.store_id,v_destination_store_id,NEW.product_id,
            v_batch.id,v_destination_batch_id,v_batch.batch_code,v_batch.supplier_lot,v_batch.is_sellable,v_take,
            v_batch.unit_cost,v_batch.manufactured_on,v_batch.expires_on
          );
          SELECT id INTO v_transfer_in_movement_id
          FROM public.stock_movements
          WHERE organization_id=NEW.organization_id AND store_id=v_destination_store_id
            AND product_id=NEW.product_id AND movement_type='transfer_in'
            AND source_id=NEW.source_id
          ORDER BY created_at DESC LIMIT 1;
          IF v_transfer_in_movement_id IS NOT NULL THEN
            INSERT INTO public.stock_batch_movements (
              organization_id,store_id,product_id,stock_movement_id,stock_batch_id,quantity_delta
            ) VALUES (
              NEW.organization_id,v_destination_store_id,NEW.product_id,
              v_transfer_in_movement_id,v_destination_batch_id,v_take
            ) ON CONFLICT (stock_movement_id,stock_batch_id) DO NOTHING;
          END IF;
        END IF;
        UPDATE public.stock_batches
        SET remaining_quantity = remaining_quantity - v_take
        WHERE id = v_batch.id;
        INSERT INTO public.stock_batch_movements (
          organization_id,store_id,product_id,stock_movement_id,stock_batch_id,quantity_delta
        ) VALUES (
          NEW.organization_id,NEW.store_id,NEW.product_id,NEW.id,v_batch.id,-v_take
        );
        v_needed := v_needed - v_take;
      END LOOP;
    END IF;

    IF v_needed > 0 THEN
      IF v_include_expired THEN
        RAISE EXCEPTION 'Batch quantities do not reconcile with inventory; cannot write off requested quantity'
          USING ERRCODE = '23514';
      END IF;
      RAISE EXCEPTION 'Insufficient unexpired batch stock; expired stock cannot be sold or transferred'
        USING ERRCODE = '23514';
    END IF;
  ELSIF NEW.quantity_delta > 0 AND NEW.movement_type = 'transfer_in' THEN
    -- Source trigger created the destination batches; attach them to this
    -- destination movement for complete batch-level transfer traceability.
    INSERT INTO public.stock_batch_movements (
      organization_id,store_id,product_id,stock_movement_id,stock_batch_id,quantity_delta
    )
    SELECT NEW.organization_id,NEW.store_id,NEW.product_id,NEW.id,b.id,b.received_quantity
    FROM public.stock_batches b
    WHERE b.organization_id=NEW.organization_id AND b.store_id=NEW.store_id
      AND b.product_id=NEW.product_id AND b.source_type='transfer_in'
      AND b.source_id=NEW.source_id
    ON CONFLICT (stock_movement_id,stock_batch_id) DO NOTHING;
  ELSIF NEW.quantity_delta > 0 AND NEW.movement_type IN ('return','adjustment') THEN
    INSERT INTO public.stock_batches (
      organization_id, store_id, product_id, batch_code, supplier_lot,
      source_type, source_id, received_quantity, remaining_quantity,
      unit_cost, received_at, created_by, is_sellable
    )
    SELECT NEW.organization_id, NEW.store_id, NEW.product_id,
      CASE WHEN NEW.movement_type = 'return' THEN 'RETURN-' || left(NEW.source_id::text, 8)
           WHEN NEW.movement_type = 'transfer_in' THEN 'TRANSFER-' || left(NEW.source_id::text, 8)
           ELSE 'ADJUST-' || left(NEW.source_id::text, 8) END,
      '', CASE NEW.movement_type WHEN 'return' THEN 'return' WHEN 'transfer_in' THEN 'transfer_in' ELSE 'adjustment' END,
      NEW.source_id, NEW.quantity_delta, NEW.quantity_delta,
      coalesce(si.average_cost, si.purchase_price, 0), NEW.created_at, NEW.actor_id, false
    FROM public.store_inventory si
    WHERE si.organization_id = NEW.organization_id
      AND si.store_id = NEW.store_id AND si.product_id = NEW.product_id
    RETURNING id INTO v_destination_batch_id;
    INSERT INTO public.stock_batch_movements (
      organization_id,store_id,product_id,stock_movement_id,stock_batch_id,quantity_delta
    ) VALUES (
      NEW.organization_id,NEW.store_id,NEW.product_id,NEW.id,v_destination_batch_id,NEW.quantity_delta
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER stock_movement_apply_batches
AFTER INSERT ON public.stock_movements
FOR EACH ROW EXECUTE FUNCTION public.apply_stock_movement_to_batches();

-- A wrapper preserves the existing receipt RPC contract while adding batch
-- metadata in the same database transaction as the stock receipt itself.
CREATE OR REPLACE FUNCTION public.post_stock_receipt_with_batches(
  p_organization_id uuid,
  p_store_id uuid,
  p_supplier_name text,
  p_supplier_id uuid,
  p_invoice_number text,
  p_invoice_date date,
  p_intake_method text,
  p_idempotency_key uuid,
  p_request_hash text,
  p_lines jsonb,
  p_original_source_rows jsonb DEFAULT '[]'::jsonb,
  p_batch_details jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result jsonb;
  v_receipt_id uuid;
  v_detail jsonb;
  v_product_id uuid;
  v_manufactured date;
  v_expires date;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner','admin'])
    OR NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Owner/admin and branch access required' USING ERRCODE = '42501';
  END IF;
  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) = 0 THEN
    RAISE EXCEPTION 'Receipt lines must be a non-empty array' USING ERRCODE = '22023';
  END IF;
  IF p_batch_details IS NULL OR jsonb_typeof(p_batch_details) <> 'array' THEN
    RAISE EXCEPTION 'Batch details must be an array' USING ERRCODE = '22023';
  END IF;
  -- The current receipt form captures one lot per product. Reject ambiguous
  -- repeated product lines rather than assigning one expiry to several lots.
  IF EXISTS (
    SELECT 1 FROM (
      SELECT elem->>'product_id' AS product_id, count(*) AS line_count
      FROM jsonb_array_elements(p_lines) AS elem
      GROUP BY elem->>'product_id'
    ) repeated WHERE repeated.line_count > 1
  ) OR EXISTS (
    SELECT 1 FROM (
      SELECT elem->>'product_id' AS product_id, count(*) AS detail_count
      FROM jsonb_array_elements(p_batch_details) AS elem
      GROUP BY elem->>'product_id'
    ) repeated WHERE repeated.detail_count > 1
  ) THEN
    RAISE EXCEPTION 'Use one receipt line and one batch detail per product; combine same-product quantities first'
      USING ERRCODE = '22023';
  END IF;

  v_result := public.post_stock_receipt_quantity(
    p_organization_id, p_store_id, p_supplier_name, p_supplier_id,
    p_invoice_number, p_invoice_date, p_intake_method, p_idempotency_key,
    p_request_hash, p_lines, p_original_source_rows
  );
  v_receipt_id := (v_result->>'receipt_id')::uuid;

  FOR v_detail IN SELECT value FROM jsonb_array_elements(p_batch_details)
  LOOP
    v_product_id := nullif(v_detail->>'product_id', '')::uuid;
    IF v_product_id IS NULL OR NOT EXISTS (
      SELECT 1 FROM public.stock_batches
      WHERE organization_id=p_organization_id AND store_id=p_store_id
        AND receipt_id=v_receipt_id AND product_id=v_product_id
    ) THEN
      RAISE EXCEPTION 'Batch metadata references a product not present in this receipt' USING ERRCODE = '22023';
    END IF;
    v_manufactured := nullif(v_detail->>'manufactured_on','')::date;
    v_expires := nullif(v_detail->>'expires_on','')::date;
    IF v_manufactured IS NOT NULL AND v_expires IS NOT NULL AND v_expires < v_manufactured THEN
      RAISE EXCEPTION 'Expiry date cannot be earlier than manufacturing date' USING ERRCODE = '22023';
    END IF;
    UPDATE public.stock_batches
    SET batch_code = coalesce(nullif(trim(v_detail->>'batch_code'), ''), batch_code),
        supplier_lot = coalesce(nullif(trim(v_detail->>'supplier_lot'), ''), ''),
        manufactured_on = v_manufactured,
        expires_on = v_expires
    WHERE organization_id=p_organization_id AND store_id=p_store_id
      AND receipt_id=v_receipt_id AND product_id=v_product_id;
  END LOOP;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.post_stock_receipt_with_batches(uuid,uuid,text,uuid,text,date,text,uuid,text,jsonb,jsonb,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.post_stock_receipt_with_batches(uuid,uuid,text,uuid,text,date,text,uuid,text,jsonb,jsonb,jsonb) TO authenticated;


-- Returned and manually adjusted stock is quarantined until a
-- manager confirms its provenance/expiry. This prevents unknown-expiry food
-- stock from becoming saleable merely because it entered the branch ledger.
CREATE OR REPLACE FUNCTION public.release_stock_batch(
  p_organization_id uuid,
  p_store_id uuid,
  p_batch_id uuid,
  p_batch_code text DEFAULT NULL,
  p_manufactured_on date DEFAULT NULL,
  p_expires_on date DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_batch public.stock_batches%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner','admin'])
    OR NOT public.has_store_access(p_organization_id, p_store_id)
    OR NOT public.has_workspace_entitlement(p_organization_id, 'inventory') THEN
    RAISE EXCEPTION 'Owner/admin, branch access and inventory entitlement required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_batch
  FROM public.stock_batches
  WHERE organization_id=p_organization_id AND store_id=p_store_id AND id=p_batch_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Stock batch not found' USING ERRCODE = 'P0002'; END IF;
  IF v_batch.remaining_quantity <= 0 THEN
    RAISE EXCEPTION 'An empty batch cannot be released' USING ERRCODE = '23514';
  END IF;
  IF v_batch.source_type NOT IN ('return','adjustment') OR v_batch.is_sellable THEN
    RAISE EXCEPTION 'Only quarantined return, transfer or adjustment batches can be released' USING ERRCODE = '23514';
  END IF;
  IF p_manufactured_on IS NOT NULL AND p_expires_on IS NOT NULL
    AND p_expires_on < p_manufactured_on THEN
    RAISE EXCEPTION 'Expiry date cannot be earlier than manufacturing date' USING ERRCODE = '22023';
  END IF;
  IF p_expires_on IS NOT NULL AND p_expires_on < current_date THEN
    RAISE EXCEPTION 'Expired stock cannot be released for sale' USING ERRCODE = '23514';
  END IF;
  UPDATE public.stock_batches
  SET is_sellable=true,
      batch_code=coalesce(nullif(trim(p_batch_code),''),batch_code),
      manufactured_on=p_manufactured_on,
      expires_on=p_expires_on
  WHERE id=p_batch_id;
  RETURN jsonb_build_object('batch_id',p_batch_id,'released',true);
END;
$function$;

REVOKE ALL ON FUNCTION public.release_stock_batch(uuid,uuid,uuid,text,date,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.release_stock_batch(uuid,uuid,uuid,text,date,date) TO authenticated;


-- Lot-specific wastage is a single atomic stock movement and cannot consume
-- another batch by accident.
CREATE OR REPLACE FUNCTION public.write_off_stock_batch(
  p_organization_id uuid,
  p_store_id uuid,
  p_batch_id uuid,
  p_quantity numeric,
  p_reason text,
  p_idempotency_key uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_batch public.stock_batches%ROWTYPE;
  v_remaining numeric(14,3);
  v_decimal_places smallint;
  v_request_hash text;
  v_existing public.stock_batch_writeoffs%ROWTYPE;
  v_movement_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner','admin'])
    OR NOT public.has_store_access(p_organization_id,p_store_id)
    OR NOT public.has_workspace_entitlement(p_organization_id,'inventory') THEN
    RAISE EXCEPTION 'Owner/admin, branch access and inventory entitlement required' USING ERRCODE = '42501';
  END IF;
  IF p_quantity IS NULL OR p_quantity <= 0 OR round(p_quantity,3) <> p_quantity
    OR p_reason IS NULL OR length(trim(p_reason)) < 3 OR p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'A positive quantity, wastage reason and idempotency key are required' USING ERRCODE = '22023';
  END IF;
  v_request_hash := md5(jsonb_build_object(
    'batch_id',p_batch_id,'quantity',p_quantity,'reason',trim(p_reason)
  )::text);
  PERFORM pg_advisory_xact_lock(hashtextextended(
    p_organization_id::text||':'||p_store_id::text||':'||p_idempotency_key::text,0
  ));
  SELECT * INTO v_existing FROM public.stock_batch_writeoffs
  WHERE organization_id=p_organization_id AND store_id=p_store_id
    AND idempotency_key=p_idempotency_key;
  IF FOUND THEN
    IF v_existing.request_hash <> v_request_hash THEN
      RAISE EXCEPTION 'Wastage idempotency key reused with different details' USING ERRCODE = '23505';
    END IF;
    SELECT remaining_quantity INTO v_remaining FROM public.stock_batches WHERE id=v_existing.batch_id;
    RETURN jsonb_build_object('batch_id',v_existing.batch_id,'written_off',v_existing.quantity,
      'remaining_quantity',v_remaining,'duplicate',true);
  END IF;
  SELECT * INTO v_batch
  FROM public.stock_batches
  WHERE organization_id=p_organization_id AND store_id=p_store_id AND id=p_batch_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Stock batch not found' USING ERRCODE = 'P0002'; END IF;
  SELECT quantity_decimal_places INTO v_decimal_places
  FROM public.products
  WHERE organization_id=p_organization_id AND id=v_batch.product_id;
  IF round(p_quantity,v_decimal_places) <> p_quantity THEN
    RAISE EXCEPTION 'Wastage precision exceeds the configured product unit precision' USING ERRCODE = '22023';
  END IF;
  IF v_batch.remaining_quantity < p_quantity THEN
    RAISE EXCEPTION 'Wastage quantity exceeds the selected batch balance' USING ERRCODE = '23514';
  END IF;
  UPDATE public.store_inventory
  SET quantity_on_hand=quantity_on_hand-p_quantity,updated_at=now()
  WHERE organization_id=p_organization_id AND store_id=p_store_id
    AND product_id=v_batch.product_id AND quantity_on_hand >= p_quantity
  RETURNING quantity_on_hand INTO v_remaining;
  IF NOT FOUND THEN RAISE EXCEPTION 'Wastage quantity exceeds branch inventory' USING ERRCODE = '23514'; END IF;
  INSERT INTO public.stock_movements (
    organization_id,store_id,product_id,quantity_delta,movement_type,source_type,source_id,reason,actor_id
  ) VALUES (
    p_organization_id,p_store_id,v_batch.product_id,-p_quantity,'adjustment','batch_wastage',
    p_batch_id,'Wastage: '||trim(p_reason),auth.uid()
  ) RETURNING id INTO v_movement_id;
  INSERT INTO public.stock_batch_writeoffs (
    organization_id,store_id,batch_id,stock_movement_id,idempotency_key,request_hash,quantity,reason,created_by
  ) VALUES (
    p_organization_id,p_store_id,p_batch_id,v_movement_id,p_idempotency_key,v_request_hash,
    p_quantity,trim(p_reason),auth.uid()
  );
  RETURN jsonb_build_object('batch_id',p_batch_id,'written_off',p_quantity,
    'remaining_quantity',v_batch.remaining_quantity-p_quantity,'duplicate',false);
END;
$function$;

REVOKE ALL ON FUNCTION public.write_off_stock_batch(uuid,uuid,uuid,numeric,text,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.write_off_stock_batch(uuid,uuid,uuid,numeric,text,uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
