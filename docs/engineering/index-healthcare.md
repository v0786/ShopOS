# Current source index — healthcare

Pinned to 8c5d0e16e355ddd8e7134e0e3e6c3839c69a31a9. Static TypeScript AST; line numbers may drift after edits. Use the actual source and its callers. Imports include external modules; symbols include local declarations and types. Not a reachability or semantic proof. See [runbook](README.md).

### [`src/industries/healthcare/components/AppointmentsOPD.tsx:1`](../../src/industries/healthcare/components/AppointmentsOPD.tsx#L1) (219 lines)

Imports/re-exports: `react`, `lucide-react`, `../../../shared/ui`, `../state/HCContext`, `./Primitives`, `../types/healthcare`

Symbols (declarations, not evidence of behavior):
- L19 export `AppointmentsOPD({ initialMode = 'appointments' }: { initialMode?: 'appointments' \| 'opd' })`
- L39 local `handleBook(e: FormEvent)`
- L62 local `handleCheckIn(appointmentId: string)`


### [`src/industries/healthcare/components/CommandCentre.tsx:1`](../../src/industries/healthcare/components/CommandCentre.tsx#L1) (114 lines)

Imports/re-exports: `react`, `lucide-react`, `../../../shared/ui`, `../../../components/StatCard`, `../state/HCContext`, `./Primitives`, `../types/healthcare`

Symbols (declarations, not evidence of behavior):
- L18 export `CommandCentre()`


### [`src/industries/healthcare/components/DiagnosticCatalogue.tsx:1`](../../src/industries/healthcare/components/DiagnosticCatalogue.tsx#L1) (191 lines)

Imports/re-exports: `react`, `lucide-react`, `../../../shared/ui`, `../state/HCContext`, `./Primitives`, `../types/healthcare`

Symbols (declarations, not evidence of behavior):
- L18 export `DiagnosticCatalogue()`
- L40 local `inCart(id: string)`
- L41 local `toggleCart(id: string)`
- L128 export `DiagnosticMarketplace()`


### [`src/industries/healthcare/components/LaboratoryIS.tsx:1`](../../src/industries/healthcare/components/LaboratoryIS.tsx#L1) (153 lines)

Imports/re-exports: `react`, `lucide-react`, `../../../shared/ui`, `../state/HCContext`, `./Primitives`, `../types/healthcare`

Symbols (declarations, not evidence of behavior):
- L18 export `LaboratoryIS({ initialTab = 'reception' }: { initialTab?: 'reception' \| 'results' \| 'verify' })`
- L39 local `handleRelease(id: string)`
- L43 local `handleReject(id: string)`


### [`src/industries/healthcare/components/PatientPortal.tsx:1`](../../src/industries/healthcare/components/PatientPortal.tsx#L1) (182 lines)

Imports/re-exports: `react`, `lucide-react`, `../../../shared/ui`, `../state/HCContext`, `./Primitives`, `../types/healthcare`

Symbols (declarations, not evidence of behavior):
- L18 local `PortalTab`
- L20 export `PatientPortal()`


### [`src/industries/healthcare/components/PatientsEMR.tsx:1`](../../src/industries/healthcare/components/PatientsEMR.tsx#L1) (250 lines)

Imports/re-exports: `react`, `lucide-react`, `../../../shared/ui`, `../../../shared/patterns`, `../state/HCContext`, `./Primitives`, `../types/healthcare`

Symbols (declarations, not evidence of behavior):
- L25 local `EMR_TABS`
- L31 local `EmrTab`
- L33 export `PatientsEMR()`
- L68 local `handleRegSubmit(e: FormEvent)`


### [`src/industries/healthcare/components/Primitives.tsx:1`](../../src/industries/healthcare/components/Primitives.tsx#L1) (207 lines)

Imports/re-exports: `react`, `lucide-react`, `../../../shared/ui`, `../types/healthcare`

Symbols (declarations, not evidence of behavior):
- L18 export `DemoBannerProps`
- L24 export `DemoBanner({ compact = false, message, className = '' }: DemoBannerProps)`
- L37 export `UHIDBadgeProps`
- L42 export `UHIDBadge({ uhid, compact = false }: UHIDBadgeProps)`
- L54 export `SectionHeaderProps`
- L60 export `SectionHeader({ title, subtitle, action }: SectionHeaderProps)`
- L76 export `ModalShellProps`
- L83 export `ModalShell({ open, onClose, title, children }: ModalShellProps)`
- L102 export `StatusTextProps`
- L107 local `HC_TONE`
- L115 export `StatusText({ label, tone = 'neutral' }: StatusTextProps)`
- L123 export `RestrictedScreenProps`
- L129 export `RestrictedScreen({ title, description, onUnlock }: RestrictedScreenProps)`
- L150 export `BarcodePreviewProps`
- L154 export `BarcodePreview({ value }: BarcodePreviewProps)`
- L165 export `QRPlaceholderProps`
- L169 export `QRPlaceholder({ label = 'Scan to verify report' }: QRPlaceholderProps)`
- L180 export `PrintActionProps`
- L185 export `PrintAction({ onPrint, label = 'Print' }: PrintActionProps)`
- L194 export `DownloadActionProps`
- L199 export `DownloadAction({ onDownload, label = 'Download' }: DownloadActionProps)`


