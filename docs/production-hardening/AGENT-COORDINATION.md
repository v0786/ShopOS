# ShopOS — Production Hardening Agent Coordination

**Source:** `docs/production-hardening/MASTER-PLAN.md` §Execution rules  
**Purpose:** Record role assignments, handoffs, and communication for all six concurrent phases plus existing ShopOS development.

## Roles and assignments

| Role | Responsibility | Assigned to | Status |
|------|---------------|-------------|--------|
| Orchestrator | Task selection, dependency tracking, contract coordination, integration, commit/push | Primary agent (this session) | Active |
| Backend implementer | Migrations, trusted RPCs, services, server-side logic | — | Open |
| Frontend implementer | UI components, pages, client integrations | — | Open |
| QA / security validator | Independent test validation, negative cases, security review | — | Open |

**Concurrency limit:** Maximum two concurrent implementers per phase (per AGENTS.md), plus independent QA. All six phases may run simultaneously (no sequential phase gates). Existing ShopOS development continues on `main` in parallel.

## Communication protocol

All role communications use the structure from `docs/agent-system/OPENCODE.md` §4:

```
TASK <ID> | FROM <role> | TO <role>
STATE: CONTRACT_PROPOSED / ACK / READY / NEED_INPUT / FAIL / FIX_READY / PASS / BLOCKED
ARTIFACT: path, contract version or commit
DETAIL: changed/needed; impact on other tasks
NEXT: owner and action
```

- Backend → Frontend/QA: proposed/implemented API types, migration status, authorization, validation/errors, transaction/idempotency, audit events
- Frontend → Backend/QA: payload/UX needs, reproducible defects, contract discrepancies
- QA → Responsible developer: failure evidence (task ID, severity, reproduction, expected/actual, test command/output)
- Orchestrator: mediates, records handoffs, assigns next eligible task

## Phase branch assignments

| Phase | Branch | Backend owner | Frontend owner | QA owner |
|-------|--------|---------------|----------------|----------|
| PH-PERF | `hardening/performance` | — | — | — |
| PH-SEC | `hardening/security` | — | — | — |
| PH-REL | `hardening/reliability` | — | — | — |
| PH-UX | `hardening/ui-ux` | — | — | — |
| PH-SCALE | `hardening/scalability` | — | — | — |
| PH-BIZ | `hardening/business-integrity` | — | — | — |
| Existing ShopOS | `main` | — | — | — |

## Shared file ownership (one editing owner per file/migration)

- `supabase/migrations/*` — backend owner per phase; no overlapping migration edits
- `src/modules/*` — backend owner per engine
- `src/shared/*` — frontend owner (design system)
- `src/app/*` — frontend owner (shell, routing)
- `src/industries/*` — frontend + backend per industry
- `docs/production-hardening/*` — orchestrator owns plans/trackers; implementers update their phase TRACKER.md

## Commit and push cadence

After every QA-approved task:
1. Implementer updates phase `TRACKER.md` with commit evidence
2. Orchestrator updates `MASTER-TRACKER.md` and relevant `PLAN.md` audit statuses
3. Commit scoped verified changes
4. Push to `main` when authorized
5. Verify remote main
6. Mark task complete and assign next eligible task
7. Never force push; never mark complete on failed push

## Existing ShopOS development (parallel)

Remaining TODO items from `docs/tasks.md` continue on `main`:
- S04 — Sandbox subscription checkout and verification (Cashfree)
- Q05 — Security and integrations regression
- Q06 — Performance and release QA
- DEP02 — Staging release candidate
- DEP03 — Owner release approval
- DEP04 — Production release and post-release validation

These are independent of production hardening and proceed on `main` with the same commit/push/verify cadence.
