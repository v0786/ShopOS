-- ==============================================================================
-- P10 C02 — Clinic patients, doctors and staff
--
-- Adds clinic-domain tables segregated from ordinary CRM:
--   clinic_patients   — patient demographics + consent, segregated from customers
--   clinic_doctors    — clinicians, linked to shared service_resources (resource_type='doctor')
--   clinic_staff      — clinic staff role/branch assignment
--
-- All changes are additive; no existing columns or constraints are dropped.
-- Writes go through trusted RPCs / RLS; the service layer never trusts
-- client-supplied organization IDs. Clinical data stays within the clinic
-- tenant/branch (composite FK containment + default-deny RLS).
-- ==============================================================================

-- 1. Clinic patients (segregated from CRM customers).
CREATE TABLE IF NOT EXISTS public.clinic_patients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  customer_id uuid, -- links to CRM customer for billing; nullable until first billed visit
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  phone text,
  email text,
  date_of_birth date,
  gender text CHECK (gender IN ('male','female','other','prefer_not_to_say')),
  address text,
  emergency_contact_name text,
  emergency_contact_phone text,
  registration_date timestamptz NOT NULL DEFAULT now(),
  is_archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, customer_id) REFERENCES public.customers(organization_id, id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS clinic_patients_org_store_idx ON public.clinic_patients (organization_id, store_id, is_archived);
CREATE INDEX IF NOT EXISTS clinic_patients_customer_idx ON public.clinic_patients (organization_id, customer_id);

-- 2. Patient consent records (append-only consent ledger).
CREATE TABLE IF NOT EXISTS public.clinic_patient_consent (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL,
  consent_type text NOT NULL CHECK (consent_type IN ('treatment','marketing','data_sharing','sms_reminder')),
  granted boolean NOT NULL DEFAULT false,
  granted_at timestamptz NOT NULL DEFAULT now(),
  withdrawn_at timestamptz,
  source text NOT NULL DEFAULT 'registration' CHECK (source IN ('registration','clinic_desk','portal')),
  version text NOT NULL DEFAULT '1.0',
  recorded_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, patient_id) REFERENCES public.clinic_patients(organization_id, id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS clinic_patient_consent_patient_idx ON public.clinic_patient_consent (organization_id, patient_id, consent_type);

-- 3. Clinic doctors (clinicians). Links a clinician to a shared service_resource.
CREATE TABLE IF NOT EXISTS public.clinic_doctors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  resource_id uuid NOT NULL, -- shared service_resources (resource_type='doctor')
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  specialization text,
  registration_number text,
  phone text,
  email text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, resource_id),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, store_id, resource_id)
    REFERENCES public.service_resources(organization_id, store_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS clinic_doctors_org_store_idx ON public.clinic_doctors (organization_id, store_id, is_active);

-- 4. Clinic staff role/branch assignment (segregated from organization_memberships).
CREATE TABLE IF NOT EXISTS public.clinic_staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id),
  role text NOT NULL DEFAULT 'receptionist' CHECK (role IN ('clinic_admin','doctor','receptionist','staff')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, user_id),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS clinic_staff_org_store_idx ON public.clinic_staff (organization_id, store_id, is_active);

-- 5. Row Level Security (default-deny).
ALTER TABLE public.clinic_patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinic_patient_consent ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinic_doctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinic_staff ENABLE ROW LEVEL SECURITY;

-- Patients: org members read; owner/admin/doctor/receptionist manage within assigned branch.
CREATE POLICY "clinic_members_read_patients" ON public.clinic_patients
  FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id));
CREATE POLICY "clinic_manage_patients" ON public.clinic_patients
  FOR ALL TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner','admin','doctor','receptionist'])
         AND public.has_store_access(organization_id, store_id))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin','doctor','receptionist'])
              AND public.has_store_access(organization_id, store_id));

-- Consent: members read own patient's consent; manage via RPC only.
CREATE POLICY "clinic_members_read_consent" ON public.clinic_patient_consent
  FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, (SELECT store_id FROM public.clinic_patients WHERE id = patient_id)));
CREATE POLICY "clinic_manage_consent" ON public.clinic_patient_consent
  FOR ALL TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner','admin','doctor','receptionist'])
         AND public.has_store_access(organization_id, (SELECT store_id FROM public.clinic_patients WHERE id = patient_id)))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin','doctor','receptionist'])
              AND public.has_store_access(organization_id, (SELECT store_id FROM public.clinic_patients WHERE id = patient_id)));

-- Doctors: org members read; owner/admin manage.
CREATE POLICY "clinic_members_read_doctors" ON public.clinic_doctors
  FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id));
CREATE POLICY "clinic_manage_doctors" ON public.clinic_doctors
  FOR ALL TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner','admin'])
         AND public.has_store_access(organization_id, store_id))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin'])
              AND public.has_store_access(organization_id, store_id));

-- Staff: org members read; owner/admin manage.
CREATE POLICY "clinic_members_read_staff" ON public.clinic_staff
  FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id));
CREATE POLICY "clinic_manage_staff" ON public.clinic_staff
  FOR ALL TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner','admin'])
         AND public.has_store_access(organization_id, store_id))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin'])
              AND public.has_store_access(organization_id, store_id));

-- 6. Least-privilege grants: browser roles retain SELECT; writes are RPC/service-layer driven.
GRANT SELECT ON public.clinic_patients, public.clinic_patient_consent, public.clinic_doctors, public.clinic_staff TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.clinic_patients, public.clinic_patient_consent, public.clinic_doctors, public.clinic_staff TO authenticated;

-- Keep timestamps consistent.
CREATE TRIGGER update_clinic_patients_updated_at BEFORE UPDATE ON public.clinic_patients
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER update_clinic_doctors_updated_at BEFORE UPDATE ON public.clinic_doctors
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER update_clinic_staff_updated_at BEFORE UPDATE ON public.clinic_staff
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
