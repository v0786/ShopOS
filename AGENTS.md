# UDBHAV ShopOS — Agent Operating Contract

This file is mandatory for every human and AI agent working in this repository.

## 1. Authority and planning

- The **central orchestrator is the only agent allowed to own product-level reasoning, architecture decisions, prioritization, and phase planning**.
- The orchestrator breaks approved work into small, bounded tasks and assigns them to subagents.
- Subagents do not independently re-plan the product, change scope, redesign architecture, or delegate further. They execute the assigned task, inspect relevant files, run scoped checks, and return evidence.
- If a subagent discovers a blocker or conflicting requirement, it stops and reports it to the orchestrator.
- Do not ask the user to repeat decisions already recorded in the project documents.

## 2. Work cycle

For every task:
1. Read this file and the relevant product, architecture, design, database, and security rules.
2. Inspect the actual repository state. Never assume a feature exists because a document describes it.
3. State the exact task, files expected to change, dependencies, and acceptance criteria.
4. Implement only the assigned scope.
5. Run relevant tests, static checks, and build checks that are available.
6. Review the diff for regressions, security issues, dead code, and unrelated changes.
7. Report changed files, commands run, results, known gaps, and evidence.
8. Stop at the task/phase gate and wait for the orchestrator's next instruction.

## 3. Delivery rules

- Work in small vertical slices that can be run and verified.
- Do not leave placeholder buttons, fake success states, mock production data, or disconnected UI.
- Do not mark work complete without test evidence.
- Keep TypeScript strict; validate all untrusted input at system boundaries.
- Keep business rules outside presentation components.
- Prefer existing approved dependencies; add a dependency only with a written reason.
- Do not introduce microservices, a second database, or an ORM without an explicit architecture decision.
- Do not import another product's UI. Build the experience with the UDBHAV design system.
- Do not duplicate an existing shared engine. Extend it through a typed module contract.

## 4. Database and safety

- Preserve every file under `supabase/migrations/` unless the user explicitly authorizes a specific change.
- Treat migrations as historical source material, not automatically trusted or automatically replayable.
- Before reusing a migration, inspect dependencies, ordering, idempotency, RLS, grants, triggers, RPC behavior, and compatibility with the new application model.
- Never edit an already-applied migration to change live database history. Add a new forward migration for approved schema changes.
- Never run hosted migrations, reset a database, drop/rename production tables, truncate data, or alter live credentials without explicit user approval.
- Never expose service-role keys, database passwords, payment secrets, or signing keys to the browser or Git.
- Enforce tenant, branch, and role access in trusted backend/database layers. Frontend filtering is not security.
- Financial and stock writes must be transactional, auditable, and retry-safe.

## 5. UI/UX rules

- Mobile-first, responsive, accessible, and fast.
- Preserve a consistent navigation model, spacing, typography, color tokens, form patterns, tables, dialogs, feedback, and empty/loading/error states.
- Every control must work or be clearly disabled with an explanation.
- Do not create separate visual systems for different industry modules.

## 6. Phase gates

- Only one implementation phase is active at a time.
- The orchestrator presents a phase plan and acceptance criteria before execution.
- At phase completion, provide a concise evidence-based report and ask the user whether to continue.
- Do not silently proceed into the next phase.
- If a task needs destructive or externally visible action, pause for explicit approval.

## 7. Required completion report

Return:
- Summary of what changed
- Files created/modified/deleted
- Tests/checks run and exact outcomes
- Security/data impact
- Known gaps and blockers
- Recommended next task (do not start it without approval)
