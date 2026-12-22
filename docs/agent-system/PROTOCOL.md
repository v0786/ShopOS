# Multi-Agent Communication and Collaboration Protocol

**Applies to:** All AI coding agents and human contributors working in this repository.  
**Canonical entry point:** Root `AGENTS.md`.  
**Task board:** [`docs/tasks.md`](../tasks.md).

## 1. Non-negotiable principle

All assigned specialists collaborate as one engineering team delivering one integrated application. No agent may implement an interdependent feature in isolation and then surprise the other roles at integration time.

The specialist profiles in `ENGINEERING-REFERENCE.md` are reusable responsibilities, not nine mandatory permanent agents. Do not create a separate three-agent team for every phase by default.

## 2. Communication channels

Use channels in this order, according to what the current coding harness actually supports:

1. **Native agent/team messaging:** Send direct messages or task handoffs to the relevant assigned agents. Include a specific question, artifact, decision needed, or requested review.
2. **Shared task coordination:** Use the task board or supported shared task system to assign ownership, status, dependencies and acceptance criteria.
3. **Orchestrator-mediated communication:** If direct messaging is unavailable, the Orchestrator relays messages and records them in [`COMMUNICATION-LOG.md`](COMMUNICATION-LOG.md). The Orchestrator must explicitly identify this as mediated communication.
4. **Repository artifacts:** API/data contracts, architecture decisions, blockers and integration status are durable records, not a substitute for acknowledging a message when the runtime supports messaging.

Never claim that an agent was contacted, responded, approved, or performed work unless there is evidence from the actual runtime or a recorded review artifact.

## 2A. OpenCode role handoffs and continuity

Use [OPENCODE.md](OPENCODE.md) and the [role prompts](prompts/ORCHESTRATOR.md) to activate available workers. A generic worker can fill a specialist role; use an actual runtime identity and never invent a worker type. Use the runbook's TASK / FROM / TO / STATE / ARTIFACT / DETAIL / NEXT message shape. Acknowledge assigned scope and contract changes before dependent work; QA sends FAIL to the responsible developer, developer sends FIX_READY, QA retests and returns PASS/FAIL/BLOCKED. Record significant handoffs in the existing communication log, not another competing task board. Use the installed skills' documented continuity features if available, without secrets or customer data; current repo evidence wins. Once a slice is accepted and synced, immediately assign the next dependency-ready task. Keep unrelated ready work moving while a defect is resolved, within the existing parallelism and approval constraints.

## 3. Feature collaboration lifecycle

### A. Kickoff — before coding

The Orchestrator creates/updates the task record and convenes the relevant roles.

- Product Manager states the user problem, scope and acceptance criteria.
- Architect maps existing code, data ownership, dependencies, authorization and compatibility.
- UX defines the flow and states when user interaction is involved.
- Frontend identifies screens, client contracts and required states.
- Backend identifies tables, migrations, RPC/service contracts and transaction boundaries.
- QA proposes happy-path, negative, edge-case, security and regression tests.
- Reviewer/Security identifies high-risk areas early.

The team must agree on scope, ownership, interfaces and exit criteria before parallel implementation begins.

### B. Contract agreement

Before frontend/backend work proceeds independently, document the contract in [`CONTRACTS.md`](CONTRACTS.md):

- Endpoint/RPC/service name and owner.
- Request and response types.
- Validation and error semantics.
- Authentication, tenant and branch authorization.
- Idempotency/transaction behavior where applicable.
- UI loading, empty, success, failure and permission states.
- Test cases and compatibility expectations.

Do not invent endpoints or schema details. Contracts may be marked **Proposed** until verified and **Implemented** only after code and tests confirm them.

### C. Implementation — continuous two-way updates

- Frontend shares required payloads, response handling and UX constraints with Backend.
- Backend shares schema/migration status, types, validation, errors and authorization behavior with Frontend.
- QA shares test scenarios before implementation and adds cases when edge conditions are discovered.
- UX reviews the real implemented flow, not just static mockups.
- Any agent changing an agreed contract notifies affected owners before changing dependent code.
- Shared migrations, core services and shared components have one named editing owner at a time.

