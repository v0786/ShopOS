-- ==============================================================================
-- Phase 0: E06A/E06B Sales + E07B Invoices + E08A/E08B Tenders/Returns/Refunds
--          + E09/E09B CRM Customer Credit Policy & Immutable Ledger
-- Additive migration.
-- ==============================================================================

-- Remove the provisional direct sales insert path. No customer, sale or stock
-- data is deleted. Both published sale signatures use the same posting routine.
REVOKE INSERT ON public.sales FROM authenticated, anon, PUBLIC;
DROP POLICY IF EXISTS members_create_sales ON public.sales;
DROP TRIGGER IF EXISTS update_sale_invoices_updated_at ON public.sale_invoices;
CREATE TRIGGER immutable_posted_invoices BEFORE UPDATE OR DELETE ON public.sale_invoices
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_event_mutation();

-- Preserve the original 4-digit invoice format for the existing API. Both
-- formats use the same per-branch, per-FY counter. Never reserve by creating
-- an empty invoice attached to a previous sale.
INSERT INTO public.document_sequences (organization_id, store_id, document_type, fiscal_year, last_number)
SELECT organization_id, store_id, 'invoice', financial_year, max(substring(invoice_number FROM '([0-9]{1,18})$')::bigint)
FROM public.sale_invoices
WHERE financial_year ~ '^[0-9]{4}-[0-9]{2}$' AND invoice_number ~ '[0-9]$'
GROUP BY organization_id, store_id, financial_year
ON CONFLICT (organization_id,store_id,document_type,fiscal_year) DO UPDATE
SET last_number = greatest(public.document_sequences.last_number, EXCLUDED.last_number);

CREATE OR REPLACE FUNCTION public.next_invoice_number(
  p_organization_id uuid, p_store_id uuid, p_invoice_date date DEFAULT CURRENT_DATE
) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_fy text := public.current_fiscal_year(p_invoice_date::timestamp AT TIME ZONE 'Asia/Kolkata');
  v_seq bigint;
  v_prefix text;
BEGIN
  PERFORM public.require_workspace_access(p_organization_id, p_store_id, 'sales');
  SELECT invoice_prefix INTO v_prefix FROM public.organization_business_settings WHERE organization_id = p_organization_id;
  INSERT INTO public.document_sequences (organization_id, store_id, document_type, fiscal_year, last_number)
  VALUES (p_organization_id,p_store_id,'invoice',v_fy,1)
  ON CONFLICT (organization_id,store_id,document_type,fiscal_year) DO UPDATE
    SET last_number = public.document_sequences.last_number + 1, updated_at = now()
  RETURNING last_number INTO v_seq;
  RETURN coalesce(nullif(trim(v_prefix),''),'INV') || '-' || v_fy || '-' || lpad(v_seq::text,greatest(4,length(v_seq::text)),'0');
END;
$$;

-- 1. Extend existing sales/sale_lines/sale_payments constraints additively
ALTER TABLE public.sales DROP CONSTRAINT IF EXISTS sales_payment_method_check;
ALTER TABLE public.sales
  ADD CONSTRAINT sales_payment_method_check
  CHECK (payment_method IN ('cash', 'upi', 'card', 'bank_transfer', 'finance', 'credit', 'mixed', 'other'));

ALTER TABLE public.sales DROP CONSTRAINT IF EXISTS sales_payment_status_check;
ALTER TABLE public.sales
  ADD CONSTRAINT sales_payment_status_check
  CHECK (payment_status IN ('unpaid', 'partial', 'recorded_unverified', 'confirmed', 'partially_refunded', 'refunded', 'cancelled'));

ALTER TABLE public.sales
  ADD COLUMN IF NOT EXISTS paid_total numeric(14,2) NOT NULL DEFAULT 0 CHECK (paid_total >= 0),
  ADD COLUMN IF NOT EXISTS balance_due numeric(14,2) NOT NULL DEFAULT 0 CHECK (balance_due >= 0),
  ADD COLUMN IF NOT EXISTS price_tax_mode_snapshot text NOT NULL DEFAULT 'exclusive'
    CHECK (price_tax_mode_snapshot IN ('inclusive', 'exclusive')),
  ADD COLUMN IF NOT EXISTS inter_state boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS cogs_total numeric(14,2) NOT NULL DEFAULT 0 CHECK (cogs_total >= 0),
  ADD COLUMN IF NOT EXISTS tax_enabled_snapshot boolean NOT NULL DEFAULT false;

ALTER TABLE public.sale_lines
  ADD COLUMN IF NOT EXISTS discount_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  ADD COLUMN IF NOT EXISTS total_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  ADD COLUMN IF NOT EXISTS cgst_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (cgst_amount >= 0),
  ADD COLUMN IF NOT EXISTS sgst_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (sgst_amount >= 0),
  ADD COLUMN IF NOT EXISTS igst_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (igst_amount >= 0),
  ADD COLUMN IF NOT EXISTS unit_cost_snapshot numeric(14,4) NOT NULL DEFAULT 0 CHECK (unit_cost_snapshot >= 0),
  ADD COLUMN IF NOT EXISTS cogs_source text NOT NULL DEFAULT 'unset'
    CHECK (cogs_source IN ('unset', 'receipt_weighted_average', 'opening_estimate')),
  ADD COLUMN IF NOT EXISTS inventory_unit_id uuid,
  ADD COLUMN IF NOT EXISTS is_service_snapshot boolean NOT NULL DEFAULT false;

ALTER TABLE public.sale_payments ADD COLUMN IF NOT EXISTS confirmed_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS sale_lines_org_store_id_uidx
  ON public.sale_lines (organization_id, store_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS sale_payments_org_store_id_uidx
  ON public.sale_payments (organization_id, store_id, id);

ALTER TABLE public.sale_payments DROP CONSTRAINT IF EXISTS sale_payments_payment_method_check;
ALTER TABLE public.sale_payments
  ADD CONSTRAINT sale_payments_payment_method_check
  CHECK (payment_method IN ('cash', 'upi', 'card', 'bank_transfer', 'finance', 'credit', 'other'));

-- Keep the exact batch origin of every tracked sale quantity. Untracked
-- quantities have no allocation row and are never assigned an invented lot.
CREATE TABLE public.sale_batch_allocations (
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  sale_line_id uuid NOT NULL,
  batch_id uuid NOT NULL REFERENCES public.inventory_batches(id),
  quantity numeric(14,4) NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (sale_line_id, batch_id),
  FOREIGN KEY (organization_id,store_id,sale_line_id)
    REFERENCES public.sale_lines(organization_id,store_id,id)
);
ALTER TABLE public.sale_batch_allocations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sale_batch_allocations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.sale_batch_allocations TO authenticated;
CREATE POLICY sale_batches_read ON public.sale_batch_allocations FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id,store_id));

-- 2. E06A Sale drafts (cart lifecycle — NOT confirmed transactions)
CREATE TABLE IF NOT EXISTS public.sale_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  customer_id uuid,
  lines jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'converted', 'discarded')),
  converted_sale_id uuid,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, customer_id) REFERENCES public.customers(organization_id, id) ON DELETE RESTRICT
);
ALTER TABLE public.sale_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY sale_drafts_branch_read ON public.sale_drafts FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());
CREATE POLICY sale_drafts_branch_write ON public.sale_drafts FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid() AND status = 'open' AND converted_sale_id IS NULL
    AND public.has_store_access(organization_id, store_id) AND public.has_workspace_entitlement(organization_id,'sales'));
CREATE POLICY sale_drafts_branch_update ON public.sale_drafts FOR UPDATE TO authenticated
  USING (created_by = auth.uid() AND status = 'open' AND public.has_store_access(organization_id, store_id))
  WITH CHECK (created_by = auth.uid() AND status IN ('open','discarded') AND converted_sale_id IS NULL
    AND public.has_store_access(organization_id, store_id) AND public.has_workspace_entitlement(organization_id,'sales'));
REVOKE ALL ON TABLE public.sale_drafts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.sale_drafts TO authenticated;

CREATE TRIGGER update_sale_drafts_updated_at
  BEFORE UPDATE ON public.sale_drafts FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 3. E09 already owns customers.credit_limit and the signed, append-only
