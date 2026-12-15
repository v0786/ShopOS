-- Phase 4: Branch-scoped customers, suppliers RLS entitlement alignment,
-- configurable GST pricing mode RPC, hardened sales/receipt RPCs, and expenses.
-- Additive migration; preserves all existing tables, constraints, and records.

-- ==============================================================================
-- 1. Branch-scoped Customers (public.customers)
-- ==============================================================================
ALTER TABLE public.customers
  ADD COLUMN store_id uuid;

ALTER TABLE public.customers
  ADD CONSTRAINT customers_org_store_fkey
  FOREIGN KEY (organization_id, store_id)
  REFERENCES public.stores(organization_id, id)
  ON DELETE RESTRICT;

CREATE INDEX customers_org_store_idx
  ON public.customers (organization_id, store_id, name);

DROP POLICY IF EXISTS members_read_customers ON public.customers;
CREATE POLICY members_read_customers ON public.customers
  FOR SELECT TO authenticated
  USING (
    (
      (store_id IS NOT NULL AND public.has_store_access(organization_id, store_id))
      OR (store_id IS NULL AND public.has_org_role(organization_id, ARRAY['owner','admin']))
    )
    AND public.has_workspace_entitlement(organization_id, 'crm')
  );

DROP POLICY IF EXISTS store_users_create_customers ON public.customers;
CREATE POLICY store_users_create_customers ON public.customers
  FOR INSERT TO authenticated
  WITH CHECK (
    store_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.organization_id = customers.organization_id
        AND s.id = customers.store_id
        AND s.is_active = true
    )
    AND public.has_store_access(organization_id, store_id)
    AND public.has_workspace_entitlement(organization_id, 'crm')
  );

DROP POLICY IF EXISTS store_users_update_customers ON public.customers;
CREATE POLICY store_users_update_customers ON public.customers
  FOR UPDATE TO authenticated
  USING (
    (
      (store_id IS NOT NULL AND public.has_store_access(organization_id, store_id))
      OR (store_id IS NULL AND public.has_org_role(organization_id, ARRAY['owner','admin']))
    )
    AND public.has_workspace_entitlement(organization_id, 'crm')
  )
  WITH CHECK (
    store_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.organization_id = customers.organization_id
        AND s.id = customers.store_id
        AND s.is_active = true
    )
    AND public.has_store_access(organization_id, store_id)
    AND public.has_workspace_entitlement(organization_id, 'crm')
  );

DROP POLICY IF EXISTS admins_delete_customers ON public.customers;
CREATE POLICY admins_delete_customers ON public.customers
  FOR DELETE TO authenticated
  USING (
    public.has_org_role(organization_id, ARRAY['owner','admin'])
    AND public.has_workspace_entitlement(organization_id, 'crm')
  );

-- ==============================================================================
-- 2. Fix Suppliers RLS Entitlement ('purchases' -> 'inventory')
-- ==============================================================================
DROP POLICY IF EXISTS members_read_suppliers ON public.suppliers;
CREATE POLICY members_read_suppliers ON public.suppliers
  FOR SELECT TO authenticated
  USING (
    public.is_active_member(organization_id)
    AND public.has_workspace_entitlement(organization_id, 'inventory')
  );

DROP POLICY IF EXISTS admins_manage_suppliers ON public.suppliers;
CREATE POLICY admins_manage_suppliers ON public.suppliers
  FOR ALL TO authenticated
  USING (
    public.has_org_role(organization_id, ARRAY['owner','admin'])
    AND public.has_workspace_entitlement(organization_id, 'inventory')
  )
  WITH CHECK (
    public.has_org_role(organization_id, ARRAY['owner','admin'])
    AND public.has_workspace_entitlement(organization_id, 'inventory')
  );

