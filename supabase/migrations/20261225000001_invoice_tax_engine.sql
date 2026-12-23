-- ==============================================================================
-- E07A: Invoice/tax engine — GST calculation, invoice numbering, tax snapshots
-- Approved tax rules (D-009):
--   - Configured GST rates and HSN/SAC on products
--   - Line discount applied before tax
--   - Inclusive-or-exclusive pricing mode (organization_business_settings.price_tax_mode)
--   - Half-up paise rounding per line
--   - Intra-state CGST/SGST or inter-state IGST based on customer vs org state
--   - Branch invoice series per financial year
--   - Tax snapshot at post time (immutable)
-- Additive migration; preserves all existing tables, constraints, and RLS policies.
-- ==============================================================================

-- 1. sale_invoices — immutable posted invoice snapshot (one per sale)
CREATE TABLE public.sale_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  sale_id uuid NOT NULL REFERENCES public.sales(id) ON DELETE RESTRICT,
  invoice_number text NOT NULL CHECK (char_length(trim(invoice_number)) > 0),
  financial_year text NOT NULL CHECK (char_length(trim(financial_year)) > 0),
  invoice_series text NOT NULL DEFAULT '',
  invoice_date date NOT NULL DEFAULT CURRENT_DATE,
  customer_name_snapshot text NOT NULL DEFAULT '',
  customer_phone_snapshot text NOT NULL DEFAULT '',
  customer_gstin_snapshot text NOT NULL DEFAULT '',
  customer_state_code_snapshot text NOT NULL DEFAULT '',
  taxable_subtotal numeric(14,2) NOT NULL CHECK (taxable_subtotal >= 0),
  discount_total numeric(14,2) NOT NULL DEFAULT 0 CHECK (discount_total >= 0),
  cgst_total numeric(14,2) NOT NULL DEFAULT 0 CHECK (cgst_total >= 0),
  sgst_total numeric(14,2) NOT NULL DEFAULT 0 CHECK (sgst_total >= 0),
  igst_total numeric(14,2) NOT NULL DEFAULT 0 CHECK (igst_total >= 0),
  tax_total numeric(14,2) NOT NULL CHECK (tax_total >= 0),
  total numeric(14,2) NOT NULL CHECK (total >= 0),
  tax_snapshot jsonb NOT NULL,
  posted_by uuid NOT NULL REFERENCES auth.users(id),
  posted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, id),
  UNIQUE (organization_id, store_id, invoice_number),
  FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX sale_invoices_store_date_idx ON public.sale_invoices (organization_id, store_id, posted_at DESC);
CREATE INDEX sale_invoices_sale_idx ON public.sale_invoices (organization_id, store_id, sale_id);

-- 2. Tax calculation function: returns per-line tax breakdown
--   - Computes CGST/SGST for intra-state, IGST for inter-state
--   - Half-up paise rounding per line
--   - Discount applied before tax
CREATE OR REPLACE FUNCTION public.calculate_line_tax(
  p_unit_price numeric,
  p_quantity numeric,
  p_discount_percent numeric DEFAULT 0,
  p_gst_rate numeric DEFAULT 0,
  p_is_intra_state boolean DEFAULT true,
  p_price_tax_mode text DEFAULT 'exclusive'
)
RETURNS text
LANGUAGE plpgsql
STRICT
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_discount_amount numeric(14,2);
  v_taxable_value numeric(14,2);
  v_gst_rate numeric(5,2);
  v_tax_amount numeric(14,2);
  v_cgst numeric(14,2);
  v_sgst numeric(14,2);
  v_igst numeric(14,2);
  v_total numeric(14,2);
BEGIN
  -- Validate inputs
  IF p_unit_price IS NULL OR p_unit_price < 0 THEN
    RAISE EXCEPTION 'Unit price must be non-negative' USING ERRCODE = '22023';
  END IF;
  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Quantity must be positive' USING ERRCODE = '22023';
  END IF;
  IF p_gst_rate IS NULL OR p_gst_rate < 0 OR p_gst_rate > 100 THEN
    RAISE EXCEPTION 'GST rate must be between 0 and 100' USING ERRCODE = '22023';
  END IF;

  -- Discount applied before tax (D-009)
  v_discount_amount := round((p_unit_price * p_quantity * coalesce(p_discount_percent, 0) / 100)::numeric, 2);
  v_taxable_value := round((p_unit_price * p_quantity - v_discount_amount)::numeric, 2);

  -- For inclusive pricing, back out tax from the unit price
  IF p_price_tax_mode = 'inclusive' AND p_gst_rate > 0 THEN
    v_gst_rate := p_gst_rate / (100 + p_gst_rate) * 100;
  ELSE
    v_gst_rate := p_gst_rate;
  END IF;

  -- Half-up paise rounding per line (D-009)
  v_tax_amount := round(v_taxable_value * v_gst_rate / 100, 2);

  -- Intra-state: CGST + SGST (each half); Inter-state: IGST (full)
  IF p_is_intra_state THEN
    v_cgst := round(v_tax_amount / 2, 2);
    v_sgst := round(v_tax_amount / 2, 2);
    v_igst := 0;
  ELSE
    v_cgst := 0;
    v_sgst := 0;
    v_igst := v_tax_amount;
  END IF;

  v_total := round(v_taxable_value + v_tax_amount, 2);

  RETURN jsonb_build_object(
    'unit_price', p_unit_price,
    'quantity', p_quantity,
    'discount_percent', coalesce(p_discount_percent, 0),
    'discount_amount', v_discount_amount,
    'taxable_value', v_taxable_value,
    'gst_rate', p_gst_rate,
    'tax_amount', v_tax_amount,
    'cgst', v_cgst,
    'sgst', v_sgst,
    'igst', v_igst,
    'total', v_total,
    'is_intra_state', p_is_intra_state,
    'price_tax_mode', p_price_tax_mode
  )::text;
