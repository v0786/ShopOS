# UDBHAV.AI ShopOS — Agent instructions

India-first multi-tenant business OS. Preserve React, TypeScript, Vite, Tailwind, Supabase/PostgreSQL/RLS and the modular monolith. Work on main; preserve existing code, data and user changes.

## Fast context
- **Latest source-linked OpenCode guide (2026-12-30):** read [engineering field manual](docs/engineering/README.md) and [current baseline](docs/engineering/BASELINE.md) before selecting work. Current audited main 8c5d0e1 has 14 QR TypeScript diagnostics and one verified anonymous tenant-table access regression (436/437 tests pass); see R06 corrective slices and 58 open canonical task cards. Earlier audit check counts below are historical. Use the exact source/SQL indexes and one task card at a time.
- At session start read docs/FAST-CONTEXT.md, docs/tasks.md and the relevant phase playbook in docs/phases/README.md. Start with docs/phases/P00-shared-backend.md until Z00 is verified DONE. Phase 0 is the single backend and shared engine contracts; after Z00, eligible independent phases can build simultaneously without duplicating engines.
- Read only relevant code, tests and technical document sections for the active task. Use search before opening large files. Never repeatedly scan the whole repository.
- Detailed original engineering rules remain normative in docs/agent-system/ENGINEERING-REFERENCE.md; consult relevant sections, not the entire file by default.
- Latest explicit user instruction governs scope. PRD, ARCHITECTURE, RULES and implementation-plan remain authoritative. Resolve material conflicts before risky changes.

## OpenCode startup and skills
- Read [OpenCode runbook](docs/agent-system/OPENCODE.md) on every new chat. Discover the actual installed Elephant, Goldfish, Codex Unified and UI/UX Pro Max skills and follow their local instructions where applicable. Verify restored memory against Git, contracts and the task board; do not invent skill commands or agent identities.
- Reuse existing worker sessions if alive; assign the role prompts below to actual specialist or general agents. Resume ready work immediately rather than repeating planning or waiting for routine approval.

## Team
- [Orchestrator prompt](docs/agent-system/prompts/ORCHESTRATOR.md): scope, plan, dependencies, contracts, assignment, integration and closure.
- [Backend prompt](docs/agent-system/prompts/BACKEND.md): schema, RPCs, RLS, services, business logic.
- [Frontend prompt](docs/agent-system/prompts/FRONTEND.md): typed integration, responsive accessible UI and all relevant states.
- [QA prompt](docs/agent-system/prompts/QA.md): independent validation, regressions and evidence.
- Activate existing specialist profiles only when needed. Never invent agent availability or results. If delegation is unavailable, perform stages sequentially and disclose.
- Agree contracts and ownership before parallel work. Maximum two concurrent implementers by default; one owner per shared file/migration. Relay real handoffs using native messaging or existing coordination records.

## Execution loop
1. Select next unfinished task across approved workstreams; check actual code before assuming status.
2. Define small scope, dependencies, files, acceptance criteria and tests.
3. Assign work; reuse existing engines and approved catalog entries after license/security review.
4. Implement smallest complete vertical slice. No duplicate engines, auth, UI systems or mock-only production workflows.
5. Run targeted tests; fix root causes; after two failed repair attempts record blocker and proceed only with independent approved work.
6. QA checks integration and negative cases; independently review high-risk changes.
7. Review diff, update docs/tasks.md and relevant status/contracts, commit verified changes and push main when authorized. Never force push.
8. Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.

9. Continue the loop automatically while eligible approved work remains. Frontend, backend and QA exchange contract proposals, acknowledgements, reproducible failures and fix-ready evidence via actual supported messaging; see docs/agent-system/PROTOCOL.md. Reassign finished workers to next eligible slices, stop only for actual gates, no remaining work, user pause or runtime limits. Never claim unattended work after the runtime ends.

## Non-negotiable
- Server-enforced tenant/branch membership, roles, RLS and entitlement checks. Never trust client claims or expose service-role secrets.
- Additive migrations, constraints, transactional financial/stock writes, precise numeric amounts, idempotency and auditable reversals. No destructive resets or unapproved production changes.
- Preserve shared business engines and design system. Offline drafts are not confirmed transactions.
- Validate input, webhook signatures, payment status and provider errors. Protect sensitive data.
- Stop affected work for data loss, tenant leakage, financial inconsistency, exposed secrets or critical failures.
- Use actual scripts: npm run typecheck, npm run lint, npm test, npm run build (build already runs tests). Run required checks before completion/release; never claim unexecuted checks passed.
- No invented requirements, features, tests or approvals. Do not advertise unverified industry modules.

