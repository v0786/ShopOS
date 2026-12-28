// P17 PH02/PH03 — Pharmacy domain types.
//
// Pharmacy records are segregated from ordinary CRM and bounded to the
// pharmacy tenant/branch. Customers link to CRM customers only for billing;
// medicines link to shared products (E04 catalogue); dispensing events link
// to shared sales (E06) once billed.
//
// Production activation of regulated workflows remains OFF until applicable
// licensing/compliance requirements are verified. Synthetic data only in
// tests.

export type PharmacyRole =
  | 'pharmacy_admin'
  | 'pharmacist'
  | 'dispenser'
  | 'staff';

export type MedicineSchedule =
  | 'H'
  | 'H1'
  | 'X'
  | 'OTC'
  | 'exempt';

export type DosageForm =
  | 'tablet'
  | 'capsule'
  | 'syrup'
  | 'injection'
  | 'ointment'
  | 'drop'
  | 'inhaler'
  | 'other';

export type PrescriptionStatus =
  | 'active'
  | 'dispensed'
  | 'partially_dispensed'
  | 'expired'
  | 'cancelled';

export interface PharmacyMedicine {
  id: string
  organizationId: string
  storeId: string
  productId: string | null
  name: string
  saltComposition: string | null
  strength: string | null
  dosageForm: DosageForm | null
  scheduleClassification: MedicineSchedule | null
  hsnCode: string | null
  manufacturer: string | null
  requiresPrescription: boolean
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface PharmacyMedicineInput {
  name: string
  saltComposition?: string | null
  strength?: string | null
  dosageForm?: DosageForm | null
  scheduleClassification?: MedicineSchedule | null
  hsnCode?: string | null
  manufacturer?: string | null
  requiresPrescription?: boolean
  isActive?: boolean
}

export interface PharmacyPrescription {
  id: string
  organizationId: string
  storeId: string
  customerId: string | null
  patientName: string
  patientPhone: string | null
  prescriberName: string
  prescriberRegistrationNumber: string
  medicineName: string
  medicineQuantity: string
  issueDate: string
  expiryDate: string | null
  status: PrescriptionStatus
  createdAt: string
  updatedAt: string
}

export interface PharmacyPrescriptionInput {
  customerId?: string | null
  patientName: string
  patientPhone?: string | null
  prescriberName: string
  prescriberRegistrationNumber: string
  medicineName: string
  medicineQuantity?: string
  issueDate?: string
  expiryDate?: string | null
  status?: PrescriptionStatus
}

export interface PharmacyDispensingEvent {
  id: string
  organizationId: string
  storeId: string
  prescriptionId: string
  saleId: string | null
  medicineName: string
  batchNumber: string
  expiryDate: string | null
  quantityDispensed: number
  dispensedBy: string
  dispensedAt: string
  createdAt: string
}

export interface PharmacyDispensingEventInput {
  prescriptionId: string
  saleId?: string | null
  medicineName: string
  batchNumber: string
  expiryDate?: string | null
  quantityDispensed: number
}

export interface PharmacyStockBatch {
  id: string
  organizationId: string
  storeId: string
  medicineId: string
  batchNumber: string
  manufactureDate: string | null
  expiryDate: string | null
  quantity: number
  costBasis: number | null
  isQuarantined: boolean
  isRecalled: boolean
  createdAt: string
  updatedAt: string
}

export interface PharmacyStockBatchInput {
  medicineId: string
  productId?: string
  batchNumber: string
  manufactureDate?: string | null
  expiryDate?: string | null
  quantity?: number
  costBasis?: number | null
  isQuarantined?: boolean
  isRecalled?: boolean
  supplierName?: string | null
  invoiceNumber?: string | null
}

export interface PharmacyDashboardStats {
  medicinesToday: number
  prescriptionsToday: number
  pendingDispensing: number
  dispensedToday: number
  lowStockItems: number
  expiringSoonItems: number
}
