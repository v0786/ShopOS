# P15 — QA, security and performance

**Status:** planned; no implementation claimed by this document.  
**Planned owner roles:** QA / Security; orchestrator assigns actual available agents, independent QA verifies.  
**Start condition:** Q01, Q02 and Q03 in P00; other QA tasks after Z00 and specific feature exits. QA starts immediately and stays continuous.

## 1. Purpose and boundary

Independent ongoing QA, correctness/security tests and measured performance gates; backend QA runs during Phase 0.

**One shared backend architecture:** all phases reuse the E01–E18 services, PostgreSQL/RLS, auth/tenant and typed contracts, design tokens and registry. No duplicate shared logic. Industry-specific records remain bounded to their domain and reference shared IDs. [P00](P00-shared-backend.md) is the shared-backend gate Z00; do not rebuild its completed work. Phase 0 task IDs in this phase: Q01, Q02, Q03. Remaining/post-foundation task IDs: Q04, Q05, Q06.

## 2. What to do and how to build

1. Plan synthetic two-tenant fixtures, units, contracts, integration and end-to-end cases; actual scripts established by P01.
2. Test DB/RLS/roles/RPC/storage and audit, secret/dependency review, transactional precision/idempotency/stock/returns and concurrency.
3. Independently run all five actual industry flows, Super Admin, subscriptions and offline/adapter scenarios with real service boundaries.
4. Set measured performance targets with owner, test realistic fixtures/device conditions, log actual errors and root fixes, verify regression and staging evidence.

## 3. Task breakdown and acceptance

Task board [../tasks.md](../tasks.md) is authoritative for actual status and dependencies. This playbook explains its task scope and acceptance; do not track a second status board.

| Task | Dependencies | What to implement | Required evidence |
|---|---|---|---|
| Q01 | — | Test strategy and fixtures | Trace acceptance to tasks, exact test commands, synthetic two-tenant matrix and risk prioritization |
| Q02 | F04,DB04,A04 | RLS and auth security suite | CRUD/RPC/storage/access denied on cross-tenant/branch/deactivated roles; privilege and secret exposure tests |
| Q03 | EQA | Financial/inventory correctness suite | Precision, rounding, concurrent posting, idempotency, returns, mixed allocations, ledger and audit reconciliation |
| Q04 | G04,M04,R05,C05,L04,Z00 | Five-industry integrated regression | Real server and UI scenarios, test data isolated, accessibility/responsive/localization, industry config behavior |
| Q05 | SA04,S06,I05,Q02,Q03,Z00 | Security and integrations regression | Platform role, entitlement, sandbox verify, offline conflicts, sensitive-data tests and dependency/secret review |
| Q06 | Q04,Q05,Z00 | Performance and release QA | Define approved benchmark targets/test environment; run measured POS/auth/report load and browser performance, backup recovery rehearsal with synthetic data |

## 4. Shared contracts and integration

Reproducible test IDs, commands/counts, evidence links, risk/blocker and retest results to task board/progress.

Before editing shared schema, engine or components, notify consumers, agree typed payload/error/auth/transaction semantics in [CONTRACTS.md](../agent-system/CONTRACTS.md) and reserve exact files with one editing owner. Backend authority stays trusted; use typed fixtures only while developing UI, never for integrated acceptance. Follow additive migrations and no cross-tenant data. Record actual uncertainty as blocker, not guessed behavior.

## 5. Reuse strategy

Vitest/PGlite and real isolated Supabase; evaluate E2E tool (e.g. Playwright) only as required; adapt upstream tests only after permission.

Follow [catalogue](../OPEN_SOURCE_REUSE_CATALOG.md) and [reuse execution plan](../implementation/REUSE-EXECUTION.md). Pin actual inspected source/version, verify file-level license/transitive dependencies and security, document permitted exact extraction or original-code decision; no blind clone/merge or license evasion. No upstream UI/auth/DB replacement.

## 6. What not to do

- Never mark implementation DONE solely from mocks, compilation, video, upstream repo tests, or unrun checks.
- No QA self-approval for risky changes, no production data fixtures, no bypass critical bugs.
- No imaginary pass counts or benchmark targets.
- Do not implement unrelated PRD extensions or fake test/agent status; no real credentials, production data, destructive action or deployment without owner authorization.
- Do not block an unrelated workstream because this phase is incomplete. Maintain backward compatibility and communicate shared changes.

## 7. QA and definition of done

QA itself is accepted when test artifacts reproduce actual outcomes, defects fixed/retested, security/financial/clinical and release gates satisfied; skipped cases explicitly documented.

Run applicable targeted and actual full checks (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build` when tooling supplies them; integration/E2E per QA plan). Backend-only Phase 0 slices may be tested via real RPC/API and synthetic fixtures, not require industry UI. For final industry/fe flows, prove real UI → trusted service → database behavior. Independent QA records exact commands, environment, outcome and reproduction, fixes retested; critical security/data/financial defects block closure. All phase tasks exit on evidence; explicit deferral needs owner approved scope adjustment.

## 8. Parallel execution and handoff

Work from the single task board. After Z00, start eligible bounded tasks alongside independent phases; at most two implementers and one owner per shared file/migration by default, QA continuous. Parent tasks can split into short child tasks. Share protocol and contract changes; after QA update task/progress/reuse evidence, commit/push main, report blockers and next eligible tasks. No routine phase approval; owner approval remains for source/risk/scope/provider/production decisions where applicable.

Links: [Phase index](README.md), [master plan](../implementation-plan.md), [task board](../tasks.md), [acceptance plan](../implementation/ACCEPTANCE.md), [progress](../implementation/PROGRESS.md).

## 2026-12-28 scope reconstruction
[Operational completeness](../OPERATIONAL-COMPLETENESS.md) and canonical [task board](../tasks.md) supersede narrower historical descriptions for new scope. Keep historical tasks/evidence; Q07 audits gaps before implementation. Q07 (ORCH+QA): Audit and reconcile all existing implementation and hardening tasks; Q08 (QA+SEC): Six-industry and internal portal regression gate; Q09 (QA+ORCH): Hardening reconciliation and expanded release acceptance. One owner per task/file/migration; use dependency and contract locks before parallel dispatch. Do not duplicate shared engines, claim actual hardware or provider evidence from mocks, or activate regulated/production scope without approval. Exact dependencies/status/acceptance in tasks.md only.
