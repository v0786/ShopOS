# Current source index — clinic

Pinned to 8c5d0e16e355ddd8e7134e0e3e6c3839c69a31a9. Static TypeScript AST; line numbers may drift after edits. Use the actual source and its callers. Imports include external modules; symbols include local declarations and types. Not a reachability or semantic proof. See [runbook](README.md).

### [`src/industries/clinic/diagnosticCatalogue.seed.ts:1`](../../src/industries/clinic/diagnosticCatalogue.seed.ts#L1) (4 lines)

Symbols (declarations, not evidence of behavior):
- L1 export `DiagnosticCatalogueItem`
- L2 export `DIAGNOSTIC_TEST_CATALOGUE`
- L3 export `DIAGNOSTIC_TEST_CATALOGUE_META`


### [`src/industries/clinic/index.ts:1`](../../src/industries/clinic/index.ts#L1) (55 lines)

Imports/re-exports: `./types`, `./service`, `./service.supabase`, `./route`


### [`src/industries/clinic/route.tsx:1`](../../src/industries/clinic/route.tsx#L1) (768 lines)

Imports/re-exports: `react`, `../../app/providers/workspace-provider`, `../../app/router`, `../../shared/ui`, `../../shared/patterns`, `../../shared/tokens`, `./index`, `./diagnosticCatalogue.seed`

Symbols (declarations, not evidence of behavior):
- L41 local `statusBadge(status: string)`
- L50 export `ClinicRoute({ locale }: { locale: Locale })`
- L126 local `h()`
- L155 local `handleAddPatient()`
- L168 local `handleAddDoctor()`
- L182 local `handleAddDepartment()`
- L195 local `handleAddSchedule()`
- L208 local `handleAddVisit()`
- L221 local `handleAddPrescription()`
- L760 local `StatCard({ label, value }: { label: string; value: number })`


### [`src/industries/clinic/service.supabase.ts:1`](../../src/industries/clinic/service.supabase.ts#L1) (448 lines)

Imports/re-exports: `../../lib/supabase`, `../../modules/scheduling/service`, `./types`

Symbols (declarations, not evidence of behavior):
- L22 local `requireAuth(): Promise<string>`
- L29 local `supabaseDb(): DbClient`
- L62 local `db`
- L68 export `listClinicPatientsSupabase(organizationId: string, storeId: string): Promise<ClinicPatient[]>`
- L84 export `createClinicPatientSupabase(organizationId: string, storeId: string, input: ClinicPatientInput): Promise<ClinicPatient>`
- L111 export `archiveClinicPatientSupabase(organizationId: string, storeId: string, patientId: string): Promise<void>`
- L130 export `listPatientConsentSupabase(organizationId: string, patientId: string): Promise<ClinicPatientConsent[]>`
- L145 export `recordPatientConsentSupabase(organizationId: string, patientId: string, input: { consentType: 'treatment' \| 'marketing' \| 'data_sharing' \| 'sms_reminder'; granted: boolean; source?: string; version?: string }): Promise<ClinicPatientConsent>`
- L173 export `listClinicDoctorsSupabase(organizationId: string, storeId: string): Promise<ClinicDoctor[]>`
- L189 export `createClinicDoctorSupabase(organizationId: string, storeId: string, input: ClinicDoctorInput): Promise<ClinicDoctor>`
- L218 export `listClinicVisitsSupabase(organizationId: string, storeId: string): Promise<ClinicVisit[]>`
- L233 export `createClinicVisitSupabase(organizationId: string, storeId: string, input: ClinicVisitInput): Promise<ClinicVisit>`
- L266 export `listClinicPrescriptionsSupabase(organizationId: string, storeId: string): Promise<ClinicPrescription[]>`
- L281 export `createClinicPrescriptionSupabase(organizationId: string, storeId: string, input: ClinicPrescriptionInput): Promise<ClinicPrescription>`
- L315 export `listClinicQueueSupabase(organizationId: string, storeId: string): Promise<ClinicQueueEntry[]>`
- L352 export `getClinicDashboardStatsSupabase(organizationId: string, storeId: string): Promise<ClinicDashboardStats>`
- L396 export `bookClinicAppointmentSupabase(organizationId: string, storeId: string, input: { resourceId: string startsAt: string endsAt: string customerId?: string \| null serviceProductId?: string \| null status?: 'hold' \| 'booked' timezone?: string notes?: string })`
- L422 export `rescheduleClinicAppointmentSupabase(organizationId: string, storeId: string, appointmentId: string, newStartsAt: string, newEndsAt: string)`
- L436 export `cancelClinicAppointmentSupabase(organizationId: string, storeId: string, appointmentId: string, reason = 'Cancelled')`

