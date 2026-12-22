# ShopOS fast context

UDBHAV.AI — Udbhav ShopOS. Repository v0786/ShopOS, main.
Live baseline: inspect current git HEAD, working tree, task board and check evidence at each new session. Do not assume the initial documentation-only baseline or restart completed work. Historical code remains available for reviewed reuse. Preserve all user/concurrent changes; do not modify hosted databases without approval.
Target stack: React, TypeScript, Vite, Tailwind, Supabase/PostgreSQL/RLS. One modular monolith, one UI system, shared business engines.
Scope: mobile shop, grocery/kirana, restaurant/cafe, clinic, salon/spa; tenant/branch roles, catalog, inventory, sales, invoices, returns, payments, CRM, purchasing, finance, subscriptions and reporting.
Start [Phase 0 shared backend](phases/P00-shared-backend.md); no post-foundation application builds until Z00 passes. Then remaining phases can run simultaneously, per [phase index](phases/README.md). Choose next eligible unfinished tasks from the live task board and verify prerequisites and evidence; assign at most two implementers at once. F01 is historical documentation only. No new industry implementation until F02 and Z00 and relevant contracts are satisfied. D01 design/QA prep may run during Phase 0. Read only relevant sections.
Requirements: PRD.md. Architecture: ARCHITECTURE.md. Rules: RULES.md. Database: database.md. UI: design.md. Security: security.md. Reuse: OPEN_SOURCE_REUSE_CATALOG.md. Master plan: implementation-plan.md. Task board: tasks.md (live task IDs and dependencies). Reuse execution: implementation/REUSE-EXECUTION.md. Acceptance/test plan: implementation/ACCEPTANCE.md. Team: agent-system/PROTOCOL.md; OpenCode startup and role prompts: agent-system/OPENCODE.md. Status: implementation/PROGRESS.md.
Old implementation claims in retained references are historical. Establish tooling and tests before claiming verification.


## Current delivery governance
Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.
Canonical workstream IDs and dependencies: implementation-plan.md. Historical phase numbering is superseded.
