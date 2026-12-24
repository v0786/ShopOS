// P17 PH02/PH03 — Pharmacy service layer.
//
// Extends shared E04 catalogue, E05 stock, E06 sales, E09 CRM and E16 audit
// with the pharmacy domain: medicines, prescriptions, dispensing events and
// stock batches. All writes require an authenticated actor (derived from
// auth.uid via the trusted RPCs or the service layer); RLS enforces
// tenant/branch isolation. No client-supplied organization IDs are trusted.
//
// Regulated workflows (prescription capture, restricted-medicine dispensing)
// remain behind the production activation flag (default OFF) until applicable
// licensing/compliance requirements are verified.
import type { DbClient } from '../../modules/scheduling/service'
import {
  bookAppointment,
  rescheduleAppointment,
  cancelAppointment,
} from '../../modules/scheduling/service'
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

function requireActor(actorId: string | null | undefined): string {
  if (!actorId) throw new Error('Not authenticated')
  return actorId
}

/* ------------------------------------------------------------------ */
/* Medicines                                                          */
/* ------------------------------------------------------------------ */

export async function listPharmacyMedicines(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
): Promise<PharmacyMedicine[]> {
  requireActor(actorId)
  const { rows } = await db.query<PharmacyMedicine>(
    `SELECT id, organization_id AS "organizationId", store_id AS "storeId",
            product_id AS "productId", name, salt_composition AS "saltComposition",
            strength, dosage_form AS "dosageForm",
            schedule_classification AS "scheduleClassification", hsn_code AS "hsnCode",
            manufacturer, requires_prescription AS "requiresPrescription",
            is_active AS "isActive", created_at AS "createdAt", updated_at AS "updatedAt"
     FROM public.pharmacy_medicines
     WHERE organization_id = $1::uuid AND store_id = $2::uuid
     ORDER BY name ASC`,
    [organizationId, storeId],
  )
  return rows
}

export async function createPharmacyMedicine(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  input: PharmacyMedicineInput,
): Promise<PharmacyMedicine> {
  requireActor(actorId)
  if (!input.name || !input.name.trim()) {
    throw new Error('Medicine name is required')
  }
  const { rows } = await db.query<PharmacyMedicine>(
    `INSERT INTO public.pharmacy_medicines (
       organization_id, store_id, name, salt_composition, strength, dosage_form,
       schedule_classification, hsn_code, manufacturer, requires_prescription, is_active
     ) VALUES (
       $1::uuid,$2::uuid,$3::text,$4::text,$5::text,$6::text,$7::text,$8::text,
       $9::text,$10::boolean,$11::boolean
     )
     RETURNING id, organization_id AS "organizationId", store_id AS "storeId",
            product_id AS "productId", name, salt_composition AS "saltComposition",
            strength, dosage_form AS "dosageForm",
            schedule_classification AS "scheduleClassification", hsn_code AS "hsnCode",
            manufacturer, requires_prescription AS "requiresPrescription",
            is_active AS "isActive", created_at AS "createdAt", updated_at AS "updatedAt"`,
    [
      organizationId, storeId, input.name.trim(),
      input.saltComposition ?? null, input.strength ?? null, input.dosageForm ?? null,
      input.scheduleClassification ?? null, input.hsnCode ?? null,
      input.manufacturer ?? null, input.requiresPrescription ?? false,
      input.isActive ?? true,
    ],
  )
  if (!rows.length) throw new Error('Medicine creation returned no result')
  return rows[0]
}