Literal transport calls (dynamic names / SQL strings require reading service):
- L73 `supabase
    .from(clinic_patients)`
- L91 `supabase
    .from(clinic_patients)`
- L117 `supabase
    .from(clinic_patients)`
- L135 `supabase
    .from(clinic_patient_consent)`
- L152 `supabase
    .from(clinic_patient_consent)`
- L178 `supabase
    .from(clinic_doctors)`
- L196 `supabase
    .from(clinic_doctors)`
- L223 `supabase
    .from(clinic_visits)`
- L241 `supabase
    .from(clinic_visits)`
- L271 `supabase
    .from(clinic_prescriptions)`
- L291 `supabase
    .from(clinic_prescriptions)`
- L320 `supabase
    .from(clinic_visits)`
- L363 `supabase.from(clinic_patients)`
- L368 `supabase.from(clinic_visits)`


### [`src/industries/clinic/service.ts:1`](../../src/industries/clinic/service.ts#L1) (457 lines)

Imports/re-exports: `../../modules/scheduling/service`, `./types`

Symbols (declarations, not evidence of behavior):
- L25 local `requireActor(actorId: string \| null \| undefined): string`
- L34 export `listClinicPatients(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string): Promise<ClinicPatient[]>`
- L57 export `createClinicPatient(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, input: ClinicPatientInput): Promise<ClinicPatient>`
- L94 export `archiveClinicPatient(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, patientId: string): Promise<void>`
- L114 export `listPatientConsent(db: DbClient, actorId: string \| null \| undefined, organizationId: string, patientId: string): Promise<ClinicPatientConsent[]>`
- L134 export `recordPatientConsent(db: DbClient, actorId: string \| null \| undefined, organizationId: string, patientId: string, input: { consentType: ConsentType; granted: boolean; source?: string; version?: string }): Promise<ClinicPatientConsent>`
- L165 export `listClinicDoctors(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string): Promise<ClinicDoctor[]>`
- L185 export `createClinicDoctor(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, input: ClinicDoctorInput): Promise<ClinicDoctor>`
- L221 export `listClinicVisits(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string): Promise<ClinicVisit[]>`
- L242 export `createClinicVisit(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, input: ClinicVisitInput): Promise<ClinicVisit>`
- L280 export `listClinicPrescriptions(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string): Promise<ClinicPrescription[]>`
- L301 export `createClinicPrescription(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, input: ClinicPrescriptionInput): Promise<ClinicPrescription>`
- L339 export `listClinicQueue(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string): Promise<ClinicQueueEntry[]>`
- L371 export `getClinicDashboardStats(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string): Promise<ClinicDashboardStats>`
- L416 export `bookClinicAppointment(db: DbClient, actorId: string \| null \| undefined, input: { organizationId: string storeId: string resourceId: string startsAt: string endsAt: string customerId?: string \| null serviceProductId?: string \| null status?: 'hold' \| 'booked' timezone?: string notes?: string })`
- L435 export `rescheduleClinicAppointment(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, appointmentId: string, newStartsAt: string, newEndsAt: string)`
- L447 export `cancelClinicAppointment(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, appointmentId: string, reason = 'Cancelled')`


### [`src/industries/clinic/types.ts:1`](../../src/industries/clinic/types.ts#L1) (152 lines)

Symbols (declarations, not evidence of behavior):
- L7 export `ClinicRole`
- L8 export `ConsentType`
- L9 export `VisitStatus`
- L11 export `ClinicPatient`
- L30 export `ClinicPatientInput`
- L41 export `ClinicPatientConsent`
- L55 export `ClinicDoctor`
- L70 export `ClinicDoctorInput`
- L79 export `ClinicVisit`
- L96 export `ClinicVisitInput`
- L107 export `ClinicPrescription`
- L123 export `ClinicPrescriptionInput`
- L133 export `ClinicQueueEntry`
- L146 export `ClinicDashboardStats`
