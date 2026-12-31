# Current source index — pharmacy

Pinned to 8c5d0e16e355ddd8e7134e0e3e6c3839c69a31a9. Static TypeScript AST; line numbers may drift after edits. Use the actual source and its callers. Imports include external modules; symbols include local declarations and types. Not a reachability or semantic proof. See [runbook](README.md).

### [`src/industries/pharmacy/index.ts:1`](../../src/industries/pharmacy/index.ts#L1) (48 lines)

Imports/re-exports: `./types`, `./service`, `./service.supabase`, `./route`


### [`src/industries/pharmacy/route.tsx:1`](../../src/industries/pharmacy/route.tsx#L1) (236 lines)

Imports/re-exports: `react`, `../../app/providers/workspace-provider`, `../../shared/ui`, `../../shared/patterns`, `../../shared/i18n/translations`, `../../shared/tokens`, `./service.supabase`

Symbols (declarations, not evidence of behavior):
- L21 local `MedicineRow`
- L29 local `PrescriptionRow`
- L38 local `StockBatchRow`
- L47 export `PharmacyRoute({ locale }: { locale: Locale })`
- L123 local `isRestricted(m: MedicineRow)`


### [`src/industries/pharmacy/service.supabase.ts:1`](../../src/industries/pharmacy/service.supabase.ts#L1) (506 lines)

Imports/re-exports: `../../lib/supabase`, `../../modules/scheduling/service`, `./types`

Symbols (declarations, not evidence of behavior):
- L23 local `requireAuth(): Promise<string>`
- L30 local `supabaseDb(): DbClient`
- L63 local `db`
- L69 export `listPharmacyMedicinesSupabase(organizationId: string, storeId: string): Promise<PharmacyMedicine[]>`
- L85 export `createPharmacyMedicineSupabase(organizationId: string, storeId: string, input: PharmacyMedicineInput): Promise<PharmacyMedicine>`
- L113 export `updatePharmacyMedicineSupabase(organizationId: string, storeId: string, medicineId: string, input: Partial<PharmacyMedicineInput>): Promise<PharmacyMedicine>`
- L147 export `listPharmacyPrescriptionsSupabase(organizationId: string, storeId: string): Promise<PharmacyPrescription[]>`
- L162 export `createPharmacyPrescriptionSupabase(organizationId: string, storeId: string, input: PharmacyPrescriptionInput): Promise<PharmacyPrescription>`
- L200 export `listPharmacyDispensingEventsSupabase(organizationId: string, storeId: string): Promise<PharmacyDispensingEvent[]>`
- L215 export `createPharmacyDispensingEventSupabase(organizationId: string, storeId: string, input: PharmacyDispensingEventInput): Promise<PharmacyDispensingEvent>`
- L281 export `listPharmacyStockBatchesSupabase(organizationId: string, storeId: string): Promise<PharmacyStockBatch[]>`
- L297 export `createPharmacyStockBatchSupabase(organizationId: string, storeId: string, input: PharmacyStockBatchInput): Promise<PharmacyStockBatch>`
- L386 export `getPharmacyDashboardStatsSupabase(organizationId: string, storeId: string): Promise<PharmacyDashboardStats>`
- L454 export `bookPharmacyAppointmentSupabase(organizationId: string, storeId: string, input: { resourceId: string startsAt: string endsAt: string customerId?: string \| null serviceProductId?: string \| null status?: 'hold' \| 'booked' timezone?: string notes?: string })`
- L480 export `reschedulePharmacyAppointmentSupabase(organizationId: string, storeId: string, appointmentId: string, newStartsAt: string, newEndsAt: string)`
- L494 export `cancelPharmacyAppointmentSupabase(organizationId: string, storeId: string, appointmentId: string, reason = 'Cancelled')`

Literal transport calls (dynamic names / SQL strings require reading service):
- L74 `supabase
    .from(pharmacy_medicines)`
- L92 `supabase
    .from(pharmacy_medicines)`
- L120 `supabase
    .from(pharmacy_medicines)`
- L152 `supabase
    .from(pharmacy_prescriptions)`
