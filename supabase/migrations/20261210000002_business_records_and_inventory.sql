-- Expand the existing organization/store tenancy with server-owned business data.
-- This migration is additive. Browser demo data is deliberately not imported.

CREATE TABLE public.organization_business_settings (
  organization_id uuid PRIMARY KEY REFERENCES public.organizations(id) ON DELETE CASCADE,
  shop_name text NOT NULL DEFAULT '',
  legal_name text NOT NULL DEFAULT '',
  gstin text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  state_code text NOT NULL DEFAULT '',
  invoice_prefix text NOT NULL DEFAULT '',
  -- Null means checkout is not enabled until the owner chooses a price basis.
  price_tax_mode text CHECK (price_tax_mode IS NULL OR price_tax_mode IN ('inclusive', 'exclusive')),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  sku text,
  barcode text,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  brand text NOT NULL DEFAULT '',
  model text NOT NULL DEFAULT '',
  variant text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  unit text NOT NULL DEFAULT 'piece',
  hsn text NOT NULL DEFAULT '',
  is_taxable boolean NOT NULL DEFAULT true,
  gst_rate numeric(5,2) CHECK (gst_rate IS NULL OR (gst_rate >= 0 AND gst_rate <= 100)),
  tracks_imei boolean NOT NULL DEFAULT false,
  tracks_serial boolean NOT NULL DEFAULT false,
  default_selling_price numeric(14,2) NOT NULL CHECK (default_selling_price >= 0),
  default_purchase_price numeric(14,2) NOT NULL DEFAULT 0 CHECK (default_purchase_price >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  CHECK (NOT is_taxable OR gst_rate IS NOT NULL)
);
CREATE UNIQUE INDEX products_org_sku_unique ON public.products (organization_id, lower(trim(sku))) WHERE sku IS NOT NULL AND trim(sku) <> '';
CREATE UNIQUE INDEX products_org_barcode_unique ON public.products (organization_id, trim(barcode)) WHERE barcode IS NOT NULL AND trim(barcode) <> '';
CREATE INDEX products_org_active_name_idx ON public.products (organization_id, is_active, name);

CREATE TABLE public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  state_code text NOT NULL DEFAULT '',
  gstin text NOT NULL DEFAULT '',
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id)
);
CREATE INDEX customers_org_phone_idx ON public.customers (organization_id, phone);

CREATE TABLE public.suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  gstin text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id)
);

CREATE TABLE public.store_inventory (
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  product_id uuid NOT NULL,
  quantity_on_hand integer NOT NULL DEFAULT 0 CHECK (quantity_on_hand >= 0),
  reorder_level integer NOT NULL DEFAULT 0 CHECK (reorder_level >= 0),
  selling_price numeric(14,2) NOT NULL CHECK (selling_price >= 0),
  purchase_price numeric(14,2) NOT NULL DEFAULT 0 CHECK (purchase_price >= 0),
  is_available boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, store_id, product_id),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id, product_id) REFERENCES public.products(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX store_inventory_store_idx ON public.store_inventory (organization_id, store_id, is_available);

CREATE TABLE public.stock_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  supplier_id uuid,
  supplier_name text NOT NULL CHECK (char_length(trim(supplier_name)) > 0),
  invoice_number text NOT NULL CHECK (char_length(trim(invoice_number)) > 0),
  invoice_date date NOT NULL,
  intake_method text NOT NULL CHECK (intake_method IN ('manual', 'tally', 'scan')),
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  original_source_rows jsonb NOT NULL DEFAULT '[]'::jsonb,
  posted_by uuid NOT NULL REFERENCES auth.users(id),
  posted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, idempotency_key),
  UNIQUE (organization_id, store_id, id),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, supplier_id) REFERENCES public.suppliers(organization_id, id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX stock_receipts_supplier_invoice_unique
  ON public.stock_receipts (organization_id, store_id, lower(trim(supplier_name)), lower(trim(invoice_number)));
CREATE INDEX stock_receipts_store_date_idx ON public.stock_receipts (organization_id, store_id, posted_at DESC);

CREATE TABLE public.stock_receipt_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  receipt_id uuid NOT NULL,
  product_id uuid NOT NULL,
  product_name_snapshot text NOT NULL,
  variant_snapshot text NOT NULL DEFAULT '',
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_cost numeric(14,2) NOT NULL CHECK (unit_cost > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, id),
  FOREIGN KEY (organization_id, store_id, receipt_id) REFERENCES public.stock_receipts(organization_id, store_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, product_id) REFERENCES public.products(organization_id, id) ON DELETE RESTRICT
);

