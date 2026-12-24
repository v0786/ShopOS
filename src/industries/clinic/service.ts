// P10 C02/C03 — Clinic service layer.
//
// Extends shared E12 appointments, E09 CRM, E17 files and E16 audit with the
// clinic domain: patients, doctors, visits and prescriptions. All writes
// require an authenticated actor (derived from auth.uid via the trusted RPCs
// or the service layer); RLS enforces tenant/branch isolation. No
// client-supplied organization IDs are trusted.
import { bookAppointment, rescheduleAppointment, cancelAppointment } from '../../modules/scheduling/service'
import type { DbClient } from '../../modules/scheduling/service'
import type {
  ClinicPatient,
  ClinicPatientInput,
  ClinicPatientConsent,
  ClinicDoctor,
  ClinicDoctorInput,
  ClinicVisit,
  ClinicVisitInput,
  ClinicPrescription,
  ClinicPrescriptionInput,
  ClinicQueueEntry,
  ClinicDashboardStats,
  ConsentType,
} from './types'

function requireActor(actorId: string | null | undefined): string {
  if (!actorId) throw new Error('Not authenticated')
  return actorId
}

/* ------------------------------------------------------------------ */
/* Patients                                                           */
/* ------------------------------------------------------------------ */

export async function listClinicPatients(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
): Promise<ClinicPatient[]> {
  requireActor(actorId)
  const { rows } = await db.query<ClinicPatient>(
    `SELECT id, organization_id AS "organizationId", store_id AS "storeId",
            customer_id AS "customerId", name, phone, email,
            date_of_birth AS "dateOfBirth", gender, address,
            emergency_contact_name AS "emergencyContactName",
            emergency_contact_phone AS "emergencyContactPhone",
            registration_date AS "registrationDate", is_archived AS "isArchived",
            created_at AS "createdAt", updated_at AS "updatedAt"
     FROM public.clinic_patients
     WHERE organization_id = $1::uuid AND store_id = $2::uuid AND is_archived = false
     ORDER BY name ASC`,
    [organizationId, storeId],
  )
  return rows
}

export async function createClinicPatient(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  input: ClinicPatientInput,
): Promise<ClinicPatient> {
  requireActor(actorId)
  if (!input.name || !input.name.trim()) {
    throw new Error('Patient name is required')
  }
  const { rows } = await db.query<ClinicPatient>(
    `INSERT INTO public.clinic_patients (
       organization_id, store_id, name, phone, email, date_of_birth, gender,
       address, emergency_contact_name, emergency_contact_phone
     ) VALUES (
       $1::uuid,$2::uuid,$3::text,$4::text,$5::text,$6::date,$7::text,
       $8::text,$9::text,$10::text
     )
     RETURNING id, organization_id AS "organizationId", store_id AS "storeId",
            customer_id AS "customerId", name, phone, email,
            date_of_birth AS "dateOfBirth", gender, address,
            emergency_contact_name AS "emergencyContactName",
            emergency_contact_phone AS "emergencyContactPhone",
            registration_date AS "registrationDate", is_archived AS "isArchived",
            created_at AS "createdAt", updated_at AS "updatedAt"`,
    [
      organizationId, storeId, input.name.trim(),
      input.phone ?? null, input.email ?? null, input.dateOfBirth ?? null,
      input.gender ?? null, input.address ?? null,
      input.emergencyContactName ?? null, input.emergencyContactPhone ?? null,
    ],
  )
  if (!rows.length) throw new Error('Patient creation returned no result')
  return rows[0]
}

export async function archiveClinicPatient(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  patientId: string,
): Promise<void> {
  requireActor(actorId)
  await db.query(
    `UPDATE public.clinic_patients
     SET is_archived = true, updated_at = now()
     WHERE id = $1::uuid AND organization_id = $2::uuid AND store_id = $3::uuid`,
    [patientId, organizationId, storeId],
  )
}

