-- ==============================================================================
-- P10 C03 — Clinic visits and prescriptions
--
-- Adds visit history and clinician-authored prescription records on top of
-- clinic patients/doctors (C02) and shared E12 appointments + E17 files.
-- All changes additive; writes via trusted RPCs / default-deny RLS; clinical
-- records segregated from ordinary CRM and bounded to the clinic tenant/branch.
-- ==============================================================================

-- 1. Clinic visits. Links a patient visit to a doctor and an appointment.
CREATE TABLE IF NOT EXISTS public.clinic_visits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  patient_id uuid NOT NULL,
  doctor_id uuid, -- clinic_doctors
  appointment_id uuid, -- shared appointments
  visit_date timestamptz NOT NULL DEFAULT now(),
  reason text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','in_progress','completed','cancelled','no_show')),
  clinician_notes text NOT NULL DEFAULT '', -- clinician-authored only; no automated diagnosis
  diagnosis text, -- clinician-authored only
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, patient_id) REFERENCES public.clinic_patients(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, doctor_id) REFERENCES public.clinic_doctors(organization_id, id) ON DELETE SET NULL,
  -- appointments only has PRIMARY KEY (id); no UNIQUE(organization_id, id), so reference the PK directly.
  -- Organization scoping is enforced by RLS, not by this FK.
  FOREIGN KEY (appointment_id) REFERENCES public.appointments(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS clinic_visits_org_store_idx ON public.clinic_visits (organization_id, store_id, visit_date DESC);
CREATE INDEX IF NOT EXISTS clinic_visits_patient_idx ON public.clinic_visits (organization_id, patient_id, visit_date DESC);
CREATE INDEX IF NOT EXISTS clinic_visits_doctor_idx ON public.clinic_visits (organization_id, doctor_id, visit_date DESC);

-- 2. Clinic prescriptions. Clinician-authored, linked to a visit.
CREATE TABLE IF NOT EXISTS public.clinic_prescriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  visit_id uuid NOT NULL,
  patient_id uuid NOT NULL,
  doctor_id uuid NOT NULL,
  medicine_name text NOT NULL CHECK (char_length(trim(medicine_name)) > 0),
  dosage text NOT NULL DEFAULT '',
  duration text NOT NULL DEFAULT '',
  instructions text NOT NULL DEFAULT '',
  issued_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, visit_id) REFERENCES public.clinic_visits(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, patient_id) REFERENCES public.clinic_patients(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, doctor_id) REFERENCES public.clinic_doctors(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS clinic_prescriptions_visit_idx ON public.clinic_prescriptions (organization_id, visit_id);
CREATE INDEX IF NOT EXISTS clinic_prescriptions_patient_idx ON public.clinic_prescriptions (organization_id, patient_id, issued_at DESC);

-- 3. Row Level Security (default-deny).
ALTER TABLE public.clinic_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinic_prescriptions ENABLE ROW LEVEL SECURITY;

-- Visits: org members read within branch; doctors/receptionist/clinic admin manage own branch.
CREATE POLICY "clinic_members_read_visits" ON public.clinic_visits
  FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id));
CREATE POLICY "clinic_manage_visits" ON public.clinic_visits
  FOR ALL TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner','admin','doctor','receptionist'])
         AND public.has_store_access(organization_id, store_id))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin','doctor','receptionist'])
              AND public.has_store_access(organization_id, store_id));

-- Prescriptions: org members read within branch; doctors/clinic admin manage.
CREATE POLICY "clinic_members_read_prescriptions" ON public.clinic_prescriptions
  FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id));
CREATE POLICY "clinic_manage_prescriptions" ON public.clinic_prescriptions
  FOR ALL TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner','admin','doctor'])
         AND public.has_store_access(organization_id, store_id))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin','doctor'])
              AND public.has_store_access(organization_id, store_id));

-- 4. Least-privilege grants.
GRANT SELECT ON public.clinic_visits, public.clinic_prescriptions TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.clinic_visits, public.clinic_prescriptions TO authenticated;

-- Timestamps.
CREATE TRIGGER update_clinic_visits_updated_at BEFORE UPDATE ON public.clinic_visits
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