export async function updatePharmacyMedicine(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  medicineId: string,
  input: Partial<PharmacyMedicineInput>,
): Promise<PharmacyMedicine> {
  requireActor(actorId)
  const { rows } = await db.query<PharmacyMedicine>(
    `UPDATE public.pharmacy_medicines
     SET name = COALESCE($4::text, name),
         salt_composition = COALESCE($5::text, salt_composition),
         strength = COALESCE($6::text, strength),
         dosage_form = COALESCE($7::text, dosage_form),
         schedule_classification = COALESCE($8::text, schedule_classification),
         hsn_code = COALESCE($9::text, hsn_code),
         manufacturer = COALESCE($10::text, manufacturer),
         requires_prescription = COALESCE($11::boolean, requires_prescription),
         is_active = COALESCE($12::boolean, is_active),
         updated_at = now()
     WHERE id = $1::uuid AND organization_id = $2::uuid AND store_id = $3::uuid
     RETURNING id, organization_id AS "organizationId", store_id AS "storeId",
            product_id AS "productId", name, salt_composition AS "saltComposition",
            strength, dosage_form AS "dosageForm",
            schedule_classification AS "scheduleClassification", hsn_code AS "hsnCode",
            manufacturer, requires_prescription AS "requiresPrescription",
            is_active AS "isActive", created_at AS "createdAt", updated_at AS "updatedAt"`,
    [
      medicineId, organizationId, storeId,
      input.name ?? null, input.saltComposition ?? null, input.strength ?? null,
      input.dosageForm ?? null, input.scheduleClassification ?? null,
      input.hsnCode ?? null, input.manufacturer ?? null,
      input.requiresPrescription ?? null, input.isActive ?? null,
    ],
  )
  if (!rows.length) throw new Error('Medicine not found or update returned no result')
  return rows[0]
}

/* ------------------------------------------------------------------ */
/* Prescriptions                                                      */
/* ------------------------------------------------------------------ */

export async function listPharmacyPrescriptions(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
): Promise<PharmacyPrescription[]> {
  requireActor(actorId)
  const { rows } = await db.query<PharmacyPrescription>(
    `SELECT id, organization_id AS "organizationId", store_id AS "storeId",
            customer_id AS "customerId", patient_name AS "patientName",
            patient_phone AS "patientPhone", prescriber_name AS "prescriberName",
            prescriber_registration_number AS "prescriberRegistrationNumber",
            medicine_name AS "medicineName", medicine_quantity AS "medicineQuantity",
            issue_date AS "issueDate", expiry_date AS "expiryDate", status,
            created_at AS "createdAt", updated_at AS "updatedAt"
     FROM public.pharmacy_prescriptions
     WHERE organization_id = $1::uuid AND store_id = $2::uuid
     ORDER BY issue_date DESC`,
    [organizationId, storeId],
  )
  return rows
}

export async function createPharmacyPrescription(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  input: PharmacyPrescriptionInput,
): Promise<PharmacyPrescription> {
  requireActor(actorId)
  if (!input.patientName || !input.patientName.trim()) {
    throw new Error('Patient name is required')
  }
  if (!input.prescriberName || !input.prescriberName.trim()) {
    throw new Error('Prescriber name is required')
  }
  if (!input.prescriberRegistrationNumber || !input.prescriberRegistrationNumber.trim()) {
    throw new Error('Prescriber registration number is required')
  }
  if (!input.medicineName || !input.medicineName.trim()) {
    throw new Error('Medicine name is required')
  }
  const { rows } = await db.query<PharmacyPrescription>(
    `INSERT INTO public.pharmacy_prescriptions (
       organization_id, store_id, customer_id, patient_name, patient_phone,
       prescriber_name, prescriber_registration_number, medicine_name,
       medicine_quantity, issue_date, expiry_date, status
     ) VALUES (
       $1::uuid,$2::uuid,$3::uuid,$4::text,$5::text,$6::text,$7::text,
       $8::text,$9::text,$10::date,$11::date,$12::text
     )
     RETURNING id, organization_id AS "organizationId", store_id AS "storeId",
            customer_id AS "customerId", patient_name AS "patientName",
            patient_phone AS "patientPhone", prescriber_name AS "prescriberName",
            prescriber_registration_number AS "prescriberRegistrationNumber",
            medicine_name AS "medicineName", medicine_quantity AS "medicineQuantity",
            issue_date AS "issueDate", expiry_date AS "expiryDate", status,
            created_at AS "createdAt", updated_at AS "updatedAt"`,
    [
      organizationId, storeId, input.customerId ?? null,
      input.patientName.trim(), input.patientPhone ?? null,
      input.prescriberName.trim(), input.prescriberRegistrationNumber.trim(),
      input.medicineName.trim(), input.medicineQuantity ?? '',
      input.issueDate ?? new Date().toISOString().slice(0, 10),
      input.expiryDate ?? null, input.status ?? 'active',
    ],
  )
  if (!rows.length) throw new Error('Prescription creation returned no result')
  return rows[0]
}

