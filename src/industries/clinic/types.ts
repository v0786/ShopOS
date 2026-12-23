// P10 C02/C03 — Clinic domain types.
//
// Clinic records are segregated from ordinary CRM and bounded to the clinic
// tenant/branch. Patients link to CRM customers only for billing; doctors link
// to shared service_resources (resource_type='doctor').

export type ClinicRole = 'clinic_admin' | 'doctor' | 'receptionist' | 'staff';
export type ConsentType = 'treatment' | 'marketing' | 'data_sharing' | 'sms_reminder';
export type VisitStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';

export interface ClinicPatient {
  id: string
  organizationId: string
  storeId: string
  customerId: string | null
  name: string
  phone: string | null
  email: string | null
  dateOfBirth: string | null
  gender: string | null
  address: string | null
  emergencyContactName: string | null
  emergencyContactPhone: string | null
  registrationDate: string
  isArchived: boolean
  createdAt: string
  updatedAt: string
}

export interface ClinicPatientInput {
  name: string
  phone?: string | null
  email?: string | null
  dateOfBirth?: string | null
  gender?: string | null
  address?: string | null
  emergencyContactName?: string | null
  emergencyContactPhone?: string | null
}

export interface ClinicPatientConsent {
  id: string
  organizationId: string
  patientId: string
  consentType: ConsentType
  granted: boolean
  grantedAt: string
  withdrawnAt: string | null
  source: string
  version: string
  recordedBy: string
  createdAt: string
}

export interface ClinicDoctor {
  id: string
  organizationId: string
  storeId: string
  resourceId: string
  name: string
  specialization: string | null
  registrationNumber: string | null
  phone: string | null
  email: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface ClinicDoctorInput {
  name: string
  specialization?: string | null
  registrationNumber?: string | null
  phone?: string | null
  email?: string | null
  resourceId: string
}

export interface ClinicVisit {
  id: string
  organizationId: string
  storeId: string
  patientId: string
  doctorId: string | null
  appointmentId: string | null
  visitDate: string
  reason: string
  status: VisitStatus
  clinicianNotes: string
  diagnosis: string | null
  createdBy: string
  createdAt: string
  updatedAt: string
}

export interface ClinicVisitInput {
  patientId: string
  doctorId?: string | null
  appointmentId?: string | null
  visitDate?: string
  reason?: string
  status?: VisitStatus
  clinicianNotes?: string
  diagnosis?: string | null
}

export interface ClinicPrescription {
  id: string
  organizationId: string
  storeId: string
  visitId: string
  patientId: string
  doctorId: string
  medicineName: string
  dosage: string
  duration: string
  instructions: string
  issuedAt: string
  createdBy: string
  createdAt: string
}

export interface ClinicPrescriptionInput {
  visitId: string
  patientId: string
  doctorId: string
  medicineName: string
  dosage?: string
  duration?: string
  instructions?: string
}

export interface ClinicQueueEntry {
  id: string
  patientId: string
  patientName: string
  doctorId: string | null
  doctorName: string | null
  appointmentId: string | null
  startsAt: string | null
  endsAt: string | null
  status: VisitStatus
  reason: string
}

export interface ClinicDashboardStats {
  patientsToday: number
  visitsToday: number
  pendingQueue: number
  completedToday: number
}
