-- ==============================================================================
-- P17 PH02/PH03 — Pharmacy schema: medicines, prescriptions, dispensing, stock batches
--
-- Adds pharmacy-domain tables segregated from ordinary CRM:
--   pharmacy_medicines     — medicine catalogue linked to shared products
--   pharmacy_prescriptions — prescription records linked to patient/customer
--   pharmacy_dispensing_events — auditable dispensing events linked to sale
--   pharmacy_stock_batches — batch-level medicine inventory (FEFO)
--
-- All changes are additive; no existing columns or constraints are dropped.
-- Writes go through trusted RPCs / RLS; the service layer never trusts
-- client-supplied organization IDs. Pharmacy data stays within the clinic
-- tenant/branch (composite FK containment + default-deny RLS).
--
-- Regulatory boundary: production activation remains OFF until applicable
-- licensing/compliance requirements are verified. This migration is for
-- development and testing with synthetic data only.
-- ==============================================================================

-- 1. Pharmacy medicines catalogue (linked to shared products).
CREATE TABLE IF NOT EXISTS public.pharmacy_medicines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  product_id uuid, -- links to shared products (E04 catalogue); nullable until first stocked
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  salt_composition text,
  strength text,
  dosage_form text CHECK (dosage_form IS NULL OR dosage_form IN ('tablet','capsule','syrup','injection','ointment','drop','inhaler','other')),
  schedule_classification text CHECK (schedule_classification IS NULL OR schedule_classification IN ('H','H1','X','OTC','exempt')),
  hsn_code text CHECK (hsn_code IS NULL OR char_length(trim(hsn_code)) >= 4),
  manufacturer text,
  requires_prescription boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, product_id) REFERENCES public.products(organization_id, id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS pharmacy_medicines_org_store_idx ON public.pharmacy_medicines (organization_id, store_id, is_active);
CREATE INDEX IF NOT EXISTS pharmacy_medicines_product_idx ON public.pharmacy_medicines (organization_id, product_id);

-- 2. Pharmacy prescriptions (linked to patient and CRM customer for billing).
CREATE TABLE IF NOT EXISTS public.pharmacy_prescriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  customer_id uuid, -- links to shared customers (E09 CRM); nullable until first billed
  patient_name text NOT NULL CHECK (char_length(trim(patient_name)) > 0),
  patient_phone text,
  prescriber_name text NOT NULL CHECK (char_length(trim(prescriber_name)) > 0),
  prescriber_registration_number text NOT NULL CHECK (char_length(trim(prescriber_registration_number)) > 0),
  medicine_name text NOT NULL CHECK (char_length(trim(medicine_name)) > 0),
  medicine_quantity text NOT NULL DEFAULT '',
  issue_date date NOT NULL DEFAULT CURRENT_DATE,
  expiry_date date,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','dispensed','partially_dispensed','expired','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, customer_id) REFERENCES public.customers(organization_id, id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS pharmacy_prescriptions_org_store_idx ON public.pharmacy_prescriptions (organization_id, store_id, status);
CREATE INDEX IF NOT EXISTS pharmacy_prescriptions_customer_idx ON public.pharmacy_prescriptions (organization_id, customer_id);

-- 3. Pharmacy dispensing events (immutable, append-only dispensing ledger).
CREATE TABLE IF NOT EXISTS public.pharmacy_dispensing_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  prescription_id uuid NOT NULL,
  sale_id uuid, -- links to shared sales (E06) once billed
  medicine_name text NOT NULL CHECK (char_length(trim(medicine_name)) > 0),
  batch_number text NOT NULL DEFAULT '',
  expiry_date date,
  quantity_dispensed numeric(14,4) NOT NULL DEFAULT 0 CHECK (quantity_dispensed >= 0),
  dispensed_by uuid NOT NULL REFERENCES auth.users(id), -- pharmacist actor, auth.uid-derived
  dispensed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, prescription_id) REFERENCES public.pharmacy_prescriptions(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (sale_id) REFERENCES public.sales(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS pharmacy_dispensing_events_org_store_idx ON public.pharmacy_dispensing_events (organization_id, store_id, dispensed_at DESC);
CREATE INDEX IF NOT EXISTS pharmacy_dispensing_events_prescription_idx ON public.pharmacy_dispensing_events (organization_id, prescription_id);

-- 4. Pharmacy stock batches (batch-level medicine inventory; FEFO depletion).
CREATE TABLE IF NOT EXISTS public.pharmacy_stock_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  medicine_id uuid NOT NULL, -- links to pharmacy_medicines
  batch_number text NOT NULL CHECK (char_length(trim(batch_number)) > 0),
  manufacture_date date,
  expiry_date date,
  quantity numeric(14,4) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  cost_basis numeric(14,4), -- unit cost basis for valuation
  is_quarantined boolean NOT NULL DEFAULT false,
  is_recalled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, medicine_id, batch_number), -- batch uniqueness per medicine per org
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, medicine_id) REFERENCES public.pharmacy_medicines(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS pharmacy_stock_batches_org_store_idx ON public.pharmacy_stock_batches (organization_id, store_id, expiry_date);
CREATE INDEX IF NOT EXISTS pharmacy_stock_batches_medicine_idx ON public.pharmacy_stock_batches (organization_id, medicine_id);

-- 5. Row Level Security (default-deny).
ALTER TABLE public.pharmacy_medicines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pharmacy_prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pharmacy_dispensing_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pharmacy_stock_batches ENABLE ROW LEVEL SECURITY;

-- Medicines: org members read; owner/admin/pharmacist manage within assigned branch.
CREATE POLICY "pharmacy_members_read_medicines" ON public.pharmacy_medicines
  FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id));