CREATE TABLE public.inventory_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  product_id uuid NOT NULL,
  receipt_line_id uuid,
  imei text,
  serial_number text,
  status text NOT NULL DEFAULT 'in_stock' CHECK (status IN ('in_stock', 'sold', 'returned', 'written_off')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, id),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, product_id) REFERENCES public.products(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, store_id, receipt_line_id) REFERENCES public.stock_receipt_lines(organization_id, store_id, id) ON DELETE RESTRICT,
  CHECK (imei IS NULL OR imei ~ '^[0-9]{15}$'),
  CHECK (imei IS NOT NULL OR serial_number IS NOT NULL)
);
CREATE UNIQUE INDEX inventory_units_org_imei_unique ON public.inventory_units(organization_id, imei) WHERE imei IS NOT NULL;
CREATE UNIQUE INDEX inventory_units_org_serial_unique ON public.inventory_units(organization_id, upper(trim(serial_number))) WHERE serial_number IS NOT NULL AND trim(serial_number) <> '';
CREATE INDEX inventory_units_branch_status_idx ON public.inventory_units(organization_id, store_id, status);

CREATE TABLE public.stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  product_id uuid NOT NULL,
  quantity_delta integer NOT NULL CHECK (quantity_delta <> 0),
  movement_type text NOT NULL CHECK (movement_type IN ('receipt', 'sale', 'adjustment', 'transfer_in', 'transfer_out', 'return', 'reversal')),
  source_type text NOT NULL,
  source_id uuid NOT NULL,
  reason text NOT NULL DEFAULT '',
  actor_id uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, product_id) REFERENCES public.products(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX stock_movements_branch_product_date_idx ON public.stock_movements(organization_id, store_id, product_id, created_at DESC);

CREATE TABLE public.sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  customer_id uuid,
  invoice_number text NOT NULL,
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  customer_name_snapshot text NOT NULL,
  customer_phone_snapshot text NOT NULL DEFAULT '',
  customer_address_snapshot text NOT NULL DEFAULT '',
  customer_state_code_snapshot text NOT NULL DEFAULT '',
  customer_gstin_snapshot text NOT NULL DEFAULT '',
  taxable_subtotal numeric(14,2) NOT NULL CHECK (taxable_subtotal >= 0),
  discount_total numeric(14,2) NOT NULL DEFAULT 0 CHECK (discount_total >= 0),
  tax_total numeric(14,2) NOT NULL CHECK (tax_total >= 0),
  total numeric(14,2) NOT NULL CHECK (total >= 0),
  tax_snapshot jsonb NOT NULL,
  payment_method text NOT NULL CHECK (payment_method IN ('cash', 'upi', 'card', 'bank_transfer', 'finance', 'other')),
  payment_status text NOT NULL DEFAULT 'recorded_unverified' CHECK (payment_status IN ('recorded_unverified', 'confirmed', 'partially_refunded', 'refunded')),
  posted_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, id),
  UNIQUE (organization_id, store_id, invoice_number),
  UNIQUE (organization_id, store_id, idempotency_key),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, customer_id) REFERENCES public.customers(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX sales_store_date_idx ON public.sales(organization_id, store_id, created_at DESC);

CREATE TABLE public.sale_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  sale_id uuid NOT NULL,
  product_id uuid NOT NULL,
  product_name_snapshot text NOT NULL,
  variant_snapshot text NOT NULL DEFAULT '',
  hsn_snapshot text NOT NULL DEFAULT '',
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price numeric(14,2) NOT NULL CHECK (unit_price >= 0),
  taxable_value numeric(14,2) NOT NULL CHECK (taxable_value >= 0),
  tax_amount numeric(14,2) NOT NULL CHECK (tax_amount >= 0),
  tax_rate numeric(5,2) NOT NULL CHECK (tax_rate >= 0 AND tax_rate <= 100),
  tax_category text NOT NULL CHECK (tax_category IN ('taxable', 'zero_rated', 'exempt', 'non_taxable')),
  FOREIGN KEY (organization_id, store_id, sale_id) REFERENCES public.sales(organization_id, store_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, product_id) REFERENCES public.products(organization_id, id) ON DELETE RESTRICT
);

