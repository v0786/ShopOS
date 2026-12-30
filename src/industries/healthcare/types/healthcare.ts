/*
 * ShopOS Healthcare — domain types (demonstration module).
 *
 * These types describe the healthcare/clinic demonstration surface only.
 * They are deliberately namespaced under the healthcare industry so they never
 * collide with production ShopOS domain types (clinic, grocery, pharmacy, …).
 *
 * Regulatory rules:
 *  - Synthetic/demonstration data only. No real patient data.
 *  - No automated diagnosis, treatment, dosage, triage, or imaging interpretation.
 *  - Every medical document preview carries the DEMONSTRATION watermark.
 *  - Real clinical operations require an approved backend + compliance review.
 */

export type HCFacilityType =
  | 'independent_doctor'
  | 'clinic'
  | 'polyclinic'
  | 'pathology_lab'
  | 'diagnostic_centre'
  | 'radiology_centre'
  | 'nursing_home'
  | 'hospital';

export type HCModuleId =
  | 'opd'
  | 'emr'
  | 'lab'
  | 'radiology'
  | 'ipd'
  | 'emergency'
  | 'icu'
  | 'ot'
  | 'maternity'
  | 'blood_bank'
  | 'pharmacy_bridge'
  | 'billing'
  | 'insurance'
  | 'inventory'
  | 'housekeeping'
  | 'patient_portal';

export type HCRoleId =
  | 'healthcare_owner'
  | 'hospital_administrator'
  | 'medical_superintendent'
  | 'general_physician'
  | 'specialist_doctor'
  | 'surgeon'
  | 'anesthesiologist'
  | 'visiting_consultant'
  | 'receptionist'
  | 'nurse'
  | 'head_nurse'
  | 'ward_assistant'
  | 'emergency_staff'
  | 'lab_technician'
  | 'pathologist'
  | 'phlebotomist'
  | 'radiologist'
  | 'radiology_technician'
  | 'pharmacist'
  | 'billing_executive'
  | 'insurance_tpa_executive'
  | 'housekeeping_staff'
  | 'inventory_manager'
  | 'patient';

export type HCMotionPreset = 'expressive' | 'professional' | 'performance';
export type HCLocale = 'en' | 'hi' | 'mr';
export type HCThemeMode = 'light' | 'dark';

export type HCNavRouteId =
  | 'landing'
  | 'command'
  | 'patients'
  | 'appointments'
  | 'opd'
  | 'vitals'
  | 'consultation'
  | 'catalogue'
  | 'marketplace'
  | 'lab'
  | 'home_collection'
  | 'radiology'
  | 'ipd'
  | 'beds'
  | 'emergency'
  | 'icu'
  | 'ot'
  | 'specialties'
  | 'maternity'
  | 'blood_bank'
  | 'discharge'
  | 'billing'
  | 'insurance'
  | 'inventory'
  | 'housekeeping'
  | 'communications'
  | 'privacy'
  | 'analytics'
  | 'patient_portal'
  | 'onboarding';

export interface HCBranch {
  id: string;
  name: string;
  code: string;
  city: string;
  address: string;
  phone: string;
  operatingHours: string;
  roomsCount: number;
  bedsCount: number;
  hasLab: boolean;
  hasRadiology: boolean;
  hasPharmacy: boolean;
}

export interface HCOrganizationConfig {
  name: string;
  facilityType: HCFacilityType;
  primaryBranchId: string;
  specializations: string[];
  departments: string[];
  consultationRooms: number;
  totalBeds: number;
  hasLab: boolean;
  hasRadiology: boolean;
  hasPharmacy: boolean;
  operatingHours: string;
  enabledModules: HCModuleId[];
  subscriptionReadOnly: boolean;
}

export interface HCStaffMember {
  id: string;
  name: string;
  role: HCRoleId;
  department: string;
  branchId: string;
  wardScope?: string;
  roomAssigned?: string;
  onDuty: boolean;
  availableSlots: string[];
  onLeaveDates: string[];
}

export interface HCFamilyLink {
  patientId: string;
  name: string;
  relationship: string;
  authorizedForPortal: boolean;
}

