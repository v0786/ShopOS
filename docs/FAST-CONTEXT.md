# ShopOS fast context

UDBHAV.AI — Udbhav ShopOS. Repository v0786/ShopOS, main.
Fresh-start documentation-only baseline: 0% accepted progress. Application code and migrations have been removed from main; historical code is available in Git history for reviewed reuse. Do not assume any existing implementation. Do not modify hosted databases without approval.
Target stack: React, TypeScript, Vite, Tailwind, Supabase/PostgreSQL/RLS. One modular monolith, one UI system, shared business engines.
Scope: mobile shop, grocery/kirana, restaurant/cafe, clinic, salon/spa; tenant/branch roles, catalog, inventory, sales, invoices, returns, payments, CRM, purchasing, finance, subscriptions and reporting.
Next eligible tasks: F02 (review existing reuse assessment and record required approval), F03 (tooling), D01 (design), DB01 (schema), Q01 (test strategy); assign at most two implementers at once. F01 is historical documentation only. No new industry coding until initial reuse assessment F02 and relevant contracts are satisfied. Read only relevant sections.
Requirements: PRD.md. Architecture: ARCHITECTURE.md. Rules: RULES.md. Database: database.md. UI: design.md. Security: security.md. Reuse: OPEN_SOURCE_REUSE_CATALOG.md. Master plan: implementation-plan.md. Task board: tasks.md (90 parent tasks). Reuse execution: implementation/REUSE-EXECUTION.md. Acceptance/test plan: implementation/ACCEPTANCE.md. Team: agent-system/PROTOCOL.md. Status: implementation/PROGRESS.md.
Old implementation claims in retained references are historical. Establish tooling and tests before claiming verification.


## Current delivery governance
Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.
Canonical workstream IDs and dependencies: implementation-plan.md. Historical phase numbering is superseded.
