// P10 — Clinic service over Supabase (production implementation).
//
// Wraps Supabase into the DbClient interface used by src/industries/clinic/service.ts
// and exposes convenience functions for the clinic route. Reads/writes go through
// Supabase RLS; the actor is derived from the session (auth.uid), never client-supplied.
import { supabase } from '../../lib/supabase'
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
} from './types'

async function requireAuth(): Promise<string> {
  const { data } = await supabase.auth.getUser()
  if (!data?.user) throw new Error('Not authenticated')
  return data.user.id
}

/** Supabase-backed DbClient: routes RPC calls and simple table selects. */
function supabaseDb(): DbClient {
  return {
    query: async <T = any>(sql: string, params?: any[]) => {
      const rpcMatch = sql.match(/SELECT\s+public\.([a-z_]+)\s*\(/)
      if (rpcMatch) {
        const fn = rpcMatch[1]
        const positional: any[] = params ?? []
        const pNames = sql.match(/p_[a-z_]+/g) ?? []
        const named: Record<string, any> = {}
        pNames.forEach((name, i) => { if (i < positional.length) named[name] = positional[i] })
        const { data, error } = await supabase.rpc(fn, named)
        if (error) throw new Error(`RPC ${fn} failed: ${error.message}`)
        return { rows: (data as any[]) ?? [] }
      }
      const tableMatch = sql.match(/FROM\s+public\.([a-z_]+)/i)
      if (tableMatch) {
        const table = tableMatch[1]
        let qb = supabase.from(table).select('*')
        const wheres = sql.match(/([a-z_]+)\s*=\s*\$\d+/g) ?? []
        wheres.forEach((w, i) => {
          const col = w.split('=')[0].trim()
          const val = positional[i]
          if (val != null) qb = qb.eq(col, val)
        })
        const { data, error } = await qb
        if (error) throw new Error(`Table ${table} query failed: ${error.message}`)
        return { rows: (data as any[]) ?? [] }
      }
      throw new Error('Unsupported clinic query: use RPC or a plain table SELECT')
    },
  }
}

const db = supabaseDb()

/* ------------------------------------------------------------------ */
/* Patients                                                           */
/* ------------------------------------------------------------------ */

export async function listClinicPatientsSupabase(
  organizationId: string,
  storeId: string,
): Promise<ClinicPatient[]> {
  await requireAuth()
  const { data, error } = await supabase
    .from('clinic_patients')
    .select('*')
    .eq('organization_id', organizationId)
    .eq('store_id', storeId)
    .eq('is_archived', false)
    .order('name', { ascending: true })
  if (error) throw new Error(`Failed to list patients: ${error.message}`)
  return (data as ClinicPatient[]) || []
}

export async function createClinicPatientSupabase(
  organizationId: string,
  storeId: string,
  input: ClinicPatientInput,
): Promise<ClinicPatient> {
  await requireAuth()
  if (!input.name || !input.name.trim()) throw new Error('Patient name is required')
  const { data, error } = await supabase
    .from('clinic_patients')
    .insert({
      organization_id: organizationId,
      store_id: storeId,
      name: input.name.trim(),
      phone: input.phone ?? null,
      email: input.email ?? null,
      date_of_birth: input.dateOfBirth ?? null,
      gender: input.gender ?? null,
      address: input.address ?? null,
      emergency_contact_name: input.emergencyContactName ?? null,
      emergency_contact_phone: input.emergencyContactPhone ?? null,
    })
    .select()
    .single()
  if (error) throw new Error(`Patient creation failed: ${error.message}`)
  return data as ClinicPatient
}

export async function archiveClinicPatientSupabase(
  organizationId: string,
  storeId: string,
  patientId: string,
): Promise<void> {
  await requireAuth()
  const { error } = await supabase
    .from('clinic_patients')
    .update({ is_archived: true, updated_at: new Date().toISOString() })
    .eq('id', patientId)
    .eq('organization_id', organizationId)
    .eq('store_id', storeId)
  if (error) throw new Error(`Archive failed: ${error.message}`)
}

/* ------------------------------------------------------------------ */
/* Patient consent                                                    */
/* ------------------------------------------------------------------ */

export async function listPatientConsentSupabase(
  organizationId: string,
  patientId: string,
): Promise<ClinicPatientConsent[]> {
  await requireAuth()
  const { data, error } = await supabase
    .from('clinic_patient_consent')
    .select('*')
    .eq('organization_id', organizationId)
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
  if (error) throw new Error(`Failed to list consent: ${error.message}`)
  return (data as ClinicPatientConsent[]) || []
}

export async function recordPatientConsentSupabase(
  organizationId: string,
  patientId: string,
  input: { consentType: 'treatment' | 'marketing' | 'data_sharing' | 'sms_reminder'; granted: boolean; source?: string; version?: string },
): Promise<ClinicPatientConsent> {
  await requireAuth()
  const user = (await supabase.auth.getUser()).data?.user
  const { data, error } = await supabase
    .from('clinic_patient_consent')
    .insert({
      organization_id: organizationId,
      patient_id: patientId,
      consent_type: input.consentType,
      granted: input.granted,
      source: input.source ?? 'clinic_desk',
      version: input.version ?? '1.0',
      recorded_by: user?.id ?? null,
    })
    .select()
    .single()
  if (error) throw new Error(`Consent record failed: ${error.message}`)
  return data as ClinicPatientConsent
}

/* ------------------------------------------------------------------ */
/* Doctors                                                            */
/* ------------------------------------------------------------------ */

export async function listClinicDoctorsSupabase(
  organizationId: string,
  storeId: string,
): Promise<ClinicDoctor[]> {
  await requireAuth()
  const { data, error } = await supabase
    .from('clinic_doctors')
    .select('*')
    .eq('organization_id', organizationId)
    .eq('store_id', storeId)
    .eq('is_active', true)
    .order('name', { ascending: true })
  if (error) throw new Error(`Failed to list doctors: ${error.message}`)
  return (data as ClinicDoctor[]) || []
}

export async function createClinicDoctorSupabase(
  organizationId: string,
  storeId: string,
  input: ClinicDoctorInput,
): Promise<ClinicDoctor> {
  await requireAuth()
  if (!input.name || !input.name.trim()) throw new Error('Doctor name is required')
  const { data, error } = await supabase
    .from('clinic_doctors')
    .insert({
      organization_id: organizationId,
      store_id: storeId,
      resource_id: input.resourceId,
      name: input.name.trim(),
      specialization: input.specialization ?? null,
      registration_number: input.registrationNumber ?? null,
      phone: input.phone ?? null,
      email: input.email ?? null,
    })
    .select()
    .single()
  if (error) throw new Error(`Doctor creation failed: ${error.message}`)
  return data as ClinicDoctor
}

/* ------------------------------------------------------------------ */
/* Visits                                                             */
/* ------------------------------------------------------------------ */

export async function listClinicVisitsSupabase(
  organizationId: string,
  storeId: string,
): Promise<ClinicVisit[]> {
  await requireAuth()
  const { data, error } = await supabase
    .from('clinic_visits')
    .select('*')
    .eq('organization_id', organizationId)
    .eq('store_id', storeId)
    .order('visit_date', { ascending: false })
  if (error) throw new Error(`Failed to list visits: ${error.message}`)
  return (data as ClinicVisit[]) || []
}

export async function createClinicVisitSupabase(
  organizationId: string,
  storeId: string,
  input: ClinicVisitInput,
): Promise<ClinicVisit> {
  await requireAuth()
  if (!input.patientId) throw new Error('Patient is required')
  const user = (await supabase.auth.getUser()).data?.user
  const { data, error } = await supabase
    .from('clinic_visits')
    .insert({
      organization_id: organizationId,
      store_id: storeId,
      patient_id: input.patientId,
      doctor_id: input.doctorId ?? null,
      appointment_id: input.appointmentId ?? null,
      visit_date: input.visitDate ?? new Date().toISOString(),
      reason: input.reason ?? '',
      status: input.status ?? 'scheduled',
      clinician_notes: input.clinicianNotes ?? '',
      diagnosis: input.diagnosis ?? null,
      created_by: user?.id ?? null,
    })
    .select()
    .single()
  if (error) throw new Error(`Visit creation failed: ${error.message}`)
  return data as ClinicVisit
}

/* ------------------------------------------------------------------ */
/* Prescriptions                                                      */
/* ------------------------------------------------------------------ */

export async function listClinicPrescriptionsSupabase(
  organizationId: string,
  storeId: string,
): Promise<ClinicPrescription[]> {
  await requireAuth()
  const { data, error } = await supabase
    .from('clinic_prescriptions')
    .select('*')
    .eq('organization_id', organizationId)
    .eq('store_id', storeId)
    .order('issued_at', { ascending: false })
  if (error) throw new Error(`Failed to list prescriptions: ${error.message}`)
  return (data as ClinicPrescription[]) || []
}

export async function createClinicPrescriptionSupabase(
  organizationId: string,
  storeId: string,
  input: ClinicPrescriptionInput,
): Promise<ClinicPrescription> {
  await requireAuth()
  if (!input.visitId || !input.patientId || !input.doctorId || !input.medicineName) {
    throw new Error('Visit, patient, doctor and medicine are required')
  }
  const user = (await supabase.auth.getUser()).data?.user
  const { data, error } = await supabase
    .from('clinic_prescriptions')
    .insert({
      organization_id: organizationId,
      store_id: storeId,
      visit_id: input.visitId,
      patient_id: input.patientId,
      doctor_id: input.doctorId,
      medicine_name: input.medicineName.trim(),
      dosage: input.dosage ?? '',
      duration: input.duration ?? '',
      instructions: input.instructions ?? '',
      created_by: user?.id ?? null,
    })
    .select()
    .single()
  if (error) throw new Error(`Prescription creation failed: ${error.message}`)
  return data as ClinicPrescription
}

/* ------------------------------------------------------------------ */
/* Queue                                                              */
/* ------------------------------------------------------------------ */

export async function listClinicQueueSupabase(
  organizationId: string,
  storeId: string,
): Promise<ClinicQueueEntry[]> {
  await requireAuth()
  const { data, error } = await supabase
    .from('clinic_visits')
    .select(`
      id, patient_id, doctor_id, appointment_id, visit_date, status, reason,
      clinic_patients ( name ),
      clinic_doctors ( name ),
      appointments ( starts_at, ends_at )
    `)
    .eq('organization_id', organizationId)
    .eq('store_id', storeId)
    .in('status', ['scheduled', 'in_progress'])
    .order('visit_date', { ascending: true })
  if (error) throw new Error(`Failed to load queue: ${error.message}`)
  const rows = (data as any[]) || []
  return rows.map((v: any) => ({
    id: v.id,
    patientId: v.patient_id,
    patientName: v.clinic_patients?.name ?? 'Unknown patient',
    doctorId: v.doctor_id,
    doctorName: v.clinic_doctors?.name ?? null,
    appointmentId: v.appointment_id,
    startsAt: v.appointments?.starts_at ?? null,
    endsAt: v.appointments?.ends_at ?? null,
    status: v.status,
    reason: v.reason,
  }))
}

/* ------------------------------------------------------------------ */
/* Dashboard stats                                                    */
/* ------------------------------------------------------------------ */

export async function getClinicDashboardStatsSupabase(
  organizationId: string,
  storeId: string,
): Promise<ClinicDashboardStats> {
  await requireAuth()
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)

  const [patientsResult, visitsResult] = await Promise.all([
    supabase.from('clinic_patients')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .eq('is_archived', false),
    supabase.from('clinic_visits')
      .select('status')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .gte('visit_date', today.toISOString())
      .lt('visit_date', tomorrow.toISOString()),
  ])
  if (patientsResult.error) throw new Error(`Patient stats failed: ${patientsResult.error.message}`)
  if (visitsResult.error) throw new Error(`Visit stats failed: ${visitsResult.error.message}`)

  const patientsToday = patientsResult.count ?? 0
  const rows = (visitsResult.data as any[]) || []
  let visitsToday = 0
  let pendingQueue = 0
  let completedToday = 0
  for (const row of rows) {
    visitsToday += 1
    if (row.status === 'completed') completedToday += 1
    else if (row.status === 'scheduled' || row.status === 'in_progress') pendingQueue += 1
  }

  return { patientsToday, visitsToday, pendingQueue, completedToday }
}

