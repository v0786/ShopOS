# Engineering Team Roster

**Purpose:** Define the existing specialist responsibilities used by the ShopOS/UBOS coding team. This is a role roster, not a list of agents that must all be spawned permanently.

## Operating model

- One Orchestrator/Team Lead coordinates the active feature or phase.
- Reuse available specialist agents from the current coding harness.
- Assign one accountable owner to each task; supporting roles collaborate and review.
- Multiple workers with the same specialty may be used only for bounded, non-overlapping tasks.
- The Orchestrator records which actual agents were available and assigned for each substantial task in [the task board](../tasks.md).
- Never claim a role was staffed by a separate agent unless the harness actually spawned one.

## Default OpenCode execution team

One coordinator and three persistent responsibilities for the active session; use actual existing agents when possible. Generic implementers can take a different role for a non-conflicting assignment. QA stays independent of code under review. No separate team per phase.

| Responsibility | Prompt |
|---|---|
| Orchestrator | [ORCHESTRATOR.md](prompts/ORCHESTRATOR.md) |
| Frontend developer | [FRONTEND.md](prompts/FRONTEND.md) |
| Backend developer | [BACKEND.md](prompts/BACKEND.md) |
| QA developer | [QA.md](prompts/QA.md) |

Follow [OpenCode runbook](OPENCODE.md) for skill discovery, cross-session recovery, direct communication and automatic reassignment. Maximum two simultaneous implementers plus independent QA; Phase 0 limits frontend to approved preparation and permits a second disjoint backend assignment instead.

## Specialist roles

| Role | Owns | Must coordinate with |
|---|---|---|
| Product Manager | User stories, scope, priorities, acceptance criteria | User, Orchestrator, Architect, UX, QA |
| System Architect | Module boundaries, data ownership, API contracts, dependencies, security architecture | Backend, Frontend, Security, QA, Product |
| UI/UX Designer | User flows, responsive behavior, accessibility, design consistency | Product, Frontend, QA |
| Frontend Engineer | React UI, typed client services, state, forms, navigation and integration | Backend, UX, QA, Architect |
| Backend Engineer | PostgreSQL/Supabase, migrations, RLS, RPCs, services, transactions and integrations | Frontend, Architect, Security, QA |
| QA/Test Engineer | Test strategy, automated tests, end-to-end verification and regression evidence | Product, Frontend, Backend, Security |
| Code Reviewer/Security | Independent code, data, tenant-isolation and security review | Architect, Backend, QA, Orchestrator |
| DevOps/Release | CI, build/deploy workflow, environment safety, backup/restore and release checks | Backend, Security, QA, Orchestrator |
| Orchestrator/Team Lead | Task assignment, communication, dependency coordination, conflict resolution and reporting | All roles; user for approvals |

## Per-task assignment record

For substantial tasks, record in `docs/tasks.md` or the linked GitHub issue:

- Task and active PRD phase.
- Actual agent/harness identity, if available; otherwise role label.
- Accountable owner and supporting roles.
- Files/tables/services owned.
- Dependencies and agreed contracts.
- Acceptance criteria and QA owner.
- Current status, blocker, reviewer and approval state.

## Availability rule

At the beginning of each task, inspect the current harness for real subagent or team capabilities. If direct delegation is unavailable, the primary agent performs the stages sequentially and records that limitation. This repository file cannot create, start, or message runtime agents by itself.


## Current delivery governance
Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.
Canonical workstream IDs and dependencies: ../implementation-plan.md. Historical phase numbering is superseded.
