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

## D-003 — Former sequential phase gate

- **Status:** Superseded by D-004 (historical record retained)
- **Decision:** One implementation phase remains active at a time, with explicit user approval between phases, following `docs/RULES.md` and `docs/implementation-plan.md`.
- **Reason:** Preserve the approved repository governance and prevent cross-phase integration conflicts.
- **Impact:** Parallel work is allowed only within the active phase for independent tasks, unless the user explicitly approves a governance change.

## D-004 — Dependency-driven workstreams (owner-approved)

- **Status:** Accepted (existing owner-approved governance, documented in PRD/RULES/implementation-plan on 2026-12-23).
- **Decision:** Preserve the canonical P01–P16 workstreams and schedule by task dependencies and agreed contracts. No routine sequential phase approval requirement. Default maximum two concurrent implementers, one owner per shared file/migration, independent QA.
- **Impact:** The expanded `docs/tasks.md` is the sole execution board. Initial reuse assessment F02 precedes new industry implementation; unrelated foundation/design/QA can run in parallel. Source approvals and risky scope/data/provider/production approvals remain required. No application code or production changes authorized by this planning record.
- **Evidence:** Previously approved delivery governance in root AGENTS.md, PRD.md, RULES.md, and implementation-plan.md; D-003 superseded.

## D-005 — Shared backend Phase 0 and simultaneous downstream phases

- **Status:** Accepted (owner instruction 2026-12-23).
- **Decision:** Phase 0 is the single shared Supabase/PostgreSQL/RLS backend with E01–E18 bounded capabilities, not a duplicate engine or workstream. Build its existing canonical backend tasks first and verify Z00; design/test preparation can run concurrently. After Z00, remaining phases start on satisfied task prerequisites and stable contracts simultaneously under existing ownership and concurrency limits.
- **Impact:** `docs/phases/` has P00–P16 playbooks. Existing P01/P03/P04/P05 and specified P13/P15 tasks are delivered in P00 once. F02/source approvals and provider, scope, destructive/data-risk and production release gates remain. No new implementation or deploy claimed by this documentation.
- **Authority:** Owner expressly requested Phase 0 backend first, then simultaneous remaining phases and one shared engine on 2026-12-23.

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