-- customer_ledger_entries. Prevent direct writes from bypassing the RPC policy.
CREATE OR REPLACE FUNCTION public.guard_customer_limits()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  PERFORM public.require_workspace_access(NEW.organization_id, NEW.store_id, 'crm');
  IF TG_OP = 'UPDATE' AND (OLD.organization_id, OLD.store_id) IS DISTINCT FROM (NEW.organization_id, NEW.store_id)
     AND EXISTS (SELECT 1 FROM public.customer_ledger_entries WHERE customer_id = OLD.id) THEN
    RAISE EXCEPTION 'Cannot move a customer with existing ledger entries' USING ERRCODE = '23514';
  END IF;
  IF NOT public.has_org_role(NEW.organization_id, ARRAY['owner','admin']) AND (
      (TG_OP = 'INSERT' AND (coalesce(NEW.credit_limit,0) <> 0 OR NEW.is_archived))
      OR (TG_OP = 'UPDATE' AND
        (OLD.organization_id,OLD.store_id,OLD.credit_limit,OLD.is_archived,OLD.archived_by,OLD.archived_at)
          IS DISTINCT FROM
        (NEW.organization_id,NEW.store_id,NEW.credit_limit,NEW.is_archived,NEW.archived_by,NEW.archived_at))
    ) THEN
    RAISE EXCEPTION 'Owner or administrator required for credit or branch changes' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_customer_limits() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_customer_limits BEFORE INSERT OR UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.guard_customer_limits();

-- 4. E08B Sale returns & append-only refund ledger
CREATE TABLE IF NOT EXISTS public.sale_returns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  sale_id uuid NOT NULL,
  credit_note_number text NOT NULL,
  credit_applied numeric(14,2) NOT NULL DEFAULT 0 CHECK (credit_applied >= 0),
  return_total numeric(14,2) NOT NULL CHECK (return_total >= 0),
  tax_total numeric(14,2) NOT NULL DEFAULT 0 CHECK (tax_total >= 0),
  reason text NOT NULL CHECK (char_length(trim(reason)) >= 3),
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  posted_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, id),
  UNIQUE (organization_id, store_id, credit_note_number),
  UNIQUE (organization_id, store_id, idempotency_key),
  FOREIGN KEY (organization_id, store_id, sale_id)
    REFERENCES public.sales(organization_id, store_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.sale_return_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  sale_return_id uuid NOT NULL,
  sale_line_id uuid NOT NULL,
  product_id uuid NOT NULL,
  quantity numeric(14,4) NOT NULL CHECK (quantity > 0),
  disposition text NOT NULL CHECK (disposition IN ('restock', 'damaged', 'write_off')),
  taxable_value numeric(14,2) NOT NULL CHECK (taxable_value >= 0),
  tax_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  line_total numeric(14,2) NOT NULL CHECK (line_total >= 0),
  FOREIGN KEY (organization_id, store_id, sale_return_id)
    REFERENCES public.sale_returns(organization_id, store_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, store_id, sale_line_id)
    REFERENCES public.sale_lines(organization_id, store_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, product_id)
    REFERENCES public.products(organization_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.sale_refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  sale_id uuid NOT NULL,
  payment_id uuid NOT NULL,
  sale_return_id uuid,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  refund_method text NOT NULL CHECK (refund_method IN ('cash', 'upi', 'card', 'bank_transfer', 'other')),
  external_reference text NOT NULL DEFAULT '',
  reason text NOT NULL CHECK (char_length(trim(reason)) BETWEEN 3 AND 500),
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  recorded_by uuid NOT NULL REFERENCES auth.users(id),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, id),
  UNIQUE (organization_id, store_id, idempotency_key),
  FOREIGN KEY (organization_id, store_id, sale_id)
    REFERENCES public.sales(organization_id, store_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, store_id, payment_id)
    REFERENCES public.sale_payments(organization_id, store_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, store_id, sale_return_id)
    REFERENCES public.sale_returns(organization_id, store_id, id) ON DELETE RESTRICT
);

CREATE INDEX sale_refunds_payment_idx ON public.sale_refunds(payment_id);
CREATE INDEX sale_refunds_return_idx ON public.sale_refunds(sale_return_id);
CREATE INDEX sale_return_lines_original_idx ON public.sale_return_lines(sale_line_id);
CREATE OR REPLACE FUNCTION public.prevent_sale_refund_mutation()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'Sale refund ledger entries are immutable' USING ERRCODE = '23514';
END;
$$;
CREATE TRIGGER sale_refunds_immutable
  BEFORE UPDATE OR DELETE ON public.sale_refunds
  FOR EACH ROW EXECUTE FUNCTION public.prevent_sale_refund_mutation();

ALTER TABLE public.sale_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_return_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_refunds ENABLE ROW LEVEL SECURITY;

CREATE POLICY sale_returns_read ON public.sale_returns FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());
CREATE POLICY sale_return_lines_read ON public.sale_return_lines FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());
CREATE POLICY sale_refunds_read ON public.sale_refunds FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());

REVOKE ALL ON TABLE public.sale_returns, public.sale_return_lines, public.sale_refunds
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.sale_returns, public.sale_return_lines, public.sale_refunds
  TO authenticated;

