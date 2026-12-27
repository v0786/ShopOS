# P03 — Data architecture

**Status:** planned; no implementation claimed by this document.  
**Planned owner roles:** BE / Architect; orchestrator assigns actual available agents, independent QA verifies.  
**Start condition:** DB01 begins at P00 kickoff; physical migrations wait for F04 and approved schema contracts.

## 1. Purpose and boundary

Build the one PostgreSQL/Supabase data model, migration discipline and security primitives; this is Phase 0 backend work.

**One shared backend architecture:** all phases reuse the E01–E18 services, PostgreSQL/RLS, auth/tenant and typed contracts, design tokens and registry. No duplicate shared logic. Industry-specific records remain bounded to their domain and reference shared IDs. [P00](P00-shared-backend.md) is the shared-backend gate Z00; do not rebuild its completed work. Phase 0 task IDs in this phase: DB01, DB02, DB03, DB04. No separate post-foundation build; compatible extensions or fixes only when needed.

## 2. What to do and how to build

1. Define table ownership, tenant/branch composite relationships, permission scope, monetary/quantity types, invoice snapshots, indices and constraints.
2. Create additive auth/tenant/store/membership tables and default-deny RLS; build trusted RPC pattern for transactional writes against server-derived scope.
3. Define transaction/idempotency keys, locking, audit, files, migration order, test fixtures and data retention decisions.
4. Generate types and stable schemas for every shared engine; coordinate with each engine owner and record migrations/rollback.

## 3. Task breakdown and acceptance

Task board [../tasks.md](../tasks.md) is authoritative for actual status and dependencies. This playbook explains its task scope and acceptance; do not track a second status board.

| Task | Dependencies | What to implement | Required evidence |
|---|---|---|---|
| DB01 | — | Define canonical schema and tenant/branch contracts | Entity ownership matrix, composite FK scope, monetary/quantity types, immutable audit snapshots, migration order |
| DB02 | DB01,F04 | Tenant/branch foundation migrations | Organization, stores, membership, assignments, profiles and admin separation; RLS default deny and rollback plan |
| DB03 | DB02 | Shared transaction and audit infrastructure | Trusted RPC patterns, idempotency and locks; unique reference keys; no direct mutation of posted records |
| DB04 | DB03,Q01 | Database compatibility/index/test fixtures | Seed two unrelated tenants and multiple branches; exercise denied access, indexing and clean migration path |

## 4. Shared contracts and integration

Shared Postgres schema, contracts, generated types and server/RLS helpers, usable from all industry adapters.

Before editing shared schema, engine or components, notify consumers, agree typed payload/error/auth/transaction semantics in [CONTRACTS.md](../agent-system/CONTRACTS.md) and reserve exact files with one editing owner. Backend authority stays trusted; use typed fixtures only while developing UI, never for integrated acceptance. Follow additive migrations and no cross-tenant data. Record actual uncertainty as blocker, not guessed behavior.

## 5. Reuse strategy

Historical ShopOS migrations reviewed; InvenTree/Medusa concepts only within ShopOS schema.

Follow [catalogue](../OPEN_SOURCE_REUSE_CATALOG.md) and [reuse execution plan](../implementation/REUSE-EXECUTION.md). Pin actual inspected source/version, verify file-level license/transitive dependencies and security, document permitted exact extraction or original-code decision; no blind clone/merge or license evasion. No upstream UI/auth/DB replacement.

## 6. What not to do

- No duplicate industry sales/stock/inventory tables or imported schemas/migrations; industry-specific tables reference shared IDs.
- No hosted database reset, destructive or privilege changes without owner approval.
- No client-controlled tenant claims, unrestricted direct quantity edits, float money or unscoped references.
- Do not implement unrelated PRD extensions or fake test/agent status; no real credentials, production data, destructive action or deployment without owner authorization.
- Do not block an unrelated workstream because this phase is incomplete. Maintain backward compatibility and communicate shared changes.

## 7. QA and definition of done

Apply from empty isolated DB, migration compatibility, constraints, composite cross-tenant denial, real RLS/RPC tests and fixture integrity.

Run applicable targeted and actual full checks (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build` when tooling supplies them; integration/E2E per QA plan). Backend-only Phase 0 slices may be tested via real RPC/API and synthetic fixtures, not require industry UI. For final industry/fe flows, prove real UI → trusted service → database behavior. Independent QA records exact commands, environment, outcome and reproduction, fixes retested; critical security/data/financial defects block closure. All phase tasks exit on evidence; explicit deferral needs owner approved scope adjustment.

## 8. Parallel execution and handoff

Work from the single task board. After Z00, start eligible bounded tasks alongside independent phases; at most two implementers and one owner per shared file/migration by default, QA continuous. Parent tasks can split into short child tasks. Share protocol and contract changes; after QA update task/progress/reuse evidence, commit/push main, report blockers and next eligible tasks. No routine phase approval; owner approval remains for source/risk/scope/provider/production decisions where applicable.

Links: [Phase index](README.md), [master plan](../implementation-plan.md), [task board](../tasks.md), [acceptance plan](../implementation/ACCEPTANCE.md), [progress](../implementation/PROGRESS.md).

## 2026-12-28 scope reconstruction
[Operational completeness](../OPERATIONAL-COMPLETENESS.md) and canonical [task board](../tasks.md) supersede narrower historical descriptions for new scope. Keep historical tasks/evidence; Q07 audits gaps before implementation. DB05 (ARCH+BE): Additive schema/RLS contract and migration coordination. One owner per task/file/migration; use dependency and contract locks before parallel dispatch. Do not duplicate shared engines, claim actual hardware or provider evidence from mocks, or activate regulated/production scope without approval. Exact dependencies/status/acceptance in tasks.md only.
