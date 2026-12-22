# Development progress

**As of 2026-12-23 — Phase 0 shared backend in progress.**

| Metric | Verified status |
|---|---|
| Repository baseline | Documentation-only + tooling scaffold (commits 5af695d, d12f2d9). Tooling verified: typecheck, lint, test, build all exit 0. |
| Workstreams with integrated exit evidence | 0/16 |
| Phase 0 shared-backend gate Z00 | IN_PROGRESS; batches 0A–0B complete |
| Accepted delivery parent tasks | 7/90 verified DONE (F01, F02, F03, F04, F05, DB01, DB02, DB03, DB04, A01, A02 — counting distinct tasks actually marked DONE on board) |
| Historical documentary completion | F01 — catalogue intake; excluded from delivery progress |
| Current active implementations | Tooling (F03), DB foundation (DB01–DB04), PGlite harness + 23 tests (F04), auth service (A01), atomic org provisioning RPC (A02) |
| New source reuse approved or integrated in this code | None (REUSE-ASSESSMENT.md approved as planning document only; per-source license/security verification before any integration) |
| Tests/build/deployment | 23 database integration tests pass via PGlite (cross-tenant RLS, composite FK, atomic org provisioning). Full `npm run typecheck`/`lint`/`test`/`build` pass. No production deployment. |

Verified tasks: F01 (docs), F02 (docs), F03 (tooling), F04 (PGlite harness + migrations + seed + RLS tests), F05 (CI workflow), DB01 (canonical schema contract), DB02 (foundation migration applied), DB03 (transaction/audit infrastructure migration), DB04 (migration compatibility/index/fixtures), A01 (auth/session lifecycle), A02 (atomic org/branch provisioning RPC).

Current active implementations: None (idle between slices).

Next eligible Phase 0 tasks: A03 (staff/roles/branch permissions), A04 (authorization integration gate), E16 (audit engine), E17 (file/document engine), E04 (catalogue), E05A (stock ledger), E09 (CRM), E10 (supplier/purchasing), E07A (invoice/tax spec), S01 (trial/plan contract), S03 (server entitlement enforcement).

Phase 0 remains the owner-directed hard backend gate. New industry and post-foundation builds wait for Z00 plus F02 approval and relevant task contracts. See [Phase 0](../phases/P00-shared-backend.md) and [phase index](../phases/README.md).

Use [../tasks.md](../tasks.md) as single task board, [../implementation-plan.md](../implementation-plan.md) as canonical roadmap, [REUSE-EXECUTION.md](REUSE-EXECUTION.md) for source decisions, and [ACCEPTANCE.md](ACCEPTANCE.md) for evidence. Track DONE delivery parent tasks / current documented delivery parent task count; do not double count child tasks. Report application readiness separately; a planning task is not a working feature.

Update this file at each verified integration checkpoint with actual commit, test commands/counts, completed tasks, remaining blockers, security/release status and next eligible tasks.
