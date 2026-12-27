# P16 — Deployment and production

**Status:** planned; no implementation claimed by this document.  
**Planned owner roles:** DevOps / QA / Owner; orchestrator assigns actual available agents, independent QA verifies.  
**Start condition:** After Z00; DEP01 staging prep can proceed with approved test resources; DEP02 requires Q06; DEP03 owner decision; DEP04 production only if explicitly authorized.

## 1. Purpose and boundary

Prepare isolated staging, complete evidence-backed release and deploy only after explicit owner approval.

**One shared backend architecture:** all phases reuse the E01–E18 services, PostgreSQL/RLS, auth/tenant and typed contracts, design tokens and registry. No duplicate shared logic. Industry-specific records remain bounded to their domain and reference shared IDs. [P00](P00-shared-backend.md) is the shared-backend gate Z00; do not rebuild its completed work. Remaining/post-foundation task IDs: DEP01, DEP02, DEP03, DEP04.

## 2. What to do and how to build

1. Prepare CI env separation, approved staging Supabase/hosting, least privilege, env validation, versioned migrations and health/log monitoring.
2. Deploy release candidate to staging, apply additive migrations, run end-to-end smoke and backup/restore rehearsal on synthetic data, document rollback/recovery.
3. Present release checklist: five industries, subscription sandbox, tenant/financial correctness, performance and unresolved provider/privacy/hardware limits; obtain owner decision.
4. After approval deploy approved commit and migrations, verify smoke/health/monitoring, record incident/rollback plan and handoff.

## 3. Task breakdown and acceptance

Task board [../tasks.md](../tasks.md) is authoritative for actual status and dependencies. This playbook explains its task scope and acceptance; do not track a second status board.

| Task | Dependencies | What to implement | Required evidence |
|---|---|---|---|
| DEP01 | F05,DB01,Z00 | Staging environment and deployment checklist | Isolated test Supabase/Vercel or approved hosting, secrets least privilege, env validation, CI, no production changes |
| DEP02 | DEP01,Q06,Q09,Z00 | Staging release candidate | All migrations applied to staging; end-to-end smoke, backup restore rehearsal, rollback plan, monitoring and error redaction |
| DEP03 | DEP02,Z00 | Owner release approval | Evidence, open limitations, scope, payment/clinic/regulatory/provider decisions and release/rollback readiness reviewed; explicit consent |
| DEP04 | DEP03,Z00 | Production release and post-release validation | Approved deploy/migrations and verified smoke; monitoring, rollback if required, owner handoff; never force/reset |

## 4. Shared contracts and integration

Versioned release commit, environment/migration/rollback plan, QA evidence and approval record.

Before editing shared schema, engine or components, notify consumers, agree typed payload/error/auth/transaction semantics in [CONTRACTS.md](../agent-system/CONTRACTS.md) and reserve exact files with one editing owner. Backend authority stays trusted; use typed fixtures only while developing UI, never for integrated acceptance. Follow additive migrations and no cross-tenant data. Record actual uncertainty as blocker, not guessed behavior.

## 5. Reuse strategy

Existing hosting/CI patterns if reviewed; never copy deployment credentials/config with secrets.

Follow [catalogue](../OPEN_SOURCE_REUSE_CATALOG.md) and [reuse execution plan](../implementation/REUSE-EXECUTION.md). Pin actual inspected source/version, verify file-level license/transitive dependencies and security, document permitted exact extraction or original-code decision; no blind clone/merge or license evasion. No upstream UI/auth/DB replacement.

## 6. What not to do

- No production deployment or paid vendor setup without explicit owner approval, no force push or production DB reset.
- No destructive migration, exposed keys, real patient/payment tests or release claims without evidence.
- Do not deploy while critical security/financial/data integrity failures remain open.
- Do not implement unrelated PRD extensions or fake test/agent status; no real credentials, production data, destructive action or deployment without owner authorization.
- Do not block an unrelated workstream because this phase is incomplete. Maintain backward compatibility and communicate shared changes.

## 7. QA and definition of done

Staging release tests, backup restore, deployment smoke and rollback readiness; explicit approval; production post-release verification or documented failure.

Run applicable targeted and actual full checks (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build` when tooling supplies them; integration/E2E per QA plan). Backend-only Phase 0 slices may be tested via real RPC/API and synthetic fixtures, not require industry UI. For final industry/fe flows, prove real UI → trusted service → database behavior. Independent QA records exact commands, environment, outcome and reproduction, fixes retested; critical security/data/financial defects block closure. All phase tasks exit on evidence; explicit deferral needs owner approved scope adjustment.

## 8. Parallel execution and handoff

Work from the single task board. After Z00, start eligible bounded tasks alongside independent phases; at most two implementers and one owner per shared file/migration by default, QA continuous. Parent tasks can split into short child tasks. Share protocol and contract changes; after QA update task/progress/reuse evidence, commit/push main, report blockers and next eligible tasks. No routine phase approval; owner approval remains for source/risk/scope/provider/production decisions where applicable.

Links: [Phase index](README.md), [master plan](../implementation-plan.md), [task board](../tasks.md), [acceptance plan](../implementation/ACCEPTANCE.md), [progress](../implementation/PROGRESS.md).

## 2026-12-28 scope reconstruction
[Operational completeness](../OPERATIONAL-COMPLETENESS.md) and canonical [task board](../tasks.md) supersede narrower historical descriptions for new scope. Keep historical tasks/evidence; Q07 audits gaps before implementation. DEP02 additionally requires Q09; production only after DEP03 explicit approval. One owner per task/file/migration; use dependency and contract locks before parallel dispatch. Do not duplicate shared engines, claim actual hardware or provider evidence from mocks, or activate regulated/production scope without approval. Exact dependencies/status/acceptance in tasks.md only.
