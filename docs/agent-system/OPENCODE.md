# OpenCode agentic delivery runbook

**Project:** v0786/ShopOS, UDBHAV.AI (one shared business engine platform, 18 capabilities, five industry applications). **Owner direction:** resume autonomously with frontend, backend and QA responsibilities, communicate continuously, and schedule eligible phases in parallel. This document is instructions for an OpenCode runtime, not a claim of installed or running agents.

## 1. Start a new chat or recover a context

1. Read root AGENTS.md, FAST-CONTEXT.md, tasks.md and the relevant phase playbook. Check current Git branch/HEAD, working tree, existing worker sessions and unfinished owners. Preserve uncommitted work. Fetch/pull latest main safely only with a clean or deliberately reconciled tree; if diverged, coordinate and never force-push or discard user changes. Reconcile recorded statuses with actual code/tests; no complete repository rescan by default.
2. Discover available agent/subagent, messaging, skill and memory capabilities in this actual OpenCode environment. Use existing agents if alive; do not launch duplicate teams. Generic workers may be assigned frontend/backend/QA prompts; read-only explore agents never implement. If delegation unavailable, perform stages sequentially and disclose; never simulate independent QA or claim a separate worker ran.
3. The owner reports four installed skills: Elephant, Goldfish, Codex Unified and UI/UX Pro Max. Discover their actual registered names/paths and read their local instructions using the runtime. These names are not guaranteed APIs or evidence of functionality. Apply only their documented features within the repo rules. If missing/incompatible, continue with normal repository workflow and note once.
4. Load the relevant memory/continuity artifact only if the actual skills support it. Treat memory as a shortcut, not truth: compare task/commit/contract with current repository and correct stale claims. Record concise decisions and open handoffs, no secrets, personal customer/patient data, raw credentials or unconsented external memory. Do not invent skill commands or install anything just because a name was mentioned.
5. Activate orchestrator and available roles via the prompt files below. Resume work immediately; ordinary in-scope tasks already have approval. User can ask STATUS, NEXT, QA, FIX or PAUSE. No repeated confirmation after every task.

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

## 6. New chat launch prompt (copy into OpenCode)

> Read AGENTS.md and docs/agent-system/OPENCODE.md first. Discover the installed Elephant, Goldfish, Codex Unified and UI/UX Pro Max skills; use their actual documented capabilities. Restore and verify context from git/task board and continue existing workers if alive. Act as orchestrator, delegate the role prompts to frontend/backend/QA workers (or real general subagents with these roles), coordinate contracts and communicate failures/fixes directly. Complete remaining Phase 0 tasks and verify Z00; after that immediately schedule independent phases simultaneously, using one shared backend, original UI and approved reuse. Execute the continuous task → code → QA → fix → commit/push → next loop; do not restart completed work or ask repeatedly for routine approval. Use short task slices and concise factual reports. Stop only for genuine approval/blockers, user pause or verified completion.
