# P11 — Salon and Spa

**Status:** planned; no implementation claimed by this document.  
**Planned owner roles:** BE / FE; orchestrator assigns actual available agents, independent QA verifies.  
**Start condition:** After Z00/F02; schedule/commission/package decision gates; L01 can start independently; shell integration L04.

## 1. Purpose and boundary

Salon and spa staff/service scheduling, customer history, packages/commission and shared billing.

**One shared backend architecture:** all phases reuse the E01–E18 services, PostgreSQL/RLS, auth/tenant and typed contracts, design tokens and registry. No duplicate shared logic. Industry-specific records remain bounded to their domain and reference shared IDs. [P00](P00-shared-backend.md) is the shared-backend gate Z00; do not rebuild its completed work. Remaining/post-foundation task IDs: L01, L02, L03, L04.

## 2. What to do and how to build

1. Configure service durations, resources, staff availability and compatible services using E04/E12; prevent simultaneous appointment conflicts.
2. Build booking, reschedule, cancellation, reminders with consent/opt-out and customer history.
3. Use common billing, refunds, ledger and reports; add approved service package redemption/membership and staff commission rules.
4. Integrate tenant registry, shared calendars and service dashboards.

## 3. Task breakdown and acceptance

Task board [../tasks.md](../tasks.md) is authoritative for actual status and dependencies. This playbook explains its task scope and acceptance; do not track a second status board.

| Task | Dependencies | What to implement | Required evidence |
|---|---|---|---|
| L01 | F02,E04,E12,Z00 | Services, staff scheduling and availability | Duration, capacity, staff/service compatibility; collision-safe bookings and cancellation/rescheduling; agree registry/navigation contract before UI; integrated acceptance waits for U05. |
| L02 | L01,E09,E13,Z00 | Customer history and reminders | Permission-aware client/service history, opt-in reminders, no leaked contact details |
| L03 | L01,E06B,E07B,E08B,E11,Z00 | Service billing, package and commission rules | Membership/package redemption, commission calculation under approved terms, refunds and ledger reconciliation |
| L04 | L02,L03,E14,U05,Z00 | Salon integrated acceptance | Book, prevent duplicate slot, reschedule, complete service, redeem package or bill, commission and reports |

## 4. Shared contracts and integration

Service/appointment adapter E04/E12/E09/E13, package/commission use common E06/E08/E11; P06 registry.

Before editing shared schema, engine or components, notify consumers, agree typed payload/error/auth/transaction semantics in [CONTRACTS.md](../agent-system/CONTRACTS.md) and reserve exact files with one editing owner. Backend authority stays trusted; use typed fixtures only while developing UI, never for integrated acceptance. Follow additive migrations and no cross-tenant data. Record actual uncertainty as blocker, not guessed behavior.

## 5. Reuse strategy

OpenSalon scheduling functions/tests, approved MIT FullCalendar package, shared billing and notification contracts.

Follow [catalogue](../OPEN_SOURCE_REUSE_CATALOG.md) and [reuse execution plan](../implementation/REUSE-EXECUTION.md). Pin actual inspected source/version, verify file-level license/transitive dependencies and security, document permitted exact extraction or original-code decision; no blind clone/merge or license evasion. No upstream UI/auth/DB replacement.

## 6. What not to do

- No duplicate appointment engine or local-only collision checking, no duplicated customer/payment service.
- No invented package expiration/refund or commission rates; no unapproved messaging.
- No copied salon UI or bundled upstream demo DB.
- Do not implement unrelated PRD extensions or fake test/agent status; no real credentials, production data, destructive action or deployment without owner authorization.
- Do not block an unrelated workstream because this phase is incomplete. Maintain backward compatibility and communicate shared changes.

## 7. QA and definition of done

Collision-safe booking, reschedule/cancel, appointment complete, package redeemed at most once or invoice paid, refund/commission ledger reconciles.

Run applicable targeted and actual full checks (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build` when tooling supplies them; integration/E2E per QA plan). Backend-only Phase 0 slices may be tested via real RPC/API and synthetic fixtures, not require industry UI. For final industry/fe flows, prove real UI → trusted service → database behavior. Independent QA records exact commands, environment, outcome and reproduction, fixes retested; critical security/data/financial defects block closure. All phase tasks exit on evidence; explicit deferral needs owner approved scope adjustment.

## 8. Parallel execution and handoff

Work from the single task board. After Z00, start eligible bounded tasks alongside independent phases; at most two implementers and one owner per shared file/migration by default, QA continuous. Parent tasks can split into short child tasks. Share protocol and contract changes; after QA update task/progress/reuse evidence, commit/push main, report blockers and next eligible tasks. No routine phase approval; owner approval remains for source/risk/scope/provider/production decisions where applicable.

Links: [Phase index](README.md), [master plan](../implementation-plan.md), [task board](../tasks.md), [acceptance plan](../implementation/ACCEPTANCE.md), [progress](../implementation/PROGRESS.md).

## 2026-12-28 scope reconstruction
[Operational completeness](../OPERATIONAL-COMPLETENESS.md) and canonical [task board](../tasks.md) supersede narrower historical descriptions for new scope. Keep historical tasks/evidence; Q07 audits gaps before implementation. L05 (BE+FE): Salon full service, resource and retail gap closure; L06 (QA): Salon extended acceptance. One owner per task/file/migration; use dependency and contract locks before parallel dispatch. Do not duplicate shared engines, claim actual hardware or provider evidence from mocks, or activate regulated/production scope without approval. Exact dependencies/status/acceptance in tasks.md only.