Use short, actionable updates: **what changed, what is needed, impact, owner, next action**.

### D. Integration checkpoint

Frontend and Backend integrate the actual feature against the agreed contract. The integrating owner verifies:

- No mock-only or local-only behavior is being presented as production functionality.
- Types and runtime payloads match.
- Authorization is enforced by trusted backend/database boundaries.
- Errors, retries, loading and empty states behave correctly.
- Shared engines are reused rather than duplicated.
- Existing workflows remain compatible.

### E. QA, review and fixes

- QA tests the integrated workflow and reports reproducible failures with steps, expected/actual results and evidence.
- The responsible implementer fixes the issue and notifies QA.
- QA retests and records the result.
- Code Reviewer/Security independently reviews sensitive changes; QA must not approve its own implementation as a substitute for independent review.
- Critical security, data integrity, financial correctness or tenant-isolation failures block completion.

### F. Closure

The Orchestrator verifies acceptance criteria, tests, review, docs and final diff. Update [`docs/tasks.md`](../tasks.md), contracts and status records. Report only verified work and stop at the required user approval gate.

## 4. Cross-module coordination

Before changing a shared engine, migration, RLS policy, permission model, registry, navigation contract, common component or integration adapter:

1. Identify all consumers and dependent modules.
2. Notify their owners through native messaging or the communication log.
3. Agree on backward compatibility, migration order and rollout.
4. Assign one owner for the shared change.
5. Update contracts and dependency notes.
6. Run regression tests for affected consumers.

Industry teams must reuse shared capabilities when their semantics match. They must not fork billing, inventory, customer, payment or permission logic without an approved architecture decision.

## 5. Disagreement and escalation

If agents disagree:

1. Pause only the affected implementation.
2. State the competing options, evidence, trade-offs and affected files/data.
3. Ask the System Architect to resolve technical consistency.
4. Ask Product Manager/User to resolve scope or product behavior.
5. Ask Security/Reviewer to resolve security concerns.
6. Record the decision in [`DECISIONS.md`](DECISIONS.md).

The Orchestrator cannot silently override user approval requirements or safety rules.

## 6. Lean staffing and parallelism

- Reuse existing specialist roles; do not create agents just to increase headcount.
- Parallelize only bounded tasks with agreed interfaces and non-overlapping file ownership.
- Assign a single integration owner for concurrent work.
- Do not allow multiple workers to edit the same migration or shared contract simultaneously.
- If an agent is unavailable, the Orchestrator performs the responsibility or reports the limitation.

## 7. Phase dependency scheduling

Follow `docs/RULES.md`, `docs/PRD.md`, and `docs/implementation-plan.md`. The owner-approved dependency-driven governance supersedes the former sequential-phase gate. Select any in-scope task with satisfied task-specific prerequisites, agreed contracts and exclusive file ownership; different workstreams may overlap. No routine per-phase owner approval. Keep no more than two concurrent implementers by default and independent QA continuous. The owner-directed Phase 0 shared backend gate Z00 and initial reuse assessment F02 gate new industry implementation; backend slices, design preparation and QA can progress during P00. After Z00, independent phases may build simultaneously. See `docs/phases/README.md` and `docs/phases/P00-shared-backend.md`; specific decisions and production release still require owner approval.

## 8. Minimum communication record

For a significant handoff or decision, record:

```text
Date/time:
Task / phase:
From role/agent:
To role/agent:
Message / artifact:
Decision or response:
Impact / dependent tasks:
Owner:
Status: Open / Acknowledged / Resolved
```

Do not log secrets, credentials, tokens, customer data or sensitive personal information.


## Current delivery governance
Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.
Canonical workstream IDs and dependencies: ../implementation-plan.md. Historical phase numbering is superseded.
