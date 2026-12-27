# P09 — Restaurant and Cafe

**Status:** planned; no implementation claimed by this document.  
**Planned owner roles:** BE / FE; orchestrator assigns actual available agents, independent QA verifies.  
**Start condition:** After Z00/F02; R01 menu/recipe contract can run parallel to other industry phases; R05 integrates shell.

## 1. Purpose and boundary

Restaurant/cafe floor and kitchen operations above shared POS, inventory, scheduling and payment services.

**One shared backend architecture:** all phases reuse the E01–E18 services, PostgreSQL/RLS, auth/tenant and typed contracts, design tokens and registry. No duplicate shared logic. Industry-specific records remain bounded to their domain and reference shared IDs. [P00](P00-shared-backend.md) is the shared-backend gate Z00; do not rebuild its completed work. Remaining/post-foundation task IDs: R01, R02, R03, R04, R05.

## 2. What to do and how to build

1. Menu categories, modifiers, recipes and ingredient unit conversion; availability and wastage rules; confirm approved stock-depletion timing.
2. Tables and reservations, orders, takeaway/delivery states, staff/waiter workflow; prevent conflicting edits.
3. Build KOT generation with idempotency and KDS kitchen states including preparation, served, cancel/reprint and audit.
4. Implement split bill/multi-tender settlement via E06–E08, consumption/reversals via E05, reporting and dashboard.

## 3. Task breakdown and acceptance

Task board [../tasks.md](../tasks.md) is authoritative for actual status and dependencies. This playbook explains its task scope and acceptance; do not track a second status board.

| Task | Dependencies | What to implement | Required evidence |
|---|---|---|---|
| R01 | F02,E04,E05B,Z00 | Restaurant menus, modifiers and recipes | Menu categories, variants/modifiers and approved recipe/unit consumption, availability; inventory contract; agree registry/navigation contract before UI; integrated acceptance waits for U05. |
| R02 | R01,E12,E16,Z00 | Tables, reservations and order state | Seat/table status, create/update orders, takeaway/delivery lifecycle; concurrent table changes safe |
| R03 | R02,E18,Z00 | KOT/KDS and kitchen workflow | Unique ticket, routing, kitchen prep state and cancel/reprint semantics; dedupe and status transitions |
| R04 | R03,E06B,E07B,E08B,Z00 | Split bills, settlement and stock | Split by items/amount or approved rule; recipe stock depletion, wastage and reversals; reconcile tender/tax |
| R05 | R04,E14,U05,Z00 | Restaurant integrated acceptance | Table order → KOT → KDS → bill split → paid/close; ingredient movements once; cancellations and takeaway |

## 4. Shared contracts and integration

Menu/recipe adapters, tables/orders/KOT/KDS state contracts; shared E04–E08/E12/E14/E18.

Before editing shared schema, engine or components, notify consumers, agree typed payload/error/auth/transaction semantics in [CONTRACTS.md](../agent-system/CONTRACTS.md) and reserve exact files with one editing owner. Backend authority stays trusted; use typed fixtures only while developing UI, never for integrated acceptance. Follow additive migrations and no cross-tenant data. Record actual uncertainty as blocker, not guessed behavior.

## 5. Reuse strategy

ChefCito split calculator and KDS patterns, AI Point of Sale modules, TastyIgniter reference; AGPL projects remain reference-only.

Follow [catalogue](../OPEN_SOURCE_REUSE_CATALOG.md) and [reuse execution plan](../implementation/REUSE-EXECUTION.md). Pin actual inspected source/version, verify file-level license/transitive dependencies and security, document permitted exact extraction or original-code decision; no blind clone/merge or license evasion. No upstream UI/auth/DB replacement.

## 6. What not to do

- No restaurant-specific financial engine, independent payment ledger or duplicate ingredients store.
- No double KOT/stock consumption on repeat events; no silent rerounding in split bills.
- No copied restaurant UI or AGPL code; no live delivery integration without approval.
- Do not implement unrelated PRD extensions or fake test/agent status; no real credentials, production data, destructive action or deployment without owner authorization.
- Do not block an unrelated workstream because this phase is incomplete. Maintain backward compatibility and communicate shared changes.

## 7. QA and definition of done

Table order → ticket → kitchen → served → item/amount split → verified payment/close; cancellation, duplicate event, ingredient stock/wastage and branch isolation.

Run applicable targeted and actual full checks (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build` when tooling supplies them; integration/E2E per QA plan). Backend-only Phase 0 slices may be tested via real RPC/API and synthetic fixtures, not require industry UI. For final industry/fe flows, prove real UI → trusted service → database behavior. Independent QA records exact commands, environment, outcome and reproduction, fixes retested; critical security/data/financial defects block closure. All phase tasks exit on evidence; explicit deferral needs owner approved scope adjustment.

## 8. Parallel execution and handoff

Work from the single task board. After Z00, start eligible bounded tasks alongside independent phases; at most two implementers and one owner per shared file/migration by default, QA continuous. Parent tasks can split into short child tasks. Share protocol and contract changes; after QA update task/progress/reuse evidence, commit/push main, report blockers and next eligible tasks. No routine phase approval; owner approval remains for source/risk/scope/provider/production decisions where applicable.

Links: [Phase index](README.md), [master plan](../implementation-plan.md), [task board](../tasks.md), [acceptance plan](../implementation/ACCEPTANCE.md), [progress](../implementation/PROGRESS.md).

## 2026-12-28 scope reconstruction
[Operational completeness](../OPERATIONAL-COMPLETENESS.md) and canonical [task board](../tasks.md) supersede narrower historical descriptions for new scope. Keep historical tasks/evidence; Q07 audits gaps before implementation. R06 (BE+FE): Restaurant and cafe front-of-house and KDS gap closure; R07 (QA): Restaurant extended acceptance. One owner per task/file/migration; use dependency and contract locks before parallel dispatch. Do not duplicate shared engines, claim actual hardware or provider evidence from mocks, or activate regulated/production scope without approval. Exact dependencies/status/acceptance in tasks.md only.