/* ------------------------------------------------------------------ */
/* Patient consent                                                    */
/* ------------------------------------------------------------------ */

export async function listPatientConsent(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  patientId: string,
): Promise<ClinicPatientConsent[]> {
  requireActor(actorId)
  const { rows } = await db.query<ClinicPatientConsent>(
    `SELECT id, organization_id AS "organizationId", patient_id AS "patientId",
            consent_type AS "consentType", granted, granted_at AS "grantedAt",
            withdrawn_at AS "withdrawnAt", source, version, recorded_by AS "recordedBy",
            created_at AS "createdAt"
     FROM public.clinic_patient_consent
     WHERE organization_id = $1::uuid AND patient_id = $2::uuid
     ORDER BY created_at DESC`,
    [organizationId, patientId],
  )
  return rows
}

export async function recordPatientConsent(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  patientId: string,
  input: { consentType: ConsentType; granted: boolean; source?: string; version?: string },
): Promise<ClinicPatientConsent> {
  requireActor(actorId)
  const { rows } = await db.query<ClinicPatientConsent>(
    `INSERT INTO public.clinic_patient_consent (
       organization_id, patient_id, consent_type, granted, source, version, recorded_by
     ) VALUES (
       $1::uuid,$2::uuid,$3::text,$4::boolean,$5::text,$6::text,$7::uuid
     )
     RETURNING id, organization_id AS "organizationId", patient_id AS "patientId",
            consent_type AS "consentType", granted, granted_at AS "grantedAt",
            withdrawn_at AS "withdrawnAt", source, version, recorded_by AS "recordedBy",
            created_at AS "createdAt"`,
    [
      organizationId, patientId, input.consentType, input.granted,
      input.source ?? 'clinic_desk', input.version ?? '1.0', actorId,
    ],
  )
  if (!rows.length) throw new Error('Consent record returned no result')
  return rows[0]
}

/* ------------------------------------------------------------------ */
/* Doctors                                                            */
/* ------------------------------------------------------------------ */

export async function listClinicDoctors(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
): Promise<ClinicDoctor[]> {
  requireActor(actorId)
  const { rows } = await db.query<ClinicDoctor>(
    `SELECT id, organization_id AS "organizationId", store_id AS "storeId",
            resource_id AS "resourceId", name, specialization,
            registration_number AS "registrationNumber", phone, email,
            is_active AS "isActive", created_at AS "createdAt", updated_at AS "updatedAt"
     FROM public.clinic_doctors
     WHERE organization_id = $1::uuid AND store_id = $2::uuid AND is_active = true
     ORDER BY name ASC`,
    [organizationId, storeId],
  )
  return rows
}

export async function createClinicDoctor(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  input: ClinicDoctorInput,
): Promise<ClinicDoctor> {
  requireActor(actorId)
  if (!input.name || !input.name.trim()) {
    throw new Error('Doctor name is required')
  }
  const { rows } = await db.query<ClinicDoctor>(
    `INSERT INTO public.clinic_doctors (
       organization_id, store_id, resource_id, name, specialization,
       registration_number, phone, email
     ) VALUES (
       $1::uuid,$2::uuid,$3::uuid,$4::text,$5::text,$6::text,$7::text,$8::text
     )
     RETURNING id, organization_id AS "organizationId", store_id AS "storeId",
            resource_id AS "resourceId", name, specialization,
            registration_number AS "registrationNumber", phone, email,
            is_active AS "isActive", created_at AS "createdAt", updated_at AS "updatedAt"`,
    [
      organizationId, storeId, input.resourceId, input.name.trim(),
      input.specialization ?? null, input.registrationNumber ?? null,
      input.phone ?? null, input.email ?? null,
    ],
  )
  if (!rows.length) throw new Error('Doctor creation returned no result')
  return rows[0]
}

/* ------------------------------------------------------------------ */
/* Visits                                                             */
/* ------------------------------------------------------------------ */