-- ==============================================================================
-- 3. Configurable GST price_tax_mode RPC (update_workspace_tax_mode)
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.update_workspace_tax_mode(
  p_organization_id uuid,
  p_price_tax_mode text
)
RETURNS public.organization_business_settings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_settings public.organization_business_settings;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner','admin']) THEN
    RAISE EXCEPTION 'Only active organization owners or admins can update tax pricing mode' USING ERRCODE = '42501';
  END IF;
  IF p_price_tax_mode IS NULL OR p_price_tax_mode NOT IN ('inclusive', 'exclusive') THEN
    RAISE EXCEPTION 'Price tax mode must be inclusive or exclusive' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.organization_business_settings (
    organization_id, shop_name, price_tax_mode, updated_by
  )
  SELECT o.id, o.name, p_price_tax_mode, auth.uid()
  FROM public.organizations o
  WHERE o.id = p_organization_id
  ON CONFLICT (organization_id) DO UPDATE
  SET price_tax_mode = EXCLUDED.price_tax_mode,
      revision = public.organization_business_settings.revision + 1,
      updated_by = EXCLUDED.updated_by,
      updated_at = now()
  RETURNING * INTO v_settings;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Business settings were not found' USING ERRCODE = 'P0002';
  END IF;

  RETURN v_settings;
END;
$$;

