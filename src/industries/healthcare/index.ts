/*
 * ShopOS Healthcare — industry module public API (demonstration).
 *
 * All healthcare surfaces here are demonstration-only: synthetic localStorage
 * state, DEMONSTRATION watermarks, role-gated clinical records, and no
 * automated diagnosis. Real clinical operations require an approved backend +
 * compliance review. Production auth, RLS, and entitlements are preserved;
 * this module never replaces them.
 */

export type {
  HCFacilityType,
  HCModuleId,
  HCRoleId,
  HCMotionPreset,
  HCLocale,
  HCThemeMode,
  HCNavRouteId,
  HCBranch,
  HCOrganizationConfig,
  HCStaffMember,
  HCFamilyLink,
  HCConsentRecord,
  HCPatient,
  HCAppointment,
  HCAppointmentType,
  HCQueueStatus,
  HCQueueToken,
  HCVitalsEntry,
  HCPrescriptionItem,
  HCConsultation,
  HCDiagnosticDepartment,
  HCResultFormat,
  HCTestParameter,
  HCDiagnosticTestDefinition,
  HCDiagnosticProfile,
  HCHealthPackage,
  HCSpecimen,
  HCRadiologyOrder,
  HCInvoice,
  HCInsuranceClaim,
  HCBed,
  HCAdmission,
  HCAuditEntry,
  DEMO_WATERMARK_TEXT,
} from './types/healthcare'

export { HCProvider, useHC } from './state/HCContext'
export { CommandCentre } from './components/CommandCentre'
export { PatientsEMR } from './components/PatientsEMR'
export { AppointmentsOPD } from './components/AppointmentsOPD'
export { DiagnosticCatalogue, DiagnosticMarketplace } from './components/DiagnosticCatalogue'
export { LaboratoryIS } from './components/LaboratoryIS'
export { RadiologyIS } from './components/RadiologyIS'
export { PatientPortal } from './components/PatientPortal'
export { HealthcareRoute } from './route'
