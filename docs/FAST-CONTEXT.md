# ShopOS fast context

Brand: UDBHAV.AI. Product: Udbhav ShopOS. Repository: v0786/ShopOS, main.
Stack: React 19, TypeScript, Vite, Tailwind, Supabase Auth/Postgres/RLS, Razorpay subscription foundation. One modular monolith, one design system, shared business engines.

## Product scope
Multi-tenant organizations and branches; role-based access; configurable workspaces; shared catalog, inventory, sales, invoices, tax, returns, payments, CRM, suppliers, expenses, finance, reporting and subscriptions. Industry workspaces: mobile shop, grocery/kirana, restaurant/cafe, clinic, salon/spa. Industry workflows must use shared engines rather than duplicate ledgers.

## Current checkpoint (2026-12-23)
The task board reports implementations for fractional sales/returns/payment allocation, grocery batches/FEFO, suppliers/purchase orders, restaurant reservations/KDS/recipe inventory, clinic patient/appointment/prescription workflows and shared refund ledger. These are reported implementation claims, not fresh test results. Do not repeat completed work without inspecting code.
Verification of migrations 20261221000001–20261221000011, full PGlite tests, lint, typecheck and build remains open in docs/tasks.md. Hosted Supabase state and production deployment are unverified.
Next: reconcile actual test/CI state; run required checks; fix specific failures; select next approved unfinished task from docs/tasks.md. Kitchen analytics/reassignment, clinic scheduling/clinical access and password recovery are listed open. Do not assume later phases approved.
Older progress records are historical; current task board plus actual code/test evidence take precedence.

## Read only what is relevant
| Topic | Source |
|---|---|
| Requirements | PRD.md |
| Architecture and shared engines | ARCHITECTURE.md |
| Engineering constraints | RULES.md |
| Schema/RPC | database.md and relevant migrations |
| UI | design.md |
| Security | security.md, auth-setup.md |
| Billing | billing.md |
| Reuse | OPEN_SOURCE_REUSE_CATALOG.md |
| Phase scope | implementation-plan.md |
| Task status | tasks.md |
| Team | agent-system/PROTOCOL.md and ENGINEERING-REFERENCE.md |
| Historical progress | implementation/PROGRESS.md |
| Operations | operations/ relevant file |

## Task contract
ID, approved phase, owner, dependencies, exact files, acceptance criteria, required tests, status, evidence, next action. Use existing task board, not a competing backlog.
For code checks use npm run lint, npm run typecheck, npm test and npm run build (includes tests). Prefer targeted Vitest runs during iteration. No fabricated results.