export interface HCConsentRecord {
  id: string;
  category: 'general_care' | 'diagnostic_testing' | 'data_sharing' | 'teleconsult' | 'reproductive_privacy' | 'research_opt_in';
  label: string;
  granted: boolean;
  updatedAt: string;
  note: string;
}

export interface HCPatient {
  id: string;
  uhid: string;
  fullName: string;
  dob: string;
  age: number;
  gender: 'Female' | 'Male' | 'Other' | 'Prefer not to say';
  phone: string;
  email: string;
  address: string;
  preferredLanguage: HCLocale;
  emergencyContactName: string;
  emergencyContactPhone: string;
  guardianOrDependant: string;
  bloodGroup: 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'Unknown';
  allergies: string[];
  existingConditions: string[];
  previousSurgeries: string[];
  currentMedications: string[];
  insuranceProvider: string;
  policyNumber: string;
  referralSource: string;
  branchId: string;
  assignedDoctorId: string;
  confidentialFlag: boolean;
  familyLinks: HCFamilyLink[];
  consents: HCConsentRecord[];
  registeredAt: string;
}

export type HCAppointmentType =
  | 'new_consultation'
  | 'follow_up'
  | 'walk_in'
  | 'specialist'
  | 'teleconsult'
  | 'diagnostic'
  | 'procedure';

export interface HCAppointment {
  id: string;
  patientId: string;
  doctorId: string;
  department: string;
  branchId: string;
  room: string;
  date: string; // YYYY-MM-DD
  timeSlot: string; // HH:mm
  durationMinutes: number;
  type: HCAppointmentType;
  status: 'scheduled' | 'checked_in' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
  fee: number;
  notes: string;
}

export type HCQueueStatus =
  | 'registered'
  | 'checked_in'
  | 'waiting'
  | 'vitals_pending'
  | 'ready_for_consultation'
  | 'called'
  | 'in_consultation'
  | 'completed'
  | 'on_hold';

export interface HCQueueToken {
  id: string;
  tokenNumber: string;
  appointmentId?: string;
  patientId: string;
  doctorId: string;
  department: string;
  room: string;
  status: HCQueueStatus;
  checkedInAt: string;
  feeCollected: boolean;
  consultationFee: number;
}

export interface HCVitalsEntry {
  id: string;
  patientId: string;
  recordedAt: string;
  recordedBy: string;
  heightCm?: number;
  weightKg?: number;
  temperatureC?: number;
  systolicBp?: number;
  diastolicBp?: number;
  pulseBpm?: number;
  respiratoryRate?: number;
  spo2Percent?: number;
  bloodGlucoseMgDl?: number;
  staffNotes: string;
  clinicianEnteredAlert?: string;
}

export interface HCPrescriptionItem {
  id: string;
  medicineName: string;
  strength: string;
  dose: string;
  route: string;
  frequency: string;
  duration: string;
  quantity: number;
  instructions: string;
}

export interface HCConsultation {
  id: string;
  patientId: string;
  doctorId: string;
  branchId: string;
  date: string;
  status: 'draft' | 'in_progress' | 'completed';
  chiefComplaint: string;
  symptoms: string;
  examination: string;
  soapSubjective: string;
  soapObjective: string;
  soapAssessment: string;
  soapPlan: string;
  clinicianDiagnosis: string;
  treatmentPlan: string;
  followUpInstructions: string;
  followUpDate?: string;
  referralDepartment?: string;
  prescriptions: HCPrescriptionItem[];
  labOrderIds: string[];
  radiologyOrderIds: string[];
}

export type HCDiagnosticDepartment =
  | 'Hematology'
  | 'Diabetes & Metabolic'
  | 'Thyroid & Endocrine'
  | 'Liver Function'
  | 'Kidney Function'
  | 'Lipid & Cardiac'
  | 'Vitamins & Minerals'
  | 'Electrolytes'
  | 'Hormones'
  | 'Infectious Disease'
  | 'Urine'
  | 'Stool'
  | 'Microbiology'
  | 'Histopathology'
  | 'Cytology'
  | 'Molecular Diagnostics'
  | 'Radiology'
  | 'Cardiology'
  | 'Pulmonology'
  | 'Neurology'
  | 'Immunology'
  | 'Health Package'
  | 'Pathology'
  | 'Therapeutic Drug Monitoring';

