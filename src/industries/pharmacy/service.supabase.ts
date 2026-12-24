// P17 — Pharmacy service over Supabase (production implementation).
//
// Wraps Supabase into the DbClient interface used by src/industries/pharmacy/service.ts
// and exposes convenience functions for the pharmacy route. Reads/writes go through
// Supabase RLS; the actor is derived from the session (auth.uid), never client-supplied.
//
// Regulated workflows remain behind the production activation flag (default OFF).
import { supabase } from '../../lib/supabase'
import type { DbClient } from '../../modules/scheduling/service'
import type {
  PharmacyMedicine,
  PharmacyMedicineInput,
  PharmacyPrescription,
  PharmacyPrescriptionInput,
  PharmacyDispensingEvent,
  PharmacyDispensingEventInput,
  PharmacyStockBatch,
  PharmacyStockBatchInput,
  PharmacyDashboardStats,
} from './types'

async function requireAuth(): Promise<string> {
  const { data } = await supabase.auth.getUser()
  if (!data?.user) throw new Error('Not authenticated')
  return data.user.id
}

/** Supabase-backed DbClient: routes RPC calls and simple table selects. */
function supabaseDb(): DbClient {
  return {
    query: async (sql: string, params?: any[]) => {
      const positional: any[] = params ?? []
      const rpcMatch = sql.match(/SELECT\s+public\.([a-z_]+)\s*\(/)
      if (rpcMatch) {
        const fn = rpcMatch[1]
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
      throw new Error('Unsupported pharmacy query: use RPC or a plain table SELECT')
    },
  }
}

const db = supabaseDb()

/* ------------------------------------------------------------------ */
/* Medicines                                                          */
/* ------------------------------------------------------------------ */

export async function listPharmacyMedicinesSupabase(
  organizationId: string,
  storeId: string,
): Promise<PharmacyMedicine[]> {
  await requireAuth()
  const { data, error } = await supabase
    .from('pharmacy_medicines')
    .select('*')
    .eq('organization_id', organizationId)
    .eq('store_id', storeId)
    .eq('is_active', true)
    .order('name', { ascending: true })
  if (error) throw new Error(`Failed to list medicines: ${error.message}`)
  return (data as PharmacyMedicine[]) || []
}

export async function createPharmacyMedicineSupabase(
  organizationId: string,
  storeId: string,
  input: PharmacyMedicineInput,
): Promise<PharmacyMedicine> {
  await requireAuth()
  if (!input.name || !input.name.trim()) throw new Error('Medicine name is required')
  const { data, error } = await supabase
    .from('pharmacy_medicines')
    .insert({
      organization_id: organizationId,
      store_id: storeId,
      name: input.name.trim(),
      salt_composition: input.saltComposition ?? null,
      strength: input.strength ?? null,
      dosage_form: input.dosageForm ?? null,
      schedule_classification: input.scheduleClassification ?? null,
      hsn_code: input.hsnCode ?? null,
      manufacturer: input.manufacturer ?? null,
      requires_prescription: input.requiresPrescription ?? false,
      is_active: input.isActive ?? true,
    })
    .select()
    .single()
  if (error) throw new Error(`Medicine creation failed: ${error.message}`)
  return data as PharmacyMedicine
}

export async function updatePharmacyMedicineSupabase(
  organizationId: string,
  storeId: string,
  medicineId: string,
  input: Partial<PharmacyMedicineInput>,
): Promise<PharmacyMedicine> {
  await requireAuth()
  const { data, error } = await supabase
    .from('pharmacy_medicines')
    .update({
      ...(input.name != null ? { name: input.name.trim() } : {}),
      ...(input.saltComposition != null ? { salt_composition: input.saltComposition } : {}),
      ...(input.strength != null ? { strength: input.strength } : {}),
      ...(input.dosageForm != null ? { dosage_form: input.dosageForm } : {}),
      ...(input.scheduleClassification != null ? { schedule_classification: input.scheduleClassification } : {}),
      ...(input.hsnCode != null ? { hsn_code: input.hsnCode } : {}),
      ...(input.manufacturer != null ? { manufacturer: input.manufacturer } : {}),
      ...(input.requiresPrescription != null ? { requires_prescription: input.requiresPrescription } : {}),
      ...(input.isActive != null ? { is_active: input.isActive } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq('id', medicineId)
    .eq('organization_id', organizationId)
    .eq('store_id', storeId)
    .select()
    .single()
  if (error) throw new Error(`Medicine update failed: ${error.message}`)
  return data as PharmacyMedicine
}

/* ------------------------------------------------------------------ */
/* Prescriptions                                                      */
/* ------------------------------------------------------------------ */

export async function listPharmacyPrescriptionsSupabase(
  organizationId: string,
  storeId: string,
): Promise<PharmacyPrescription[]> {
  await requireAuth()
  const { data, error } = await supabase
    .from('pharmacy_prescriptions')
    .select('*')
    .eq('organization_id', organizationId)
    .eq('store_id', storeId)
    .order('issue_date', { ascending: false })
  if (error) throw new Error(`Failed to list prescriptions: ${error.message}`)
  return (data as PharmacyPrescription[]) || []
}

export async function createPharmacyPrescriptionSupabase(
  organizationId: string,
  storeId: string,
  input: PharmacyPrescriptionInput,
): Promise<PharmacyPrescription> {
  await requireAuth()
  if (!input.patientName || !input.patientName.trim()) throw new Error('Patient name is required')
  if (!input.prescriberName || !input.prescriberName.trim()) throw new Error('Prescriber name is required')
  if (!input.prescriberRegistrationNumber || !input.prescriberRegistrationNumber.trim()) {
    throw new Error('Prescriber registration number is required')
  }
  if (!input.medicineName || !input.medicineName.trim()) throw new Error('Medicine name is required')
  const { data, error } = await supabase
    .from('pharmacy_prescriptions')
    .insert({
      organization_id: organizationId,
      store_id: storeId,
      customer_id: input.customerId ?? null,
      patient_name: input.patientName.trim(),
      patient_phone: input.patientPhone ?? null,
      prescriber_name: input.prescriberName.trim(),
      prescriber_registration_number: input.prescriberRegistrationNumber.trim(),
      medicine_name: input.medicineName.trim(),
      medicine_quantity: input.medicineQuantity ?? '',
      issue_date: input.issueDate ?? new Date().toISOString().slice(0, 10),
      expiry_date: input.expiryDate ?? null,
      status: input.status ?? 'active',
    })
    .select()
    .single()
  if (error) throw new Error(`Prescription creation failed: ${error.message}`)
  return data as PharmacyPrescription
}

/* ------------------------------------------------------------------ */
/* Dispensing events                                                  */
/* ------------------------------------------------------------------ */

export async function listPharmacyDispensingEventsSupabase(
  organizationId: string,
  storeId: string,
): Promise<PharmacyDispensingEvent[]> {
  await requireAuth()
  const { data, error } = await supabase
    .from('pharmacy_dispensing_events')
    .select('*')
    .eq('organization_id', organizationId)
    .eq('store_id', storeId)
    .order('dispensed_at', { ascending: false })
  if (error) throw new Error(`Failed to list dispensing events: ${error.message}`)
  return (data as PharmacyDispensingEvent[]) || []
}

export async function createPharmacyDispensingEventSupabase(
  organizationId: string,
  storeId: string,
  input: PharmacyDispensingEventInput,
): Promise<PharmacyDispensingEvent> {
  await requireAuth()
  if (!input.prescriptionId) throw new Error('Prescription is required')
  if (!input.medicineName || !input.medicineName.trim()) throw new Error('Medicine name is required')
  if (!input.batchNumber || !input.batchNumber.trim()) throw new Error('Batch number is required')
  if (input.quantityDispensed == null || input.quantityDispensed <= 0) {
    throw new Error('Quantity dispensed must be greater than zero')
  }
  const user = (await supabase.auth.getUser()).data?.user
  const { data, error } = await supabase
    .from('pharmacy_dispensing_events')
    .insert({
      organization_id: organizationId,
      store_id: storeId,
      prescription_id: input.prescriptionId,
      sale_id: input.saleId ?? null,
      medicine_name: input.medicineName.trim(),
      batch_number: input.batchNumber.trim(),
      expiry_date: input.expiryDate ?? null,
      quantity_dispensed: input.quantityDispensed,
      dispensed_by: user?.id ?? null,
    })
    .select()
    .single()
  if (error) throw new Error(`Dispensing event creation failed: ${error.message}`)
  return data as PharmacyDispensingEvent
}

/* ------------------------------------------------------------------ */
/* Stock batches                                                      */
/* ------------------------------------------------------------------ */

export async function listPharmacyStockBatchesSupabase(
  organizationId: string,
  storeId: string,
): Promise<PharmacyStockBatch[]> {
  await requireAuth()
  const { data, error } = await supabase
    .from('pharmacy_stock_batches')
    .select('*')
    .eq('organization_id', organizationId)
    .eq('store_id', storeId)
    // Postgres ASC ordering places NULLs last by default.
    .order('expiry_date', { ascending: true })
  if (error) throw new Error(`Failed to list stock batches: ${error.message}`)
  return (data as PharmacyStockBatch[]) || []
}

export async function createPharmacyStockBatchSupabase(
  organizationId: string,
  storeId: string,
  input: PharmacyStockBatchInput,
): Promise<PharmacyStockBatch> {
  await requireAuth()
  if (!input.medicineId) throw new Error('Medicine is required')
  if (!input.batchNumber || !input.batchNumber.trim()) throw new Error('Batch number is required')
  const { data, error } = await supabase
    .from('pharmacy_stock_batches')
    .insert({
      organization_id: organizationId,
      store_id: storeId,
      medicine_id: input.medicineId,
      batch_number: input.batchNumber.trim(),
      manufacture_date: input.manufactureDate ?? null,
      expiry_date: input.expiryDate ?? null,
      quantity: input.quantity ?? 0,
      cost_basis: input.costBasis ?? null,
      is_quarantined: input.isQuarantined ?? false,
      is_recalled: input.isRecalled ?? false,
    })
    .select()
    .single()
  if (error) throw new Error(`Stock batch creation failed: ${error.message}`)
  return data as PharmacyStockBatch
}

/* ------------------------------------------------------------------ */
/* Dashboard stats                                                    */
/* ------------------------------------------------------------------ */

export async function getPharmacyDashboardStatsSupabase(
  organizationId: string,
  storeId: string,
): Promise<PharmacyDashboardStats> {
  await requireAuth()
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)
  const thirtyDaysFromNow = new Date(today)
  thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30)

  const [medicinesResult, prescriptionsResult, batchesResult] = await Promise.all([
    supabase.from('pharmacy_medicines')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .eq('is_active', true),
    supabase.from('pharmacy_prescriptions')
      .select('status')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .gte('issue_date', today.toISOString().slice(0, 10))
      .lt('issue_date', tomorrow.toISOString().slice(0, 10)),
    supabase.from('pharmacy_stock_batches')
      .select('quantity, expiry_date')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .eq('is_quarantined', false)
      .eq('is_recalled', false),
  ])
  if (medicinesResult.error) throw new Error(`Medicine stats failed: ${medicinesResult.error.message}`)
  if (prescriptionsResult.error) throw new Error(`Prescription stats failed: ${prescriptionsResult.error.message}`)
  if (batchesResult.error) throw new Error(`Stock batch stats failed: ${batchesResult.error.message}`)

  const medicinesToday = medicinesResult.count ?? 0
  const rows = (prescriptionsResult.data as any[]) || []
  let prescriptionsToday = 0
  let pendingDispensing = 0
  let dispensedToday = 0
  for (const row of rows) {
    prescriptionsToday += 1
    if (row.status === 'dispensed') dispensedToday += 1
    else if (row.status === 'active' || row.status === 'partially_dispensed') pendingDispensing += 1
  }

  const batches = (batchesResult.data as any[]) || []
  let lowStockItems = 0
  let expiringSoonItems = 0
  for (const b of batches) {
    if (b.quantity <= 0) lowStockItems += 1
    if (b.expiry_date && new Date(b.expiry_date) <= thirtyDaysFromNow) expiringSoonItems += 1
  }

  return {
    medicinesToday,
    prescriptionsToday,
    pendingDispensing,
    dispensedToday,
    lowStockItems,
    expiringSoonItems,
  }
}

/* ------------------------------------------------------------------ */
/* Appointments (delegate to shared E12 via RPC)                      */
/* ------------------------------------------------------------------ */

export async function bookPharmacyAppointmentSupabase(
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

export async function reschedulePharmacyAppointmentSupabase(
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

export async function cancelPharmacyAppointmentSupabase(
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
