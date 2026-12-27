# P05 — Shared business engines E04–E18

**Status:** planned; no implementation claimed by this document.  
**Planned owner roles:** BE / FE (one engine owner); orchestrator assigns actual available agents, independent QA verifies.  
**Start condition:** Backend slices begin during P00 as specific E04–E18 dependencies allow; no industry UI until Z00. P04 owns E01–E03; P13 owns E15.

## 1. Purpose and boundary

Implement all common transaction and business services once (E04–E14, E16–E18). These backend contracts and service/RPC tests comprise Phase 0.

**One shared backend architecture:** all phases reuse the E01–E18 services, PostgreSQL/RLS, auth/tenant and typed contracts, design tokens and registry. No duplicate shared logic. Industry-specific records remain bounded to their domain and reference shared IDs. [P00](P00-shared-backend.md) is the shared-backend gate Z00; do not rebuild its completed work. Phase 0 task IDs in this phase: E16, E17, E04, E05A, E05B, E09, E10, E07A, E06A, E08A, E06B, E07B, E08B, E09B, E11, E12, E13, E14, E18, EQA. No separate post-foundation build; compatible extensions or fixes only when needed.

## 2. What to do and how to build

1. Implement audit/files/catalogue/inventory/CRM/suppliers, then invoice/tax, cart/sales, allocation/returns and finance as task DAG permits; appointment/notification/integration services can proceed independently.
2. Use shared typed inputs and error semantics. Sale posting is atomic sale+lines+snapshot+stock+ledger+audit with idempotent request and trusted scope; reversals link originals without rewriting history.
3. Implement exact decimal quantities/money, tax policy after decision, branch stock, batches/serials, stock movements and reconciliation; no duplicate calculations.
4. Build E12 availability/collision prevention, E13 event/outbox and E18 adapters, E14 reports and export permissions. EQA demonstrates real backend workflows before Z00.
5. After Z00, shared-engine enhancements are backward compatible and centrally assigned, triggered only by actual industry contract gap.

## 3. Task breakdown and acceptance

Task board [../tasks.md](../tasks.md) is authoritative for actual status and dependencies. This playbook explains its task scope and acceptance; do not track a second status board.

| Task | Dependencies | What to implement | Required evidence |
|---|---|---|---|
| E16 | A02,DB03 | Audit and activity engine | Append-only actor, tenant/branch, action, entity and reason; sensitive field redaction and authorized query |
| E17 | A03,E16 | File and document engine | Tenant-scoped file metadata, private storage/access rules, permitted upload validation and deletion/retention policy |
| E04 | A03,E16 | Product/service catalogue | Categories, SKU/barcode, variants, units, service attributes, prices; tenant uniqueness and validation |
| E05A | E04,DB03 | Stock ledger and movements | Receiving, transfer, adjustments with reasons; branch ledger, locks, unit precision; authorized location scopes |
| E05B | E05A | Inventory policies and reconciliation | Batch/expiry, serial/IMEI, valuation, reorder alerts; test unit conversion, concurrency and negative-stock rules |
| E09 | A03,E16 | CRM/customer ledger primitives | Profile, contact, history and ledger interfaces; tenant privacy, credit policy decision required before credit writes |
| E10 | E05A,E09 | Supplier/purchasing engine | Supplier profiles, purchase receiving/returns and payable balance; atomic stock and supplier records |
| E07A | E04,DB03 | Invoice/tax specification and tests | GST/non-GST snapshots, discounts, rounding, HSN/SAC, numbering; resolve approved tax rules before posting |
| E06A | E04,E05A,E07A | Cart and sale contract | Quantities, prices, discounts, stock availability, draft lifecycle; exact totals and no client-authoritative values |
| E08A | E06A,E09 | Tender/payment allocation contract | Cash/UPI/card/bank/approved credit, mixed/partial/overpayment rules, allocations, idempotency; settlement status design |
| E06B | E06A,E08A,E05B,E07A | Atomic sale posting | Trusted posting RPC; invoice snapshot, stock deduction, tender/ledger, audit; retry and concurrent checkout tests |
| E07B | E06B,E17 | Invoices, receipts and exports | Immutable posted snapshots, authorized PDF/58mm/80mm printing and cancellation semantics; GST/non-GST templates |
| E08B | E06B,E08A,E07B | Returns/refunds/reversals | Link original lines and allocations, partial quantities, stock disposition, authorized refund, credit note, no double refund |
| E09B | E09,E06B,E08B | Customer balances and history | Purchase history, payment allocations, outstanding balances, statements; credit limits only after business policy approval |
| E11 | E06B,E08B,E10,E09B | Finance and cash reconciliation | Income/expense, opening/closing cash, supplier/customer balances, reconciliation and clearly defined margin/cost assumptions |
| E12 | A03,E04,E16 | Appointments and reservations | Service duration, staff/resource availability, time zones, hold/book/reschedule/cancel; prevent concurrent overlap |
| E13 | A03,E16 | Notifications and communication | Tenant-scoped event/outbox, templates, retry/dedupe, consent/opt-out handling; sandbox adapters only until approved |
| E14 | E11,E05B | Reporting and analytics | Sales, taxes, collections, margin, stock, supplier/customer dues; branch filters reconcile to source transactions |
| E18 | E13,DB03 | Integration and automation boundaries | Typed adapter contracts, validated inbound events/outbox, replay/dedupe, failure audit; never bypass engines |
| EQA | E07B,E08B,E09B,E11,E12,E14,E17,E18 | Shared engine integration | Two tenants, multiple branches, concurrency, full sale/return/reconciliation, audit and scheduling test evidence |