CREATE TABLE public.sale_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  sale_id uuid NOT NULL,
  payment_method text NOT NULL CHECK (payment_method IN ('cash', 'upi', 'card', 'bank_transfer', 'finance', 'other')),
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  status text NOT NULL DEFAULT 'recorded_unverified' CHECK (status IN ('recorded_unverified', 'confirmed', 'refunded')),
  external_reference text,
  recorded_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id, store_id, sale_id) REFERENCES public.sales(organization_id, store_id, id) ON DELETE RESTRICT
);

-- Database-owned operational writes are performed through SECURITY DEFINER RPCs.
ALTER TABLE public.organization_business_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_receipt_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "members_read_business_settings" ON public.organization_business_settings
  FOR SELECT TO authenticated USING (public.is_active_member(organization_id));
CREATE POLICY "owners_manage_business_settings" ON public.organization_business_settings
  FOR ALL TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner','admin']))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin']));

CREATE POLICY "members_read_products" ON public.products
  FOR SELECT TO authenticated USING (public.is_active_member(organization_id));
CREATE POLICY "admins_manage_products" ON public.products
  FOR INSERT TO authenticated WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin']));
CREATE POLICY "admins_update_products" ON public.products
  FOR UPDATE TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner','admin']))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin']));
CREATE POLICY "owners_delete_products" ON public.products
  FOR DELETE TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner']));

CREATE POLICY "members_read_customers" ON public.customers
  FOR SELECT TO authenticated USING (public.is_active_member(organization_id));
CREATE POLICY "store_users_create_customers" ON public.customers
  FOR INSERT TO authenticated WITH CHECK (public.is_active_member(organization_id));
CREATE POLICY "store_users_update_customers" ON public.customers
  FOR UPDATE TO authenticated USING (public.is_active_member(organization_id))
  WITH CHECK (public.is_active_member(organization_id));
CREATE POLICY "admins_delete_customers" ON public.customers
  FOR DELETE TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner','admin']));

CREATE POLICY "members_read_suppliers" ON public.suppliers
  FOR SELECT TO authenticated USING (public.is_active_member(organization_id));
CREATE POLICY "admins_manage_suppliers" ON public.suppliers
  FOR ALL TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner','admin']))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin']));

CREATE POLICY "assigned_users_read_store_inventory" ON public.store_inventory
  FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));
CREATE POLICY "admins_manage_store_inventory" ON public.store_inventory
  FOR ALL TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner','admin']))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin']));
CREATE POLICY "assigned_users_read_stock_receipts" ON public.stock_receipts
  FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));
CREATE POLICY "assigned_users_read_receipt_lines" ON public.stock_receipt_lines
  FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));
CREATE POLICY "assigned_users_read_inventory_units" ON public.inventory_units
  FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));
CREATE POLICY "assigned_users_read_stock_movements" ON public.stock_movements
  FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));
CREATE POLICY "assigned_users_read_sales" ON public.sales
  FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));
CREATE POLICY "assigned_users_read_sale_lines" ON public.sale_lines
  FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));
CREATE POLICY "assigned_users_read_sale_payments" ON public.sale_payments
  FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));

REVOKE ALL ON TABLE
  public.organization_business_settings, public.products, public.customers, public.suppliers,
  public.store_inventory, public.stock_receipts, public.stock_receipt_lines, public.inventory_units,
  public.stock_movements, public.sales, public.sale_lines, public.sale_payments