/* ------------------------------------------------------------------ */
/* Dispensing events                                                  */
/* ------------------------------------------------------------------ */

export async function listPharmacyDispensingEvents(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
): Promise<PharmacyDispensingEvent[]> {
  requireActor(actorId)
  const { rows } = await db.query<PharmacyDispensingEvent>(
    `SELECT id, organization_id AS "organizationId", store_id AS "storeId",
            prescription_id AS "prescriptionId", sale_id AS "saleId",
            medicine_name AS "medicineName", batch_number AS "batchNumber",
            expiry_date AS "expiryDate", quantity_dispensed AS "quantityDispensed",
            dispensed_by AS "dispensedBy", dispensed_at AS "dispensedAt",
            created_at AS "createdAt"
     FROM public.pharmacy_dispensing_events
     WHERE organization_id = $1::uuid AND store_id = $2::uuid
     ORDER BY dispensed_at DESC`,
    [organizationId, storeId],
  )
  return rows
}

export async function createPharmacyDispensingEvent(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  input: PharmacyDispensingEventInput,
): Promise<PharmacyDispensingEvent> {
  requireActor(actorId)
  if (!input.prescriptionId) throw new Error('Prescription is required')
  if (!input.medicineName || !input.medicineName.trim()) {
    throw new Error('Medicine name is required')
  }
  if (!input.batchNumber || !input.batchNumber.trim()) {
    throw new Error('Batch number is required')
  }
  if (input.quantityDispensed == null || input.quantityDispensed <= 0) {
    throw new Error('Quantity dispensed must be greater than zero')
  }
  const { rows } = await db.query<PharmacyDispensingEvent>(
    `INSERT INTO public.pharmacy_dispensing_events (
       organization_id, store_id, prescription_id, sale_id, medicine_name,
       batch_number, expiry_date, quantity_dispensed, dispensed_by
     ) VALUES (
       $1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::text,$6::text,$7::date,
       $8::numeric,$9::uuid
     )
     RETURNING id, organization_id AS "organizationId", store_id AS "storeId",
            prescription_id AS "prescriptionId", sale_id AS "saleId",
            medicine_name AS "medicineName", batch_number AS "batchNumber",
            expiry_date AS "expiryDate", quantity_dispensed AS "quantityDispensed",
            dispensed_by AS "dispensedBy", dispensed_at AS "dispensedAt",
            created_at AS "createdAt"`,
    [
      organizationId, storeId, input.prescriptionId,
      input.saleId ?? null, input.medicineName.trim(),
      input.batchNumber.trim(), input.expiryDate ?? null,
      input.quantityDispensed, actorId,
    ],
  )
  if (!rows.length) throw new Error('Dispensing event creation returned no result')
  return rows[0]
}

/* ------------------------------------------------------------------ */
/* Stock batches                                                      */
/* ------------------------------------------------------------------ */

export async function listPharmacyStockBatches(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
): Promise<PharmacyStockBatch[]> {
  requireActor(actorId)
  const { rows } = await db.query<PharmacyStockBatch>(
    `SELECT id, organization_id AS "organizationId", store_id AS "storeId",
            medicine_id AS "medicineId", batch_number AS "batchNumber",
            manufacture_date AS "manufactureDate", expiry_date AS "expiryDate",
            quantity, cost_basis AS "costBasis",
            is_quarantined AS "isQuarantined", is_recalled AS "isRecalled",
            created_at AS "createdAt", updated_at AS "updatedAt"
     FROM public.pharmacy_stock_batches
     WHERE organization_id = $1::uuid AND store_id = $2::uuid
     ORDER BY expiry_date ASC NULLS LAST, batch_number ASC`,
    [organizationId, storeId],
  )
  return rows
}

