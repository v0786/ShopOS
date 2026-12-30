# Clinic task cards

Pinned to 8c5d0e1. Read [current baseline](BASELINE.md) and [task index](TASK-CARDS.md). Existing task board is authoritative; verify dependencies and current status before editing.

## C06 — [BE+FE] Clinic and healthcare demo-to-real gap audit and integration
- Status at snapshot: TODO; prerequisites: **Q07,C05,DB05,D05,C06.01**.
- Read first: [`src/industries/clinic/route.tsx`](../../src/industries/clinic/route.tsx), [`src/industries/clinic/service.supabase.ts`](../../src/industries/clinic/service.supabase.ts), [`src/industries/healthcare/state/HCContext.tsx`](../../src/industries/healthcare/state/HCContext.tsx), [`src/app/App.tsx`](../../src/app/App.tsx).
- Apply in small slices: Trace clinic real services/roles and separately map each demo component to approved clinic scope; preserve DEV gate, no hospital IPD. Audit route and RLS before any data connection.
- Canonical acceptance: Map /healthcare HC-01/02/03/05/07/08/11/12 and existing C tasks; real patient/OPD/queue/vitals/EMR/consent/prescription APIs, no localStorage real patient data or auto-diagnosis
- Existing QA anchors: [`src/data/clinic.test.ts`](../../src/data/clinic.test.ts), [`src/industries/healthcare/route.test.tsx`](../../src/industries/healthcare/route.test.tsx). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## C07 — [BE+FE] Clinic diagnostic workflows and validated catalogue
- Status at snapshot: TODO; prerequisites: **C06,E17,E12**.
- Read first: [`src/industries/clinic/diagnosticCatalogue.seed.ts`](../../src/industries/clinic/diagnosticCatalogue.seed.ts), [`src/industries/clinic/route.tsx`](../../src/industries/clinic/route.tsx), [`src/industries/clinic/service.supabase.ts`](../../src/industries/clinic/service.supabase.ts), [`src/modules/files/service.ts`](../../src/modules/files/service.ts).
- Apply in small slices: Review seed and version metadata; add authorized diagnostic order/specimen/result/review with additive contract using E17 private files. Qualified ranges/codes external gate.
- Canonical acceptance: Review 155-test demo seed; clinician orders, specimen, collection, lab result/upload/references, referral/radiology tracking and patient privacy; authorized qualified review before real use
- Existing QA anchors: [`src/data/clinic.test.ts`](../../src/data/clinic.test.ts), [`src/data/files.test.ts`](../../src/data/files.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## C08 — [BE+FE] Clinic billing, followups and pharmacy referral boundary
- Status at snapshot: TODO; prerequisites: **C07,EOPS1,PH07**.
- Read first: [`src/industries/clinic/service.supabase.ts`](../../src/industries/clinic/service.supabase.ts), [`src/modules/sale/service.ts`](../../src/modules/sale/service.ts), [`src/modules/scheduling/service.ts`](../../src/modules/scheduling/service.ts), [`src/industries/pharmacy/service.supabase.ts`](../../src/industries/pharmacy/service.supabase.ts).
- Apply in small slices: Bind consultation/diagnostic bills to E06–08 and follow-up E12. Consent-minimized pharmacy handoff only after PH07; no clinical data generic CRM leak.
- Canonical acceptance: Consultations/procedures/tests, partial payments/outstanding, referrals/vaccines/followups/medical certificate and optional handoff via consent; clinical data minimized
- Existing QA anchors: [`src/data/clinic.test.ts`](../../src/data/clinic.test.ts), [`src/data/financial.test.ts`](../../src/data/financial.test.ts), [`src/data/pharmacy.test.ts`](../../src/data/pharmacy.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## C09 — [QA] Clinic extended acceptance
- Status at snapshot: TODO; prerequisites: **C08**.
- Read first: [`src/industries/clinic/route.tsx`](../../src/industries/clinic/route.tsx), [`src/data/clinic.test.ts`](../../src/data/clinic.test.ts), [`src/industries/healthcare/route.test.tsx`](../../src/industries/healthcare/route.test.tsx).
- Apply in small slices: QA patient→queue→authorized visit→diagnostics→bill→follow-up; wrong doctor/patient/role/tenant denied, demo gate maintained, qualified external sign-off.
- Canonical acceptance: Synthetic patient check-in, authorized clinical encounter, lab order/sample/result, referral, billing and denied-access tests; explicit clinic production gate
- Existing QA anchors: [`src/data/clinic.test.ts`](../../src/data/clinic.test.ts), [`src/data/financial.test.ts`](../../src/data/financial.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.
