# P06 — Dashboard and onboarding

**Status:** planned; no implementation claimed by this document.  
**Planned owner roles:** FE / BE; orchestrator assigns actual available agents, independent QA verifies.  
**Start condition:** After Z00. Registry contract drafted at Phase 0. U01 depends on D02; U02 uses A02. Industry backend adapters can build independently using the agreed interface; U05 is integration gate.

## 1. Purpose and boundary

One configurable app shell, industry registry, workspace context and onboarding; backend authority remains one.

**One shared backend architecture:** all phases reuse the E01–E18 services, PostgreSQL/RLS, auth/tenant and typed contracts, design tokens and registry. No duplicate shared logic. Industry-specific records remain bounded to their domain and reference shared IDs. [P00](P00-shared-backend.md) is the shared-backend gate Z00; do not rebuild its completed work. Remaining/post-foundation task IDs: U01, U02, U03, U04, U05.

## 2. What to do and how to build

1. Build shared routes/providers/sidebar/mobile navigation, permission-aware module registry and dependency validation.
2. Use E01–E03 authorized context; invalidate caches on tenant switch; render enabled modules only.
3. Implement onboarding (industry selection, business/branch details, module defaults, approved GST preferences, trial contract), one dashboard widget system and permission-scoped global search.
4. Bind all industry workspaces to a common shell and shared data services; no separate app login or dashboard framework.

## 3. Task breakdown and acceptance

Task board [../tasks.md](../tasks.md) is authoritative for actual status and dependencies. This playbook explains its task scope and acceptance; do not track a second status board.

| Task | Dependencies | What to implement | Required evidence |
|---|---|---|---|
| U01 | F03,D02,Z00 | App shell and route/module registry | Responsive sidebar/mobile navigation, theme and lazy modules; dependency and permission-aware registry |
| U02 | U01,A02,Z00 | Workspace/branch context and settings | Authorized switch, invalid selection fallback, cache invalidation, no cross-tenant state |
| U03 | U02,A03,D03,S01,Z00 | Industry configuration and onboarding | Industry, modules, business details, GST settings, atomic provisioning, approved trial initialization via E15 contract |
| U04 | U02,D03,E14,Z00 | Configurable dashboards and global search | Industry widgets, branch/report filters, permission-scoped quick actions and search; no data leaks |
| U05 | U03,U04,S01,A04,Z00 | Onboarding/dashboard integrated gate | New business selects supported industry, activates dependent modules, sees relevant menu; no duplicate dashboards; trial shown correctly |

## 4. Shared contracts and integration

Publish registry entry shape, route permissions, widgets, navigation and shared client/service contracts for P07–P11, P12 and P13.

Before editing shared schema, engine or components, notify consumers, agree typed payload/error/auth/transaction semantics in [CONTRACTS.md](../agent-system/CONTRACTS.md) and reserve exact files with one editing owner. Backend authority stays trusted; use typed fixtures only while developing UI, never for integrated acceptance. Follow additive migrations and no cross-tenant data. Record actual uncertainty as blocker, not guessed behavior.

## 5. Reuse strategy

Udbhav original UI; reference existing catalogue dashboard patterns only.

Follow [catalogue](../OPEN_SOURCE_REUSE_CATALOG.md) and [reuse execution plan](../implementation/REUSE-EXECUTION.md). Pin actual inspected source/version, verify file-level license/transitive dependencies and security, document permitted exact extraction or original-code decision; no blind clone/merge or license evasion. No upstream UI/auth/DB replacement.

## 6. What not to do

- No duplicated dashboards or separate industry apps; UI menu hiding is not permission enforcement.
- No module disabling that destroys data or mock-only navigation as completion.
- No guessed plan activation; preserve E15 service status.
- Do not implement unrelated PRD extensions or fake test/agent status; no real credentials, production data, destructive action or deployment without owner authorization.
- Do not block an unrelated workstream because this phase is incomplete. Maintain backward compatibility and communicate shared changes.

## 7. QA and definition of done

Two workspaces, configuration dependency/permission errors, authorized branch switch and all five industries accessible only as allowed; onboarding and trial integrated.

Run applicable targeted and actual full checks (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build` when tooling supplies them; integration/E2E per QA plan). Backend-only Phase 0 slices may be tested via real RPC/API and synthetic fixtures, not require industry UI. For final industry/fe flows, prove real UI → trusted service → database behavior. Independent QA records exact commands, environment, outcome and reproduction, fixes retested; critical security/data/financial defects block closure. All phase tasks exit on evidence; explicit deferral needs owner approved scope adjustment.

## 8. Parallel execution and handoff

Work from the single task board. After Z00, start eligible bounded tasks alongside independent phases; at most two implementers and one owner per shared file/migration by default, QA continuous. Parent tasks can split into short child tasks. Share protocol and contract changes; after QA update task/progress/reuse evidence, commit/push main, report blockers and next eligible tasks. No routine phase approval; owner approval remains for source/risk/scope/provider/production decisions where applicable.

Links: [Phase index](README.md), [master plan](../implementation-plan.md), [task board](../tasks.md), [acceptance plan](../implementation/ACCEPTANCE.md), [progress](../implementation/PROGRESS.md).

## 2026-12-28 scope reconstruction
[Operational completeness](../OPERATIONAL-COMPLETENESS.md) and canonical [task board](../tasks.md) supersede narrower historical descriptions for new scope. Keep historical tasks/evidence; Q07 audits gaps before implementation. U06 (FE): Mandatory merchant signup and plan/terms review; U07 (FE): Merchant subscription and upgrade-interest workspace. One owner per task/file/migration; use dependency and contract locks before parallel dispatch. Do not duplicate shared engines, claim actual hardware or provider evidence from mocks, or activate regulated/production scope without approval. Exact dependencies/status/acceptance in tasks.md only.
