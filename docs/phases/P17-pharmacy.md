# P17 — Pharmacy

**Status:** planned; no implementation claimed by this document.  
**Planned owner roles:** BE / FE / Security; independent QA verifies.  
**Start condition:** After Z00 and F02 approval. PH01 privacy/consent design can run before regulatory activation. **Pharmacy production activation remains disabled until applicable licensing and compliance requirements are verified.** Development and testing use synthetic data only.

## 1. Purpose and boundary

The pharmacy module extends ShopOS to serve retail pharmacy (medicine/drug store) workspaces. It covers medicine catalogue, batches, expiry, purchases, prescription-related workflows, and regulated sale restrictions.

**Regulatory boundary (India):**
- Dispensing of Schedule H, H1 and X medicines requires a valid prescription from a registered medical practitioner (Drugs and Cosmetics Rules, 1945).
- Sale of certain medicines requires recording the prescriber's name, registration number, patient details, medicine name, quantity, batch number and date.
- Pharmacies must retain prescription records and sales records for the period required by applicable law (typically 2 years minimum under D&C Rules; verify current applicable requirements).
- E-pharmacy (online sale/delivery of medicines) requires a separate license and is **out of scope** unless separately approved.
- Production activation of regulated workflows (prescription capture, restricted-medicine sale controls, dispensing audit) requires owner + qualified pharmacy/legal review.

**One shared backend architecture:** all phases reuse the E01–E18 services, PostgreSQL/RLS, auth/tenant and typed contracts, design tokens and registry. No duplicate shared logic. Pharmacy-specific records remain bounded to their domain and reference shared IDs. P00 shared-backend gate Z00 must pass before post-foundation implementation. Remaining task IDs: PH01–PH06.

## 2. What to do and how to build

1. Define pharmacy role/data matrix, consent, retention and audit; segregate prescription records from ordinary CRM; synthetic data only during tests. Confirm applicable regulatory scope before activating regulated workflows.
2. Medicine catalogue and batch/expiry schema adapter over shared E04/E05; medicine linked to shared `products`; HSN code, Schedule classification, requires_prescription flag.
3. Prescription capture, validation and linkage to CRM customer; immutable prescription fields once linked to a sale.
4. Regulated sale controls: prescription-gated sale for restricted medicines, restricted medicine flags, batch/expiry snapshot at dispensing. Server-enforced in RLS/trusted RPC.
5. Pharmacy billing via shared E06–E08; medicine sale invoices with batch/expiry snapshot.
6. Pharmacy integrated acceptance: receive batch, dispense against prescription, report.

## 3. Task breakdown and acceptance

Task board [`../tasks.md`](../tasks.md) is authoritative for actual status and dependencies. This playbook explains its task scope and acceptance; do not track a second status board.

| Task | Dependencies | What to implement | Required evidence |
|------|-------------|-------------------|-------------------|
| PH01 | F02,A03,E16,E17,Z00 | Pharmacy privacy, consent and regulatory design | Document data minimization, clinical/pharmacy roles, consent, retention, sensitive audit; confirm applicable regulatory scope with owner/advisor; agree registry/navigation contract before UI; integrated acceptance waits for U05. |
| PH02 | PH01,E04,E05B,Z00 | Medicine catalogue and batch/expiry adapter | Medicine catalogue linked to shared products; HSN code, Schedule classification, requires_prescription flag; batch/expiry at stock receipt; registry/navigation contract agreed; integrated acceptance waits for U05. |
| PH03 | PH02,E09,E17,Z00 | Prescription capture and validation | Prescription capture linked to patient and CRM customer; prescriber name/registration, patient details, medicine, quantity, batch/expiry; immutable once linked to sale; synthetic data only. |
| PH04 | PH03,E06B,E07B,E08B,Z00 | Regulated sale controls | Prescription-gated sale for restricted medicines; server-enforced denial without valid prescription; batch/expiry snapshot at dispensing; duplicate dispensing beyond prescribed quantity denied. |
| PH05 | PH04,E06B,E07B,E08B,Z00 | Pharmacy billing | Medicine sale invoices via shared E06–E08; batch/expiry snapshot; tax/GST handling via shared engine; privacy-preserving billing data. |
| PH06 | PH03,PH05,E14,U05,Z00 | Pharmacy integrated acceptance | Register synthetic patient, capture prescription, receive medicine batch, dispense against prescription, view invoice/report; denied sale without prescription, cross-tenant prescription access denied; activation only after privacy gate and regulatory review. |

