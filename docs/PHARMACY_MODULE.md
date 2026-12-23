# Pharmacy Module — P17 · UDBHAV ShopOS

**Status:** Planned — no implementation claimed by this document.  
**Planned owner roles:** BE / FE / Security; independent QA verifies.  
**Start condition:** After Z00 and F02 approval. Pharmacy production activation remains **disabled** until applicable licensing and compliance requirements are verified. Development and testing use synthetic data only.

## 1. Purpose and boundary

The pharmacy module extends ShopOS to serve retail pharmacy (medicine/drug store) workspaces. It covers medicine catalogue, batches, expiry, purchases, prescription-related workflows, and regulated sale restrictions.

**Regulatory boundary (India):**
- Dispensing of Schedule H, H1 and X medicines requires a valid prescription from a registered medical practitioner (Drugs and Cosmetics Rules, 1945).
- Sale of certain medicines requires recording the prescriber's name, registration number, patient details, medicine name, quantity, batch number and date.
- Pharmacies must retain prescription records and sales records for the period required by applicable law (typically 2 years minimum under D&C Rules; verify current applicable requirements).
- E-pharmacy (online sale/delivery of medicines) requires a separate license and is **out of scope** for this module unless separately approved.
- Production activation of regulated workflows (prescription capture, restricted-medicine sale controls, dispensing audit) requires owner + qualified pharmacy/legal review.

**One shared backend architecture:** all phases reuse the E01–E18 services, PostgreSQL/RLS, auth/tenant and typed contracts, design tokens and registry. No duplicate shared logic. Pharmacy-specific records remain bounded to their domain and reference shared IDs. P00 shared-backend gate Z00 must pass before post-foundation implementation. Remaining task IDs: PH01–PH06.

## 2. What to build

| Step | Scope |
|------|-------|
| PH01 | Pharmacy privacy, consent and regulatory design document (prerequisite for activation) |
| PH02 | Medicine catalogue and batch/expiry schema adapter over E04/E05 |
| PH03 | Prescription capture, validation and linkage to CRM customer |
| PH04 | Regulated sale controls (prescription-gated sale, restricted medicine flags) |
| PH05 | Pharmacy billing via shared E06–E08; medicine sale invoices with batch/expiry snapshot |
| PH06 | Pharmacy integrated acceptance: receive batch, dispense against prescription, report |

## 3. Regulated workflow rules

- No automated diagnosis or treatment recommendations.
- Prescription-captured fields must be immutable once linked to a sale.
- Sale of Schedule H/H1/X medicines is denied without a recorded prescription (server-enforced in RLS/trusted RPC, not only UI).
- Medicine batch number and expiry date are mandatory at stock receipt and snapshot at sale.
- Prescription and medicine sale records are retained per applicable regulation; synthetic data only in development/test.
- Production activation is gated on owner/qualified regulatory review — do not enable regulated sale controls in production until that review is recorded.

## 4. Shared contracts and integration

Pharmacy-specific records (medicine batches, prescriptions, dispensing events) link to shared tenant/branch, E04/E05 catalogue/stock, E06–E08 billing/returns, E09 CRM, E16 audit. Registry module entry to P06; `pharmacy` industry added to `INDUSTRIES` and module set extended as needed.

Before editing shared schema, engine or components, notify consumers, agree typed payload/error/auth/transaction semantics in `docs/agent-system/CONTRACTS.md` and reserve exact files with one editing owner. Backend authority stays trusted; typed fixtures only while developing UI, never for integrated acceptance. Follow additive migrations and no cross-tenant data. Record actual uncertainty as blocker, not guessed behavior.

## 5. Reuse strategy

Reference pattern sources (not code imports): medicare-clinic (license-unclear — no copying), clinic-management-system (MIT, administrative patient/prescription flow patterns), InvenTree (MIT, batch/serial traceability reference), mateopiza/ai-point-of-sale (MIT, POS/stock reference). All extracted logic must be rewritten behind ShopOS tenant/RLS contracts with India-first rules.

Follow `docs/OPEN_SOURCE_REUSE_CATALOG.md` and `docs/implementation/REUSE-EXECUTION.md`. Pin actual inspected source/version, verify file-level license/transitive dependencies and security, document permitted exact extraction or original-code decision; no blind clone/merge or license evasion. No upstream UI/auth/DB replacement.

## 6. What not to do

- No e-pharmacy/online medicine delivery without separate license and owner approval.
- No automated diagnosis, AI treatment recommendation, or prescribing.
- No real patient data, real prescriptions, or real medicine inventory in development/test; synthetic data only.
- No separate pharmacy stock/sales engine; no bypassing prescription-gated sale controls at the server boundary.
- No production activation of regulated workflows without owner + qualified pharmacy/legal review and recorded compliance decision.
- Do not block unrelated workstreams; maintain backward compatibility and communicate shared changes.

## 7. QA and definition of done

- Register synthetic patient, capture prescription, receive medicine batch, dispense against prescription, view invoice/report.
- Denied: sale of restricted medicine without prescription, duplicate dispensing beyond prescribed quantity, cross-tenant prescription access, receptionist access to restricted clinical/medicine records.
- Branch isolation, audit immutability, prescription immutability after sale linkage, batch/expiry reconciliation.
- Run applicable targeted and full checks (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build`). Backend-only slices tested via real RPC/API and synthetic fixtures; final flows via real UI → trusted service → database behavior.
- Independent QA records exact commands, environment, outcome, reproduction; fixes retested; critical security/data/financial defects block closure. All phase tasks exit on evidence; explicit deferral needs owner-approved scope adjustment.

## 8. Parallel execution and handoff

Work from the single task board. After Z00, eligible bounded tasks may run alongside independent phases. At most two implementers and one owner per shared file/migration by default; QA continuous. Parent tasks split into short child tasks. Share protocol and contract changes; after QA update task/progress/reuse evidence, commit/push main, report blockers and next eligible tasks. No routine phase approval; owner approval remains for source/risk/scope/provider/production decisions.

Links: [Phase index](phases/README.md), [master plan](../implementation-plan.md), [task board](../tasks.md), [acceptance plan](../implementation/ACCEPTANCE.md), [progress](../implementation/PROGRESS.md), [contracts](../agent-system/CONTRACTS.md).