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
  const actorId = await requireAuth()
  if (!input.prescriptionId) throw new Error('Prescription is required')
  if (!input.saleId) {
    throw new Error('A verified sale is required before recording dispensing. Complete the sale through the shared sales flow first.')
  }
  if (!input.medicineName || !input.medicineName.trim()) throw new Error('Medicine name is required')
  if (!input.batchNumber || !input.batchNumber.trim()) throw new Error('Batch number is required')
  if (input.quantityDispensed == null || input.quantityDispensed <= 0) {
    throw new Error('Quantity dispensed must be greater than zero')
  }

  const { data, error } = await supabase.rpc('record_pharmacy_dispensing_event', {
    p_organization_id: organizationId,
    p_store_id: storeId,
    p_prescription_id: input.prescriptionId,
    p_sale_id: input.saleId,
    p_medicine_name: input.medicineName.trim(),
    p_batch_number: input.batchNumber.trim(),
    p_quantity_dispensed: input.quantityDispensed,
    p_expiry_date: input.expiryDate ?? null,
    p_notes: null,
  })
  if (error) throw new Error(`Dispensing event creation failed: ${error.message}`)

  const row = (data ?? {}) as { event_id?: string }
  const eventId = row.event_id
  if (!eventId) {
    throw new Error('Dispensing event creation failed: missing event id from trusted authority')
  }

  const { data: created, error: readError } = await supabase
    .from('pharmacy_dispensing_events')
    .select('*')
    .eq('organization_id', organizationId)
    .eq('store_id', storeId)
    .eq('id', eventId)
    .single()
  if (readError || !created) {
    // Trusted write succeeded; return minimal honest record if scoped read is unavailable.
    return {
      id: eventId,
      organizationId,
      storeId,
      prescriptionId: input.prescriptionId,
      saleId: input.saleId,
      medicineName: input.medicineName.trim(),
      batchNumber: input.batchNumber.trim(),
      expiryDate: input.expiryDate ?? null,
      quantityDispensed: input.quantityDispensed,
      dispensedBy: actorId,
      dispensedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    } as unknown as PharmacyDispensingEvent
  }
  return created as PharmacyDispensingEvent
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
  if (!input.productId) {
    throw new Error('Product is required so stock is received through the shared inventory authority')
  }
  if (!input.batchNumber || !input.batchNumber.trim()) throw new Error('Batch number is required')
  if (input.quantity == null || input.quantity <= 0) {
    throw new Error('Quantity must be greater than zero')
  }

  // Shared E05A authority owns quantity truth. This creates/updates the inventory
  // batch + store_inventory + movements atomically; pharmacy table stores metadata only.
  const receiptPayload = {
    lines: [{
      product_id: input.productId,
      quantity: input.quantity,
      unit_cost: input.costBasis ?? 0,
      batch_number: input.batchNumber.trim(),
      expiry_date: input.expiryDate ?? null,
    }],
    medicine_id: input.medicineId,
  }
  const idempotencyKey = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`
  const requestHash = `pharmacy-stock:${organizationId}:${storeId}:${input.medicineId}:${input.batchNumber.trim()}:${input.quantity}:${input.costBasis ?? 0}:${input.expiryDate ?? ''}`
  const { data: receipt, error: receiptError } = await supabase.rpc('post_stock_receipt', {
    p_organization_id: organizationId,
    p_store_id: storeId,
    p_supplier_name: input.supplierName?.trim() || 'Pharmacy intake',
    p_invoice_number: input.invoiceNumber?.trim() || `PH-${idempotencyKey}`,
    p_invoice_date: new Date().toISOString().slice(0, 10),
    p_intake_method: 'manual',
    p_idempotency_key: idempotencyKey,
    p_request_hash: requestHash,
    p_lines: receiptPayload.lines,
  })
  if (receiptError) throw new Error(`Stock batch creation failed: ${receiptError.message}`)

  const receiptId = (receipt as { receipt_id?: string } | null)?.receipt_id
  if (!receiptId) throw new Error('Stock batch creation failed: missing receipt id from inventory authority')

  const { data: batches, error: batchError } = await supabase
    .from('inventory_batches')
    .select('id, quantity_remaining, is_quarantined, expiry_date, batch_number')
    .eq('organization_id', organizationId)
    .eq('store_id', storeId)
    .eq('batch_number', input.batchNumber.trim())
    .order('created_at', { ascending: false })
    .limit(1)
  if (batchError || !batches?.[0]?.id) {
    throw new Error(`Stock batch creation failed: ${batchError?.message ?? 'inventory batch not found after receipt'}`)
  }
  const inventoryBatch = batches[0] as { id: string }

  const { data, error } = await supabase.rpc('record_pharmacy_stock_batch_metadata', {
    p_organization_id: organizationId,
    p_store_id: storeId,
    p_medicine_id: input.medicineId,
    p_inventory_batch_id: inventoryBatch.id,
    p_manufacture_date: input.manufactureDate ?? null,
    p_cost_basis: input.costBasis ?? null,
  })
  if (error) throw new Error(`Stock batch metadata linkage failed: ${error.message}`)

  const row = (data ?? {}) as { id?: string }
  if (!row.id) throw new Error('Stock batch metadata linkage failed: missing id')
  const { data: created, error: readError } = await supabase
    .from('pharmacy_stock_batches')
    .select('*')
    .eq('organization_id', organizationId)
    .eq('store_id', storeId)
    .eq('id', row.id)
    .single()
  if (readError || !created) {
    throw new Error(`Stock batch metadata linkage failed: ${readError?.message ?? 'created row not readable'}`)
  }
  return created as PharmacyStockBatch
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
