# P12 — Platform Super Admin and Internal Operations

**Status:** planned; no implementation claimed by this document.  
**Planned owner roles:** BE / FE / Security; orchestrator assigns actual available agents, independent QA verifies.  
**Start condition:** After Z00; SA01 depends A03/E16/U01; admin subscription read uses S01 and E15; final SA04 requires SA02/03.

## 1. Purpose and boundary

Separate trusted platform administration over multiple business workspaces without violating tenant access.

**One shared backend architecture:** all phases reuse the E01–E18 services, PostgreSQL/RLS, auth/tenant and typed contracts, design tokens and registry. No duplicate shared logic. Industry-specific records remain bounded to their domain and reference shared IDs. [P00](P00-shared-backend.md) is the shared-backend gate Z00; do not rebuild its completed work. Remaining/post-foundation task IDs: SA01, SA02, SA03, SA04.

## 2. What to do and how to build

1. Implement separate server-enforced platform admin roles and explicit audit scope; support actions require authority and reason.
2. Create platform workspace lifecycle screens, searches, module configuration and allowed operational support controls.
3. Read versioned plan/entitlement and activation/reconciliation evidence; aggregate platform metrics data-minimized and permission-aware.
4. Test admin and tenant boundaries and confirm any sensitive support access is deliberate and audited.

## 3. Task breakdown and acceptance

Task board [../tasks.md](../tasks.md) is authoritative for actual status and dependencies. This playbook explains its task scope and acceptance; do not track a second status board.

| Task | Dependencies | What to implement | Required evidence |
|---|---|---|---|
| SA01 | A03,E16,U01,Z00 | Separate platform administrator authority | Server-only scoped platform roles; explicitly audited support access, no implicit business membership |
| SA02 | SA01,U02,Z00 | Workspace lifecycle, support and module registry | List/filter tenants, lifecycle status, configuration/diagnostics and authorized support; no unrestricted data mutation |
| SA03 | SA01,S01,E14,Z00 | Subscription admin and aggregate metrics | Versioned plans, permitted activation/reconciliation, platform metrics without unauthorized customer disclosure |
| SA04 | SA02,SA03,Z00 | Super Admin acceptance | Admin vs owner negative cases, audit, tenant privacy, activation and disabling behavior |

## 4. Shared contracts and integration

Platform admin server endpoints, admin role checks/audit, versioned E15 and workspace lifecycle; UI uses common design/shell.

Before editing shared schema, engine or components, notify consumers, agree typed payload/error/auth/transaction semantics in [CONTRACTS.md](../agent-system/CONTRACTS.md) and reserve exact files with one editing owner. Backend authority stays trusted; use typed fixtures only while developing UI, never for integrated acceptance. Follow additive migrations and no cross-tenant data. Record actual uncertainty as blocker, not guessed behavior.

## 5. Reuse strategy

Corteza/Metrics patterns reference only; no second admin backend or external CRM system.

Follow [catalogue](../OPEN_SOURCE_REUSE_CATALOG.md) and [reuse execution plan](../implementation/REUSE-EXECUTION.md). Pin actual inspected source/version, verify file-level license/transitive dependencies and security, document permitted exact extraction or original-code decision; no blind clone/merge or license evasion. No upstream UI/auth/DB replacement.

## 6. What not to do

- No public administrator sign-up, no tenant role grants platform admin, no global unrestricted customer/clinical data browser.
- No destructive account data deletion or production impersonation without owner approval.
- No bypass of subscription capture verification.
- Do not implement unrelated PRD extensions or fake test/agent status; no real credentials, production data, destructive action or deployment without owner authorization.
- Do not block an unrelated workstream because this phase is incomplete. Maintain backward compatibility and communicate shared changes.

## 7. QA and definition of done

Owner/admin allowed/denied matrix, unauthorized elevation attempts, audited status change and separately scoped aggregated view.

Run applicable targeted and actual full checks (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build` when tooling supplies them; integration/E2E per QA plan). Backend-only Phase 0 slices may be tested via real RPC/API and synthetic fixtures, not require industry UI. For final industry/fe flows, prove real UI → trusted service → database behavior. Independent QA records exact commands, environment, outcome and reproduction, fixes retested; critical security/data/financial defects block closure. All phase tasks exit on evidence; explicit deferral needs owner approved scope adjustment.

## 8. Parallel execution and handoff

Work from the single task board. After Z00, start eligible bounded tasks alongside independent phases; at most two implementers and one owner per shared file/migration by default, QA continuous. Parent tasks can split into short child tasks. Share protocol and contract changes; after QA update task/progress/reuse evidence, commit/push main, report blockers and next eligible tasks. No routine phase approval; owner approval remains for source/risk/scope/provider/production decisions where applicable.

Links: [Phase index](README.md), [master plan](../implementation-plan.md), [task board](../tasks.md), [acceptance plan](../implementation/ACCEPTANCE.md), [progress](../implementation/PROGRESS.md).

## 2026-12-28 scope reconstruction
[Operational completeness](../OPERATIONAL-COMPLETENESS.md) and canonical [task board](../tasks.md) supersede narrower historical descriptions for new scope. Keep historical tasks/evidence; Q07 audits gaps before implementation. SA05 (BE+FE): Internal operations shell and founder overview; SA06 (BE+FE): Merchant administration and scoped support timeline; SA07 (BE+FE): Internal organization, staff, territories and field calendar; SA08 (BE+FE): Sales CRM, coordinator and lead assignment; SA09 (FE+BE): Executive mobile field workflow; SA10 (FE+BE): Consultant mobile workflow and quotation proposal; SA11 (BE+FE): Commission and incentive ledger; SA12 (BE+FE): Platform subscription finance and admin console; SA13 (BE+FE): Customer support desk and internal knowledge base; SA14 (BE+FE): Technical operations and compliance console; SA15 (QA): Internal operations end-to-end acceptance. One owner per task/file/migration; use dependency and contract locks before parallel dispatch. Do not duplicate shared engines, claim actual hardware or provider evidence from mocks, or activate regulated/production scope without approval. Exact dependencies/status/acceptance in tasks.md only.