/* ------------------------------------------------------------------ */
/* Appointments (delegate to shared E12)                              */
/* ------------------------------------------------------------------ */

export async function bookClinicAppointmentSupabase(
  organizationId: string,
  storeId: string,
  input: {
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
  await requireAuth()
  return db.query<{ result: any }>(
    `SELECT public.book_appointment(
      $1::uuid,$2::uuid,$3::uuid,$4::timestamptz,$5::timestamptz,
      $6::uuid,$7::uuid,$8::text,$9::text,$10::text
    ) AS result`,
    [organizationId, storeId, input.resourceId, input.startsAt, input.endsAt,
     input.customerId ?? null, input.serviceProductId ?? null,
     input.status ?? 'booked', input.timezone ?? 'Asia/Kolkata', input.notes ?? ''],
  )
}

export async function rescheduleClinicAppointmentSupabase(
  organizationId: string,
  storeId: string,
  appointmentId: string,
  newStartsAt: string,
  newEndsAt: string,
) {
  await requireAuth()
  return db.query<{ result: any }>(
    `SELECT public.reschedule_appointment($1::uuid,$2::uuid,$3::uuid,$4::timestamptz,$5::timestamptz) AS result`,
    [organizationId, storeId, appointmentId, newStartsAt, newEndsAt],
  )
}

export async function cancelClinicAppointmentSupabase(
  organizationId: string,
  storeId: string,
  appointmentId: string,
  reason = 'Cancelled',
) {
  await requireAuth()
  return db.query<{ result: any }>(
    `SELECT public.cancel_appointment($1::uuid,$2::uuid,$3::uuid,$4::text) AS result`,
    [organizationId, storeId, appointmentId, reason],
  )
}
