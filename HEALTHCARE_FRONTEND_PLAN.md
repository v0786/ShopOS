# HEALTHCARE_FRONTEND_PLAN.md

## Status (2026-12-26)
- **BLOCKED (source archive missing):** No `shopos-frontend-clinic-healthcare-v4.zip` / `shopos-frontend-healthcare-hms-lis-v5.zip` found. Available archives: v1-v3 only. Proceeding with OpenCode-built frontend using existing design system + v3 adaptive theme reference.
- **Constraint:** Google AI Studio credits exhausted; no new healthcare archive. Preserving all existing backend/database/auth/RLS. Synthetic/demo data only. No real patient data in browser storage. No automated diagnosis/medication recommendations. No real clinical ops activation.
- **Watermark:** `DEMONSTRATION — NOT VALID FOR CLINICAL USE`.

## Completed
- `DIAGNOSTIC_TEST_CATALOGUE.json` — 167 configurable diagnostic test definitions (demo seed, pending professional review).
- `src/industries/clinic/diagnosticCatalogue.seed.ts` — typed catalogue import bound to ClinicRoute.
- `HEALTHCARE_BACKEND_GAPS.md` — documented missing backend capabilities (patient master, clinical records, LIS/RIS lifecycle, bed state machine, insurance/TPA, patient portal identity).
- ClinicRoute Diagnostics tab wired (`tab='diagnostics'`): searchable test master table, demo warning banner, review status badges.
- Build: Vite `npm run build` passes. Typecheck: 30 pre-existing errors only (0 new). Lint: pre-existing warning only.

## Completed workstreams (demo-safe, incremental — mounted at /healthcare)
HC-01 Clinic foundation — DONE: Departments + Schedules tabs on ClinicRoute; CommandCentre dashboard; PatientsEMR, AppointmentsOPD workspaces (demo state).
HC-02 Patient management — DONE: PatientsEMR workspace (patient directory, EMR tabs, demo registration) bound to HCContext demo state.
HC-03 Appointments & queue — DONE: AppointmentsOPD workspace (booking, queue, check-in, waiting-room TV) demo-only.
HC-05 Diagnostic Test Master — DONE: DiagnosticCatalogue + DiagnosticMarketplace with HC_DIAGNOSTIC_TEST_CATALOGUE (155 configurable tests, pending professional review).
HC-07 Laboratory (LIS) — DONE: LaboratoryIS workspace (specimen lifecycle, barcode, results entry, verify, release).
HC-08 Radiology (RIS) — DONE: RadiologyIS workspace (imaging worklist, report draft, verify/release, DICOM viewer placeholder).
HC-11 Finance/billing — DONE: FinanceOps (billing, insurance, inventory, housekeeping, privacy tabs).
HC-12 Patient portal — DONE: PatientPortal (released reports/radiology only, appointments, bills, privacy; authorised dependants only).

## Remaining workstreams (demo-safe, incremental — planned)
HC-04 Doctor/nurse workspaces (vitals, SOAP notes, Rx builder preview, follow-up).
HC-06 Diagnostic booking/packages (profiles, cart, family member, home collection, Rx upload preview).
HC-09 Hospital admission/bed management (OPD-IPD, wards/rooms/beds, allocation, transfer, discharge).
HC-10 Advanced hospital department previews (ER/ICU/OT/Maternity/Newborn/Blood bank/Specialty/Housekeeping/Equipment).
HC-13 Healthcare reporting.
HC-14 Healthcare frontend acceptance (synthetic data, demo watermark, no compliance claims).

## Route
`/healthcare` added to `src/app/App.tsx` WorkspaceRoute (additive, behind workspace/entitlement layer). Healthcare surfaces are synthetic demo data with `DEMONSTRATION — NOT VALID FOR CLINICAL USE` watermarks; no real patient data, no automated diagnosis, no production backend writes.

## Next safe slice
HC-01/HC-03 frontend: department config + doctor schedules + appointment calendar/queue using existing `src/modules/scheduling/service.ts` + clinic service; demo-only fixtures for missing entities.