## 4. Shared contracts and integration

Single typed module/RPC contract registry E01–E18, tenant/branch auth, idempotency, errors, reconciliation and adapter points.

Before editing shared schema, engine or components, notify consumers, agree typed payload/error/auth/transaction semantics in [CONTRACTS.md](../agent-system/CONTRACTS.md) and reserve exact files with one editing owner. Backend authority stays trusted; use typed fixtures only while developing UI, never for integrated acceptance. Follow additive migrations and no cross-tenant data. Record actual uncertainty as blocker, not guessed behavior.

## 5. Reuse strategy

mateopiza/ai-point-of-sale, InvenTree, Medusa MIT subset, Actual Budget, OpenSalon, decimal.js, QR/PDF/barcode; catalogue gates apply. Secondary sources only after review.

Follow [catalogue](../OPEN_SOURCE_REUSE_CATALOG.md) and [reuse execution plan](../implementation/REUSE-EXECUTION.md). Pin actual inspected source/version, verify file-level license/transitive dependencies and security, document permitted exact extraction or original-code decision; no blind clone/merge or license evasion. No upstream UI/auth/DB replacement.

## 6. What not to do

- Industry modules cannot own separate inventory, POS, invoicing, customer or payment implementations.
- No direct mutation of posted transactions, verified payment by browser assertion or negative stock/rounding policy guessed.
- No whole upstream services, extra database or external UI imports; no AI transaction automation without approved scope.
- Do not implement unrelated PRD extensions or fake test/agent status; no real credentials, production data, destructive action or deployment without owner authorization.
- Do not block an unrelated workstream because this phase is incomplete. Maintain backward compatibility and communicate shared changes.

## 7. QA and definition of done

EQA/Q03: real core sale, receiving, exact partial returns and tender allocations, concurrent retries, RLS, stock ledger and audit; report reconciliation and booking overlap.

Run applicable targeted and actual full checks (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build` when tooling supplies them; integration/E2E per QA plan). Backend-only Phase 0 slices may be tested via real RPC/API and synthetic fixtures, not require industry UI. For final industry/fe flows, prove real UI → trusted service → database behavior. Independent QA records exact commands, environment, outcome and reproduction, fixes retested; critical security/data/financial defects block closure. All phase tasks exit on evidence; explicit deferral needs owner approved scope adjustment.

## 8. Parallel execution and handoff

Work from the single task board. After Z00, start eligible bounded tasks alongside independent phases; at most two implementers and one owner per shared file/migration by default, QA continuous. Parent tasks can split into short child tasks. Share protocol and contract changes; after QA update task/progress/reuse evidence, commit/push main, report blockers and next eligible tasks. No routine phase approval; owner approval remains for source/risk/scope/provider/production decisions where applicable.

Links: [Phase index](README.md), [master plan](../implementation-plan.md), [task board](../tasks.md), [acceptance plan](../implementation/ACCEPTANCE.md), [progress](../implementation/PROGRESS.md).

## 2026-12-28 scope reconstruction
[Operational completeness](../OPERATIONAL-COMPLETENESS.md) and canonical [task board](../tasks.md) supersede narrower historical descriptions for new scope. Keep historical tasks/evidence; Q07 audits gaps before implementation. E04C (BE+FE): Catalogue, units and barcode identity gaps; E05C (BE+FE): Configurable storage location hierarchy and stock allocation; E05D (BE+FE): Stock lot lifecycle and replenishment gaps; EOPS1 (BE+FE): Shared merchant operations gap closure. One owner per task/file/migration; use dependency and contract locks before parallel dispatch. Do not duplicate shared engines, claim actual hardware or provider evidence from mocks, or activate regulated/production scope without approval. Exact dependencies/status/acceptance in tasks.md only.