## Output
Target small 2–3 minute slices where feasible, not a guaranteed deadline. Keep planning and reports concise.
Report: Task ID | Status | Files | Tests | Security | Git | Blocker | Next.
Use the [repository-driven short command vocabulary](docs/agent-system/OPENCODE.md#7-command-vocabulary-plain-chat-instructions-not-shell-commands): AUDIT, STATUS, NEXT, CONTINUE, RECONSTRUCT, REUSE, BUILD, QA, FIX, REVIEW, SYNC, RELEASE, PAUSE. RELEASE prepares evidence only; DEP03 still requires explicit owner approval. These are chat instructions, not shell commands.


## Current delivery governance
Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.
Canonical workstream IDs and dependencies: docs/implementation-plan.md. Historical phase numbering is superseded.

## Udbhav parent platform and parallel roadmap (owner-approved)
- UDBHAV.AI is the parent company/brand; ShopOS is the first product. The [parallel AI execution roadmap](docs/PARALLEL_EXECUTION_ROADMAP.md) is approved for future execution but DEFERRED.
- OWNER PRIORITY (2026-12-24): Finish all remaining currently approved ShopOS development phases using docs/tasks.md, docs/implementation-plan.md and existing phase playbooks first. Do not start the new Udbhav corporate/product websites, central portal, domain restructuring or other roadmap-only tasks; do not interrupt current development for the new roadmap audit. Once existing phases are QA-verified and remotely committed, report completion and wait for explicit owner authorization to activate the deferred roadmap. Then audit/reconcile against the completed baseline and schedule only remaining gaps. Existing safety, compliance and release gates remain mandatory.
- For every completed task, orchestrator must verify QA, update documentation and agent memory, commit and push main, and verify remote commit before DONE or advancing dependent work. Failed push is not completion. Keep existing provider, pricing, compliance and production approval gates; final UI theme remains deferred.

## Easiest-ready task scheduling (owner-approved)
- Follow the ranked 44-task priority overlay in [docs/tasks.md](docs/tasks.md#owner-approved-easiest-ready-scheduling-2026-12-24). Select the easiest eligible unfinished task; dependencies, approvals, security and acceptance override rank. Prioritize existing implementations and reuse, without starving critical-path work. Reassess against actual code.
- Split large tasks into small 2–5 minute target slices where practical; run independent frontend/backend work in parallel and QA continuously. Preserve canonical task IDs and statuses. Do not activate the deferred Udbhav roadmap.

## 2026-12-28 operational expansion and reconstruction
Read [operational completeness](docs/OPERATIONAL-COMPLETENESS.md), canonical [tasks](docs/tasks.md), and D-017 before selecting work. Q07 is audit-only; do not redo historical DONE work without evidence. Use original P00–P17 owners and newly assigned gap tasks; P05 owns location/stock, P14 hardware, P12 internal portal/CRM/commission and P13 E15 commercial rules while P06 owns merchant UI. Annual plans Essential ₹1,499, Advance ₹2,599, Enterprise ₹4,999 + applicable GST; merchant must review, consent and complete verified payment; consultant-assisted upgrades, no employee consent/payment bypass. Preserve historical contracts; unapproved policy and live/regulated release gates remain. The new documented scope does not activate deferred corporate/domain roadmap. Dependency-driven parallel work, two implementers globally, exclusive file/migration/contract ownership, QA, docs/memory update, push main and verify before DONE. Q09 is required before staging candidate.

## Repository-driven short prompts (owner-approved 2026-12-28)
Start with `CONTINUE — follow AGENTS.md and docs/agent-system/OPENCODE.md.` Canonical repo documents supply context; do not require repeated long prompts. Classify each task/slice AI_CAN_COMPLETE, AI_CAN_BUILD_USER_REVIEW_REQUIRED or AI_CANNOT_COMPLETE_INDEPENDENTLY (separate from task status); consolidate actual owner/external decisions via REVIEW and continue independent approved work. Follow the runbook for exact command semantics and safe startup. ChatGPT/OpenCode or any authorized coding runtime share one GitHub main/task board; coordinate actual workers and exclusive file ownership, preserve Q07 audit-only and Q09/DEP03 release gates. No extra phases, tasks or application feature changes from this workflow update.

## Source audit checkpoint — 2026-12-28
Read [Q07 source audit](docs/implementation/Q07-SOURCE-AUDIT.md) and [Codex build checklist](docs/agent-system/CODEX-BUILD.md) before CONTINUE. Actual pinned checks: 320 TypeScript errors, build failed, two app suites failed to load (372 executed tests passed), synthetic payment authorization denial probes failed. Q07 remains REVIEW; Q07.02 is residual audit-only after compile repairs, not a block on explicitly scoped legacy corrective children. Begin U01.01 and S04.01 in disjoint team work, then other ready repairs; never report historical DONE as current working proof. Preserve two concurrent implementers and single file/migration owner. No production release until Q09/DEP03 and actual applicable external evidence.

## Frontend design intelligence (SHOS protocol)
Read [docs/frontend/DESIGN_INTELLIGENCE.md](docs/frontend/DESIGN_INTELLIGENCE.md) plus [COMPONENT_REGISTRY.md](docs/frontend/COMPONENT_REGISTRY.md), [MOTION_SYSTEM.md](docs/frontend/MOTION_SYSTEM.md), [INDUSTRY_THEMES.md](docs/frontend/INDUSTRY_THEMES.md), [REFERENCE_LIBRARY.md](docs/frontend/REFERENCE_LIBRARY.md) before any frontend work.

- **Single design system:** `src/shared/ui/` (`--udbhav-*` tokens, `src/shared/tokens.ts`/`theme.ts`) is the approved source of truth (D01–D04, tested). `src/design-system/ui/` (`--udbhav-ds-*` tokens in `tokens.css`) is a parallel duplicate of Button, TextField, SelectField, Dialog, DataTable, Tabs, StatusBadge, NotificationBanner, Skeleton plus Drawer/Toast/Pagination/Checkbox/Textarea/BrandMark/KpiCard. Do not create or extend a second design system. Consolidate `src/design-system/ui/` consumers (healthcare industry + App.tsx public/auth screens) to `src/shared/ui/` (P0).
- **P0-3:** `src/components/StatCard.tsx` is a third unregistered card variant with hardcoded `stone-*` colours — register it or align it to `--udbhav-*` tokens.
- **Motion:** expressive animation only on marketing/onboarding/non-critical; billing, POS, KDS, prescriptions, financial confirmations stay minimal. Respect `prefers-reduced-motion` (`src/shared/ui/Transitions.tsx`).
- **Industry themes:** one shared system + Layer C accent tokens only; never duplicate components per industry colour.
- **Build/test gate:** `npm run typecheck`, `npm run lint`, `npm test` clean before completion; commit and push main, verify remote before DONE.

