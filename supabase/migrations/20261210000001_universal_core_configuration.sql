-- PRD Phase 2: universal industry/module registry and organization configuration.
-- Existing organizations keep their identifiers and receive a mobile_shop default
-- because the current onboarding flow is mobile-retail-specific.

CREATE TABLE public.ubos_industries (
  industry_id text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  lifecycle text NOT NULL CHECK (lifecycle IN ('available', 'planned')),
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE public.ubos_modules (
  module_id text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  lifecycle text NOT NULL CHECK (lifecycle IN ('available', 'demo', 'planned')),
  navigation_key text,
  navigation_group text CHECK (navigation_group IS NULL OR navigation_group IN ('primary', 'general')),
  required_roles text[] NOT NULL DEFAULT '{}',
  capabilities text[] NOT NULL DEFAULT '{}',
  configuration_needs text[] NOT NULL DEFAULT '{}',
  is_core boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  CHECK ((navigation_key IS NULL) = (navigation_group IS NULL)),
  CHECK (required_roles <@ ARRAY['owner', 'admin', 'staff', 'technician']::text[])
);

CREATE UNIQUE INDEX ubos_modules_navigation_key_unique
  ON public.ubos_modules (navigation_key)
  WHERE navigation_key IS NOT NULL;

CREATE TABLE public.ubos_industry_modules (
  industry_id text NOT NULL REFERENCES public.ubos_industries(industry_id) ON DELETE CASCADE,
  module_id text NOT NULL REFERENCES public.ubos_modules(module_id) ON DELETE CASCADE,
  enabled_by_default boolean NOT NULL DEFAULT false,
  is_required boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  PRIMARY KEY (industry_id, module_id)
);

CREATE TABLE public.ubos_module_dependencies (
  module_id text NOT NULL REFERENCES public.ubos_modules(module_id) ON DELETE CASCADE,
  dependency_module_id text NOT NULL REFERENCES public.ubos_modules(module_id) ON DELETE CASCADE,
  PRIMARY KEY (module_id, dependency_module_id),
  CHECK (module_id <> dependency_module_id)
);

CREATE TABLE public.ubos_dashboard_widgets (
  widget_id text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  module_id text NOT NULL REFERENCES public.ubos_modules(module_id) ON DELETE CASCADE,
  lifecycle text NOT NULL CHECK (lifecycle IN ('available', 'demo', 'planned')),
  enabled_by_default boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE public.organization_configurations (
  organization_id uuid PRIMARY KEY REFERENCES public.organizations(id) ON DELETE CASCADE,
  industry_id text NOT NULL REFERENCES public.ubos_industries(industry_id),
  schema_version integer NOT NULL DEFAULT 1 CHECK (schema_version > 0),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.organization_enabled_modules (
  organization_id uuid NOT NULL REFERENCES public.organization_configurations(organization_id) ON DELETE CASCADE,
  module_id text NOT NULL REFERENCES public.ubos_modules(module_id),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, module_id)
);

CREATE TABLE public.organization_dashboard_widgets (
  organization_id uuid NOT NULL REFERENCES public.organization_configurations(organization_id) ON DELETE CASCADE,
  widget_id text NOT NULL REFERENCES public.ubos_dashboard_widgets(widget_id),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, widget_id)
);

CREATE INDEX idx_organization_enabled_modules_module
  ON public.organization_enabled_modules(module_id, organization_id);
CREATE INDEX idx_organization_dashboard_widgets_widget
  ON public.organization_dashboard_widgets(widget_id, organization_id);

INSERT INTO public.ubos_industries (industry_id, name, description, lifecycle, sort_order) VALUES
  ('grocery', 'Grocery / Kirana', 'Retail catalog, loose units, batches, and expiry workflows.', 'planned', 10),
  ('grain', 'Grain / Multigrain', 'Weight-based retail and wholesale grain workflows.', 'planned', 20),
  ('mobile_shop', 'Mobile shop', 'Mobile devices, accessories, serials, and service workflows.', 'available', 30),
  ('salon', 'Salon / Spa', 'Appointments, services, staff, and packages.', 'planned', 40),
  ('clinic', 'Doctor / Clinic', 'Patient, appointment, queue, and consultation workflows.', 'planned', 50),
  ('restaurant', 'Restaurant / Cafe', 'Menus, tables, kitchen tickets, and order tracking.', 'planned', 60),
  ('clothing', 'Clothing / Garment store', 'Size and colour variants, barcodes, and exchanges.', 'planned', 70),
  ('pharmacy', 'Pharmacy', 'Medicine catalog, batches, expiry, and regulated sale workflows.', 'planned', 80),
  ('gym', 'Gym / Fitness centre', 'Memberships, renewals, attendance, and trainers.', 'planned', 90),
  ('electronics', 'Electronics shop', 'Products, serials, warranties, and service requests.', 'planned', 100),
  ('repair_service', 'Repair / Service centre', 'Job cards, approvals, technicians, and spare parts.', 'planned', 110),
  ('general_retail', 'General retail', 'Configurable products, billing, stock, customers, and reports.', 'planned', 120);

INSERT INTO public.ubos_modules
  (module_id, name, description, lifecycle, navigation_key, navigation_group, required_roles, is_core, sort_order)
VALUES
  ('core.dashboard', 'Dashboard', 'Workspace overview.', 'available', 'dashboard', 'primary', '{}', true, 0),
  ('core.workspace_settings', 'Settings', 'Profile and workspace settings.', 'available', 'settings', 'general', '{}', true, 900),
  ('core.workspace_configuration', 'Industry & modules', 'Configure the workspace industry, enabled modules, and dashboard.', 'available', null, null, ARRAY['owner', 'admin'], true, 910),
  ('core.help', 'Help', 'Workspace guidance.', 'available', 'help', 'general', '{}', true, 920),
  ('mobile_shop.inventory_demo', 'Inventory', 'Browser-local mobile-shop demonstration screen.', 'demo', 'inventory', 'primary', '{}', false, 10),
  ('mobile_shop.stock_receiving_demo', 'Stock In', 'Browser-local receiving demonstration screen.', 'demo', 'stock_in', 'primary', '{}', false, 20),
  ('mobile_shop.stock_out_demo', 'Stock Out', 'Browser-local stock-out demonstration screen.', 'demo', 'stock_out', 'primary', '{}', false, 30),
  ('mobile_shop.billing_demo', 'Billing', 'Browser-local billing demonstration screen; payment is not processed.', 'demo', 'billing', 'primary', '{}', false, 40),
  ('mobile_shop.invoices_demo', 'Invoices', 'Browser-local invoice demonstration screen.', 'demo', 'invoices', 'primary', '{}', false, 50),
  ('mobile_shop.customers_demo', 'Customers', 'Browser-local customer demonstration screen.', 'demo', 'customers', 'primary', '{}', false, 60),
  ('mobile_shop.reports_demo', 'Reports', 'Browser-local report demonstration screen.', 'demo', 'reports', 'primary', '{}', false, 70),
  ('mobile_shop.finance_partners_demo', 'Finance Partners', 'Browser-local finance partner demonstration screen.', 'demo', 'finance_partners', 'primary', '{}', false, 80),
  ('core.catalog', 'Catalog', 'Shared product and service catalog.', 'planned', null, null, '{}', true, 1000),
  ('core.inventory', 'Inventory engine', 'Auditable branch stock and movements.', 'planned', null, null, '{}', true, 1010),
  ('core.billing', 'Billing engine', 'Transactional sales and invoices.', 'planned', null, null, '{}', true, 1020),
  ('core.customers', 'Customers', 'Tenant-scoped customer records and ledgers.', 'planned', null, null, '{}', true, 1030),
  ('core.suppliers', 'Suppliers', 'Tenant-scoped supplier records and ledgers.', 'planned', null, null, '{}', true, 1040),
  ('core.purchasing', 'Purchasing', 'Purchase orders, receipts, and supplier payments.', 'planned', null, null, '{}', true, 1050),
  ('core.payments', 'Payments', 'Payment records and reconciliation.', 'planned', null, null, '{}', true, 1060),
  ('core.expenses', 'Expenses', 'Business expense tracking.', 'planned', null, null, '{}', true, 1070),
  ('core.reports', 'Operational reports', 'Reports reconciled to shared source records.', 'planned', null, null, '{}', true, 1080),
  ('industry.imei_tracking', 'IMEI and serial tracking', 'Unique device and serial tracking.', 'planned', null, null, '{}', false, 1100),
  ('industry.warranty', 'Warranty', 'Device warranty history.', 'planned', null, null, '{}', false, 1110),
  ('industry.appointments', 'Appointments', 'Appointments and availability.', 'planned', null, null, '{}', false, 1120),
  ('industry.service_catalog', 'Services', 'Industry-specific service catalog.', 'planned', null, null, '{}', false, 1130),
  ('industry.commissions', 'Commissions', 'Service and staff commissions.', 'planned', null, null, '{}', false, 1140),
  ('industry.clinical_records', 'Clinical records', 'Protected clinical records and visits.', 'planned', null, null, '{}', false, 1150),
  ('industry.restaurant_orders', 'Restaurant orders', 'Table, takeaway, and delivery orders.', 'planned', null, null, '{}', false, 1160),
  ('industry.kitchen_display', 'Kitchen display', 'Kitchen tickets and order status.', 'planned', null, null, '{}', false, 1170),
  ('industry.variants', 'Variants', 'Industry-specific size, colour, and product variants.', 'planned', null, null, '{}', false, 1180),
  ('industry.batches_expiry', 'Batches and expiry', 'Lot, batch, and expiry tracking.', 'planned', null, null, '{}', false, 1190),
  ('industry.weight_units', 'Weight units', 'Weight-based quantities and pricing.', 'planned', null, null, '{}', false, 1200),
  ('industry.memberships', 'Memberships', 'Member plans and renewals.', 'planned', null, null, '{}', false, 1210),
  ('industry.attendance', 'Attendance', 'Gym attendance and trainer assignments.', 'planned', null, null, '{}', false, 1220),
  ('industry.repair_jobs', 'Repair jobs', 'Repair lifecycle and job cards.', 'planned', null, null, '{}', false, 1230),
  ('industry.transfers', 'Branch transfers', 'Auditable inter-branch stock transfers.', 'planned', null, null, '{}', false, 1240),
  ('industry.barcode', 'Barcode support', 'Barcode scanning and label workflows.', 'planned', null, null, '{}', false, 1250);

-- Capabilities and configuration needs are descriptive module contracts. They do
-- not grant permissions, entitlements, or access to data by themselves.
UPDATE public.ubos_modules
SET capabilities = CASE module_id
      WHEN 'core.dashboard' THEN ARRAY['dashboard.view']
      WHEN 'core.workspace_settings' THEN ARRAY['workspace.settings.view']
      WHEN 'core.workspace_configuration' THEN ARRAY['workspace.configuration.manage']
      WHEN 'core.help' THEN ARRAY['workspace.help.view']
      WHEN 'mobile_shop.inventory_demo' THEN ARRAY['mobile_shop.inventory.demo']
      WHEN 'mobile_shop.stock_receiving_demo' THEN ARRAY['mobile_shop.receiving.demo']
      WHEN 'mobile_shop.stock_out_demo' THEN ARRAY['mobile_shop.stock_out.demo']
      WHEN 'mobile_shop.billing_demo' THEN ARRAY['mobile_shop.billing.demo']
      WHEN 'mobile_shop.invoices_demo' THEN ARRAY['mobile_shop.invoices.demo']
      WHEN 'mobile_shop.customers_demo' THEN ARRAY['mobile_shop.customers.demo']
      WHEN 'mobile_shop.reports_demo' THEN ARRAY['mobile_shop.reports.demo']
      WHEN 'mobile_shop.finance_partners_demo' THEN ARRAY['mobile_shop.finance_partners.demo']
      ELSE ARRAY[]::text[]
    END,
    configuration_needs = CASE module_id
      WHEN 'core.dashboard' THEN ARRAY['organization.profile', 'branch.context']
      WHEN 'core.workspace_configuration' THEN ARRAY['organization.industry', 'module.selection']
      WHEN 'mobile_shop.inventory_demo' THEN ARRAY['branch.context']
      WHEN 'mobile_shop.stock_receiving_demo' THEN ARRAY['branch.context', 'supplier.profile']
      WHEN 'mobile_shop.stock_out_demo' THEN ARRAY['branch.context']
      WHEN 'mobile_shop.billing_demo' THEN ARRAY['branch.context', 'business.tax_profile']
      WHEN 'mobile_shop.invoices_demo' THEN ARRAY['business.tax_profile']
      WHEN 'mobile_shop.customers_demo' THEN ARRAY['organization.profile']
      WHEN 'mobile_shop.reports_demo' THEN ARRAY['branch.context']
      ELSE ARRAY[]::text[]
    END;

-- Core modules are associated with every registered industry. Only mobile_shop is
-- selectable until its industry workflows are implemented in later PRD phases.
INSERT INTO public.ubos_industry_modules (industry_id, module_id, enabled_by_default, is_required, sort_order)
SELECT i.industry_id, m.module_id,
       m.module_id IN ('core.dashboard', 'core.workspace_settings', 'core.workspace_configuration', 'core.help')
         OR (i.industry_id = 'mobile_shop' AND m.lifecycle = 'demo'),
       m.module_id IN ('core.dashboard', 'core.workspace_settings', 'core.workspace_configuration'),
       m.sort_order
FROM public.ubos_industries i
CROSS JOIN public.ubos_modules m
WHERE m.module_id IN (
  'core.dashboard', 'core.workspace_settings', 'core.workspace_configuration', 'core.help'
)
   OR (i.industry_id = 'mobile_shop' AND m.module_id LIKE 'mobile_shop.%');

INSERT INTO public.ubos_industry_modules (industry_id, module_id, enabled_by_default, is_required, sort_order)
SELECT profiles.industry_id, unnest(profiles.module_ids), false, false, 2000
FROM (VALUES
  ('grocery', ARRAY['core.catalog','core.inventory','core.billing','core.customers','core.suppliers','core.purchasing','core.reports','industry.batches_expiry','industry.weight_units','industry.barcode']::text[]),
  ('grain', ARRAY['core.catalog','core.inventory','core.billing','core.customers','core.suppliers','core.purchasing','core.reports','industry.batches_expiry','industry.weight_units']::text[]),
  ('salon', ARRAY['core.catalog','core.billing','core.customers','industry.appointments','industry.service_catalog','industry.commissions']::text[]),
  ('clinic', ARRAY['core.billing','core.customers','industry.appointments','industry.clinical_records']::text[]),
  ('restaurant', ARRAY['core.catalog','core.inventory','core.billing','core.customers','industry.restaurant_orders','industry.kitchen_display']::text[]),
  ('clothing', ARRAY['core.catalog','core.inventory','core.billing','core.customers','core.purchasing','core.reports','industry.variants','industry.barcode']::text[]),
  ('pharmacy', ARRAY['core.catalog','core.inventory','core.billing','core.customers','core.suppliers','core.purchasing','core.reports','industry.batches_expiry']::text[]),
  ('gym', ARRAY['core.customers','core.payments','core.reports','industry.memberships','industry.attendance']::text[]),
  ('electronics', ARRAY['core.catalog','core.inventory','core.billing','core.customers','core.suppliers','core.purchasing','core.reports','industry.imei_tracking','industry.warranty']::text[]),
  ('repair_service', ARRAY['core.catalog','core.inventory','core.billing','core.customers','core.suppliers','core.purchasing','core.reports','industry.repair_jobs']::text[]),
  ('general_retail', ARRAY['core.catalog','core.inventory','core.billing','core.customers','core.suppliers','core.purchasing','core.reports']::text[])
) AS profiles(industry_id, module_ids);

INSERT INTO public.ubos_industry_modules (industry_id, module_id, enabled_by_default, is_required, sort_order)
SELECT 'mobile_shop', unnest(ARRAY[
  'core.catalog','core.inventory','core.billing','core.customers','core.suppliers','core.purchasing','core.reports',
  'industry.imei_tracking','industry.warranty','industry.repair_jobs','industry.transfers','industry.barcode'
]::text[]), false, false, 2000;

INSERT INTO public.ubos_module_dependencies (module_id, dependency_module_id) VALUES
  ('core.inventory', 'core.catalog'),
  ('core.purchasing', 'core.catalog'),
  ('core.purchasing', 'core.inventory'),
  ('industry.imei_tracking', 'core.inventory'),
  ('industry.warranty', 'industry.imei_tracking'),
  ('industry.appointments', 'core.customers'),
  ('industry.service_catalog', 'core.catalog'),
  ('industry.commissions', 'industry.service_catalog'),
  ('industry.kitchen_display', 'industry.restaurant_orders'),
  ('industry.batches_expiry', 'core.inventory'),
  ('industry.weight_units', 'core.catalog'),
  ('industry.memberships', 'core.customers'),
  ('industry.attendance', 'industry.memberships'),
  ('industry.repair_jobs', 'core.customers'),
  ('industry.transfers', 'core.inventory'),
  ('mobile_shop.stock_receiving_demo', 'mobile_shop.inventory_demo'),
  ('mobile_shop.stock_out_demo', 'mobile_shop.inventory_demo'),
  ('mobile_shop.billing_demo', 'mobile_shop.inventory_demo'),
  ('mobile_shop.billing_demo', 'mobile_shop.customers_demo'),
  ('mobile_shop.invoices_demo', 'mobile_shop.billing_demo'),
  ('mobile_shop.reports_demo', 'mobile_shop.billing_demo'),
  ('mobile_shop.reports_demo', 'mobile_shop.inventory_demo'),
  ('mobile_shop.finance_partners_demo', 'mobile_shop.billing_demo');

INSERT INTO public.ubos_dashboard_widgets
  (widget_id, name, description, module_id, lifecycle, enabled_by_default, sort_order)
VALUES
  ('core.organization_summary', 'Business locations', 'Authorized organization branches.', 'core.dashboard', 'available', true, 0),
  ('mobile_shop.sales_summary', 'Sales summary', 'Browser-local demo sales totals.', 'mobile_shop.billing_demo', 'demo', true, 10),
  ('mobile_shop.inventory_summary', 'Inventory summary', 'Browser-local demo stock totals.', 'mobile_shop.inventory_demo', 'demo', true, 20),
  ('mobile_shop.low_stock', 'Low stock', 'Browser-local demo low-stock list.', 'mobile_shop.inventory_demo', 'demo', true, 30),
  ('mobile_shop.recent_invoices', 'Recent invoices', 'Browser-local demo invoice list.', 'mobile_shop.invoices_demo', 'demo', true, 40);

CREATE OR REPLACE FUNCTION public.initialize_organization_configuration()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.organization_configurations (organization_id, industry_id, updated_by)
  VALUES (NEW.id, 'mobile_shop', NEW.created_by);

  INSERT INTO public.organization_enabled_modules (organization_id, module_id, sort_order)
  SELECT NEW.id, im.module_id, im.sort_order
  FROM public.ubos_industry_modules im
  WHERE im.industry_id = 'mobile_shop' AND im.enabled_by_default;

  INSERT INTO public.organization_dashboard_widgets (organization_id, widget_id, sort_order)
  SELECT NEW.id, w.widget_id, w.sort_order
  FROM public.ubos_dashboard_widgets w
  JOIN public.organization_enabled_modules em
    ON em.organization_id = NEW.id AND em.module_id = w.module_id
  WHERE w.enabled_by_default AND w.lifecycle <> 'planned';

  RETURN NEW;
END;
$$;

CREATE TRIGGER organizations_initialize_configuration
  AFTER INSERT ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.initialize_organization_configuration();

-- Existing organizations retain their identities/data and receive the mobile-shop
-- configuration that matches the repository's current onboarding experience.
INSERT INTO public.organization_configurations (organization_id, industry_id, updated_by)
SELECT id, 'mobile_shop', created_by FROM public.organizations
ON CONFLICT (organization_id) DO NOTHING;

INSERT INTO public.organization_enabled_modules (organization_id, module_id, sort_order)
SELECT c.organization_id, im.module_id, im.sort_order
FROM public.organization_configurations c
JOIN public.ubos_industry_modules im ON im.industry_id = c.industry_id AND im.enabled_by_default
ON CONFLICT (organization_id, module_id) DO NOTHING;

INSERT INTO public.organization_dashboard_widgets (organization_id, widget_id, sort_order)
SELECT c.organization_id, w.widget_id, w.sort_order
FROM public.organization_configurations c
JOIN public.ubos_dashboard_widgets w ON w.enabled_by_default AND w.lifecycle <> 'planned'
JOIN public.organization_enabled_modules em
  ON em.organization_id = c.organization_id AND em.module_id = w.module_id
ON CONFLICT (organization_id, widget_id) DO NOTHING;

CREATE TRIGGER update_organization_configurations_updated_at
  BEFORE UPDATE ON public.organization_configurations
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.ubos_industries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ubos_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ubos_industry_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ubos_module_dependencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ubos_dashboard_widgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_configurations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_enabled_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_dashboard_widgets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "authenticated_read_industry_registry"
  ON public.ubos_industries FOR SELECT TO authenticated USING (true);
CREATE POLICY "authenticated_read_module_registry"
  ON public.ubos_modules FOR SELECT TO authenticated USING (true);
CREATE POLICY "authenticated_read_industry_modules"
  ON public.ubos_industry_modules FOR SELECT TO authenticated USING (true);
CREATE POLICY "authenticated_read_module_dependencies"
  ON public.ubos_module_dependencies FOR SELECT TO authenticated USING (true);
CREATE POLICY "authenticated_read_dashboard_widgets"
  ON public.ubos_dashboard_widgets FOR SELECT TO authenticated USING (true);

CREATE POLICY "members_read_organization_configuration"
  ON public.organization_configurations FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) OR public.is_platform_admin());