### [`src/industries/healthcare/components/RadiologyIS.tsx:1`](../../src/industries/healthcare/components/RadiologyIS.tsx#L1) (136 lines)

Imports/re-exports: `react`, `lucide-react`, `../../../shared/ui`, `../state/HCContext`, `./Primitives`, `../types/healthcare`

Symbols (declarations, not evidence of behavior):
- L18 export `RadiologyIS()`
- L31 local `handleCreate(e: FormEvent)`


### [`src/industries/healthcare/data/diagnosticCatalogue.seed.ts:1`](../../src/industries/healthcare/data/diagnosticCatalogue.seed.ts#L1) (5 lines)

Imports/re-exports: `../types/healthcare`

Symbols (declarations, not evidence of behavior):
- L3 export `HC_DIAGNOSTIC_TEST_CATALOGUE`
- L4 export `HC_DIAGNOSTIC_CATALOGUE_META`


### [`src/industries/healthcare/index.ts:1`](../../src/industries/healthcare/index.ts#L1) (57 lines)

Imports/re-exports: `./types/healthcare`, `./state/HCContext`, `./components/CommandCentre`, `./components/PatientsEMR`, `./components/AppointmentsOPD`, `./components/DiagnosticCatalogue`, `./components/LaboratoryIS`, `./components/RadiologyIS`, `./components/PatientPortal`, `./route`


### [`src/industries/healthcare/route.tsx:1`](../../src/industries/healthcare/route.tsx#L1) (123 lines)

Imports/re-exports: `react`, `../../app/providers/workspace-provider`, `../../app/router`, `../../shared/ui`, `../../shared/patterns`, `./state/HCContext`, `./index`, `./components/Primitives`

Symbols (declarations, not evidence of behavior):
- L30 local `WORKSPACES`
- L41 export `HealthcareRoute()`


### [`src/industries/healthcare/state/HCContext.tsx:1`](../../src/industries/healthcare/state/HCContext.tsx#L1) (516 lines)

Imports/re-exports: `react`, `../types/healthcare`, `../data/diagnosticCatalogue.seed`

Symbols (declarations, not evidence of behavior):
- L48 export `HC_DEMO_STORAGE_PREFIX`
- L49 export `HC_DEMO_SCHEMA_VERSION`
- L50 export `HC_DEMO_WATERMARK`
- L52 export `HCDemoScope`
- L59 local `HCDemoState`
- L80 local `HCContextValue`
- L126 local `HCContext`
- L128 local `hasWindow()`
- L132 local `normalizeScopePart(value: string)`
- L136 export `buildHCDemoStorageKey(scope: HCDemoScope)`
- L146 local `isRecord(value: unknown): value is Record<string, unknown>`
- L150 local `sameScope(a: unknown, b: HCDemoScope): a is HCDemoScope`
- L159 local `readArray(value: unknown): T[]`
- L163 local `isSafeDemoState(value: unknown, scope: HCDemoScope): value is HCDemoState`
- L175 local `clearScopedDemoState(storageKey: string)`
- L184 export `clearAllHealthcareDemoState()`
- L200 local `loadDemo(scope: HCDemoScope): HCDemoState \| null`
- L218 local `saveDemo(state: HCDemoState)`
- L228 export `HCProvider({ children, scope, }: { children: ReactNode; scope: HCDemoScope; })`
- L511 export `useHC()`


### [`src/industries/healthcare/types/healthcare.ts:1`](../../src/industries/healthcare/types/healthcare.ts#L1) (458 lines)

Symbols (declarations, not evidence of behavior):
- L15 export `HCFacilityType`
- L25 export `HCModuleId`
- L43 export `HCRoleId`
- L69 export `HCMotionPreset`
- L70 export `HCLocale`
- L71 export `HCThemeMode`
- L73 export `HCNavRouteId`
- L105 export `HCBranch`
- L120 export `HCOrganizationConfig`
- L136 export `HCStaffMember`
- L149 export `HCFamilyLink`
- L156 export `HCConsentRecord`
- L165 export `HCPatient`
- L195 export `HCAppointmentType`
- L204 export `HCAppointment`
- L220 export `HCQueueStatus`
- L231 export `HCQueueToken`
- L245 export `HCVitalsEntry`
- L263 export `HCPrescriptionItem`
- L275 export `HCConsultation`
- L299 export `HCDiagnosticDepartment`
- L323 export `HCResultFormat`
- L325 export `HCTestParameter`
- L332 export `HCDiagnosticTestDefinition`
- L359 export `HCDiagnosticProfile`
- L367 export `HCHealthPackage`
- L375 export `HCSpecimen`
- L385 export `HCRadiologyOrder`
- L403 export `HCInvoice`
- L416 export `HCInsuranceClaim`
- L426 export `HCBed`
- L436 export `HCAdmission`
- L447 export `HCAuditEntry`
- L457 export `DEMO_WATERMARK_TEXT`