REVOKE ALL ON FUNCTION public.update_workspace_tax_mode(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_workspace_tax_mode(uuid, text) TO authenticated;

-- ==============================================================================
-- 4. Hardened post_stock_receipt and create_sale
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.post_stock_receipt(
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
  p_original_source_rows jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing record;
  v_receipt_id uuid;
  v_receipt_line_id uuid;
  v_line jsonb;
  v_unit jsonb;
  v_units jsonb;
  v_product public.products;
  v_product_id uuid;
  v_qty integer;
  v_unit_cost numeric(14,2);
  v_line_count integer := 0;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner','admin']) THEN
    RAISE EXCEPTION 'Only active organization owners or admins can post stock receipts' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.stores
    WHERE organization_id = p_organization_id AND id = p_store_id AND is_active = true
  ) OR NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_workspace_entitlement(p_organization_id, 'inventory') THEN
    RAISE EXCEPTION 'Workspace inventory entitlement is unavailable' USING ERRCODE = '42501';
  END IF;

  IF p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'Idempotency key is required' USING ERRCODE = '22023';
  END IF;
  IF p_request_hash IS NULL OR char_length(trim(p_request_hash)) = 0 THEN
    RAISE EXCEPTION 'Request hash is required' USING ERRCODE = '22023';
  END IF;
  IF p_supplier_name IS NULL OR char_length(trim(p_supplier_name)) = 0 THEN
    RAISE EXCEPTION 'Supplier name is required' USING ERRCODE = '22023';
  END IF;
  IF p_invoice_number IS NULL OR char_length(trim(p_invoice_number)) = 0 THEN
    RAISE EXCEPTION 'Invoice number is required' USING ERRCODE = '22023';
  END IF;
  IF p_invoice_date IS NULL THEN
    RAISE EXCEPTION 'Invoice date is required' USING ERRCODE = '22023';
  END IF;
  IF p_intake_method IS NULL OR p_intake_method NOT IN ('manual', 'tally', 'scan') THEN
    RAISE EXCEPTION 'Invalid intake method' USING ERRCODE = '22023';
  END IF;
  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) = 0 THEN
    RAISE EXCEPTION 'Receipt lines must be a non-empty array' USING ERRCODE = '22023';
  END IF;

  IF p_supplier_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.suppliers
    WHERE organization_id = p_organization_id AND id = p_supplier_id
  ) THEN
    RAISE EXCEPTION 'Supplier not found in organization' USING ERRCODE = '22023';
  END IF;

  SELECT id, request_hash INTO v_existing
  FROM public.stock_receipts
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    IF v_existing.request_hash = p_request_hash THEN
      RETURN jsonb_build_object('receipt_id', v_existing.id, 'duplicate', true);
    ELSE
      RAISE EXCEPTION 'Idempotency key reused with a different payload' USING ERRCODE = '23505';
    END IF;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.stock_receipts
    WHERE organization_id = p_organization_id
      AND store_id = p_store_id
      AND lower(trim(supplier_name)) = lower(trim(p_supplier_name))
      AND lower(trim(invoice_number)) = lower(trim(p_invoice_number))
  ) THEN
    RAISE EXCEPTION 'Supplier invoice has already been posted for this store' USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.stock_receipts (
    organization_id, store_id, supplier_id, supplier_name, invoice_number,
    invoice_date, intake_method, idempotency_key, request_hash, original_source_rows, posted_by
  ) VALUES (
    p_organization_id, p_store_id, p_supplier_id, trim(p_supplier_name), trim(p_invoice_number),
    p_invoice_date, p_intake_method, p_idempotency_key, p_request_hash,
    coalesce(p_original_source_rows, '[]'::jsonb), auth.uid()
  )
  RETURNING id INTO v_receipt_id;

  FOR v_line IN
    SELECT elem
    FROM jsonb_array_elements(p_lines) AS elem
    ORDER BY (elem->>'product_id')::uuid
  LOOP
    v_product_id := (v_line->>'product_id')::uuid;
    v_qty := (v_line->>'quantity')::integer;
    v_unit_cost := (v_line->>'unit_cost')::numeric(14,2);

    IF v_product_id IS NULL OR v_qty IS NULL OR v_qty <= 0 OR v_unit_cost IS NULL OR v_unit_cost <= 0 THEN
      RAISE EXCEPTION 'Each receipt line requires a valid product_id, quantity > 0, and unit_cost > 0' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE organization_id = p_organization_id
      AND id = v_product_id
      AND is_active = true
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Active product % not found in organization', v_product_id USING ERRCODE = '22023';
    END IF;

    PERFORM 1
    FROM public.store_inventory
    WHERE organization_id = p_organization_id
      AND store_id = p_store_id
      AND product_id = v_product_id
    FOR UPDATE;

    INSERT INTO public.stock_receipt_lines (
      organization_id, store_id, receipt_id, product_id,
      product_name_snapshot, variant_snapshot, quantity, unit_cost
    ) VALUES (
      p_organization_id, p_store_id, v_receipt_id, v_product_id,
      v_product.name, v_product.variant, v_qty, v_unit_cost
    )
    RETURNING id INTO v_receipt_line_id;

    v_units := v_line->'units';
    IF v_product.tracks_imei OR v_product.tracks_serial THEN
      IF v_units IS NULL OR jsonb_typeof(v_units) <> 'array' OR jsonb_array_length(v_units) <> v_qty THEN
        RAISE EXCEPTION 'Tracked product unit count must match receipt line quantity' USING ERRCODE = '22023';
      END IF;
    ELSIF v_units IS NOT NULL AND jsonb_typeof(v_units) <> 'null' THEN
      IF jsonb_typeof(v_units) <> 'array' THEN
        RAISE EXCEPTION 'Line units must be a JSON array' USING ERRCODE = '22023';
      END IF;
    END IF;

    IF v_units IS NOT NULL AND jsonb_typeof(v_units) = 'array' THEN
      FOR v_unit IN SELECT value FROM jsonb_array_elements(v_units)
      LOOP
        INSERT INTO public.inventory_units (
          organization_id, store_id, product_id, receipt_line_id, imei, serial_number, status
        ) VALUES (
          p_organization_id, p_store_id, v_product_id, v_receipt_line_id,
          nullif(trim(v_unit->>'imei'), ''),
          nullif(trim(v_unit->>'serial_number'), ''),
          'in_stock'
        );
      END LOOP;
    END IF;

    INSERT INTO public.store_inventory (
      organization_id, store_id, product_id, quantity_on_hand, selling_price, purchase_price
    ) VALUES (
      p_organization_id, p_store_id, v_product_id, v_qty, v_product.default_selling_price, v_unit_cost
    )
    ON CONFLICT (organization_id, store_id, product_id) DO UPDATE
    SET quantity_on_hand = public.store_inventory.quantity_on_hand + EXCLUDED.quantity_on_hand,
        purchase_price = EXCLUDED.purchase_price,
        updated_at = now();

    INSERT INTO public.stock_movements (
      organization_id, store_id, product_id, quantity_delta,
      movement_type, source_type, source_id, reason, actor_id
    ) VALUES (
      p_organization_id, p_store_id, v_product_id, v_qty,
      'receipt', 'stock_receipt', v_receipt_id,
      'Stock receipt ' || trim(p_invoice_number), auth.uid()
    );

    v_line_count := v_line_count + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'receipt_id', v_receipt_id,
    'duplicate', false,
    'line_count', v_line_count
  );
END;
$$;