export async function createPharmacyStockBatch(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  input: PharmacyStockBatchInput,
): Promise<PharmacyStockBatch> {
  requireActor(actorId)
  if (!input.medicineId) throw new Error('Medicine is required')
  if (!input.batchNumber || !input.batchNumber.trim()) {
    throw new Error('Batch number is required')
  }
  const { rows } = await db.query<PharmacyStockBatch>(
    `INSERT INTO public.pharmacy_stock_batches (
       organization_id, store_id, medicine_id, batch_number, manufacture_date,
       expiry_date, quantity, cost_basis, is_quarantined, is_recalled
     ) VALUES (
       $1::uuid,$2::uuid,$3::uuid,$4::text,$5::date,$6::date,$7::numeric,
       $8::numeric,$9::boolean,$10::boolean
     )
     RETURNING id, organization_id AS "organizationId", store_id AS "storeId",
            medicine_id AS "medicineId", batch_number AS "batchNumber",
            manufacture_date AS "manufactureDate", expiry_date AS "expiryDate",
            quantity, cost_basis AS "costBasis",
            is_quarantined AS "isQuarantined", is_recalled AS "isRecalled",
            created_at AS "createdAt", updated_at AS "updatedAt"`,
    [
      organizationId, storeId, input.medicineId, input.batchNumber.trim(),
      input.manufactureDate ?? null, input.expiryDate ?? null,
      input.quantity ?? 0, input.costBasis ?? null,
      input.isQuarantined ?? false, input.isRecalled ?? false,
    ],
  )
  if (!rows.length) throw new Error('Stock batch creation returned no result')
  return rows[0]
}

/* ------------------------------------------------------------------ */
/* Dashboard stats                                                    */
/* ------------------------------------------------------------------ */

export async function getPharmacyDashboardStats(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
): Promise<PharmacyDashboardStats> {
  requireActor(actorId)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)
  const thirtyDaysFromNow = new Date(today)
  thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30)

  const [medicinesResult, prescriptionsResult, batchesResult] = await Promise.all([
    db.query(
      `SELECT count(*) AS c FROM public.pharmacy_medicines
       WHERE organization_id = $1::uuid AND store_id = $2::uuid AND is_active = true`,
      [organizationId, storeId],
    ),
    db.query(
      `SELECT status, count(*) AS c FROM public.pharmacy_prescriptions
       WHERE organization_id = $1::uuid AND store_id = $2::uuid
         AND issue_date >= $3::date AND issue_date < $4::date
       GROUP BY status`,
      [organizationId, storeId, today.toISOString().slice(0, 10), tomorrow.toISOString().slice(0, 10)],
    ),
    db.query(
      `SELECT count(*) AS c, sum(CASE WHEN quantity <= 0 THEN 1 ELSE 0 END) AS low,
              sum(CASE WHEN expiry_date IS NOT NULL AND expiry_date <= $3::date THEN 1 ELSE 0 END) AS expiring
       FROM public.pharmacy_stock_batches
       WHERE organization_id = $1::uuid AND store_id = $2::uuid
         AND is_quarantined = false AND is_recalled = false`,
      [organizationId, storeId, thirtyDaysFromNow.toISOString().slice(0, 10)],
    ),
  ])

  const medicinesToday = Number(medicinesResult.rows[0]?.c ?? 0)
  let prescriptionsToday = 0
  let pendingDispensing = 0
  let dispensedToday = 0
  for (const row of prescriptionsResult.rows) {
    const count = Number(row.c)
    prescriptionsToday += count
    if (row.status === 'dispensed') dispensedToday = count
    else if (row.status === 'active' || row.status === 'partially_dispensed') pendingDispensing += count
  }

  const lowStockItems = Number(batchesResult.rows[0]?.low ?? 0)
  const expiringSoonItems = Number(batchesResult.rows[0]?.expiring ?? 0)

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
/* Appointments (delegate to shared E12)                              */
/* ------------------------------------------------------------------ */

export async function bookPharmacyAppointment(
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

export async function reschedulePharmacyAppointment(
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

export async function cancelPharmacyAppointment(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  appointmentId: string,
  reason = 'Cancelled',
) {
  return cancelAppointment(db, actorId, organizationId, storeId, appointmentId, reason)
}