export async function listClinicVisits(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
): Promise<ClinicVisit[]> {
  requireActor(actorId)
  const { rows } = await db.query<ClinicVisit>(
    `SELECT id, organization_id AS "organizationId", store_id AS "storeId",
            patient_id AS "patientId", doctor_id AS "doctorId",
            appointment_id AS "appointmentId", visit_date AS "visitDate",
            reason, status, clinician_notes AS "clinicianNotes", diagnosis,
            created_by AS "createdBy", created_at AS "createdAt", updated_at AS "updatedAt"
     FROM public.clinic_visits
     WHERE organization_id = $1::uuid AND store_id = $2::uuid
     ORDER BY visit_date DESC`,
    [organizationId, storeId],
  )
  return rows
}

export async function createClinicVisit(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  input: ClinicVisitInput,
): Promise<ClinicVisit> {
  requireActor(actorId)
  if (!input.patientId) throw new Error('Patient is required')
  const { rows } = await db.query<ClinicVisit>(
    `INSERT INTO public.clinic_visits (
       organization_id, store_id, patient_id, doctor_id, appointment_id,
       visit_date, reason, status, clinician_notes, diagnosis, created_by
     ) VALUES (
       $1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::uuid,$6::timestamptz,$7::text,
       $8::text,$9::text,$10::text,$11::uuid
     )
     RETURNING id, organization_id AS "organizationId", store_id AS "storeId",
            patient_id AS "patientId", doctor_id AS "doctorId",
            appointment_id AS "appointmentId", visit_date AS "visitDate",
            reason, status, clinician_notes AS "clinicianNotes", diagnosis,
            created_by AS "createdBy", created_at AS "createdAt", updated_at AS "updatedAt"`,
    [
      organizationId, storeId, input.patientId,
      input.doctorId ?? null, input.appointmentId ?? null,
      input.visitDate ?? new Date().toISOString(), input.reason ?? '',
      input.status ?? 'scheduled', input.clinicianNotes ?? '',
      input.diagnosis ?? null, actorId,
    ],
  )
  if (!rows.length) throw new Error('Visit creation returned no result')
  return rows[0]
}

/* ------------------------------------------------------------------ */
/* Prescriptions                                                      */
/* ------------------------------------------------------------------ */

export async function listClinicPrescriptions(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
): Promise<ClinicPrescription[]> {
  requireActor(actorId)
  const { rows } = await db.query<ClinicPrescription>(
    `SELECT id, organization_id AS "organizationId", store_id AS "storeId",
            visit_id AS "visitId", patient_id AS "patientId",
            doctor_id AS "doctorId", medicine_name AS "medicineName",
            dosage, duration, instructions, issued_at AS "issuedAt",
            created_by AS "createdBy", created_at AS "createdAt"
     FROM public.clinic_prescriptions
     WHERE organization_id = $1::uuid AND store_id = $2::uuid
     ORDER BY issued_at DESC`,
    [organizationId, storeId],
  )
  return rows
}

export async function createClinicPrescription(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  input: ClinicPrescriptionInput,
): Promise<ClinicPrescription> {
  requireActor(actorId)
  if (!input.visitId || !input.patientId || !input.doctorId || !input.medicineName) {
    throw new Error('Visit, patient, doctor and medicine are required')
  }
  const { rows } = await db.query<ClinicPrescription>(
    `INSERT INTO public.clinic_prescriptions (
       organization_id, store_id, visit_id, patient_id, doctor_id,
       medicine_name, dosage, duration, instructions, created_by
     ) VALUES (
       $1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::uuid,$6::text,$7::text,
       $8::text,$9::text,$10::uuid
     )
     RETURNING id, organization_id AS "organizationId", store_id AS "storeId",
            visit_id AS "visitId", patient_id AS "patientId",
            doctor_id AS "doctorId", medicine_name AS "medicineName",
            dosage, duration, instructions, issued_at AS "issuedAt",
            created_by AS "createdBy", created_at AS "createdAt"`,
    [
      organizationId, storeId, input.visitId, input.patientId, input.doctorId,
      input.medicineName.trim(), input.dosage ?? '', input.duration ?? '',
      input.instructions ?? '', actorId,
    ],
  )
  if (!rows.length) throw new Error('Prescription creation returned no result')
  return rows[0]
}

