# ShopOS fast context

UDBHAV.AI — Udbhav ShopOS. Repository v0786/ShopOS, main.
Live baseline: inspect current git HEAD, working tree, task board and check evidence at each new session. Do not assume the initial documentation-only baseline or restart completed work. Historical code remains available for reviewed reuse. Preserve all user/concurrent changes; do not modify hosted databases without approval.
Target stack: React, TypeScript, Vite, Tailwind, Supabase/PostgreSQL/RLS. One modular monolith, one UI system, shared business engines.
Scope: mobile shop, grocery/kirana, restaurant/cafe, clinic, salon/spa, pharmacy; tenant/branch roles, catalog, inventory, sales, invoices, returns, payments, CRM, purchasing, finance, subscriptions and reporting.
Start [Phase 0 shared backend](phases/P00-shared-backend.md); no post-foundation application builds until Z00 passes. Then remaining phases can run simultaneously, per [phase index](phases/README.md). Choose next eligible unfinished tasks from the live task board and verify prerequisites and evidence; assign at most two implementers at once. F01 is historical documentation only. No new industry implementation until F02 and Z00 and relevant contracts are satisfied. D01 design/QA prep may run during Phase 0. Read only relevant sections.
Requirements: PRD.md. Architecture: ARCHITECTURE.md. Rules: RULES.md. Database: database.md. UI: design.md. Security: security.md. Reuse: OPEN_SOURCE_REUSE_CATALOG.md. Master plan: implementation-plan.md. Task board: tasks.md (live task IDs and dependencies). Reuse execution: implementation/REUSE-EXECUTION.md. Acceptance/test plan: implementation/ACCEPTANCE.md. Team: agent-system/PROTOCOL.md; OpenCode startup and role prompts: agent-system/OPENCODE.md. Status: implementation/PROGRESS.md.
Old implementation claims in retained references are historical. Establish tooling and tests before claiming verification.


## Current delivery governance
Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.
Canonical workstream IDs and dependencies: implementation-plan.md. Historical phase numbering is superseded.

## 2026-12-28 operational expansion and reconstruction
Read [operational completeness](OPERATIONAL-COMPLETENESS.md), canonical [tasks](tasks.md), and D-017 before selecting work. Q07 is audit-only; do not redo historical DONE work without evidence. Use original P00–P17 owners and newly assigned gap tasks; P05 owns location/stock, P14 hardware, P12 internal portal/CRM/commission and P13 E15 commercial rules while P06 owns merchant UI. Annual plans Essential ₹1,499, Advance ₹2,599, Enterprise ₹4,999 + applicable GST; merchant must review, consent and complete verified payment; consultant-assisted upgrades, no employee consent/payment bypass. Preserve historical contracts; unapproved policy and live/regulated release gates remain. The new documented scope does not activate deferred corporate/domain roadmap. Dependency-driven parallel work, two implementers globally, exclusive file/migration/contract ownership, QA, docs/memory update, push main and verify before DONE. Q09 is required before staging candidate.

## Quick session command
`CONTINUE — follow AGENTS.md and docs/agent-system/OPENCODE.md.` See the [command table and AI capability classifications](agent-system/OPENCODE.md#7-command-vocabulary-plain-chat-instructions-not-shell-commands). AUDIT/RECONSTRUCT/REUSE/STATUS/REVIEW are targeted context and evidence actions; BUILD/CONTINUE/FIX use approved source-code tasks; QA/SYNC verify and publish; RELEASE prepares approval evidence only; PAUSE stops safely. Existing task board is the source of truth, not repeated conversation prompts.

## Latest source audit checkpoint
[Q07 source audit](implementation/Q07-SOURCE-AUDIT.md) and [Codex team kickoff](agent-system/CODEX-BUILD.md). Pinned actual check red: 320 TS errors, build failed, 43 suites passed / 2 could not load (372 tests passed), three synthetic payment authorization probes unexpectedly accepted. Q07 REVIEW; first ready corrective children U01.01 and S04.01, then other dependency-ready repairs. Do not assume historical task completion means operational. Q07.02 residual audit and Q09 release evidence are mandatory. No code changed by this audit.

## Current 2026-12-30 source-linked checkpoint
[Engineering field manual](engineering/README.md) · [Baseline and QR corrective slices](engineering/BASELINE.md) · [All remaining canonical task cards](engineering/TASK-CARDS.md). Main 8c5d0e1: 14 type errors (QR only), lint exit 0 with warnings, 436/437 tests, anonymous tenant-table access regression, build blocked. The older 320-diagnostic checkpoint above is historical. Preserve Q07 REVIEW and audit-only Q07.02. No source changes from this audit.
