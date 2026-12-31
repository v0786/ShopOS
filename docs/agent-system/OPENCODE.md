# OpenCode agentic delivery runbook

**Project:** v0786/ShopOS, UDBHAV.AI (one shared business engine platform, 18 shared capabilities, six industry applications plus the internal operations portal). **Owner direction:** resume autonomously with frontend, backend and QA responsibilities, communicate continuously, and schedule eligible phases in parallel. This document is instructions for an OpenCode runtime, not a claim of installed or running agents.

## 1. Start a new chat or recover a context

1. Read root AGENTS.md, FAST-CONTEXT.md, tasks.md and the relevant phase playbook. Check current Git branch/HEAD, working tree, existing worker sessions and unfinished owners. Preserve uncommitted work. Fetch/pull latest main safely only with a clean or deliberately reconciled tree; if diverged, coordinate and never force-push or discard user changes. Reconcile recorded statuses with actual code/tests; no complete repository rescan by default.
2. Discover available agent/subagent, messaging, skill and memory capabilities in this actual OpenCode environment. Use existing agents if alive; do not launch duplicate teams. Generic workers may be assigned frontend/backend/QA prompts; read-only explore agents never implement. If delegation unavailable, perform stages sequentially and disclose; never simulate independent QA or claim a separate worker ran.
3. The owner reports four installed skills: Elephant, Goldfish, Codex Unified and UI/UX Pro Max. Discover their actual registered names/paths and read their local instructions using the runtime. These names are not guaranteed APIs or evidence of functionality. Apply only their documented features within the repo rules. If missing/incompatible, continue with normal repository workflow and note once.
4. Load the relevant memory/continuity artifact only if the actual skills support it. Treat memory as a shortcut, not truth: compare task/commit/contract with current repository and correct stale claims. Record concise decisions and open handoffs, no secrets, personal customer/patient data, raw credentials or unconsented external memory. Do not invent skill commands or install anything just because a name was mentioned.
5. Activate orchestrator and available roles via the prompt files below. Resume work immediately; ordinary in-scope tasks already have approval. User can use the short command vocabulary in §7; the repository, not a repeated long prompt, supplies scope. No repeated confirmation after every task.

## 2. Skills by responsibility

| Reported skill | How to apply (only if local instructions confirm) |
|---|---|
| Elephant | Use its documented continuity/memory/context feature if applicable for durable facts across sessions: repo/commit, approved decisions, task IDs, ownership, blockers and evidence. Verify restored state against Git. |
| Goldfish | Use its documented context/memory/compaction features if applicable for short-term task checkpoints, handoffs and recovery from truncated context. Do not trust stale summaries over source. |
| Codex Unified | Use its documented coding/agent orchestration workflow if applicable for task delegation, implementation, review and verification under existing ShopOS rules. Do not invent agent types or unsupported messaging tools. |
| UI/UX Pro Max | Frontend uses its documented design workflow to inform original Udbhav UI, responsive/a11y states and consistency. Preserve docs/design.md and common components; no copying external products or generating unapproved theme systems. |

If actual skill roles differ from these suggested uses, follow local skill documentation and record the real purpose. ShopOS acceptance, security and scope constraints remain authoritative. Skills are helpers, not proof of completed work.

## 3. Role prompts

- [Orchestrator](prompts/ORCHESTRATOR.md) — select eligible tasks and maintain flow.
- [Frontend developer](prompts/FRONTEND.md) — implement original UI and typed integrations.
- [Backend developer](prompts/BACKEND.md) — implement shared engines, schema, trusted RPCs and APIs.
- [QA developer](prompts/QA.md) — independently validate actual integrated behavior.

Pass the assigned task, dependency status, source refs, exact file ownership, proposed/implemented contract and acceptance tests with each prompt. Do not let workers choose overlapping edits. Use a maximum of two concurrent implementers by default plus independent QA. During Phase 0, frontend can prepare D01 design/contracts only; available generic capacity may be assigned a second backend slice if disjoint. Use the correct backend prompt for that assignment. After Z00, resume eligible frontend and industry workstreams together.

## 4. Communicate then implement, not endlessly discuss