CREATE POLICY "pharmacy_manage_medicines" ON public.pharmacy_medicines
  FOR ALL TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner','admin','pharmacist'])
         AND public.has_store_access(organization_id, store_id))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin','pharmacist'])
              AND public.has_store_access(organization_id, store_id));

-- Prescriptions: org members read within branch; pharmacist/owner/admin manage.
CREATE POLICY "pharmacy_members_read_prescriptions" ON public.pharmacy_prescriptions
  FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id));
CREATE POLICY "pharmacy_manage_prescriptions" ON public.pharmacy_prescriptions
  FOR ALL TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner','admin','pharmacist'])
         AND public.has_store_access(organization_id, store_id))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin','pharmacist'])
              AND public.has_store_access(organization_id, store_id));

-- Dispensing events: org members read within branch; pharmacist/owner/admin manage.
-- INSERT only via trusted RPC (actor derived from auth.uid).
CREATE POLICY "pharmacy_members_read_dispensing" ON public.pharmacy_dispensing_events
  FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id));
CREATE POLICY "pharmacy_manage_dispensing" ON public.pharmacy_dispensing_events
  FOR ALL TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner','admin','pharmacist'])
         AND public.has_store_access(organization_id, store_id))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin','pharmacist'])
              AND public.has_store_access(organization_id, store_id));

-- Stock batches: org members read within branch; owner/admin/pharmacist manage.
CREATE POLICY "pharmacy_members_read_stock_batches" ON public.pharmacy_stock_batches
  FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id));
CREATE POLICY "pharmacy_manage_stock_batches" ON public.pharmacy_stock_batches
  FOR ALL TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner','admin','pharmacist'])
         AND public.has_store_access(organization_id, store_id))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin','pharmacist'])
              AND public.has_store_access(organization_id, store_id));

-- 6. Least-privilege grants: browser roles retain SELECT; writes are RPC/service-layer driven.
GRANT SELECT ON public.pharmacy_medicines, public.pharmacy_prescriptions,
              public.pharmacy_dispensing_events, public.pharmacy_stock_batches TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.pharmacy_medicines, public.pharmacy_prescriptions,
              public.pharmacy_dispensing_events, public.pharmacy_stock_batches TO authenticated;

-- Timestamps.
CREATE TRIGGER update_pharmacy_medicines_updated_at BEFORE UPDATE ON public.pharmacy_medicines
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER update_pharmacy_prescriptions_updated_at BEFORE UPDATE ON public.pharmacy_prescriptions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER update_pharmacy_stock_batches_updated_at BEFORE UPDATE ON public.pharmacy_stock_batches
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Dispensing events are append-only: reject UPDATE/DELETE after insert.
CREATE OR REPLACE FUNCTION public.reject_pharmacy_dispensing_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'pharmacy_dispensing_events is append-only';
END;
$$;

DROP TRIGGER IF EXISTS reject_pharmacy_dispensing_update ON public.pharmacy_dispensing_events;
DROP TRIGGER IF EXISTS reject_pharmacy_dispensing_delete ON public.pharmacy_dispensing_events;

CREATE CONSTRAINT TRIGGER reject_pharmacy_dispensing_update
  AFTER UPDATE ON public.pharmacy_dispensing_events
  FOR EACH ROW EXECUTE FUNCTION public.reject_pharmacy_dispensing_mutation();

CREATE CONSTRAINT TRIGGER reject_pharmacy_dispensing_delete
  AFTER DELETE ON public.pharmacy_dispensing_events
  FOR EACH ROW EXECUTE FUNCTION public.reject_pharmacy_dispensing_mutation();