REVOKE ALL ON FUNCTION public.post_stock_receipt(uuid,uuid,text,uuid,text,date,text,uuid,text,jsonb,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.post_stock_receipt(uuid,uuid,text,uuid,text,date,text,uuid,text,jsonb,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.create_sale(
  p_organization_id uuid,
  p_store_id uuid,
  p_customer_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_customer_address text,
  p_customer_state_code text,
  p_customer_gstin text,
  p_payment_method text,
  p_idempotency_key uuid,
  p_request_hash text,
  p_lines jsonb,
  p_payments jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing record;
  v_settings public.organization_business_settings;
  v_tax_enabled boolean;
  v_inter_state boolean;
  v_price_tax_mode text;
  v_line jsonb;
  v_inv record;
  v_product_id uuid;
  v_qty integer;
  v_discount numeric(14,2);
  v_unit_price numeric(14,2);
  v_line_gross numeric(14,2);
  v_line_net numeric(14,2);
  v_tax_rate numeric(5,2);
  v_tax_category text;
  v_taxable_value numeric(14,2);
  v_tax_amount numeric(14,2);
  v_line_total numeric(14,2);
  v_cgst_half numeric(14,2);
  v_taxable_subtotal numeric(14,2) := 0;
  v_discount_total numeric(14,2) := 0;
  v_tax_total numeric(14,2) := 0;
  v_total numeric(14,2) := 0;
  v_cgst_total numeric(14,2) := 0;
  v_sgst_total numeric(14,2) := 0;
  v_igst_total numeric(14,2) := 0;
  v_computed_lines jsonb := '[]'::jsonb;
  v_unit_ids uuid[];
  v_locked_unit_count integer;
  v_now timestamp;
  v_fy_start integer;
  v_fy text;
  v_prefix text;
  v_seq bigint;
  v_invoice_number text;
  v_sale_id uuid;
  v_payment jsonb;
  v_payment_sum numeric(14,2) := 0;
  v_payment_amount numeric(14,2);
  v_payment_method text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.is_active_member(p_organization_id) THEN
    RAISE EXCEPTION 'Active organization membership required' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.stores
    WHERE organization_id = p_organization_id AND id = p_store_id AND is_active = true
  ) OR NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_workspace_entitlement(p_organization_id, 'sales') THEN
    RAISE EXCEPTION 'Workspace sales entitlement is unavailable' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_workspace_entitlement(p_organization_id, 'inventory') THEN
    RAISE EXCEPTION 'Workspace inventory entitlement is unavailable' USING ERRCODE = '42501';
  END IF;

  IF p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'Idempotency key is required' USING ERRCODE = '22023';
  END IF;
  IF p_request_hash IS NULL OR char_length(trim(p_request_hash)) = 0 THEN
    RAISE EXCEPTION 'Request hash is required' USING ERRCODE = '22023';
  END IF;
  IF p_customer_name IS NULL OR char_length(trim(p_customer_name)) = 0 THEN
    RAISE EXCEPTION 'Customer name is required' USING ERRCODE = '22023';
  END IF;
  IF p_payment_method IS NULL OR p_payment_method NOT IN ('cash', 'upi', 'card', 'bank_transfer', 'finance', 'other') THEN
    RAISE EXCEPTION 'Invalid payment method' USING ERRCODE = '22023';
  END IF;
  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) = 0 THEN
    RAISE EXCEPTION 'Sale lines must be a non-empty array' USING ERRCODE = '22023';
  END IF;

  SELECT id, invoice_number, total, tax_total, request_hash INTO v_existing
  FROM public.sales
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    IF v_existing.request_hash = p_request_hash THEN
      RETURN jsonb_build_object(
        'sale_id', v_existing.id,
        'invoice_number', v_existing.invoice_number,
        'total', v_existing.total,
        'tax_total', v_existing.tax_total,
        'duplicate', true
      );
    ELSE
      RAISE EXCEPTION 'Idempotency key reused with a different payload' USING ERRCODE = '23505';
    END IF;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_lines) AS elem
    WHERE nullif(trim(elem->>'product_id'), '') IS NOT NULL
    GROUP BY (nullif(trim(elem->>'product_id'), ''))::uuid
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate product lines are not allowed in a single sale' USING ERRCODE = '22023';
  END IF;

  IF p_customer_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.customers
    WHERE organization_id = p_organization_id
      AND id = p_customer_id
      AND (
        store_id = p_store_id
        OR (store_id IS NULL AND public.has_org_role(p_organization_id, ARRAY['owner','admin']))
      )
  ) THEN
    RAISE EXCEPTION 'Customer not found in organization or store' USING ERRCODE = '22023';
  END IF;

  SELECT *
  INTO v_settings
  FROM public.organization_business_settings
  WHERE organization_id = p_organization_id;

  v_tax_enabled := (coalesce(trim(v_settings.gstin), '') <> '');
  IF v_tax_enabled AND v_settings.price_tax_mode IS NULL THEN
    RAISE EXCEPTION 'Choose inclusive or exclusive GST pricing in workspace settings before completing a GST sale' USING ERRCODE = '22023';
  END IF;

  v_inter_state := (
    v_tax_enabled
    AND coalesce(trim(p_customer_state_code), '') <> ''
    AND coalesce(trim(v_settings.state_code), '') <> ''
    AND trim(p_customer_state_code) <> trim(v_settings.state_code)
  );
  v_price_tax_mode := coalesce(v_settings.price_tax_mode, 'exclusive');

  FOR v_line IN
    SELECT elem
    FROM jsonb_array_elements(p_lines) AS elem
    ORDER BY (nullif(trim(elem->>'product_id'), ''))::uuid
  LOOP
    v_product_id := (nullif(trim(v_line->>'product_id'), ''))::uuid;
    v_qty := (v_line->>'quantity')::integer;
    v_discount := coalesce((v_line->>'discount_amount')::numeric(14,2), 0);

    IF v_product_id IS NULL OR v_qty IS NULL OR v_qty <= 0 OR v_discount < 0 THEN
      RAISE EXCEPTION 'Each sale line requires a valid product_id, quantity > 0, and discount_amount >= 0' USING ERRCODE = '22023';
    END IF;

    SELECT si.quantity_on_hand, si.selling_price,
           p.name AS product_name, p.variant AS product_variant, p.hsn AS product_hsn,
           p.is_taxable, p.gst_rate, p.is_active
    INTO v_inv
    FROM public.store_inventory si
    JOIN public.products p
      ON p.organization_id = si.organization_id
     AND p.id = si.product_id
    WHERE si.organization_id = p_organization_id
      AND si.store_id = p_store_id
      AND si.product_id = v_product_id
    FOR UPDATE OF si;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product % is not stocked in this store', v_product_id USING ERRCODE = '23514';
    END IF;
    IF NOT v_inv.is_active THEN
      RAISE EXCEPTION 'Product % is inactive', v_inv.product_name USING ERRCODE = '23514';
    END IF;
    IF v_inv.quantity_on_hand < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for product %', v_inv.product_name USING ERRCODE = '23514';
    END IF;

    v_unit_ids := NULL;
    IF v_line->'unit_ids' IS NOT NULL AND jsonb_typeof(v_line->'unit_ids') <> 'null' THEN
      IF jsonb_typeof(v_line->'unit_ids') <> 'array' THEN
        RAISE EXCEPTION 'Line unit_ids must be a JSON array' USING ERRCODE = '22023';
      END IF;
      SELECT array_agg(DISTINCT u::uuid) INTO v_unit_ids
      FROM jsonb_array_elements_text(v_line->'unit_ids') AS u;
      IF coalesce(array_length(v_unit_ids, 1), 0) <> jsonb_array_length(v_line->'unit_ids')
         OR array_length(v_unit_ids, 1) <> v_qty THEN
        RAISE EXCEPTION 'unit_ids count must match line quantity without duplicates' USING ERRCODE = '22023';
      END IF;
      SELECT count(*) INTO v_locked_unit_count
      FROM (
        SELECT id
        FROM public.inventory_units
        WHERE organization_id = p_organization_id
          AND store_id = p_store_id
          AND product_id = v_product_id
          AND id = ANY(v_unit_ids)
          AND status = 'in_stock'
        FOR UPDATE
      ) AS locked_units;
      IF v_locked_unit_count <> v_qty THEN
        RAISE EXCEPTION 'One or more unit_ids are not in_stock for this product and store' USING ERRCODE = '23514';
      END IF;
    END IF;

    v_unit_price := v_inv.selling_price;
    v_line_gross := round(v_unit_price * v_qty, 2);
    IF v_discount > v_line_gross THEN
      RAISE EXCEPTION 'Line discount cannot exceed line gross amount' USING ERRCODE = '22023';
    END IF;
    v_line_net := round(v_line_gross - v_discount, 2);

    IF v_tax_enabled AND v_inv.is_taxable THEN
      v_tax_rate := coalesce(v_inv.gst_rate, 0);
      v_tax_category := CASE WHEN v_tax_rate = 0 THEN 'zero_rated' ELSE 'taxable' END;
      IF v_price_tax_mode = 'inclusive' THEN
        v_taxable_value := round(v_line_net / (1 + v_tax_rate / 100.0), 2);
        v_tax_amount := round(v_line_net - v_taxable_value, 2);
        v_line_total := v_line_net;
      ELSE
        v_taxable_value := v_line_net;
        v_tax_amount := round(v_taxable_value * v_tax_rate / 100.0, 2);
        v_line_total := round(v_taxable_value + v_tax_amount, 2);
      END IF;
    ELSE
      v_tax_rate := 0;
      v_tax_category := CASE WHEN NOT v_inv.is_taxable THEN 'exempt' ELSE 'non_taxable' END;
      v_taxable_value := v_line_net;
      v_tax_amount := 0;
      v_line_total := v_line_net;
    END IF;

    v_taxable_subtotal := v_taxable_subtotal + v_taxable_value;
    v_discount_total := v_discount_total + v_discount;
    v_tax_total := v_tax_total + v_tax_amount;
    v_total := v_total + v_line_total;

    IF v_inter_state THEN
      v_igst_total := v_igst_total + v_tax_amount;
    ELSE
      v_cgst_half := round(v_tax_amount / 2.0, 2);
      v_cgst_total := v_cgst_total + v_cgst_half;
      v_sgst_total := v_sgst_total + (v_tax_amount - v_cgst_half);
    END IF;

    v_computed_lines := v_computed_lines || jsonb_build_array(
      jsonb_build_object(
        'product_id', v_product_id,
        'product_name', v_inv.product_name,
        'product_variant', v_inv.product_variant,
        'product_hsn', v_inv.product_hsn,
        'quantity', v_qty,
        'unit_price', v_unit_price,
        'taxable_value', v_taxable_value,
        'tax_amount', v_tax_amount,
        'tax_rate', v_tax_rate,
        'tax_category', v_tax_category,
        'unit_ids', to_jsonb(v_unit_ids)
      )
    );
  END LOOP;

  IF p_payments IS NOT NULL AND jsonb_typeof(p_payments) <> 'null' THEN
    IF jsonb_typeof(p_payments) <> 'array' OR jsonb_array_length(p_payments) = 0 THEN
      RAISE EXCEPTION 'Payments must be a non-empty JSON array when provided' USING ERRCODE = '22023';
    END IF;
    FOR v_payment IN SELECT elem FROM jsonb_array_elements(p_payments) AS elem
    LOOP
      v_payment_method := v_payment->>'payment_method';
      v_payment_amount := (v_payment->>'amount')::numeric(14,2);
      IF v_payment_method IS NULL OR v_payment_method NOT IN ('cash', 'upi', 'card', 'bank_transfer', 'finance', 'other') THEN
        RAISE EXCEPTION 'Invalid split payment method' USING ERRCODE = '22023';
      END IF;
      IF v_payment_amount IS NULL OR v_payment_amount <= 0 THEN
        RAISE EXCEPTION 'Each payment amount must be positive' USING ERRCODE = '22023';
      END IF;
      v_payment_sum := v_payment_sum + v_payment_amount;
    END LOOP;
    IF v_payment_sum <> v_total THEN
      RAISE EXCEPTION 'Payment total (%) does not match sale total (%)', v_payment_sum, v_total USING ERRCODE = '22023';
    END IF;
  END IF;

  -- Serialize store invoice numbering
  PERFORM 1 FROM public.stores
  WHERE organization_id = p_organization_id AND id = p_store_id
  FOR UPDATE;

  v_now := (now() AT TIME ZONE 'Asia/Kolkata');
  IF extract(month FROM v_now) >= 4 THEN
    v_fy_start := extract(year FROM v_now)::integer % 100;
  ELSE
    v_fy_start := (extract(year FROM v_now)::integer - 1) % 100;
  END IF;
  v_fy := lpad(v_fy_start::text, 2, '0') || '-' || lpad(((v_fy_start + 1) % 100)::text, 2, '0');
  v_prefix := coalesce(nullif(trim(v_settings.invoice_prefix), ''), 'INV');

  SELECT count(*) + 1 INTO v_seq
  FROM public.sales
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id;

  LOOP
    v_invoice_number := v_prefix || '/' || v_fy || '/' || lpad(v_seq::text, 4, '0');
    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.sales
      WHERE organization_id = p_organization_id
        AND store_id = p_store_id
        AND invoice_number = v_invoice_number
    );
    v_seq := v_seq + 1;
  END LOOP;

  INSERT INTO public.sales (
    organization_id, store_id, customer_id, invoice_number,
    idempotency_key, request_hash,
    customer_name_snapshot, customer_phone_snapshot, customer_address_snapshot,
    customer_state_code_snapshot, customer_gstin_snapshot,
    taxable_subtotal, discount_total, tax_total, total,
    tax_snapshot, payment_method, posted_by
  ) VALUES (
    p_organization_id, p_store_id, p_customer_id, v_invoice_number,
    p_idempotency_key, p_request_hash,
    trim(p_customer_name),
    coalesce(trim(p_customer_phone), ''),
    coalesce(trim(p_customer_address), ''),
    coalesce(trim(p_customer_state_code), ''),
    coalesce(trim(p_customer_gstin), ''),
    v_taxable_subtotal, v_discount_total, v_tax_total, v_total,
    jsonb_build_object(
      'tax_enabled', v_tax_enabled,
      'inter_state', v_inter_state,
      'price_tax_mode', v_price_tax_mode,
      'seller_gstin', coalesce(trim(v_settings.gstin), ''),
      'seller_state_code', coalesce(trim(v_settings.state_code), ''),
      'cgst_total', v_cgst_total,
      'sgst_total', v_sgst_total,
      'igst_total', v_igst_total
    ),
    p_payment_method,
    auth.uid()
  )
  RETURNING id INTO v_sale_id;

  FOR v_line IN SELECT elem FROM jsonb_array_elements(v_computed_lines) AS elem
  LOOP
    v_product_id := (v_line->>'product_id')::uuid;
    v_qty := (v_line->>'quantity')::integer;

    INSERT INTO public.sale_lines (
      organization_id, store_id, sale_id, product_id,
      product_name_snapshot, variant_snapshot, hsn_snapshot,
      quantity, unit_price, taxable_value, tax_amount, tax_rate, tax_category
    ) VALUES (
      p_organization_id, p_store_id, v_sale_id, v_product_id,
      v_line->>'product_name', v_line->>'product_variant', v_line->>'product_hsn',
      v_qty,
      (v_line->>'unit_price')::numeric(14,2),
      (v_line->>'taxable_value')::numeric(14,2),
      (v_line->>'tax_amount')::numeric(14,2),
      (v_line->>'tax_rate')::numeric(5,2),
      v_line->>'tax_category'
    );

    UPDATE public.store_inventory
    SET quantity_on_hand = quantity_on_hand - v_qty,
        updated_at = now()
    WHERE organization_id = p_organization_id
      AND store_id = p_store_id
      AND product_id = v_product_id;

    IF v_line->'unit_ids' IS NOT NULL AND jsonb_typeof(v_line->'unit_ids') = 'array' THEN
      SELECT array_agg(u::uuid) INTO v_unit_ids
      FROM jsonb_array_elements_text(v_line->'unit_ids') AS u;

      UPDATE public.inventory_units
      SET status = 'sold'
      WHERE organization_id = p_organization_id
        AND store_id = p_store_id
        AND product_id = v_product_id
        AND id = ANY(v_unit_ids)
        AND status = 'in_stock';
    END IF;

    INSERT INTO public.stock_movements (
      organization_id, store_id, product_id, quantity_delta,
      movement_type, source_type, source_id, reason, actor_id
    ) VALUES (
      p_organization_id, p_store_id, v_product_id, -v_qty,
      'sale', 'sale', v_sale_id, 'Sale ' || v_invoice_number, auth.uid()
    );
  END LOOP;

  IF p_payments IS NOT NULL AND jsonb_typeof(p_payments) <> 'null' THEN
    FOR v_payment IN SELECT elem FROM jsonb_array_elements(p_payments) AS elem
    LOOP
      INSERT INTO public.sale_payments (
        organization_id, store_id, sale_id, payment_method, amount, external_reference, recorded_by
      ) VALUES (
        p_organization_id, p_store_id, v_sale_id,
        v_payment->>'payment_method',
        (v_payment->>'amount')::numeric(14,2),
        nullif(trim(v_payment->>'external_reference'), ''),
        auth.uid()
      );
    END LOOP;
  ELSIF v_total > 0 THEN
    INSERT INTO public.sale_payments (
      organization_id, store_id, sale_id, payment_method, amount, recorded_by
    ) VALUES (
      p_organization_id, p_store_id, v_sale_id, p_payment_method, v_total, auth.uid()
    );
  END IF;

  RETURN jsonb_build_object(
    'sale_id', v_sale_id,
    'invoice_number', v_invoice_number,
    'total', v_total,
    'tax_total', v_tax_total,
    'duplicate', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_sale(uuid,uuid,uuid,text,text,text,text,text,text,uuid,text,jsonb,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_sale(uuid,uuid,uuid,text,text,text,text,text,text,uuid,text,jsonb,jsonb) TO authenticated;

-- ==============================================================================
-- 5. Expenses Table & RPCs (public.expenses, record_expense, delete_expense)
-- ==============================================================================
CREATE TABLE public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  category text NOT NULL CHECK (char_length(trim(category)) > 0),
  description text NOT NULL DEFAULT '',
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  payment_method text NOT NULL CHECK (payment_method IN ('cash', 'upi', 'card', 'bank_transfer', 'other')),
  expense_date date NOT NULL DEFAULT current_date,
  reference text NOT NULL DEFAULT '',
  recorded_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT expenses_org_store_fkey FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX expenses_store_date_idx
  ON public.expenses (organization_id, store_id, expense_date DESC);

ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "assigned_users_read_expenses" ON public.expenses
  FOR SELECT TO authenticated
  USING (
    public.has_store_access(organization_id, store_id)
    AND public.has_workspace_entitlement(organization_id, 'reports')
  );

REVOKE ALL ON TABLE public.expenses FROM anon, authenticated;
GRANT SELECT ON TABLE public.expenses TO authenticated;

CREATE OR REPLACE FUNCTION public.record_expense(
  p_organization_id uuid,
  p_store_id uuid,
  p_category text,
  p_description text,
  p_amount numeric,
  p_payment_method text,
  p_expense_date date,
  p_reference text DEFAULT ''
)
RETURNS public.expenses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_amount numeric(14,2);
  v_expense public.expenses;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.is_active_member(p_organization_id) THEN
    RAISE EXCEPTION 'Active organization membership required' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.stores
    WHERE organization_id = p_organization_id AND id = p_store_id AND is_active = true
  ) OR NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_workspace_entitlement(p_organization_id, 'reports') THEN
    RAISE EXCEPTION 'Workspace reports entitlement is unavailable' USING ERRCODE = '42501';
  END IF;

  IF p_category IS NULL OR char_length(trim(p_category)) = 0 THEN
    RAISE EXCEPTION 'Expense category is required' USING ERRCODE = '22023';
  END IF;
  v_amount := round(p_amount, 2);
  IF v_amount IS NULL OR v_amount <= 0 THEN
    RAISE EXCEPTION 'Expense amount must be positive' USING ERRCODE = '22023';
  END IF;
  IF p_payment_method IS NULL OR p_payment_method NOT IN ('cash', 'upi', 'card', 'bank_transfer', 'other') THEN
    RAISE EXCEPTION 'Invalid payment method' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.expenses (
    organization_id, store_id, category, description, amount,
    payment_method, expense_date, reference, recorded_by
  ) VALUES (
    p_organization_id, p_store_id, trim(p_category),
    coalesce(trim(p_description), ''), v_amount, p_payment_method,
    coalesce(p_expense_date, current_date),
    coalesce(trim(p_reference), ''), auth.uid()
  )
  RETURNING * INTO v_expense;

  RETURN v_expense;
END;
$$;

REVOKE ALL ON FUNCTION public.record_expense(uuid, uuid, text, text, numeric, text, date, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_expense(uuid, uuid, text, text, numeric, text, date, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_expense(
  p_organization_id uuid,
  p_store_id uuid,
  p_expense_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner','admin']) THEN
    RAISE EXCEPTION 'Only active organization owners or admins can delete expenses' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.stores
    WHERE organization_id = p_organization_id AND id = p_store_id AND is_active = true
  ) OR NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_workspace_entitlement(p_organization_id, 'reports') THEN
    RAISE EXCEPTION 'Workspace reports entitlement is unavailable' USING ERRCODE = '42501';
  END IF;
  IF p_expense_id IS NULL THEN
    RAISE EXCEPTION 'Expense ID is required' USING ERRCODE = '22023';
  END IF;

  DELETE FROM public.expenses
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND id = p_expense_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Expense not found in store' USING ERRCODE = '22023';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_expense(uuid, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_expense(uuid, uuid, uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