All roles send real messages or supported handoffs using [PROTOCOL.md](PROTOCOL.md). Orchestrator mediates only if native messaging is not available. Use this short structure:
```text
TASK <ID> | FROM <actual runtime identity/role> | TO <role/worker>
STATE: CONTRACT_PROPOSED / ACK / READY / NEED_INPUT / FAIL / FIX_READY / PASS / BLOCKED
ARTIFACT: path, contract version or commit
DETAIL: changed/needed; impact on other tasks
NEXT: owner and action
```
Acknowledge contract changes and shared ownership before dependent coding. Backend tells frontend and QA exact API/types/errors/migration state; frontend tells backend payload/UX needs and reproducible defects; QA tells responsible developer failure evidence, then retests. Orchestrator ensures handoff is acknowledged and records only significant decisions/blockers. No constant polling/repetitive chatter, imaginary acknowledgements or long reports. Do not leave developers idle if other independent ready work exists.

## 5. Continuous cycle

Select eligible TODO/READY task → agree ownership + contract + tests → delegate → implement → targeted checks → QA independently validates → fix/retest → integrate and run required checks → update single task board/progress/contracts/reuse evidence → commit/push main when authorized → immediately assign next eligible task. If a worker finishes early, reuse it on another non-conflicting eligible task. If two failed repair attempts, record blocker and move to independent work. Pause only affected critical failures; do not bypass approval. Stop on user pause, when no eligible work exists (report blocker), or when all approved scope is verified and staging/release approval is required. No infinite loop after completion and no claim of background work if the runtime stops.

## 6. Short new-chat launch prompt (owner-approved, 2026-12-28)

Use this once in a new OpenCode session. Thereafter a command from §7 is sufficient. Do not paste the full PRD, audit catalogue or phase plan into chat; read relevant repository documents instead.

> Act as ShopOS orchestrator. Safely sync main, read AGENTS.md, docs/FAST-CONTEXT.md, this runbook and docs/tasks.md; consult docs/OPERATIONAL-COMPLETENESS.md and the relevant phase/contract only as needed. Verify source and test evidence, discover actual installed skills/workers, resume existing tasks, and execute approved dependency-ready AI work with shared multi-tenant engines, exclusive file ownership, QA and verified main commits. Audit before implementing the new gap work (Q07); preserve historical DONE evidence, classify gaps by AI capability, and route only genuine owner/external blockers for review. Continue while approved eligible work and runtime remain. Never invent tests, approvals, hardware evidence or agents.

Even shorter once the repo is opened:

```text
CONTINUE — follow AGENTS.md and docs/agent-system/OPENCODE.md.
```

## 7. Command vocabulary (plain chat instructions, not shell commands)

| Command | Behavior |
|---|---|
| AUDIT | Inspect actual source, functions, routes, database and tests for current task/scope; report evidence and gaps. Q07 remains an audit-only task: no application changes during it. |
| STATUS | Report live Git, current task/phase, verified evidence, pending tasks, blockers and next eligible work; no implementation requested. |
| NEXT | Identify next dependency-ready approved task and its expected ownership/acceptance. |
| CONTINUE | Resume eligible approved AI implementation after prerequisites; loop task → code → QA → docs/memory → commit/push main → remote verification → next task until paused, runtime ends, or no eligible work. |
| RECONSTRUCT | Reconcile documented requirements with actual source, map gaps to existing unique task IDs/owners, split children as needed and validate the dependency DAG; do not invent phases/approve new scope. |
| REUSE | Inventory existing reusable UI/business components, contracts and duplication; recommend or implement safe consolidation only under the approved scoped task and regression checks. |
| BUILD | Implement next approved dependency-ready task(s) as real source code; preserve shared engines and perform required QA and Git synchronization. Unapproved decision/external gates remain. |
| QA | Run applicable actual tests and independent acceptance/negative cases, record outcomes; do not invent test execution or claim physical/provider verification. |
| FIX | Correct the specified verified defect within approved scope, with regression test and standard commit/push loop. |
| REVIEW | Produce a consolidated owner decision/external-action queue: question/options, consequence, task IDs, prerequisite, recommended decision where supported. No assumed approval. |
| SYNC | Safely reconcile repo, task board, docs/contract/progress and memory with verified work; commit/push permitted scoped changes and verify remote. Never force/reset or mark unverified work complete. |
| RELEASE | Prepare staging/release evidence, readiness and blockers (incl. Q09/DEP02), seek explicit DEP03 owner authorization. Not permission to deploy production, charge money, or enable a regulated/provider workflow. |
| PAUSE | Safely checkpoint work, preserve uncommitted files, record actual unfinished state/owner and stop further changes. |