- L174 `supabase
    .from(pharmacy_prescriptions)`
- L205 `supabase
    .from(pharmacy_dispensing_events)`
- L231 `supabase.rpc(record_pharmacy_dispensing_event)` named args: `p_organization_id, p_store_id, p_prescription_id, p_sale_id, p_medicine_name, p_batch_number, p_quantity_dispensed, p_expiry_date, p_notes`
- L250 `supabase
    .from(pharmacy_dispensing_events)`
- L286 `supabase
    .from(pharmacy_stock_batches)`
- L328 `supabase.rpc(post_stock_receipt)` named args: `p_organization_id, p_store_id, p_supplier_name, p_invoice_number, p_invoice_date, p_intake_method, p_idempotency_key, p_request_hash, p_lines`
- L344 `supabase
    .from(inventory_batches)`
- L357 `supabase.rpc(record_pharmacy_stock_batch_metadata)` named args: `p_organization_id, p_store_id, p_medicine_id, p_inventory_batch_id, p_manufacture_date, p_cost_basis`
- L369 `supabase
    .from(pharmacy_stock_batches)`
- L399 `supabase.from(pharmacy_medicines)`
- L404 `supabase.from(pharmacy_prescriptions)`
- L410 `supabase.from(pharmacy_stock_batches)`


### [`src/industries/pharmacy/service.ts:1`](../../src/industries/pharmacy/service.ts#L1) (456 lines)

Imports/re-exports: `../../modules/scheduling/service`, `./types`

Symbols (declarations, not evidence of behavior):
- L30 local `requireActor(actorId: string \| null \| undefined): string`
- L39 export `listPharmacyMedicines(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string): Promise<PharmacyMedicine[]>`
- L61 export `createPharmacyMedicine(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, input: PharmacyMedicineInput): Promise<PharmacyMedicine>`
- L98 export `updatePharmacyMedicine(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, medicineId: string, input: Partial<PharmacyMedicineInput>): Promise<PharmacyMedicine>`
- L142 export `listPharmacyPrescriptions(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string): Promise<PharmacyPrescription[]>`
- L165 export `createPharmacyPrescription(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, input: PharmacyPrescriptionInput): Promise<PharmacyPrescription>`
- L218 export `listPharmacyDispensingEvents(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string): Promise<PharmacyDispensingEvent[]>`
- L240 export `createPharmacyDispensingEvent(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, input: PharmacyDispensingEventInput): Promise<PharmacyDispensingEvent>`
- L287 export `listPharmacyStockBatches(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string): Promise<PharmacyStockBatch[]>`
- L309 export `createPharmacyStockBatch(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, input: PharmacyStockBatchInput): Promise<PharmacyStockBatch>`
- L350 export `getPharmacyDashboardStats(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string): Promise<PharmacyDashboardStats>`
- L415 export `bookPharmacyAppointment(db: DbClient, actorId: string \| null \| undefined, input: { organizationId: string storeId: string resourceId: string startsAt: string endsAt: string customerId?: string \| null serviceProductId?: string \| null status?: 'hold' \| 'booked' timezone?: string notes?: string })`
- L434 export `reschedulePharmacyAppointment(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, appointmentId: string, newStartsAt: string, newEndsAt: string)`
- L446 export `cancelPharmacyAppointment(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, appointmentId: string, reason = 'Cancelled')`


### [`src/industries/pharmacy/types.ts:1`](../../src/industries/pharmacy/types.ts#L1) (165 lines)

Symbols (declarations, not evidence of behavior):
- L12 export `PharmacyRole`
- L18 export `MedicineSchedule`
- L25 export `DosageForm`
- L35 export `PrescriptionStatus`
- L42 export `PharmacyMedicine`
- L60 export `PharmacyMedicineInput`
- L72 export `PharmacyPrescription`
- L90 export `PharmacyPrescriptionInput`
- L103 export `PharmacyDispensingEvent`
- L118 export `PharmacyDispensingEventInput`
- L127 export `PharmacyStockBatch`
- L143 export `PharmacyStockBatchInput`
- L157 export `PharmacyDashboardStats`