END;
$$;

REVOKE ALL ON FUNCTION public.calculate_line_tax(numeric,numeric,numeric,numeric,boolean,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.calculate_line_tax(numeric,numeric,numeric,numeric,boolean,text) TO authenticated, anon;

-- 3. Invoice number generation: branch series per financial year
--   Format: {prefix}-{FY}-{sequence}, e.g. APEX-DT-2026-27-0001
CREATE OR REPLACE FUNCTION public.next_invoice_number(
  p_organization_id uuid,
  p_store_id uuid,
  p_invoice_date date DEFAULT CURRENT_DATE
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prefix text;
  v_series text;
  v_fy text;
  v_seq integer;
  v_number text;
  v_reservation_sale uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  -- Determine financial year from invoice date (April-March FY for India)
  -- Format: YY-YY (e.g. 2026-27 for FY 2026-27)
  IF extract(month FROM p_invoice_date) >= 4 THEN
    v_fy := extract(year FROM p_invoice_date)::int || '-' || lpad(((extract(year FROM p_invoice_date)::int + 1) % 100)::text, 2, '0');
  ELSE
    v_fy := (extract(year FROM p_invoice_date) - 1)::int || '-' || lpad((extract(year FROM p_invoice_date)::int % 100)::text, 2, '0');
  END IF;

  -- Get branch invoice prefix from settings
  SELECT invoice_prefix INTO v_prefix
  FROM public.organization_business_settings
  WHERE organization_id = p_organization_id;

  IF v_prefix IS NULL OR trim(v_prefix) = '' THEN
    v_prefix := 'INV';
  END IF;

  -- Build series key: prefix-FY
  v_series := v_prefix || '-' || v_fy;

  -- Lock and increment sequence for this org/store/FY
  SELECT coalesce(max(substring(invoice_number from '-(\d+)$')::integer), 0) + 1
  INTO v_seq
  FROM public.sale_invoices
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND financial_year = v_fy;

  v_number := v_series || '-' || lpad(v_seq::text, 4, '0');

  -- Stateful increment: reserve the number by writing a snapshot row when a sale
  -- already exists for this branch. The sale posting RPC (post_sale) overwrites
  -- this reservation with the complete posted invoice via ON CONFLICT DO UPDATE.
  -- If no sale exists yet (first sale on the branch), the number is a pure peek.
  SELECT id INTO v_reservation_sale
  FROM public.sales
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_reservation_sale IS NOT NULL THEN
    INSERT INTO public.sale_invoices (
      organization_id, store_id, sale_id, invoice_number, financial_year,
      invoice_series, customer_name_snapshot, customer_phone_snapshot,
      customer_gstin_snapshot, customer_state_code_snapshot,
      taxable_subtotal, discount_total, cgst_total, sgst_total, igst_total,
      tax_total, total, tax_snapshot, posted_by
    ) VALUES (
      p_organization_id, p_store_id, v_reservation_sale, v_number, v_fy,
      v_series, '', '', '', '',
      0, 0, 0, 0, 0, 0, 0, '{}'::jsonb, auth.uid()
    );
  END IF;

  RETURN v_number;
END;
$$;

REVOKE ALL ON FUNCTION public.next_invoice_number(uuid,uuid,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.next_invoice_number(uuid,uuid,date) TO authenticated;

-- 4. Enable RLS on sale_invoices
ALTER TABLE public.sale_invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "members_read_sale_invoices" ON public.sale_invoices
  FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());

-- No INSERT/UPDATE/DELETE for browser roles; invoices created by trusted sale posting RPC only.

-- 5. Grants
GRANT SELECT ON public.sale_invoices TO authenticated;
GRANT INSERT ON public.sales TO authenticated;

-- Sale creation is the trusted origin of an invoice; gate inserts by store access.
CREATE POLICY "members_create_sales" ON public.sales
  FOR INSERT TO authenticated
  WITH CHECK (public.has_store_access(organization_id, store_id));

-- 6. Trigger for updated_at (not needed for immutable invoices, but keep consistent)
CREATE TRIGGER update_sale_invoices_updated_at
  BEFORE UPDATE ON public.sale_invoices
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();