At startup, derive command scope from the current task and explicit latest user request. Commands are shortcuts to repository-governed actions; they do not bypass security, scope or production gates. If unclear, inspect current task and ask only when a consequential decision is genuinely missing. Do not launch a new full-repository audit for every CONTINUE; Q07 is the approved expansion audit, after which audit targeted changes.

## 8. AI execution classification and owner review

Maintain **one** task board (`docs/tasks.md`) and record one execution capability per task or child slice alongside existing status (capability is not status):

- **AI_CAN_COMPLETE** — approved code, architecture, UI, API, RLS, migrations in isolated test environments, refactors, QA and documentation. Execute autonomously when eligible; finish QA and verified main commit.
- **AI_CAN_BUILD_USER_REVIEW_REQUIRED** — technically build configurable or sandbox-safe foundations, but activation/publication depends on explicit policy or approval: exact subscription entitlements/limits, commission rate, pricing treatment, trial transition, agreement text, provider configuration or regulated policy. Split AI preparation from the gated portion; do not guess or hardcode decisions.
- **AI_CANNOT_COMPLETE_INDEPENDENTLY** — physical merchant hardware validation, KYC/bank/credentials, real-world shop visits, licensing, qualified compliance/tax review, real-money/provider settlement or production authorization. Prepare safe test steps and ask owner/external party for concrete action; record BLOCKED or UNVERIFIED until evidence exists.

For each review item provide task ID, decision/action, options, recommended choice if supported, consequence of delay, evidence needed, and independent work still ready. No routine approval pauses. Never ask the owner to repeatedly paste requirements; refer to canonical repo files. Scope/contract/release approval rules remain mandatory.

## 9. Repository-driven collaboration

The owner defines business needs and approves unresolved genuine business decisions. ChatGPT or another authorized architecture/coding assistant may audit, plan, implement or review directly in the same GitHub repo; OpenCode is one execution runtime, not a mandatory bottleneck. GitHub main, current source, approved docs and verified evidence are authoritative; conversation/memory is a shortcut only. Any runtime must follow AGENTS.md, share task IDs and exclusive file ownership, coordinate actual handoffs, run QA, update docs/memory, push and verify main before closing its task. Do not claim another runtime is running, or hand off to imaginary workers. Never work on a shared task concurrently without coordination. Read only relevant requirements and source for the current slice; no repeated long prompts or duplicate planning documents.

## 10. Code-first source audit checkpoint
Use [Q07 actual source findings](../implementation/Q07-SOURCE-AUDIT.md) and [Codex team kickoff](CODEX-BUILD.md) with CONTINUE. Documentation alone is not evidence: current pinned build/typecheck and full test suite fail, and isolated payment authorization probes showed denial gaps. Start eligible corrective children, not unrelated rewrites; Q07.02 remains audit-only. Coordinate actual frontend/backend/QA with max two concurrent implementers, exclusive source and migration paths, verified main commits. Owner-dependent policy/real-world/provider/regulated decisions remain gated. No launch from existing historical status counts.

## Source-linked implementation cards (2026-12-30)
Read [engineering field manual](../engineering/README.md) and [baseline](../engineering/BASELINE.md) on CONTINUE; select the matching [task card](../engineering/TASK-CARDS.md) from the canonical task board. The guide links exact source declarations, direct calls, migration signatures/RLS/grants, and current tests. Read only the relevant indexes and actual files. Prioritize QR compile and anonymous tenant access regressions under R06; do not restart historical U01.01/D04.01/C06.01 repairs. Keep Q07.02 audit-only and run all checks before marking a task DONE.