export type HCResultFormat = 'numeric' | 'tabular' | 'categorical' | 'descriptive' | 'culture-report' | 'imaging-report';

export interface HCTestParameter {
  name: string;
  unit: string;
  format?: HCResultFormat;
  method?: string;
}

export interface HCDiagnosticTestDefinition {
  id: string;
  code: string;
  name: string;
  shortName: string;
  department: HCDiagnosticDepartment;
  category: string;
  subcategory: string;
  specimen: string;
  container: string;
  unit: string;
  price: number;
  tatHours: number;
  fasting?: boolean;
  aliases: string[];
  altNames: string[];
  format: HCResultFormat;
  /** Analysis method; the auto-generated seed uses `null` until lab review fills it in. */
  method?: string | null;
  prep?: string;
  home?: boolean;
  rx?: boolean;
  popular?: boolean;
  confidential?: boolean;
  isRadiology: boolean;
  params: HCTestParameter[];
}

export interface HCDiagnosticProfile {
  id: string;
  name: string;
  tests: string[]; // test ids
  category: string;
  price: number;
}

export interface HCHealthPackage {
  id: string;
  name: string;
  tests: string[];
  price: number;
  description: string;
}

export interface HCSpecimen {
  id: string;
  patientId: string;
  branchId: string;
  collectedAt: string;
  status: 'ordered' | 'collection_pending' | 'collected' | 'in_transit' | 'received' | 'accessioned' | 'processing' | 'result_entered' | 'verification_pending' | 'verified' | 'released' | 'rejected' | 'recollection_required' | 'insufficient_specimen' | 'cancelled' | 'on_hold' | 'referred_external';
  results: { parameterId: string; value: string; technicianNote?: string; reviewFlag?: boolean }[];
  barcode: string;
}

export interface HCRadiologyOrder {
  id: string;
  patientId: string;
  testId: string;
  modality: string;
  investigationName: string;
  orderedByDoctorId: string;
  scheduledDate: string;
  scheduledTime: string;
  status: 'requested' | 'scheduled' | 'checked_in' | 'preparation_pending' | 'in_progress' | 'imaging_completed' | 'report_drafting' | 'verification_pending' | 'report_released';
  technicianName: string;
  radiologistName: string;
  findingsDraft: string;
  impressionDraft: string;
  confidential: boolean;
  price: number;
}

export interface HCInvoice {
  id: string;
  patientId: string;
  branchId: string;
  date: string;
  lineItems: { description: string; quantity: number; unitPrice: number; amount: number }[];
  subtotal: number;
  tax: number;
  total: number;
  status: 'draft' | 'issued' | 'paid' | 'partially_paid' | 'voided' | 'refunded';
  paymentMode?: string;
}

export interface HCInsuranceClaim {
  id: string;
  patientId: string;
  invoiceId: string;
  tpa: string;
  status: 'submitted' | 'preauth' | 'approved' | 'partial' | 'rejected' | 'settled';
  amount: number;
  settledAmount: number;
}

export interface HCBed {
  id: string;
  ward: string;
  room: string;
  bedNumber: string;
  status: 'vacant' | 'occupied' | 'dirty' | 'maintenance' | 'reserved';
  patientId?: string;
  admittedAt?: string;
}

export interface HCAdmission {
  id: string;
  patientId: string;
  bedId: string;
  branchId: string;
  admittedAt: string;
  dischargedAt?: string;
  status: 'admitted' | 'transferred' | 'discharged';
  diagnosis?: string;
}

export interface HCAuditEntry {
  id: string;
  resource: string;
  action: string;
  actorId: string;
  actorRole: HCRoleId;
  at: string;
  details?: string;
}

export const DEMO_WATERMARK_TEXT = 'DEMONSTRATION — NOT VALID FOR CLINICAL USE';