/* ------------------------------------------------------------------ */
/* Queue                                                              */
/* ------------------------------------------------------------------ */

export async function listClinicQueue(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
): Promise<ClinicQueueEntry[]> {
  requireActor(actorId)
  const { rows } = await db.query<ClinicQueueEntry>(
    `SELECT v.id, v.patient_id AS "patientId", p.name AS "patientName",
            v.doctor_id AS "doctorId", d.name AS "doctorName",
            v.appointment_id AS "appointmentId",
            a.starts_at AS "startsAt", a.ends_at AS "endsAt",
            v.status, v.reason
     FROM public.clinic_visits v
     JOIN public.clinic_patients p
       ON p.organization_id = v.organization_id AND p.id = v.patient_id
     LEFT JOIN public.clinic_doctors d
       ON d.organization_id = v.organization_id AND d.id = v.doctor_id
     LEFT JOIN public.appointments a
       ON a.organization_id = v.organization_id AND a.id = v.appointment_id
     WHERE v.organization_id = $1::uuid AND v.store_id = $2::uuid
       AND v.status IN ('scheduled','in_progress')
     ORDER BY v.visit_date ASC`,
    [organizationId, storeId],
  )
  return rows
}

/* ------------------------------------------------------------------ */
/* Dashboard stats                                                    */
/* ------------------------------------------------------------------ */

export async function getClinicDashboardStats(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
): Promise<ClinicDashboardStats> {
  requireActor(actorId)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)

  const [patientsResult, visitsResult] = await Promise.all([
    db.query(
      `SELECT count(*) AS c FROM public.clinic_patients
       WHERE organization_id = $1::uuid AND store_id = $2::uuid AND is_archived = false`,
      [organizationId, storeId],
    ),
    db.query(
      `SELECT status, count(*) AS c FROM public.clinic_visits
       WHERE organization_id = $1::uuid AND store_id = $2::uuid
         AND visit_date >= $3::timestamptz AND visit_date < $4::timestamptz
       GROUP BY status`,
      [organizationId, storeId, today.toISOString(), tomorrow.toISOString()],
    ),
  ])

  const patientsToday = Number(patientsResult.rows[0]?.c ?? 0)
  let visitsToday = 0
  let pendingQueue = 0
  let completedToday = 0
  for (const row of visitsResult.rows) {
    const count = Number(row.c)
    visitsToday += count
    if (row.status === 'completed') completedToday = count
    else if (['scheduled', 'in_progress'].includes(row.status)) pendingQueue += count
  }

  return { patientsToday, visitsToday, pendingQueue, completedToday }
}

/* ------------------------------------------------------------------ */
/* Appointments (delegate to shared E12)                              */
/* ------------------------------------------------------------------ */

export async function bookClinicAppointment(
  db: DbClient,
  actorId: string | null | undefined,
  input: {
    organizationId: string
    storeId: string
    resourceId: string
    startsAt: string
    endsAt: string
    customerId?: string | null
    serviceProductId?: string | null
    status?: 'hold' | 'booked'
    timezone?: string
    notes?: string
  },
) {
  return bookAppointment(db, actorId, input)
}

export async function rescheduleClinicAppointment(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  appointmentId: string,
  newStartsAt: string,
  newEndsAt: string,
) {
  return rescheduleAppointment(db, actorId, organizationId, storeId, appointmentId, newStartsAt, newEndsAt)
}

export async function cancelClinicAppointment(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  appointmentId: string,
  reason = 'Cancelled',
) {
  return cancelAppointment(db, actorId, organizationId, storeId, appointmentId, reason)
}