-- 5. E06B Trusted Atomic Sale Posting RPC
CREATE OR REPLACE FUNCTION public.post_sale_core(
  p_organization_id uuid,
  p_store_id uuid,
  p_customer_id uuid,
  p_idempotency_key uuid,
  p_request_hash text,
  p_lines jsonb,
  p_tenders jsonb,
  p_inter_state boolean,
  p_draft_id uuid,
  p_legacy_snapshot jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_existing record;
  v_settings public.organization_business_settings%ROWTYPE;
  v_customer public.customers%ROWTYPE;
  v_has_customer boolean := false;
  v_sale_id uuid;
  v_invoice_number text;
  v_tax_enabled boolean;
  v_price_mode text;
  v_line jsonb;
  v_product public.products%ROWTYPE;
  v_inv public.store_inventory%ROWTYPE;
  v_qty numeric(14,4);
  v_unit_price numeric(14,2);
  v_gross numeric(14,2);
  v_discount numeric(14,2);
  v_net numeric(14,2);
  v_taxable numeric(14,2);
  v_tax numeric(14,2);
  v_rate numeric(5,2);
  v_cat text;
  v_cgst numeric(14,2);
  v_sgst numeric(14,2);
  v_igst numeric(14,2);
  v_line_total numeric(14,2);
  v_taxable_subtotal numeric(14,2) := 0;
  v_discount_total numeric(14,2) := 0;
  v_tax_total numeric(14,2) := 0;
  v_grand_total numeric(14,2) := 0;
  v_cogs_total numeric(14,2) := 0;
  v_tender jsonb;
  v_tender_method text;
  v_tender_amount numeric(14,2);
  v_tender_total numeric(14,2) := 0;
  v_paid_non_credit numeric(14,2) := 0;
  v_credit_amount numeric(14,2) := 0;
  v_balance_due numeric(14,2);
  v_payment_method text;
  v_payment_status text;
  v_tender_count integer;
  v_unit_id uuid;
  v_current_due numeric(14,2);
  v_line_id uuid;
  v_customer_state text;
  v_discount_percent numeric;
  v_payload_hash text;
  v_line_records jsonb := '[]'::jsonb;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.is_active_member(p_organization_id) THEN
    RAISE EXCEPTION 'Active organization membership required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_store_access(p_organization_id, p_store_id)
     OR NOT EXISTS (SELECT 1 FROM public.stores WHERE organization_id = p_organization_id AND id = p_store_id AND is_active) THEN
    RAISE EXCEPTION 'Active store access required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_workspace_entitlement(p_organization_id, 'sales') THEN
    RAISE EXCEPTION 'Workspace sales entitlement unavailable' USING ERRCODE = '42501';
  END IF;
  IF p_idempotency_key IS NULL OR NULLIF(trim(COALESCE(p_request_hash, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Idempotency key and request hash are required' USING ERRCODE = '22023';
  END IF;
  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) = 0 THEN
    RAISE EXCEPTION 'Sale lines must be a non-empty array' USING ERRCODE = '22023';
  END IF;
  IF p_tenders IS NULL OR jsonb_typeof(p_tenders) <> 'array' OR jsonb_array_length(p_tenders) = 0 THEN
    RAISE EXCEPTION 'At least one tender allocation is required' USING ERRCODE = '22023';
  END IF;

  v_payload_hash := encode(sha256(convert_to(jsonb_build_array(
    trim(p_request_hash), p_customer_id, p_lines, p_tenders, p_inter_state, p_draft_id, p_legacy_snapshot
  )::text, 'UTF8')), 'hex');
  PERFORM pg_advisory_xact_lock(hashtextextended(p_organization_id::text || ':sale:' || p_store_id::text, 0));

  -- Idempotency check
  SELECT id, invoice_number, request_hash, total, paid_total, balance_due, payment_status
  INTO v_existing
  FROM public.sales
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existing.request_hash = v_payload_hash THEN
      RETURN jsonb_build_object(
        'sale_id', v_existing.id,
        'invoice_number', v_existing.invoice_number,
        'total', v_existing.total,
        'paid_total', v_existing.paid_total,
        'balance_due', v_existing.balance_due,
        'payment_status', v_existing.payment_status,
        'duplicate', true
      );
    END IF;
    RAISE EXCEPTION 'Idempotency key reused with a different payload' USING ERRCODE = '23505';
  END IF;

  IF p_draft_id IS NOT NULL THEN
    PERFORM 1 FROM public.sale_drafts
    WHERE organization_id = p_organization_id AND store_id = p_store_id AND id = p_draft_id
      AND status = 'open' AND created_by = v_actor FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Draft is unavailable or already converted' USING ERRCODE = '23514';
    END IF;
  END IF;

  -- Load org business settings
  SELECT * INTO v_settings
  FROM public.organization_business_settings
  WHERE organization_id = p_organization_id;

  v_tax_enabled := COALESCE(v_settings.tax_enabled, false);
  v_price_mode := COALESCE(v_settings.price_tax_mode, 'exclusive');

  -- Optional customer lookup
  IF p_customer_id IS NOT NULL THEN
    SELECT * INTO v_customer
    FROM public.customers
    WHERE organization_id = p_organization_id AND id = p_customer_id AND NOT is_archived
      AND (store_id = p_store_id OR (store_id IS NULL AND public.has_org_role(p_organization_id, ARRAY['owner','admin'])))
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Customer not found in organization' USING ERRCODE = '22023';
    END IF;
    v_has_customer := true;
  END IF;

  v_customer_state := coalesce(v_customer.state_code, p_legacy_snapshot->>'state_code');
  IF nullif(trim(v_customer_state),'') IS NOT NULL AND nullif(trim(v_settings.state_code),'') IS NOT NULL THEN
    p_inter_state := upper(trim(v_customer_state)) <> upper(trim(v_settings.state_code));
  END IF;

  -- Validate & compute authoritative line totals before creating header
  FOR v_line IN
    SELECT elem FROM jsonb_array_elements(p_lines) AS elem ORDER BY (elem->>'product_id')::uuid
  LOOP
    v_qty := (v_line->>'quantity')::numeric(14,4);
    v_discount := coalesce((v_line->>'discount_amount')::numeric, 0);
    v_discount_percent := coalesce((v_line->>'discount_percent')::numeric, 0);
    IF v_qty IS DISTINCT FROM (v_line->>'quantity')::numeric OR v_qty = 'NaN'::numeric OR
       v_discount <> coalesce((v_line->>'discount_amount')::numeric, 0) OR v_discount < 0 OR
       v_discount_percent NOT BETWEEN 0 AND 100 OR (v_discount > 0 AND v_discount_percent > 0) THEN
      RAISE EXCEPTION 'Invalid quantity or discount precision' USING ERRCODE = '22023';
    END IF;
    v_unit_id := NULLIF(trim(COALESCE(v_line->>'inventory_unit_id', '')), '')::uuid;

    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Sale line quantity must be positive' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE organization_id = p_organization_id AND id = (v_line->>'product_id')::uuid AND is_active = true;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Active product % not found', v_line->>'product_id' USING ERRCODE = '22023';
    END IF;

    -- Lock inventory for non-service items
    IF NOT v_product.is_service THEN
      SELECT * INTO v_inv
      FROM public.store_inventory
      WHERE organization_id = p_organization_id AND store_id = p_store_id AND product_id = v_product.id
      FOR UPDATE;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Product % has no stock record in store', v_product.name USING ERRCODE = '23514';
      END IF;
      IF v_inv.quantity_on_hand < v_qty THEN
        RAISE EXCEPTION 'Insufficient stock for product % (available: %, requested: %)',
          v_product.name, v_inv.quantity_on_hand, v_qty USING ERRCODE = '23514';
      END IF;
      v_unit_price := v_inv.selling_price;
    ELSE
      v_unit_price := v_product.default_selling_price;
    END IF;

    -- Validate serialized device unit if required
    IF v_unit_id IS NOT NULL THEN
      IF v_qty <> 1 OR v_product.is_service THEN
        RAISE EXCEPTION 'Serialized inventory unit sale must have quantity = 1' USING ERRCODE = '22023';
      END IF;
      PERFORM 1 FROM public.inventory_units
      WHERE organization_id = p_organization_id AND store_id = p_store_id
        AND product_id = v_product.id AND id = v_unit_id AND status = 'in_stock' AND NOT reserved
      FOR UPDATE;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Serialized unit % is not available in stock', v_unit_id USING ERRCODE = '23514';
      END IF;
    ELSIF v_product.tracks_imei OR v_product.tracks_serial THEN
      RAISE EXCEPTION 'Serialized/IMEI product % requires inventory_unit_id', v_product.name USING ERRCODE = '22023';
    END IF;

    v_gross := round(v_qty * v_unit_price, 2);
    IF v_discount_percent > 0 THEN
      v_discount := round(v_gross * v_discount_percent / 100, 2);
    END IF;
    IF v_discount > v_gross OR v_discount = 'NaN'::numeric THEN
      RAISE EXCEPTION 'Discount exceeds line value' USING ERRCODE = '22023';
    END IF;
    v_net := v_gross - v_discount;

    IF v_tax_enabled AND v_product.is_taxable THEN
      v_rate := COALESCE(v_product.gst_rate, 0);
      v_cat := CASE WHEN v_rate = 0 THEN 'zero_rated' ELSE 'taxable' END;
      IF v_price_mode = 'inclusive' AND v_rate > 0 THEN
        v_taxable := round(v_net / (1 + v_rate / 100), 2);
        v_tax := v_net - v_taxable;
      ELSE
        v_taxable := v_net;
        v_tax := round(v_taxable * v_rate / 100, 2);
      END IF;
    ELSE
      v_rate := 0;
      v_cat := CASE WHEN NOT v_product.is_taxable THEN 'exempt' ELSE 'non_taxable' END;
      v_taxable := v_net;
      v_tax := 0;
    END IF;

    IF p_inter_state THEN
      v_igst := v_tax;
      v_cgst := 0;
      v_sgst := 0;
    ELSE
      v_igst := 0;
      v_cgst := round(v_tax / 2, 2);
      v_sgst := v_tax - v_cgst;
    END IF;

    v_line_total := v_taxable + v_tax;
    v_taxable_subtotal := v_taxable_subtotal + v_taxable;
    v_discount_total := v_discount_total + v_discount;
    v_tax_total := v_tax_total + v_tax;
    v_grand_total := v_grand_total + v_line_total;
    IF NOT v_product.is_service THEN
      v_cogs_total := v_cogs_total + round(v_qty * COALESCE(v_inv.average_cost, 0), 2);
    END IF;

    v_line_records := v_line_records || jsonb_build_array(jsonb_build_object(
      'product_id', v_product.id,
      'product_name', v_product.name,
      'variant', v_product.variant,
      'hsn', v_product.hsn,
      'is_service', v_product.is_service,
      'quantity', v_qty,
      'unit_price', v_unit_price,
      'discount_amount', v_discount,
      'taxable_value', v_taxable,
      'tax_amount', v_tax,
      'tax_rate', v_rate,
      'tax_category', v_cat,
      'cgst_amount', v_cgst,
      'sgst_amount', v_sgst,
      'igst_amount', v_igst,
      'total_amount', v_line_total,
      'unit_cost_snapshot', CASE WHEN v_product.is_service THEN 0 ELSE COALESCE(v_inv.average_cost, 0) END,
      'cogs_source', CASE WHEN v_product.is_service THEN 'unset' ELSE COALESCE(v_inv.average_cost_source, 'unset') END,
      'inventory_unit_id', v_unit_id
    ));
  END LOOP;

  -- Validate tenders & sum (overpayment disallowed at posting; change handled at UI/register)
  IF p_legacy_snapshot IS NOT NULL THEN
    p_tenders := jsonb_build_array(jsonb_build_object('method', p_tenders->0->>'method', 'amount', v_grand_total));
  END IF;
  v_tender_count := jsonb_array_length(p_tenders);
  FOR v_tender IN SELECT elem FROM jsonb_array_elements(p_tenders) AS elem
  LOOP
    v_tender_method := v_tender->>'method';
    v_tender_amount := round((v_tender->>'amount')::numeric, 2);
    IF v_tender_method IS NULL OR v_tender_method NOT IN ('cash', 'upi', 'card', 'bank_transfer', 'finance', 'credit', 'other') THEN
      RAISE EXCEPTION 'Invalid tender method: %', v_tender_method USING ERRCODE = '22023';
    END IF;
    IF v_tender_amount IS NULL OR v_tender_amount <= 0 OR v_tender_amount = 'NaN'::numeric
       OR v_tender_amount <> (v_tender->>'amount')::numeric THEN
      RAISE EXCEPTION 'Tender amount must be positive' USING ERRCODE = '22023';
    END IF;
    v_tender_total := v_tender_total + v_tender_amount;
    IF v_tender_method = 'credit' THEN
      v_credit_amount := v_credit_amount + v_tender_amount;
    ELSE
      v_paid_non_credit := v_paid_non_credit + v_tender_amount;
    END IF;
  END LOOP;

  IF v_tender_total > v_grand_total THEN
    RAISE EXCEPTION 'Tender total (%) exceeds sale total (%)', v_tender_total, v_grand_total USING ERRCODE = '22023';
  END IF;

  IF v_tender_total <> v_grand_total THEN
    RAISE EXCEPTION 'Allocate the entire sale total, including explicit customer credit' USING ERRCODE = '22023';
  END IF;
  v_balance_due := v_grand_total - v_paid_non_credit;

  -- Enforce explicit customer credit policy before any credit write
  IF v_credit_amount > 0 THEN
    IF NOT v_has_customer THEN
      RAISE EXCEPTION 'Customer is required for credit sales' USING ERRCODE = '22023';
    END IF;
    IF NOT COALESCE(v_settings.credit_policy_enabled, false) THEN
      RAISE EXCEPTION 'Organization credit policy is disabled' USING ERRCODE = '42501';
    END IF;
    IF v_customer.store_id IS DISTINCT FROM p_store_id OR coalesce(v_customer.credit_limit,0) <= 0
       OR NOT public.has_workspace_entitlement(p_organization_id, 'crm') THEN
      RAISE EXCEPTION 'Credit is not enabled for this branch customer' USING ERRCODE = '42501';
    END IF;
    -- The customer row is locked before checking the shared credit limit.
    SELECT COALESCE(sum(amount_signed), 0) INTO v_current_due
    FROM public.customer_ledger_entries
    WHERE organization_id = p_organization_id AND customer_id = p_customer_id;
    IF v_current_due + v_credit_amount > v_customer.credit_limit THEN
      RAISE EXCEPTION 'Credit limit exceeded' USING ERRCODE = '23514';
    END IF;
  END IF;

  IF v_tender_count > 1 THEN
    v_payment_method := 'mixed';
  ELSE
    v_payment_method := (p_tenders->0->>'method');
  END IF;

  IF v_paid_non_credit = 0 THEN
    v_payment_status := 'unpaid';
  ELSIF v_paid_non_credit < v_grand_total THEN
    v_payment_status := 'partial';
  ELSE
    v_payment_status := 'recorded_unverified';
  END IF;

  v_invoice_number := CASE WHEN p_legacy_snapshot IS NOT NULL THEN
    public.next_invoice_number(p_organization_id, p_store_id, (now() AT TIME ZONE 'Asia/Kolkata')::date)
  ELSE public.next_document_number(p_organization_id, p_store_id, 'invoice', v_settings.invoice_prefix) END;

  -- Insert immutable sale header
  INSERT INTO public.sales (
    organization_id, store_id, customer_id, invoice_number, idempotency_key,
    request_hash, customer_name_snapshot, customer_phone_snapshot,
    customer_address_snapshot, customer_state_code_snapshot, customer_gstin_snapshot,
    taxable_subtotal, discount_total, tax_total, total, paid_total, balance_due,
    tax_snapshot, price_tax_mode_snapshot, inter_state, tax_enabled_snapshot,
    cogs_total, payment_method, payment_status, posted_by
  ) VALUES (
    p_organization_id, p_store_id, p_customer_id, v_invoice_number, p_idempotency_key,
    v_payload_hash,
    CASE WHEN v_has_customer THEN v_customer.name ELSE coalesce(nullif(trim(p_legacy_snapshot->>'name'), ''), 'Walk-in Customer') END,
    CASE WHEN v_has_customer THEN v_customer.phone ELSE coalesce(nullif(trim(p_legacy_snapshot->>'phone'), ''), '') END,
    CASE WHEN v_has_customer THEN v_customer.address ELSE coalesce(nullif(trim(p_legacy_snapshot->>'address'), ''), '') END,
    CASE WHEN v_has_customer THEN v_customer.state_code ELSE coalesce(nullif(trim(p_legacy_snapshot->>'state_code'), ''), '') END,
    CASE WHEN v_has_customer THEN v_customer.gstin ELSE coalesce(nullif(trim(p_legacy_snapshot->>'gstin'), ''), '') END,
    v_taxable_subtotal, v_discount_total, v_tax_total, v_grand_total,
    v_paid_non_credit, v_balance_due,
    jsonb_build_object(
      'tax_enabled', v_tax_enabled,
      'price_tax_mode', v_price_mode,
      'inter_state', p_inter_state,
      'taxable_subtotal', v_taxable_subtotal,
      'tax_total', v_tax_total,
      'total', v_grand_total
    ),
    v_price_mode, p_inter_state, v_tax_enabled, v_cogs_total,
    v_payment_method, v_payment_status, v_actor
  )
  RETURNING id INTO v_sale_id;

  -- Insert lines, deduct inventory, update serialized units & FEFO batches
  FOR v_line IN SELECT elem FROM jsonb_array_elements(v_line_records) AS elem
  LOOP
    v_qty := (v_line->>'quantity')::numeric(14,4);
    v_unit_id := NULLIF(v_line->>'inventory_unit_id', '')::uuid;

    INSERT INTO public.sale_lines (
      organization_id, store_id, sale_id, product_id, product_name_snapshot,
      variant_snapshot, hsn_snapshot, quantity, unit_price, discount_amount,
      taxable_value, tax_amount, tax_rate, tax_category,
      cgst_amount, sgst_amount, igst_amount, total_amount,
      unit_cost_snapshot, cogs_source, inventory_unit_id, is_service_snapshot
    ) VALUES (
      p_organization_id, p_store_id, v_sale_id, (v_line->>'product_id')::uuid,
      v_line->>'product_name', COALESCE(v_line->>'variant', ''), COALESCE(v_line->>'hsn', ''),
      v_qty, (v_line->>'unit_price')::numeric(14,2), (v_line->>'discount_amount')::numeric(14,2),
      (v_line->>'taxable_value')::numeric(14,2), (v_line->>'tax_amount')::numeric(14,2),
      (v_line->>'tax_rate')::numeric(5,2), v_line->>'tax_category',
      (v_line->>'cgst_amount')::numeric(14,2), (v_line->>'sgst_amount')::numeric(14,2),
      (v_line->>'igst_amount')::numeric(14,2), (v_line->>'total_amount')::numeric(14,2),
      (v_line->>'unit_cost_snapshot')::numeric(14,4), v_line->>'cogs_source', v_unit_id, (v_line->>'is_service')::boolean
    ) RETURNING id INTO v_line_id;

    IF NOT (v_line->>'is_service')::boolean THEN
      UPDATE public.store_inventory
      SET quantity_on_hand = quantity_on_hand - v_qty, updated_at = now()
      WHERE organization_id = p_organization_id
        AND store_id = p_store_id
        AND product_id = (v_line->>'product_id')::uuid AND quantity_on_hand >= v_qty;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Insufficient stock across repeated sale lines' USING ERRCODE = '23514';
      END IF;

      INSERT INTO public.stock_movements (
        organization_id, store_id, product_id, quantity_delta,
        movement_type, source_type, source_id, reason, actor_id
      ) VALUES (
        p_organization_id, p_store_id, (v_line->>'product_id')::uuid, -v_qty,
        'sale', 'sale', v_sale_id, 'Sale ' || v_invoice_number, v_actor
      );

      IF v_unit_id IS NOT NULL THEN
        UPDATE public.inventory_units
        SET status = 'sold'
        WHERE organization_id = p_organization_id AND store_id = p_store_id AND id = v_unit_id AND status = 'in_stock' AND NOT reserved;
        IF NOT FOUND THEN
          RAISE EXCEPTION 'Serialized unit is no longer available' USING ERRCODE = '23514';
        END IF;
      END IF;

      INSERT INTO public.sale_batch_allocations(organization_id,store_id,sale_line_id,batch_id,quantity)
        SELECT p_organization_id,p_store_id,v_line_id,batch_id,consumed
        FROM public.consume_stock_batches(p_organization_id,p_store_id,(v_line->>'product_id')::uuid,v_qty);
    END IF;
  END LOOP;

  INSERT INTO public.sale_invoices (
    organization_id,store_id,sale_id,invoice_number,financial_year,invoice_series,invoice_date,
    customer_name_snapshot,customer_phone_snapshot,customer_gstin_snapshot,customer_state_code_snapshot,
    taxable_subtotal,discount_total,cgst_total,sgst_total,igst_total,tax_total,total,tax_snapshot,posted_by
  )
  SELECT s.organization_id,s.store_id,s.id,s.invoice_number,public.current_fiscal_year(),
    coalesce(nullif(v_settings.invoice_prefix,''),'INV'),(now() AT TIME ZONE 'Asia/Kolkata')::date,
    s.customer_name_snapshot,s.customer_phone_snapshot,s.customer_gstin_snapshot,s.customer_state_code_snapshot,
    s.taxable_subtotal,s.discount_total,sum(l.cgst_amount),sum(l.sgst_amount),sum(l.igst_amount),
    s.tax_total,s.total,s.tax_snapshot,v_actor
  FROM public.sales s JOIN public.sale_lines l ON l.sale_id = s.id WHERE s.id = v_sale_id GROUP BY s.id;

  -- Record payment allocations
  FOR v_tender IN SELECT elem FROM jsonb_array_elements(p_tenders) AS elem
  LOOP
    v_tender_method := v_tender->>'method';
    v_tender_amount := round((v_tender->>'amount')::numeric, 2);
    INSERT INTO public.sale_payments (
      organization_id, store_id, sale_id, payment_method, amount,
      status, external_reference, recorded_by
    ) VALUES (
      p_organization_id, p_store_id, v_sale_id, v_tender_method, v_tender_amount,
      'recorded_unverified', NULLIF(trim(COALESCE(v_tender->>'external_reference', '')), ''),
      v_actor
    );
  END LOOP;

  -- Customer receivable entry if credit tender used
  IF v_credit_amount > 0 THEN
    PERFORM public.post_customer_ledger_entry(
      p_organization_id,p_store_id,p_customer_id,'charge',v_credit_amount,
      p_idempotency_key,'sale',v_sale_id,'Credit sale ' || v_invoice_number
    );
  END IF;

  -- Mark optional draft converted
  IF p_draft_id IS NOT NULL THEN
    UPDATE public.sale_drafts
    SET status = 'converted', converted_sale_id = v_sale_id, updated_at = now()
    WHERE organization_id = p_organization_id AND store_id = p_store_id AND id = p_draft_id AND status = 'open';
  END IF;

  PERFORM public.append_audit_event(
    p_organization_id, p_store_id, 'sale', v_sale_id, 'create',
    NULL,
    jsonb_build_object(
      'invoice_number', v_invoice_number,
      'total', v_grand_total,
      'tax_total', v_tax_total,
      'paid_total', v_paid_non_credit,
      'balance_due', v_balance_due
    ),
    'Sale posted', v_actor
  );

  RETURN jsonb_build_object(
    'sale_id', v_sale_id,
    'invoice_number', v_invoice_number,
    'taxable_subtotal', v_taxable_subtotal,
    'discount_total', v_discount_total,
    'tax_total', v_tax_total,
    'total', v_grand_total,
    'paid_total', v_paid_non_credit,
    'balance_due', v_balance_due,
    'payment_status', v_payment_status,
    'duplicate', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.post_sale_core(uuid,uuid,uuid,uuid,text,jsonb,jsonb,boolean,uuid,jsonb)
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.post_sale(
  p_organization_id uuid, p_store_id uuid, p_customer_id uuid, p_idempotency_key uuid,
  p_request_hash text, p_lines jsonb, p_tenders jsonb, p_inter_state boolean DEFAULT false, p_draft_id uuid DEFAULT NULL
) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = ''
AS $$
  SELECT public.post_sale_core(p_organization_id,p_store_id,p_customer_id,p_idempotency_key,
    p_request_hash,p_lines,p_tenders,p_inter_state,p_draft_id,NULL)
$$;

-- Preserve the published, single-tender API. No client price enters the calculation.
CREATE OR REPLACE FUNCTION public.post_sale(
  p_organization_id uuid, p_store_id uuid, p_customer_id uuid, p_customer_name_snapshot text,
  p_customer_phone_snapshot text, p_customer_address_snapshot text, p_customer_state_code_snapshot text,
  p_customer_gstin_snapshot text, p_idempotency_key uuid, p_request_hash text, p_payment_method text, p_lines jsonb
) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = ''
AS $$
  SELECT public.post_sale_core(p_organization_id,p_store_id,p_customer_id,p_idempotency_key,
    p_request_hash,p_lines,jsonb_build_array(jsonb_build_object('method',p_payment_method)),false,NULL,
    jsonb_build_object('name',p_customer_name_snapshot,'phone',p_customer_phone_snapshot,
      'address',p_customer_address_snapshot,'state_code',p_customer_state_code_snapshot,'gstin',p_customer_gstin_snapshot))
    || jsonb_build_object('status','posted','organization_id',p_organization_id,'store_id',p_store_id,
      'financial_year',public.current_fiscal_year(),'payment_method',p_payment_method)
$$;

-- 6. E08A Reconcile payment status
CREATE OR REPLACE FUNCTION public.reconcile_sale_payment(
  p_organization_id uuid,
  p_store_id uuid,
  p_payment_id uuid,
  p_external_reference text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_payment public.sale_payments%ROWTYPE;
BEGIN
  PERFORM public.require_workspace_access(p_organization_id,p_store_id,'sales',ARRAY['owner','admin']);

  -- Lock in the same order as the refund path so mixed tenders cannot race.
  PERFORM 1 FROM public.sales s JOIN public.sale_payments p ON p.sale_id = s.id
    WHERE s.organization_id = p_organization_id AND s.store_id = p_store_id
      AND p.id = p_payment_id AND s.payment_status <> 'cancelled' FOR UPDATE OF s;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment not found' USING ERRCODE = '22023'; END IF;
  SELECT * INTO STRICT v_payment FROM public.sale_payments
    WHERE organization_id = p_organization_id AND store_id = p_store_id AND id = p_payment_id FOR UPDATE;
  IF v_payment.payment_method <> 'cash' THEN
    RAISE EXCEPTION 'Only cash can be manually confirmed' USING ERRCODE = '42501';
  END IF;
  IF v_payment.status = 'confirmed' AND v_payment.external_reference IS NOT DISTINCT FROM nullif(trim(p_external_reference),'') THEN
    RETURN jsonb_build_object('payment_id',p_payment_id,'status','confirmed','duplicate',true);
  END IF;
  IF v_payment.status <> 'recorded_unverified' THEN
    RAISE EXCEPTION 'Payment already finalized' USING ERRCODE = '23514';
  END IF;

  UPDATE public.sale_payments SET status = 'confirmed', confirmed_at = now(),
    external_reference = nullif(trim(p_external_reference),'') WHERE id = p_payment_id;
  UPDATE public.sales s SET payment_status = 'confirmed'
    WHERE s.id = v_payment.sale_id AND s.balance_due = 0 AND s.payment_status = 'recorded_unverified'
      AND NOT EXISTS (SELECT 1 FROM public.sale_payments p
        WHERE p.sale_id = s.id AND p.payment_method <> 'credit' AND p.status <> 'confirmed');

  PERFORM public.append_audit_event(
    p_organization_id,p_store_id,'sale_payment',p_payment_id,'confirmed',
    jsonb_build_object('status',v_payment.status), jsonb_build_object('status','confirmed'),
    'Cash receipt confirmed',v_actor
  );
  RETURN jsonb_build_object('payment_id',p_payment_id,'status','confirmed','duplicate',false);
END;
$$;

-- 7. E08B Atomic sale return (partial/fractional + stock disposition + credit note)
CREATE OR REPLACE FUNCTION public.post_sale_return(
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
  v_actor uuid := auth.uid();
  v_existing record;
  v_sale public.sales%ROWTYPE;
  v_return_id uuid;
  v_cn_number text;
  v_line jsonb;
  v_sl public.sale_lines%ROWTYPE;
  v_qty numeric(14,4);
  v_already_returned numeric(14,4);
  v_disp text;
  v_prior_taxable numeric(14,2);
  v_prior_tax numeric(14,2);
  v_previous_returns numeric(14,2);
  v_prior_credit numeric(14,2);
  v_credit numeric(14,2) := 0;
  v_due numeric(14,2);
  v_payload_hash text;
  v_taxable numeric(14,2);
  v_tax numeric(14,2);
  v_line_total numeric(14,2);
  v_total numeric(14,2) := 0;
  v_tax_total numeric(14,2) := 0;
BEGIN
  IF v_actor IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000'; END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Only owners or admins can post sale returns' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  PERFORM public.require_workspace_access(p_organization_id,p_store_id,'sales',ARRAY['owner','admin']);
  IF char_length(trim(COALESCE(p_reason, ''))) < 3 THEN
    RAISE EXCEPTION 'Return reason (at least 3 chars) is required' USING ERRCODE = '22023';
  END IF;

  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) = 0
    OR p_idempotency_key IS NULL OR nullif(trim(p_request_hash),'') IS NULL THEN
    RAISE EXCEPTION 'Return lines, idempotency key and request hash are required' USING ERRCODE = '22023';
  END IF;
  v_payload_hash := encode(sha256(convert_to(jsonb_build_array(
    trim(p_request_hash), p_sale_id, trim(p_reason), p_lines
  )::text, 'UTF8')), 'hex');
  PERFORM pg_advisory_xact_lock(hashtextextended(p_organization_id::text || ':return:' || p_idempotency_key::text, 0));

  SELECT id, credit_note_number, request_hash, return_total, tax_total
  INTO v_existing
  FROM public.sale_returns
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existing.request_hash = v_payload_hash THEN
      RETURN jsonb_build_object(
        'sale_return_id', v_existing.id,
        'credit_note_number', v_existing.credit_note_number,
        'return_total', v_existing.return_total,
        'tax_total', v_existing.tax_total,
        'duplicate', true
      );
    END IF;
    RAISE EXCEPTION 'Idempotency key reused with a different payload' USING ERRCODE = '23505';
  END IF;

  SELECT * INTO v_sale
  FROM public.sales
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND id = p_sale_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Original sale not found' USING ERRCODE = '22023'; END IF;

  v_cn_number := public.next_document_number(p_organization_id, p_store_id, 'credit_note');

  INSERT INTO public.sale_returns (
    organization_id, store_id, sale_id, credit_note_number, return_total, tax_total,
    reason, idempotency_key, request_hash, posted_by
  ) VALUES (
    p_organization_id, p_store_id, p_sale_id, v_cn_number, 0, 0,
    trim(p_reason), p_idempotency_key, v_payload_hash, v_actor
  ) RETURNING id INTO v_return_id;

  FOR v_line IN SELECT elem FROM jsonb_array_elements(p_lines) AS elem
  LOOP
    v_qty := (v_line->>'quantity')::numeric(14,4);
    v_disp := COALESCE(v_line->>'disposition', 'restock');
    IF v_qty IS NULL OR v_qty <= 0 OR v_qty = 'NaN'::numeric OR v_qty <> (v_line->>'quantity')::numeric THEN
      RAISE EXCEPTION 'Return quantity must be positive' USING ERRCODE = '22023';
    END IF;
    IF v_disp NOT IN ('restock', 'damaged', 'write_off') THEN
      RAISE EXCEPTION 'Invalid return disposition: %', v_disp USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_sl
    FROM public.sale_lines
    WHERE organization_id = p_organization_id AND store_id = p_store_id
      AND sale_id = p_sale_id AND id = (v_line->>'sale_line_id')::uuid;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Sale line % does not belong to sale', v_line->>'sale_line_id' USING ERRCODE = '22023';
    END IF;

    IF v_sl.inventory_unit_id IS NOT NULL AND v_qty <> 1 THEN
      RAISE EXCEPTION 'Return the complete serialized unit' USING ERRCODE = '22023';
    END IF;
    SELECT COALESCE(sum(quantity), 0), coalesce(sum(taxable_value),0), coalesce(sum(tax_amount),0)
    INTO v_already_returned,v_prior_taxable,v_prior_tax
    FROM public.sale_return_lines
    WHERE organization_id = p_organization_id AND store_id = p_store_id AND sale_line_id = v_sl.id;

    IF (v_already_returned + v_qty) > v_sl.quantity THEN
      RAISE EXCEPTION 'Return quantity exceeds sold quantity (sold: %, returned: %, requested: %)',
        v_sl.quantity, v_already_returned, v_qty USING ERRCODE = '23514';
    END IF;

    -- Round the cumulative fraction only once so splitting a return cannot
    -- create or lose a paise relative to the immutable original line.
    v_taxable := round(v_sl.taxable_value * (v_already_returned + v_qty) / v_sl.quantity, 2) - v_prior_taxable;
    v_tax := round(v_sl.tax_amount * (v_already_returned + v_qty) / v_sl.quantity, 2) - v_prior_tax;
    v_line_total := v_taxable + v_tax;
    v_total := v_total + v_line_total;
    v_tax_total := v_tax_total + v_tax;

    INSERT INTO public.sale_return_lines (
      organization_id, store_id, sale_return_id, sale_line_id, product_id,
      quantity, disposition, taxable_value, tax_amount, line_total
    ) VALUES (
      p_organization_id, p_store_id, v_return_id, v_sl.id, v_sl.product_id,
      v_qty, v_disp, v_taxable, v_tax, v_line_total
    );

    -- Stock disposition
    IF v_disp = 'restock' AND NOT v_sl.is_service_snapshot THEN
      UPDATE public.store_inventory
      SET quantity_on_hand = quantity_on_hand + v_qty, updated_at = now()
      WHERE organization_id = p_organization_id AND store_id = p_store_id AND product_id = v_sl.product_id;

      INSERT INTO public.stock_movements (
        organization_id, store_id, product_id, quantity_delta,
        movement_type, source_type, source_id, reason, actor_id
      ) VALUES (
        p_organization_id, p_store_id, v_sl.product_id, v_qty,
        'return', 'sale_return', v_return_id, 'Return restock ' || v_cn_number, v_actor
      );

      -- Restore only the paid line's original lots, in the same FEFO order.
      WITH ordered AS (
        SELECT a.batch_id, a.quantity, coalesce(sum(a.quantity) OVER (
          ORDER BY b.expiry_date NULLS LAST, b.created_at, b.id
          ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0) AS offset_qty
        FROM public.sale_batch_allocations a JOIN public.inventory_batches b ON b.id = a.batch_id
        WHERE a.sale_line_id = v_sl.id
      ), restored AS (
        SELECT batch_id,
          least(offset_qty + quantity, v_already_returned + v_qty) - greatest(offset_qty, v_already_returned) AS qty
        FROM ordered
      )
      UPDATE public.inventory_batches b SET quantity_remaining = b.quantity_remaining + r.qty, updated_at = now()
      FROM restored r WHERE b.id = r.batch_id AND r.qty > 0;
      IF v_sl.inventory_unit_id IS NOT NULL THEN
        UPDATE public.inventory_units
        SET status = 'in_stock'
        WHERE organization_id = p_organization_id AND store_id = p_store_id AND id = v_sl.inventory_unit_id AND status = 'sold';
        IF NOT FOUND THEN RAISE EXCEPTION 'Serialized unit cannot be restocked' USING ERRCODE = '23514'; END IF;
      END IF;
    END IF;
  END LOOP;

  -- An ordinary paid sale has no receivable to reduce. On mixed credit
  -- reverse only the outstanding credit share, never the entire named sale.
  IF v_sale.customer_id IS NOT NULL AND v_sale.balance_due > 0 THEN
    PERFORM 1 FROM public.customers WHERE id = v_sale.customer_id FOR UPDATE;
    SELECT coalesce(sum(amount_signed),0) INTO v_due FROM public.customer_ledger_entries
      WHERE organization_id = p_organization_id AND customer_id = v_sale.customer_id AND store_id = p_store_id;
    SELECT coalesce(sum(return_total),0),coalesce(sum(credit_applied),0)
      INTO v_previous_returns,v_prior_credit FROM public.sale_returns WHERE sale_id = p_sale_id;
    v_credit := greatest(0,least(v_due,v_total,
      round((v_previous_returns + v_total) * v_sale.balance_due / v_sale.total,2) - v_prior_credit));
    IF v_credit > 0 THEN
      PERFORM public.post_customer_ledger_entry(p_organization_id,p_store_id,v_sale.customer_id,
        'credit_note',-v_credit,p_idempotency_key,'sale_return',v_return_id,'Credit note ' || v_cn_number);
    END IF;
  END IF;
  UPDATE public.sale_returns SET return_total = v_total, tax_total = v_tax_total, credit_applied = v_credit
    WHERE id = v_return_id;

  PERFORM public.append_audit_event(
    p_organization_id, p_store_id, 'sale_return', v_return_id, 'posted',
    NULL,
    jsonb_build_object('sale_id', p_sale_id, 'credit_note_number', v_cn_number, 'return_total', v_total),
    trim(p_reason), v_actor
  );

  RETURN jsonb_build_object(
    'sale_return_id', v_return_id,
    'credit_note_number', v_cn_number,
    'return_total', v_total,
    'tax_total', v_tax_total,
    'duplicate', false
  );
END;
$$;

-- 8. E08B Append-only refund ledger RPC (prevents double/over refund)
CREATE OR REPLACE FUNCTION public.record_refund_allocation(
  p_organization_id uuid,
  p_store_id uuid,
  p_sale_id uuid,
  p_payment_id uuid,
  p_amount numeric,
  p_refund_method text,
  p_external_reference text,
  p_reason text,
  p_idempotency_key uuid,
  p_request_hash text,
  p_sale_return_id uuid,
  p_grouped boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_sale public.sales%ROWTYPE;
  v_payment public.sale_payments%ROWTYPE;
  v_existing record;
  v_applied numeric(14,2);
  v_max_return numeric(14,2);
  v_payload_hash text;
  v_refunded_payment numeric(14,2);
  v_refunded_sale numeric(14,2);
  v_refund_id uuid;
  v_status text;
BEGIN
  IF v_actor IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000'; END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Only owners or admins can record refunds' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  PERFORM public.require_workspace_access(p_organization_id,p_store_id,'sales',ARRAY['owner','admin']);
  IF p_amount IS NULL OR p_amount <= 0 OR round(p_amount, 2) <> p_amount THEN
    RAISE EXCEPTION 'Refund amount must be a positive currency value' USING ERRCODE = '22023';
  END IF;
  IF p_refund_method NOT IN ('cash', 'upi', 'card', 'bank_transfer', 'other') THEN
    RAISE EXCEPTION 'Invalid refund method' USING ERRCODE = '22023';
  END IF;
  IF char_length(trim(COALESCE(p_reason, ''))) < 3 THEN
    RAISE EXCEPTION 'Refund reason (at least 3 chars) is required' USING ERRCODE = '22023';
  END IF;

  IF p_idempotency_key IS NULL OR nullif(trim(p_request_hash),'') IS NULL OR p_amount = 'NaN'::numeric THEN
    RAISE EXCEPTION 'Invalid refund request' USING ERRCODE = '22023';
  END IF;
  v_payload_hash := encode(sha256(convert_to(jsonb_build_array(
    trim(p_request_hash), p_sale_id, p_payment_id, p_amount::numeric(14,2), p_refund_method,
    coalesce(trim(p_external_reference),''), trim(p_reason), p_sale_return_id
  )::text, 'UTF8')), 'hex');
  PERFORM pg_advisory_xact_lock(hashtextextended(p_organization_id::text || ':refund:' || p_idempotency_key::text, 0));

  SELECT id, request_hash, amount INTO v_existing
  FROM public.sale_refunds
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existing.request_hash = v_payload_hash THEN
      RETURN jsonb_build_object('refund_id', v_existing.id, 'amount', v_existing.amount, 'duplicate', true);
    END IF;
    RAISE EXCEPTION 'Idempotency key reused with a different payload' USING ERRCODE = '23505';
  END IF;

  SELECT * INTO v_sale FROM public.sales
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND id = p_sale_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sale not found' USING ERRCODE = '22023'; END IF;

  SELECT * INTO v_payment FROM public.sale_payments
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND sale_id = p_sale_id AND id = p_payment_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment not found for sale' USING ERRCODE = '22023'; END IF;
  IF v_payment.payment_method = 'credit' THEN
    RAISE EXCEPTION 'Cannot refund an uncollected credit allocation; post a credit note return instead' USING ERRCODE = '23514';
  END IF;

  IF v_payment.status <> 'confirmed' OR v_payment.payment_method IS DISTINCT FROM p_refund_method
      OR v_sale.payment_status = 'cancelled' THEN
    RAISE EXCEPTION 'Refund requires a confirmed payment using the original method' USING ERRCODE = '23514';
  END IF;
  IF NOT p_grouped AND (SELECT count(*) FROM public.sale_payments
      WHERE sale_id = p_sale_id AND payment_method <> 'credit' AND status = 'confirmed') > 1 THEN
    RAISE EXCEPTION 'Use the proportional return refund for mixed receipts' USING ERRCODE = '23514';
  END IF;
  IF p_sale_return_id IS NOT NULL THEN
    SELECT return_total - credit_applied INTO v_max_return FROM public.sale_returns
      WHERE id = p_sale_return_id AND organization_id = p_organization_id AND store_id = p_store_id AND sale_id = p_sale_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Return does not belong to this sale' USING ERRCODE = '22023';
    END IF;
    SELECT coalesce(sum(amount),0) INTO v_applied FROM public.sale_refunds WHERE sale_return_id = p_sale_return_id;
    IF v_applied + p_amount > v_max_return THEN
      RAISE EXCEPTION 'Refund exceeds remaining return amount' USING ERRCODE = '23514';
    END IF;
  END IF;
  SELECT COALESCE(sum(amount), 0) INTO v_refunded_payment
  FROM public.sale_refunds
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND payment_id = p_payment_id;

  IF (v_refunded_payment + p_amount) > v_payment.amount THEN
    RAISE EXCEPTION 'Refund exceeds remaining refundable payment amount (paid: %, already refunded: %, requested: %)',
      v_payment.amount, v_refunded_payment, p_amount USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.sale_refunds (
    organization_id, store_id, sale_id, payment_id, sale_return_id,
    amount, refund_method, external_reference, reason, idempotency_key,
    request_hash, recorded_by
  ) VALUES (
    p_organization_id, p_store_id, p_sale_id, p_payment_id, p_sale_return_id,
    p_amount, p_refund_method, trim(COALESCE(p_external_reference, '')),
    trim(p_reason), p_idempotency_key, v_payload_hash, v_actor
  ) RETURNING id INTO v_refund_id;

  IF (v_refunded_payment + p_amount) = v_payment.amount THEN
    UPDATE public.sale_payments SET status = 'refunded' WHERE id = p_payment_id;
  END IF;

  SELECT COALESCE(sum(amount), 0) INTO v_refunded_sale
  FROM public.sale_refunds
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND sale_id = p_sale_id;

  v_status := CASE WHEN v_refunded_sale >= v_sale.paid_total THEN 'refunded' ELSE 'partially_refunded' END;
  UPDATE public.sales SET payment_status = v_status WHERE id = p_sale_id;

  PERFORM public.append_audit_event(
    p_organization_id, p_store_id, 'sale_refund', v_refund_id, 'recorded',
    NULL, jsonb_build_object('sale_id', p_sale_id, 'payment_id', p_payment_id, 'amount', p_amount, 'sale_status', v_status),
    trim(p_reason), v_actor
  );

  RETURN jsonb_build_object(
    'refund_id', v_refund_id,
    'amount', p_amount,
    'sale_payment_status', v_status,
    'duplicate', false
  );
END;
$$;

-- A refund may have multiple allocations. The request row and each allocation
-- are committed together, under the same sale lock as a single-payment refund.
CREATE TABLE public.sale_refund_requests (
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  idempotency_key uuid NOT NULL,
  sale_return_id uuid NOT NULL,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  reason text NOT NULL CHECK (length(trim(reason)) BETWEEN 3 AND 500),
  recorded_by uuid NOT NULL REFERENCES auth.users(id),
  PRIMARY KEY (organization_id,store_id,idempotency_key),
  FOREIGN KEY (organization_id,store_id,sale_return_id)
    REFERENCES public.sale_returns(organization_id,store_id,id)
);
ALTER TABLE public.sale_refund_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sale_refund_requests FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.sale_refund_requests TO authenticated;
CREATE POLICY refund_requests_read ON public.sale_refund_requests FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id,store_id));
CREATE TRIGGER refund_requests_immutable BEFORE UPDATE OR DELETE ON public.sale_refund_requests
  FOR EACH ROW EXECUTE FUNCTION public.prevent_sale_refund_mutation();

REVOKE ALL ON FUNCTION public.record_refund_allocation(uuid,uuid,uuid,uuid,numeric,text,text,text,uuid,text,uuid,boolean)
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.record_sale_refund(
  p_organization_id uuid, p_store_id uuid, p_sale_id uuid, p_payment_id uuid,
  p_amount numeric, p_refund_method text, p_external_reference text, p_reason text,
  p_idempotency_key uuid, p_request_hash text, p_sale_return_id uuid DEFAULT NULL
) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = ''
AS $$
  SELECT public.record_refund_allocation(p_organization_id,p_store_id,p_sale_id,p_payment_id,p_amount,
    p_refund_method,p_external_reference,p_reason,p_idempotency_key,p_request_hash,p_sale_return_id,false)
$$;

CREATE OR REPLACE FUNCTION public.refund_sale_return(
  p_organization_id uuid, p_store_id uuid, p_sale_return_id uuid, p_idempotency_key uuid, p_reason text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_actor uuid;
  v_request public.sale_refund_requests%ROWTYPE;
  v_return public.sale_returns%ROWTYPE;
  v_due numeric(14,2);
  v_left numeric(14,2);
  v_available numeric(14,2);
  v_part numeric(14,2);
  v_payment record;
BEGIN
  v_actor := public.require_workspace_access(p_organization_id,p_store_id,'sales',ARRAY['owner','admin']);
  IF p_idempotency_key IS NULL OR coalesce(length(trim(p_reason)),0) NOT BETWEEN 3 AND 500 THEN
    RAISE EXCEPTION 'Refund requires an idempotency key and reason' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_organization_id::text || ':return-refund:' || p_idempotency_key::text,0));
  SELECT * INTO v_request FROM public.sale_refund_requests
    WHERE organization_id = p_organization_id AND store_id = p_store_id AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_request.sale_return_id IS DISTINCT FROM p_sale_return_id OR v_request.reason <> trim(p_reason) THEN
      RAISE EXCEPTION 'Idempotency key reused with a different payload' USING ERRCODE = '23505';
    END IF;
    RETURN jsonb_build_object('amount',v_request.amount,'duplicate',true);
  END IF;
  SELECT r.* INTO v_return FROM public.sale_returns r JOIN public.sales s ON s.id = r.sale_id
    WHERE r.id = p_sale_return_id AND r.organization_id = p_organization_id AND r.store_id = p_store_id
    FOR UPDATE OF s;
  IF NOT FOUND THEN RAISE EXCEPTION 'Return not found' USING ERRCODE = '22023'; END IF;

  SELECT v_return.return_total - v_return.credit_applied - coalesce(sum(amount),0)
    INTO v_due FROM public.sale_refunds WHERE sale_return_id = v_return.id;
  IF v_due <= 0 THEN RAISE EXCEPTION 'Return already settled' USING ERRCODE = '23514'; END IF;

  -- The final tender receives any rounding residue. Weight by remaining
  -- confirmed amount so successive small refunds cannot overdraw a tender.
  v_left := v_due;
  FOR v_payment IN
    SELECT p.*, sum(p.remaining) OVER () AS available FROM (
      SELECT sp.id,sp.payment_method,sp.amount - coalesce(sum(r.amount),0) AS remaining
      FROM public.sale_payments sp LEFT JOIN public.sale_refunds r ON r.payment_id = sp.id
      WHERE sp.sale_id = v_return.sale_id AND sp.status = 'confirmed' AND sp.payment_method <> 'credit'
      GROUP BY sp.id
    ) p WHERE p.remaining > 0 ORDER BY p.payment_method,p.id
  LOOP
    v_available := coalesce(v_available,v_payment.available);
    IF v_left > v_available THEN
      RAISE EXCEPTION 'Refund exceeds confirmed receipts' USING ERRCODE = '23514';
    END IF;
    v_part := round(v_left * v_payment.remaining / v_available,2);
    IF v_part > 0 THEN
      PERFORM public.record_refund_allocation(p_organization_id,p_store_id,v_return.sale_id,v_payment.id,
        v_part,v_payment.payment_method,'',p_reason,gen_random_uuid(),p_idempotency_key::text,v_return.id,true);
    END IF;
    v_left := v_left - v_part;
    v_available := v_available - v_payment.remaining;
  END LOOP;
  IF v_left <> 0 THEN RAISE EXCEPTION 'No confirmed receipts for this return' USING ERRCODE = '23514'; END IF;

  INSERT INTO public.sale_refund_requests(organization_id,store_id,idempotency_key,sale_return_id,amount,reason,recorded_by)
  VALUES (p_organization_id,p_store_id,p_idempotency_key,p_sale_return_id,v_due,trim(p_reason),v_actor);
  RETURN jsonb_build_object('amount',v_due,'duplicate',false);
END;
$$;
REVOKE ALL ON FUNCTION public.refund_sale_return(uuid,uuid,uuid,uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.refund_sale_return(uuid,uuid,uuid,uuid,text) TO authenticated;

-- 9. E09B Customer payment & statement RPCs
CREATE OR REPLACE FUNCTION public.record_customer_payment(
  p_organization_id uuid, p_store_id uuid, p_customer_id uuid, p_amount numeric, p_notes text, p_idempotency_key uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_entry public.customer_ledger_entries;
  v_dup boolean;
BEGIN
  PERFORM public.require_workspace_access(p_organization_id,p_store_id,'crm');
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount = 'NaN'::numeric OR round(p_amount,2) <> p_amount
      OR p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'Positive currency amount and idempotency key required' USING ERRCODE = '22023';
  END IF;
  PERFORM 1 FROM public.customers
    WHERE organization_id = p_organization_id AND id = p_customer_id AND store_id = p_store_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Customer unavailable' USING ERRCODE = '42501'; END IF;
  SELECT EXISTS(SELECT 1 FROM public.customer_ledger_entries
    WHERE organization_id = p_organization_id AND store_id = p_store_id AND idempotency_key = p_idempotency_key)
    INTO v_dup;
  v_entry := public.post_customer_ledger_entry(p_organization_id,p_store_id,p_customer_id,'payment',
    -p_amount,p_idempotency_key,'customer_payment',NULL,coalesce(p_notes,'Customer payment'));
  RETURN jsonb_build_object('entry_id',v_entry.id,
    'balance',public.get_customer_balance(p_organization_id,p_customer_id),'duplicate',v_dup);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_invoice_snapshot(
  p_organization_id uuid,
  p_store_id uuid,
  p_sale_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  v_sale public.sales%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_sale FROM public.sales
  WHERE organization_id = p_organization_id AND store_id = p_store_id AND id = p_sale_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invoice not found' USING ERRCODE = '22023'; END IF;

  RETURN jsonb_build_object(
    'sale', to_jsonb(v_sale),
    'lines', COALESCE((
      SELECT jsonb_agg(to_jsonb(l) ORDER BY l.id)
      FROM public.sale_lines l WHERE l.sale_id = v_sale.id
    ), '[]'::jsonb),
    'payments', COALESCE((
      SELECT jsonb_agg(to_jsonb(p) ORDER BY p.created_at)
      FROM public.sale_payments p WHERE p.sale_id = v_sale.id
    ), '[]'::jsonb),
    'returns', COALESCE((
      SELECT jsonb_agg(to_jsonb(r) ORDER BY r.created_at)
      FROM public.sale_returns r WHERE r.sale_id = v_sale.id
    ), '[]'::jsonb),
    'refunds', COALESCE((
      SELECT jsonb_agg(to_jsonb(rf) ORDER BY rf.recorded_at)
      FROM public.sale_refunds rf WHERE rf.sale_id = v_sale.id
    ), '[]'::jsonb)
  );
END;
$$;

-- The existing E09 ledger remains the only balance source. Both reads run
-- under the caller's table policies, including the staff branch restriction.
CREATE OR REPLACE FUNCTION public.get_customer_balance(p_organization_id uuid, p_customer_id uuid)
RETURNS numeric LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_active_member(p_organization_id) OR NOT EXISTS (
    SELECT 1 FROM public.customers WHERE organization_id = p_organization_id AND id = p_customer_id
  ) THEN RAISE EXCEPTION 'Customer unavailable' USING ERRCODE = '42501'; END IF;
  RETURN (SELECT coalesce(sum(amount_signed),0)::numeric(14,2) FROM public.customer_ledger_entries
    WHERE organization_id = p_organization_id AND customer_id = p_customer_id
      AND public.has_store_access(organization_id,store_id));
END;
$$;

CREATE OR REPLACE FUNCTION public.get_customer_statement(p_organization_id uuid, p_customer_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'customer_id',p_customer_id,'balance_due',public.get_customer_balance(p_organization_id,p_customer_id),
    'entries',coalesce(jsonb_agg(to_jsonb(e) ORDER BY e.created_at,e.id),'[]'::jsonb))
  FROM public.customer_ledger_entries e
  WHERE e.organization_id = p_organization_id AND e.customer_id = p_customer_id
    AND public.has_store_access(e.organization_id,e.store_id)
$$;

REVOKE ALL ON FUNCTION public.post_sale(uuid,uuid,uuid,uuid,text,jsonb,jsonb,boolean,uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reconcile_sale_payment(uuid,uuid,uuid,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.post_sale_return(uuid,uuid,uuid,text,uuid,text,jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.record_sale_refund(uuid,uuid,uuid,uuid,numeric,text,text,text,uuid,text,uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.record_customer_payment(uuid,uuid,uuid,numeric,text,uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_invoice_snapshot(uuid,uuid,uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_customer_statement(uuid,uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.post_sale(uuid,uuid,uuid,uuid,text,jsonb,jsonb,boolean,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reconcile_sale_payment(uuid,uuid,uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.post_sale_return(uuid,uuid,uuid,text,uuid,text,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_sale_refund(uuid,uuid,uuid,uuid,numeric,text,text,text,uuid,text,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_customer_payment(uuid,uuid,uuid,numeric,text,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_invoice_snapshot(uuid,uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_customer_statement(uuid,uuid) TO authenticated;