## 4. Shared contracts and integration

Pharmacy-specific records (medicine batches, prescriptions, dispensing events) link to shared tenant/branch, E04/E05 catalogue/stock, E06–E08 billing/returns, E09 CRM, E16 audit. Registry module entry to P06; `pharmacy` industry added to `INDUSTRIES` and module set extended as needed.

Before editing shared schema, engine or components, notify consumers, agree typed payload/error/auth/transaction semantics in [`docs/agent-system/CONTRACTS.md`](../agent-system/CONTRACTS.md) and reserve exact files with one editing owner. Backend authority stays trusted; typed fixtures only while developing UI, never for integrated acceptance. Follow additive migrations and no cross-tenant data. Record actual uncertainty as blocker, not guessed behavior.

## 5. Reuse strategy

Reference pattern sources (not code imports): medicare-clinic (license-unclear — no copying), clinic-management-system (MIT, administrative patient/prescription flow patterns), InvenTree (MIT, batch/serial traceability reference), mateopiza/ai-point-of-sale (MIT, POS/stock reference). All extracted logic must be rewritten behind ShopOS tenant/RLS contracts with India-first rules.

Follow [`OPEN_SOURCE_REUSE_CATALOG.md`](../OPEN_SOURCE_REUSE_CATALOG.md) and [`implementation/REUSE-EXECUTION.md`](../implementation/REUSE-EXECUTION.md). Pin actual inspected source/version, verify file-level license/transitive dependencies and security, document permitted exact extraction or original-code decision; no blind clone/merge or license evasion. No upstream UI/auth/DB replacement.

## 6. What not to do

- No e-pharmacy/online medicine delivery without separate license and owner approval.
- No automated diagnosis, AI treatment recommendation, or prescribing.
- No real patient data, real prescriptions, or real medicine inventory in development/test; synthetic data only.
- No separate pharmacy stock/sales engine; no bypassing prescription-gated sale controls at the server boundary.
- No production activation of regulated workflows without owner + qualified pharmacy/legal review and recorded compliance decision.
- Do not block unrelated workstreams; maintain backward compatibility and communicate shared changes.

## 7. QA and definition of done

- Register synthetic patient, capture prescription, receive medicine batch, dispense against prescription, view invoice/report.
- Denied: sale of restricted medicine without prescription, duplicate dispensing beyond prescribed quantity, cross-tenant prescription access, receptionist access to restricted medicine records.
- Branch isolation, audit immutability, prescription immutability after sale linkage, batch/expiry reconciliation.
- Run applicable targeted and full checks (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build`). Backend-only slices tested via real RPC/API and synthetic fixtures; final flows via real UI → trusted service → database behavior.
- Independent QA records exact commands, environment, outcome, reproduction; fixes retested; critical security/data/financial defects block closure. All phase tasks exit on evidence; explicit deferral needs owner-approved scope adjustment.

## 8. Parallel execution and handoff

Work from the single task board. After Z00, eligible bounded tasks may run alongside independent phases. At most two implementers and one owner per shared file/migration by default; QA continuous. Parent tasks split into short child tasks. Share protocol and contract changes; after QA update task/progress/reuse evidence, commit/push main, report blockers and next eligible tasks. No routine phase approval; owner approval remains for source/risk/scope/provider/production decisions.

Links: [Phase index](README.md), [master plan](../implementation-plan.md), [task board](../tasks.md), [acceptance plan](../implementation/ACCEPTANCE.md), [progress](../implementation/PROGRESS.md), [contracts](../agent-system/CONTRACTS.md).
## 2026-12-28 scope reconstruction
[Operational completeness](../OPERATIONAL-COMPLETENESS.md) and canonical [task board](../tasks.md) supersede narrower historical descriptions for new scope. Keep historical tasks/evidence; Q07 audits gaps before implementation. PH07 (BE+FE): Pharmacy receiving, storage and barcode gap closure; PH08 (BE+FE): Regulated dispensing and stock safety gap closure; PH09 (QA): Pharmacy extended acceptance. One owner per task/file/migration; use dependency and contract locks before parallel dispatch. Do not duplicate shared engines, claim actual hardware or provider evidence from mocks, or activate regulated/production scope without approval. Exact dependencies/status/acceptance in tasks.md only.
