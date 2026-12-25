# HEALTHCARE_FRONTEND_PLAN.md

## Status
- **BLOCKED (source archive missing):** No `shopos-frontend-clinic-healthcare-v4.zip` or `shopos-frontend-healthcare-hms-lis-v5.zip` found in `/storage/emulated/0/Download/` (checked 2026-12-26). Available archives: v1-v3 only (`shopos-by-udbhav.zip`, (1), (2), (3)).
- **Constraint:** Google AI Studio credits exhausted; no new healthcare archive can be generated there. Proceed with OpenCode-built frontend using existing design system (`src/design-system/*`, v3 adaptive theme reference) and existing backend/shared engines.
- **Regulatory:** Synthetic/demo data only. No real patient data in browser storage. No automated diagnosis/medication recommendations. No real clinical ops activation. Watermark medical documents: `DEMONSTRATION — NOT VALID FOR CLINICAL USE`.

## Existing baseline
- Clinic industry module exists: `src/industries/clinic/*` (route/service/types), appointments/scheduling via `src/modules/scheduling/service.ts`.
- Prototype v3 has only `ClinicAdapterScreen.tsx` (no HMS/LIS/RIS/patient-portal screens).
- Pharmacy remains regulated/locked (P17 policy).

## Workstreams (incremental, demo-safe)

| ID | Scope | Status | Dependencies | Notes |
|---|---|---|---|---|
| HC-01 | Clinic foundation (onboarding, department config, staff roles, doctor schedules, clinic owner/reception dashboard) | TODO | existing clinic/scheduling/auth/RBAC | Reuse existing scheduling + workspace settings. |
| HC-02 | Patient management (UHID, directory, profile, history, allergies, consent, document previews) | TODO | CRM/patient schema contract | Needs typed patient contract; no real PHI persistence without approval. |
| HC-03 | Appointments & queue (calendar, availability, walk-in, check-in, queue tokens, waiting-room TV) | TODO | E12 scheduling | Reuse appointments engine; queue token state can be demo-local until backend exists. |
| HC-04 | Doctor/nurse workspaces (consultation, vitals, SOAP notes, Rx builder preview, follow-up) | TODO | HC-02/HC-03 | Manual entry only; no diagnosis/med suggestions. |
| HC-05 | Diagnostic Test Master (>=150 configurable definitions) | IN_PROGRESS (catalogue JSON) | none | `DIAGNOSTIC_TEST_CATALOGUE.json` created as config-ready seed; reference ranges/prep must be professionally reviewed. |
| HC-06 | Diagnostic booking/packages (catalogue, profiles, packages, cart, family member, home collection, lab appt, prescription upload preview) | TODO | HC-05 | No Metropolis branding/copy/pricing. |
| HC-07 | LIS (reception, order builder, sample collection, phlebotomist, barcode preview, tracking, worklists, result entry, pathologist verify, release, rejection/recollection, QC, report previews) | TODO | HC-05/HC-06 | Typed fixture/demo state until backend approved. |
| HC-08 | RIS (X-ray/USG/CT/MRI/ECG catalog, scheduling, worklist, technician, radiologist editor, verify/release, imaging viewer placeholder) | TODO | HC-05 | No automated image interpretation. |
| HC-09 | Hospital admission/bed mgmt (OPD-IPD, wards/rooms/beds, allocation, transfer, inpatient doctor/nurse, handover, discharge planning) | TODO | HC-02 | Prevent duplicate bed allocation in demo state. |
| HC-10 | Advanced hospital dept previews (ER/ICU/OT/Maternity/Newborn/Blood bank/Specialty/Housekeeping/Equipment) | TODO | HC-09 | Clearly labelled preview/demo; not enabled for real ops. |
| HC-11 | Healthcare billing/insurance (consult/admission/diagnostic bills, deposits, partial, insurance/TPA/preauth/settlement, discharge billing) | TODO | finance/E11 | Reuse finance components; tax treatment configurable/reviewed. |
| HC-12 | Patient portal (mobile-first booking/history/queue/Rx-preview/reports/admission/discharge/bills/family/privacy) | TODO | HC-02/HC-06/HC-07/HC-08 | Only selected demo patient/authorized dependant records. |
| HC-13 | Healthcare reporting | TODO | modules/reports | Demo/real only where backed by data. |
| HC-14 | Healthcare frontend acceptance | TODO | HC-01..13 | Synthetic data only; demo watermark; no compliance claims. |

## Backend gaps (initial)
- Patient/clinical records schema + RLS-reviewed RPCs (not present as healthcare HMS).
- Diagnostic order/sample/result/report lifecycle services.
- Bed/ward/admission state machine.
- Insurance/TPA claim workflow.
- Patient portal auth scoping for patient identities.
- Document/report generation with watermarking and release states.

## Next safe implementation slice
Build HC-05 catalogue UI reference + HC-01/HC-03 frontend screens as demo-safe routes/components using existing clinic/scheduling services and fixture-backed typed contracts for missing entities; no DB migrations without approval.
