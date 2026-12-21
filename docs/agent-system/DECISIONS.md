# Agent Coordination and Architecture Decisions

Record material decisions that affect multiple roles, modules, shared contracts, data, security or delivery. Product decisions and risky changes still require the user's approval where repository policy says so.

## Decision status

Use **Proposed**, **Accepted**, **Rejected**, or **Superseded**. Include the evidence and approver. Do not represent a proposal as an implemented architecture change.

## D-001 — Specialist profiles are reusable roles, not mandatory permanent agents

- **Status:** Accepted
- **Decision:** Reuse the nine specialist role profiles in root `AGENTS.md`. The Orchestrator assigns them dynamically. Additional temporary workers are permitted only for bounded, independently owned work.
- **Reason:** Avoid unnecessary agent proliferation and coordination overhead.
- **Impact:** No new permanent agent definitions are created by this protocol.
- **Authority:** Existing repository role model, clarified by the repository owner approving this coordination update.

## D-002 — Shared coordination records

- **Status:** Accepted
- **Decision:** Use `docs/tasks.md` as the single actionable task board; use this directory for communication, contracts, decisions and blockers.
- **Reason:** Avoid competing task boards and private-only project state.
- **Impact:** Keep status concise and link records rather than duplicating task lists.

## D-003 — Phase gate remains authoritative

- **Status:** Accepted
- **Decision:** One implementation phase remains active at a time, with explicit user approval between phases, following `docs/RULES.md` and `docs/implementation-plan.md`.
- **Reason:** Preserve the approved repository governance and prevent cross-phase integration conflicts.
- **Impact:** Parallel work is allowed only within the active phase for independent tasks, unless the user explicitly approves a governance change.

## New decision template

### D-00X — [Short title]

- **Status:** Proposed / Accepted / Rejected / Superseded
- **Date:**
- **Context / problem:**
- **Options considered:**
- **Decision and rationale:**
- **Affected roles/modules/files/data:**
- **Risks and compatibility:**
- **Approver:**
- **Follow-up owner and task:**
