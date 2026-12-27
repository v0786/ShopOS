# P01 — Foundation and reuse

**Status:** planned; no implementation claimed by this document.  
**Planned owner roles:** Architect / BE / QA; orchestrator assigns actual available agents, independent QA verifies.  
**Start condition:** F02/F03 can start during Phase 0; F01 is historical documentation. Establish actual local command versions and environment first.

## 1. Purpose and boundary

Initialize fresh main repository without copying an entire upstream application; use the existing reuse assessment, canonical stack and reproducible development/test environment.

**One shared backend architecture:** all phases reuse the E01–E18 services, PostgreSQL/RLS, auth/tenant and typed contracts, design tokens and registry. No duplicate shared logic. Industry-specific records remain bounded to their domain and reference shared IDs. [P00](P00-shared-backend.md) is the shared-backend gate Z00; do not rebuild its completed work. Phase 0 task IDs in this phase: F01, F02, F03, F04, F05, F06. No separate post-foundation build; compatible extensions or fixes only when needed.

## 2. What to do and how to build

1. Review the current assessment and catalogue; verify remaining sources, file-level licenses and commit provenance; record what to reuse, adapt, reference or rebuild.
2. Inspect concurrent commit `5af695d` and its existing package/lock/config and scripts; preserve useful changes. Complete package manifest, React/TypeScript/Vite/Tailwind baseline (minimal shell stub only during Phase 0), lint/typecheck/Vitest/build and CI; pin compatible dependencies.
3. Configure isolated Supabase/Postgres/PGlite harness, synthetic fixtures and safe env examples; validate clean setup; build local test scripts.
4. Inspect historical Git source for compatible functions/tests and record review evidence; coordinate with backend owner before extracting.

## 3. Task breakdown and acceptance

Task board [../tasks.md](../tasks.md) is authoritative for actual status and dependencies. This playbook explains its task scope and acceptance; do not track a second status board.

| Task | Dependencies | What to implement | Required evidence |
|---|---|---|---|
| F01 | — | Review catalogue intake (historical documentation) | Existing catalogue evidence and 32 verified additional leads; no source integration |
| F02 | F01 | Initial reuse assessment, coverage and decision queue | Review newly committed REUSE-ASSESSMENT.md, reconcile source evidence and estimates; inspect remaining scoped sources or justify deferral; confirm coverage decisions and record required assessment approval before new industry coding; no code copying |
| F03 | — | Bootstrap repository tooling | Inspect existing scaffold; complete Vite React TS Tailwind, lint, typecheck, unit tests, build, env example, clean checkout |
| F04 | F03,Q01 | Local Supabase/PGlite harness and synthetic fixtures | Reset ephemeral test DB only; apply migrations reproducibly; test environment cannot target production |
| F05 | F03,Q01 | CI and dependency/secret checks | Clean install plus lint/types/test/build, dependency/license review and secret scan on changes |
| F06 | F02 | Historical source and reuse evidence | Locate useful historical commits; inspect exact files/contracts/licenses; record pinned refs and decision per proposed extraction |

## 4. Shared contracts and integration

Provide version/tooling scripts, actual test environment, CI checks, source manifest and documented setup to all phases.

Before editing shared schema, engine or components, notify consumers, agree typed payload/error/auth/transaction semantics in [CONTRACTS.md](../agent-system/CONTRACTS.md) and reserve exact files with one editing owner. Backend authority stays trusted; use typed fixtures only while developing UI, never for integrated acceptance. Follow additive migrations and no cross-tenant data. Record actual uncertainty as blocker, not guessed behavior.

## 5. Reuse strategy

Catalogue section 15; reuse historical source after review; pinned libraries only when consumed.

Follow [catalogue](../OPEN_SOURCE_REUSE_CATALOG.md) and [reuse execution plan](../implementation/REUSE-EXECUTION.md). Pin actual inspected source/version, verify file-level license/transitive dependencies and security, document permitted exact extraction or original-code decision; no blind clone/merge or license evasion. No upstream UI/auth/DB replacement.

## 6. What not to do

- Do not clone everything into main, blindly install upstream dependencies, or restart architecture with Next.js/Prisma.
- Never run upstream scripts with secrets or treat clone/readme as working integration.
- Don't configure hosted production databases, credentials, deployments, or delete data.
- Do not implement unrelated PRD extensions or fake test/agent status; no real credentials, production data, destructive action or deployment without owner authorization.
- Do not block an unrelated workstream because this phase is incomplete. Maintain backward compatibility and communicate shared changes.

## 7. QA and definition of done

Fresh checkout → clean install → lint/typecheck/test/build; isolated test DB resets only; source evidence and no secrets in client artifacts.

Run applicable targeted and actual full checks (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build` when tooling supplies them; integration/E2E per QA plan). Backend-only Phase 0 slices may be tested via real RPC/API and synthetic fixtures, not require industry UI. For final industry/fe flows, prove real UI → trusted service → database behavior. Independent QA records exact commands, environment, outcome and reproduction, fixes retested; critical security/data/financial defects block closure. All phase tasks exit on evidence; explicit deferral needs owner approved scope adjustment.

## 8. Parallel execution and handoff

Work from the single task board. After Z00, start eligible bounded tasks alongside independent phases; at most two implementers and one owner per shared file/migration by default, QA continuous. Parent tasks can split into short child tasks. Share protocol and contract changes; after QA update task/progress/reuse evidence, commit/push main, report blockers and next eligible tasks. No routine phase approval; owner approval remains for source/risk/scope/provider/production decisions where applicable.

Links: [Phase index](README.md), [master plan](../implementation-plan.md), [task board](../tasks.md), [acceptance plan](../implementation/ACCEPTANCE.md), [progress](../implementation/PROGRESS.md).

## 2026-12-28 scope reconstruction
[Operational completeness](../OPERATIONAL-COMPLETENESS.md) and canonical [task board](../tasks.md) supersede narrower historical descriptions for new scope. Keep historical tasks/evidence; Q07 audits gaps before implementation. Preserve tooling/reuse; no duplicate phase task. One owner per task/file/migration; use dependency and contract locks before parallel dispatch. Do not duplicate shared engines, claim actual hardware or provider evidence from mocks, or activate regulated/production scope without approval. Exact dependencies/status/acceptance in tasks.md only.
