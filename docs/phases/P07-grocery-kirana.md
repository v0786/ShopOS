# P07 — Grocery and Kirana

**Status:** planned; no implementation claimed by this document.  
**Planned owner roles:** BE / FE; orchestrator assigns actual available agents, independent QA verifies.  
**Start condition:** After Z00 and F02 approval; G01 independent industry adapter using stable contracts; integrate shell via P06 before G04.

## 1. Purpose and boundary

Build Grocery/Kirana workspace on common catalogue, inventory, sales, invoice/returns and reporting services.

**One shared backend architecture:** all phases reuse the E01–E18 services, PostgreSQL/RLS, auth/tenant and typed contracts, design tokens and registry. No duplicate shared logic. Industry-specific records remain bounded to their domain and reference shared IDs. [P00](P00-shared-backend.md) is the shared-backend gate Z00; do not rebuild its completed work. Remaining/post-foundation task IDs: G01, G02, G03, G04.

## 2. What to do and how to build

1. Define grocery attributes for KG/gram/litre/piece, variants, batch/expiry and barcode; reuse shared catalogue/stock IDs.
2. Implement purchase/receiving, loose/fractional weights, retail/wholesale if configured, fast barcode keyboard/touch POS, tax/discount and mixed/partial tender.
3. Integrate common invoice, stock deduction, returns with quantity/allocation and expiry/reorder reporting.
4. Use Udbhav UI and tenant registry; test realistic unit conversion and counter speed.

## 3. Task breakdown and acceptance

Task board [../tasks.md](../tasks.md) is authoritative for actual status and dependencies. This playbook explains its task scope and acceptance; do not track a second status board.

| Task | Dependencies | What to implement | Required evidence |
|---|---|---|---|
| G01 | F02,E04,E05B,Z00 | Grocery catalogue and inventory adapter | Barcode, KG/g/litre/piece units, batch/expiry, loose item and wholesale/retail pricing where configured; agree registry/navigation contract before UI; integrated acceptance waits for U05. |
| G02 | G01,E06B,E07B,Z00 | Grocery billing and counter UX | Fast barcode/weight cart, mixed/partial payment, receipt, atomic stock and tax; touch/keyboard |
| G03 | G02,E08B,E10,E14,Z00 | Grocery receiving, returns and reports | Partial weight refund, supplier receipts, expiry alerts and branch reports; no duplicate stock engine |
| G04 | G03,U05,Z00 | Grocery end-to-end acceptance | Receive 10 kg, sell fractional quantity, reverse part and reconcile stock/invoice/allocations; branch isolation |

## 4. Shared contracts and integration

Grocery-specific units/attributes passed to E04/E05/E06/E07/E08/E10/E14; registry module entry to P06.

Before editing shared schema, engine or components, notify consumers, agree typed payload/error/auth/transaction semantics in [CONTRACTS.md](../agent-system/CONTRACTS.md) and reserve exact files with one editing owner. Backend authority stays trusted; use typed fixtures only while developing UI, never for integrated acceptance. Follow additive migrations and no cross-tenant data. Record actual uncertainty as blocker, not guessed behavior.

## 5. Reuse strategy

AI Point of Sale, InvenTree, decimal.js, ZXing, Medusa MIT subset; OpenPOS reference fallback per approved source review.

Follow [catalogue](../OPEN_SOURCE_REUSE_CATALOG.md) and [reuse execution plan](../implementation/REUSE-EXECUTION.md). Pin actual inspected source/version, verify file-level license/transitive dependencies and security, document permitted exact extraction or original-code decision; no blind clone/merge or license evasion. No upstream UI/auth/DB replacement.

## 6. What not to do

- No separate grocery stock/sales/customer tables or float arithmetic.
- Do not bypass expiry/negative stock/return policy or invent GST rates.
- No external grocery UI or localStorage confirmed sales.
- Do not implement unrelated PRD extensions or fake test/agent status; no real credentials, production data, destructive action or deployment without owner authorization.
- Do not block an unrelated workstream because this phase is incomplete. Maintain backward compatibility and communicate shared changes.

## 7. QA and definition of done

Receive 10 kg, sell 1.25 kg, return 0.25 kg if resellable → 9 kg remaining; amounts, tax, tender, audit reconcile; denied branch and duplicate scans.

Run applicable targeted and actual full checks (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build` when tooling supplies them; integration/E2E per QA plan). Backend-only Phase 0 slices may be tested via real RPC/API and synthetic fixtures, not require industry UI. For final industry/fe flows, prove real UI → trusted service → database behavior. Independent QA records exact commands, environment, outcome and reproduction, fixes retested; critical security/data/financial defects block closure. All phase tasks exit on evidence; explicit deferral needs owner approved scope adjustment.

## 8. Parallel execution and handoff

Work from the single task board. After Z00, start eligible bounded tasks alongside independent phases; at most two implementers and one owner per shared file/migration by default, QA continuous. Parent tasks can split into short child tasks. Share protocol and contract changes; after QA update task/progress/reuse evidence, commit/push main, report blockers and next eligible tasks. No routine phase approval; owner approval remains for source/risk/scope/provider/production decisions where applicable.

Links: [Phase index](README.md), [master plan](../implementation-plan.md), [task board](../tasks.md), [acceptance plan](../implementation/ACCEPTANCE.md), [progress](../implementation/PROGRESS.md).

## 2026-12-28 scope reconstruction
[Operational completeness](../OPERATIONAL-COMPLETENESS.md) and canonical [task board](../tasks.md) supersede narrower historical descriptions for new scope. Keep historical tasks/evidence; Q07 audits gaps before implementation. G05 (BE+FE): Grocery full counter and stock workflow gap closure; G06 (QA): Grocery extended acceptance. One owner per task/file/migration; use dependency and contract locks before parallel dispatch. Do not duplicate shared engines, claim actual hardware or provider evidence from mocks, or activate regulated/production scope without approval. Exact dependencies/status/acceptance in tasks.md only.