CREATE POLICY "members_read_enabled_modules"
  ON public.organization_enabled_modules FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) OR public.is_platform_admin());
CREATE POLICY "members_read_dashboard_widgets"
  ON public.organization_dashboard_widgets FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id) OR public.is_platform_admin());

REVOKE ALL ON TABLE
  public.ubos_industries,
  public.ubos_modules,
  public.ubos_industry_modules,
  public.ubos_module_dependencies,
  public.ubos_dashboard_widgets,
  public.organization_configurations,
  public.organization_enabled_modules,
  public.organization_dashboard_widgets
FROM anon, authenticated;

GRANT SELECT ON TABLE
  public.ubos_industries,
  public.ubos_modules,
  public.ubos_industry_modules,
  public.ubos_module_dependencies,
  public.ubos_dashboard_widgets,
  public.organization_configurations,
  public.organization_enabled_modules,
  public.organization_dashboard_widgets
TO authenticated;

CREATE OR REPLACE FUNCTION public.configure_organization_workspace(
  p_organization_id uuid,
  p_industry_id text,
  p_module_ids text[],
  p_widget_ids text[],
  p_expected_revision integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_current_revision integer;
  v_invalid_module text;
  v_missing_dependency text;
  v_invalid_widget text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  IF NOT public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Only active organization owners or admins can configure this workspace' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.ubos_industries
    WHERE industry_id = p_industry_id AND lifecycle = 'available'
  ) THEN
    RAISE EXCEPTION 'Industry is not available for activation' USING ERRCODE = '22023';
  END IF;

  IF p_module_ids IS NULL OR p_widget_ids IS NULL OR p_expected_revision IS NULL THEN
    RAISE EXCEPTION 'Configuration selection and expected revision are required' USING ERRCODE = '22023';
  END IF;

  IF cardinality(p_module_ids) <> (SELECT count(DISTINCT value) FROM unnest(p_module_ids) AS value)
     OR cardinality(p_widget_ids) <> (SELECT count(DISTINCT value) FROM unnest(p_widget_ids) AS value) THEN
    RAISE EXCEPTION 'Duplicate module or dashboard widget selections are not allowed' USING ERRCODE = '22023';
  END IF;

  SELECT requested.module_id INTO v_invalid_module
  FROM unnest(p_module_ids) AS requested(module_id)
  LEFT JOIN public.ubos_industry_modules im
    ON im.industry_id = p_industry_id AND im.module_id = requested.module_id
  LEFT JOIN public.ubos_modules m ON m.module_id = requested.module_id
  WHERE im.module_id IS NULL OR m.module_id IS NULL OR m.lifecycle = 'planned'
  LIMIT 1;
  IF v_invalid_module IS NOT NULL THEN
    RAISE EXCEPTION 'Module % is unavailable for this industry', v_invalid_module USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.ubos_industry_modules im
    WHERE im.industry_id = p_industry_id AND im.is_required
      AND NOT (im.module_id = ANY(p_module_ids))
  ) THEN
    RAISE EXCEPTION 'Required modules cannot be disabled' USING ERRCODE = '22023';
  END IF;

  SELECT requested.module_id || ' requires ' || dependency.dependency_module_id
    INTO v_missing_dependency
  FROM unnest(p_module_ids) AS requested(module_id)
  JOIN public.ubos_module_dependencies dependency ON dependency.module_id = requested.module_id
  WHERE NOT (dependency.dependency_module_id = ANY(p_module_ids))
  LIMIT 1;
  IF v_missing_dependency IS NOT NULL THEN
    RAISE EXCEPTION 'Missing module dependency: %', v_missing_dependency USING ERRCODE = '22023';
  END IF;

  SELECT requested.widget_id INTO v_invalid_widget
  FROM unnest(p_widget_ids) AS requested(widget_id)
  LEFT JOIN public.ubos_dashboard_widgets widget ON widget.widget_id = requested.widget_id
  LEFT JOIN public.ubos_modules module ON module.module_id = widget.module_id
  WHERE widget.widget_id IS NULL OR widget.lifecycle = 'planned'
     OR module.lifecycle = 'planned'
     OR NOT (widget.module_id = ANY(p_module_ids))
     OR NOT EXISTS (
       SELECT 1 FROM public.ubos_industry_modules im
       WHERE im.industry_id = p_industry_id AND im.module_id = widget.module_id
     )
  LIMIT 1;
  IF v_invalid_widget IS NOT NULL THEN
    RAISE EXCEPTION 'Dashboard widget % is unavailable for this configuration', v_invalid_widget USING ERRCODE = '22023';
  END IF;

  SELECT revision INTO v_current_revision
  FROM public.organization_configurations
  WHERE organization_id = p_organization_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Workspace configuration was not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_current_revision <> p_expected_revision THEN
    RAISE EXCEPTION 'Workspace configuration changed; reload before saving' USING ERRCODE = '40001';
  END IF;

  UPDATE public.organization_configurations
  SET industry_id = p_industry_id,
      revision = revision + 1,
      updated_by = v_user_id,
      updated_at = now()
  WHERE organization_id = p_organization_id;

  DELETE FROM public.organization_enabled_modules WHERE organization_id = p_organization_id;
  INSERT INTO public.organization_enabled_modules (organization_id, module_id, sort_order)
  SELECT p_organization_id, selected.module_id, selected.ordinality::integer
  FROM unnest(p_module_ids) WITH ORDINALITY AS selected(module_id, ordinality);

  DELETE FROM public.organization_dashboard_widgets WHERE organization_id = p_organization_id;
  INSERT INTO public.organization_dashboard_widgets (organization_id, widget_id, sort_order)
  SELECT p_organization_id, selected.widget_id, selected.ordinality::integer
  FROM unnest(p_widget_ids) WITH ORDINALITY AS selected(widget_id, ordinality);

  RETURN jsonb_build_object(
    'organization_id', p_organization_id,
    'industry_id', p_industry_id,
    'schema_version', 1,
    'revision', v_current_revision + 1,
    'updated_by', v_user_id,
    'updated_at', now()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.configure_organization_workspace(uuid, text, text[], text[], integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.configure_organization_workspace(uuid, text, text[], text[], integer) TO authenticated;
REVOKE ALL ON FUNCTION public.initialize_organization_configuration() FROM PUBLIC, anon, authenticated;