FROM anon, authenticated;
GRANT SELECT ON TABLE
  public.organization_business_settings, public.products, public.customers, public.suppliers,
  public.store_inventory, public.stock_receipts, public.stock_receipt_lines, public.inventory_units,
  public.stock_movements, public.sales, public.sale_lines, public.sale_payments
TO authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.products, public.customers, public.suppliers, public.store_inventory TO authenticated;
GRANT UPDATE ON TABLE public.organization_business_settings TO authenticated;

-- Seed one settings row per existing tenant without changing any organization IDs.
INSERT INTO public.organization_business_settings (organization_id, shop_name)
SELECT id, name FROM public.organizations
ON CONFLICT (organization_id) DO NOTHING;

CREATE TRIGGER update_business_settings_updated_at BEFORE UPDATE ON public.organization_business_settings
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER update_customers_updated_at BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER update_suppliers_updated_at BEFORE UPDATE ON public.suppliers
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Keep stock movement history append-only, including for trusted application roles.
CREATE OR REPLACE FUNCTION public.prevent_stock_movement_mutation()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'Stock movements are immutable; create a reversal or adjustment instead' USING ERRCODE = '23514';
END;
$$;
CREATE TRIGGER stock_movements_are_immutable BEFORE UPDATE OR DELETE ON public.stock_movements
  FOR EACH ROW EXECUTE FUNCTION public.prevent_stock_movement_mutation();
REVOKE ALL ON FUNCTION public.prevent_stock_movement_mutation() FROM PUBLIC, anon, authenticated;

-- Owner/admin-only product creation. RLS independently protects subsequent reads/updates.
CREATE OR REPLACE FUNCTION public.create_product(
  p_organization_id uuid,
  p_name text,
  p_sku text,
  p_barcode text,
  p_brand text,
  p_model text,
  p_variant text,
  p_description text,
  p_unit text,
  p_hsn text,
  p_is_taxable boolean,
  p_gst_rate numeric,
  p_tracks_imei boolean,
  p_tracks_serial boolean,
  p_selling_price numeric,
  p_purchase_price numeric
)
RETURNS public.products
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_product public.products;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000'; END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner','admin']) THEN
    RAISE EXCEPTION 'Only active organization owners or admins can create products' USING ERRCODE = '42501';
  END IF;
  IF p_name IS NULL OR char_length(trim(p_name)) = 0 THEN RAISE EXCEPTION 'Product name is required' USING ERRCODE = '22023'; END IF;
  IF p_is_taxable AND p_gst_rate IS NULL THEN RAISE EXCEPTION 'Taxable products require an explicitly configured GST rate' USING ERRCODE = '22023'; END IF;
  INSERT INTO public.products (
    organization_id, name, sku, barcode, brand, model, variant, description, unit, hsn,
    is_taxable, gst_rate, tracks_imei, tracks_serial, default_selling_price, default_purchase_price, created_by
  ) VALUES (
    p_organization_id, trim(p_name), nullif(trim(p_sku), ''), nullif(trim(p_barcode), ''),
    coalesce(trim(p_brand), ''), coalesce(trim(p_model), ''), coalesce(trim(p_variant), ''),
    coalesce(trim(p_description), ''), coalesce(nullif(trim(p_unit), ''), 'piece'), coalesce(trim(p_hsn), ''),
    p_is_taxable, p_gst_rate, coalesce(p_tracks_imei, false), coalesce(p_tracks_serial, false),
    p_selling_price, coalesce(p_purchase_price, 0), auth.uid()
  ) RETURNING * INTO v_product;
  RETURN v_product;
END;
$$;
REVOKE ALL ON FUNCTION public.create_product(uuid,text,text,text,text,text,text,text,text,text,boolean,numeric,boolean,boolean,numeric,numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_product(uuid,text,text,text,text,text,text,text,text,text,boolean,numeric,boolean,boolean,numeric,numeric) TO authenticated;
