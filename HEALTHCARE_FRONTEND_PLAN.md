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

## Remaining workstreams (demo-safe, incremental)
HC-01 Clinic foundation (departments, staff roles, doctor schedules, owner/reception dashboard) — DONE slice: Departments + Schedules tabs added to ClinicRoute (demo state).
HC-02 Patient management (UHID, directory, profile, history, allergies, consent, doc previews) — TODO (demo-only, bound to existing clinic patients service).
HC-03 Appointments & queue (calendar, availability, walk-in, check-in, queue tokens, waiting-room TV).
HC-04 Doctor/nurse workspaces (vitals, SOAP notes, Rx builder preview, follow-up).
HC-05 Diagnostic Test Master — DONE (catalogue seed UI).
HC-06 Diagnostic booking/packages (catalogue, profiles, packages, cart, family member, home collection, lab appt, Rx upload preview).
HC-07 LIS (reception, order builder, sample collection, phlebotomist, barcode preview, tracking, worklists, result entry, pathologist verify, release, rejection/recollection, QC, report previews).
HC-08 RIS (imaging catalogue, scheduling, worklist, technician, radiologist editor, verify/release, imaging viewer placeholder).
HC-09 Hospital admission/bed management (OPD-IPD, wards/rooms/beds, allocation, transfer, inpatient, handover, discharge).
HC-10 Advanced hospital department previews (ER/ICU/OT/Maternity/Newborn/Blood bank/Specialty/Housekeeping/Equipment).
HC-11 Healthcare billing/insurance (consult/diagnostic/admission bills, deposits, partial, insurance/TPA/preauth/settlement, discharge billing).
HC-12 Patient portal (booking/history/queue/Rx-preview/reports/admission/discharge/bills/family/privacy).
HC-13 Healthcare reporting.
HC-14 Healthcare frontend acceptance (synthetic data, demo watermark, no compliance claims).

## Next safe slice
HC-01/HC-03 frontend: department config + doctor schedules + appointment calendar/queue using existing `src/modules/scheduling/service.ts` + clinic service; demo-only fixtures for missing entities.
