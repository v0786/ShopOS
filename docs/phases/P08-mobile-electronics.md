# P08 — Mobile and Electronics

**Status:** planned; no implementation claimed by this document.  
**Planned owner roles:** BE / FE; orchestrator assigns actual available agents, independent QA verifies.  
**Start condition:** After Z00 and F02; serial scope/warranty/repair decisions before dependent writes; M04 requires shared shell.

## 1. Purpose and boundary

Mobile/electronics retail plus warranty/repair workflow in one tenant workspace.

**One shared backend architecture:** all phases reuse the E01–E18 services, PostgreSQL/RLS, auth/tenant and typed contracts, design tokens and registry. No duplicate shared logic. Industry-specific records remain bounded to their domain and reference shared IDs. [P00](P00-shared-backend.md) is the shared-backend gate Z00; do not rebuild its completed work. Remaining/post-foundation task IDs: M01, M02, M03, M04.

## 2. What to do and how to build

1. Model brand/model/variant/accessories and serial/IMEI uniqueness per approved scope using E04/E05.
2. Use shared purchases, stock allocation, checkout, payment, invoicing and return workflow; attach warranty history.
3. Implement approved repair job cards, estimate/customer approval, technician, status, spare-part movement and delivery tracking with E09/E17/E16.
4. Add role-aware navigation, serial search and reports using Udbhav components.

## 3. Task breakdown and acceptance

Task board [../tasks.md](../tasks.md) is authoritative for actual status and dependencies. This playbook explains its task scope and acceptance; do not track a second status board.

| Task | Dependencies | What to implement | Required evidence |
|---|---|---|---|
| M01 | F02,E04,E05B,Z00 | Mobile/electronics catalogue and serial stock | Model variants, accessories, IMEI/serial constraints at approved scope, tracking and warranty; agree registry/navigation contract before UI; integrated acceptance waits for U05. |
| M02 | M01,E06B,E07B,E08B,Z00 | Device billing, returns and warranty | Atomic serial reservation/sale/return, warranty history and invoice; duplicate IMEI rejected |
| M03 | M01,E09,E17,E10,Z00 | Repair and service lifecycle | Job cards, estimate/approval, status, technician, spare parts, secure customer history; scope per PRD |
| M04 | M02,M03,E14,U05,Z00 | Mobile/electronics integrated acceptance | Purchase serialized device, sell once, return/warranty or repair with audit and tenant isolation |

## 4. Shared contracts and integration

Mobile metadata, repair job and warranty links to shared stock, invoice, CRM, files/audit services.

Before editing shared schema, engine or components, notify consumers, agree typed payload/error/auth/transaction semantics in [CONTRACTS.md](../agent-system/CONTRACTS.md) and reserve exact files with one editing owner. Backend authority stays trusted; use typed fixtures only while developing UI, never for integrated acceptance. Follow additive migrations and no cross-tenant data. Record actual uncertainty as blocker, not guessed behavior.

## 5. Reuse strategy

Mobile Repair Shop (SunilBB07), InvenTree serial/purchasing, shared POS and barcode utilities.

Follow [catalogue](../OPEN_SOURCE_REUSE_CATALOG.md) and [reuse execution plan](../implementation/REUSE-EXECUTION.md). Pin actual inspected source/version, verify file-level license/transitive dependencies and security, document permitted exact extraction or original-code decision; no blind clone/merge or license evasion. No upstream UI/auth/DB replacement.

## 6. What not to do

- No second mobile billing/inventory engine or unscoped IMEI data.
- Never record actual device unlock secrets in tests or logs; avoid sensitive unnecessary collection.
- No importing another shop app's auth, database or UI; no double selling serial.
- Do not implement unrelated PRD extensions or fake test/agent status; no real credentials, production data, destructive action or deployment without owner authorization.
- Do not block an unrelated workstream because this phase is incomplete. Maintain backward compatibility and communicate shared changes.

## 7. QA and definition of done

Receive serialized device, reject duplicate serial and concurrent second sale, pay/issue invoice, return or approved repair record, audit and tenant tests.

Run applicable targeted and actual full checks (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build` when tooling supplies them; integration/E2E per QA plan). Backend-only Phase 0 slices may be tested via real RPC/API and synthetic fixtures, not require industry UI. For final industry/fe flows, prove real UI → trusted service → database behavior. Independent QA records exact commands, environment, outcome and reproduction, fixes retested; critical security/data/financial defects block closure. All phase tasks exit on evidence; explicit deferral needs owner approved scope adjustment.

## 8. Parallel execution and handoff

Work from the single task board. After Z00, start eligible bounded tasks alongside independent phases; at most two implementers and one owner per shared file/migration by default, QA continuous. Parent tasks can split into short child tasks. Share protocol and contract changes; after QA update task/progress/reuse evidence, commit/push main, report blockers and next eligible tasks. No routine phase approval; owner approval remains for source/risk/scope/provider/production decisions where applicable.

Links: [Phase index](README.md), [master plan](../implementation-plan.md), [task board](../tasks.md), [acceptance plan](../implementation/ACCEPTANCE.md), [progress](../implementation/PROGRESS.md).

## 2026-12-28 scope reconstruction
[Operational completeness](../OPERATIONAL-COMPLETENESS.md) and canonical [task board](../tasks.md) supersede narrower historical descriptions for new scope. Keep historical tasks/evidence; Q07 audits gaps before implementation. M05 (BE+FE): Electronics full sales/service gap closure; M06 (QA): Electronics extended acceptance. One owner per task/file/migration; use dependency and contract locks before parallel dispatch. Do not duplicate shared engines, claim actual hardware or provider evidence from mocks, or activate regulated/production scope without approval. Exact dependencies/status/acceptance in tasks.md only.
