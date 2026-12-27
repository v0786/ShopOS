# P10 — Clinic

**Status:** planned; no implementation claimed by this document.  
**Planned owner roles:** BE / FE / Security; orchestrator assigns actual available agents, independent QA verifies.  
**Start condition:** After Z00/F02; independent privacy/consent planning can be done beforehand; C01 owner/qualified review before real clinical data or enabled regulated workflow.

## 1. Purpose and boundary

Administrative clinic workflow: patients, appointments, doctor queue, permitted visit/prescription records and billing.

**One shared backend architecture:** all phases reuse the E01–E18 services, PostgreSQL/RLS, auth/tenant and typed contracts, design tokens and registry. No duplicate shared logic. Industry-specific records remain bounded to their domain and reference shared IDs. [P00](P00-shared-backend.md) is the shared-backend gate Z00; do not rebuild its completed work. Remaining/post-foundation task IDs: C01, C02, C03, C04, C05.

## 2. What to do and how to build

1. Define clinical role/data matrix, consent, retention and audit; segregate clinical records from ordinary CRM, least privilege; synthetic data only during tests.
2. Patient registration, doctor/resource availability, appointment queue, booking/cancel/reschedule and history via E12.
3. Clinician-authorized visit and prescription documentation per approved scope, no automated diagnosis or treatment decisions; secure attachments and record access logs.
4. Use E06–E08 for consultation billing/refunds; restrict clinical information in dashboards and exports; test proper end-to-end access.

## 3. Task breakdown and acceptance

Task board [../tasks.md](../tasks.md) is authoritative for actual status and dependencies. This playbook explains its task scope and acceptance; do not track a second status board.

| Task | Dependencies | What to implement | Required evidence |
|---|---|---|---|
| C01 | F02,A03,E16,E17,Z00 | Clinic privacy and consent design | Document data minimization, clinical roles, consent, retention, sensitive audit; confirm applicable regulatory scope with owner/advisor; agree registry/navigation contract before UI; integrated acceptance waits for U05. |
| C02 | C01,E12,E09,Z00 | Patients, doctors and queue | Registration and authorized patient access; doctor availability, booking, queue and reschedule; distinguish CRM from health records |
| C03 | C02,E17,Z00 | Visit history and prescription records | Authorized clinician-authored records, no automated medical advice or prescription; access audit and signed/immutable records as approved |
| C04 | C02,E06B,E07B,E08B,Z00 | Consultation billing | Consultation service invoice, payments/refunds, privacy-preserving billing data |
| C05 | C03,C04,E14,U05,Z00 | Clinic integrated acceptance | Register, schedule, queue, clinician record, bill and permitted export; denied reception/cross-tenant sensitive access; activation only after privacy gate |

## 4. Shared contracts and integration

Clinic-specific patient/visit/prescription records linked to protected tenant/branch, E12, E17/audit, shared billing.

Before editing shared schema, engine or components, notify consumers, agree typed payload/error/auth/transaction semantics in [CONTRACTS.md](../agent-system/CONTRACTS.md) and reserve exact files with one editing owner. Backend authority stays trusted; use typed fixtures only while developing UI, never for integrated acceptance. Follow additive migrations and no cross-tenant data. Record actual uncertainty as blocker, not guessed behavior.

## 5. Reuse strategy

Clinic Management (Dhruv Patel), Medplum limited types/scheduling, Prescripto reference; verify all source and permissions; no third-party clinical server.

Follow [catalogue](../OPEN_SOURCE_REUSE_CATALOG.md) and [reuse execution plan](../implementation/REUSE-EXECUTION.md). Pin actual inspected source/version, verify file-level license/transitive dependencies and security, document permitted exact extraction or original-code decision; no blind clone/merge or license evasion. No upstream UI/auth/DB replacement.

## 6. What not to do

- No unapproved medicine dispensing/telemedicine/AI diagnosis; no real patient data in test environments or logs.
- No unrestricted clinic records for cashier/receptionist, no imported Firebase or second hospital auth/DB.
- Do not claim compliance before review or enable clinical workflow if consent/retention scope unresolved.
- Do not implement unrelated PRD extensions or fake test/agent status; no real credentials, production data, destructive action or deployment without owner authorization.
- Do not block an unrelated workstream because this phase is incomplete. Maintain backward compatibility and communicate shared changes.

## 7. QA and definition of done

Synthetic patient registered/booked/queued/clinician record and bill; receptionist restrictions, tenant isolation, appointment collision and clinical export/audit.

Run applicable targeted and actual full checks (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build` when tooling supplies them; integration/E2E per QA plan). Backend-only Phase 0 slices may be tested via real RPC/API and synthetic fixtures, not require industry UI. For final industry/fe flows, prove real UI → trusted service → database behavior. Independent QA records exact commands, environment, outcome and reproduction, fixes retested; critical security/data/financial defects block closure. All phase tasks exit on evidence; explicit deferral needs owner approved scope adjustment.

## 8. Parallel execution and handoff

Work from the single task board. After Z00, start eligible bounded tasks alongside independent phases; at most two implementers and one owner per shared file/migration by default, QA continuous. Parent tasks can split into short child tasks. Share protocol and contract changes; after QA update task/progress/reuse evidence, commit/push main, report blockers and next eligible tasks. No routine phase approval; owner approval remains for source/risk/scope/provider/production decisions where applicable.

Links: [Phase index](README.md), [master plan](../implementation-plan.md), [task board](../tasks.md), [acceptance plan](../implementation/ACCEPTANCE.md), [progress](../implementation/PROGRESS.md).

## 2026-12-28 scope reconstruction
[Operational completeness](../OPERATIONAL-COMPLETENESS.md) and canonical [task board](../tasks.md) supersede narrower historical descriptions for new scope. Keep historical tasks/evidence; Q07 audits gaps before implementation. C06 (BE+FE): Clinic and healthcare demo-to-real gap audit and integration; C07 (BE+FE): Clinic diagnostic workflows and validated catalogue; C08 (BE+FE): Clinic billing, followups and pharmacy referral boundary; C09 (QA): Clinic extended acceptance. One owner per task/file/migration; use dependency and contract locks before parallel dispatch. Do not duplicate shared engines, claim actual hardware or provider evidence from mocks, or activate regulated/production scope without approval. Exact dependencies/status/acceptance in tasks.md only.
