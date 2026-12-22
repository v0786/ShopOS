# UDBHAV ShopOS

UDBHAV ShopOS is a multi-tenant Business Operating System for Indian small and medium businesses. It is being rebuilt on a clean application foundation while retaining the existing Supabase/PostgreSQL migration history as a reference and reuse source.

> **Current branch status:** clean rebuild in progress. The previous application implementation has been removed from this branch. The Supabase migrations, Supabase configuration, seed data, and Git history are preserved. No claim is made that the preserved migrations are production-ready or safe to replay without audit.

## Product direction

One platform, multiple business types, shared business engines, and industry-specific workflows. Initial target industries include mobile/electronics retail, grocery/kirana, general retail, restaurant/cafe, salon/spa, clinic, clothing, pharmacy, gym, and repair/service.

## Core principles

- One modular monolith; no microservices by default.
- Tenant and branch isolation enforced by PostgreSQL and trusted backend logic.
- Shared engines for catalog, inventory, purchasing, sales, returns, payments, customers, suppliers, expenses, and reporting.
- Industry modules extend shared engines without duplicating them.
- Mobile-first responsive UI and installable PWA, with offline support only for explicitly designed workflows.
- Our own UDBHAV UI/UX and design system. External projects are references, not UI templates.
- Auditable financial and stock operations; no silent edits to posted records.
- Orchestrator plans and delegates. Subagents execute scoped tasks and report evidence.

## Repository map

- `docs/PRD.md` — product requirements and scope
- `docs/ARCHITECTURE.md` — system boundaries and technical direction
- `docs/database.md` — preserved database assets and migration reuse rules
- `docs/design.md` — UDBHAV design and interaction system
- `docs/RULES.md` — engineering and security rules
- `docs/implementation-plan.md` — rebuild phases and gates
- `docs/tasks.md` — current execution checklist
- `AGENTS.md` — mandatory agent operating protocol
- `supabase/migrations/` — preserved historical migrations; audit before reuse
- `supabase/seed.sql` — preserved seed file; audit before execution

## Rebuild status

The source application and previous runtime manifests were removed from this branch. The next phase is documentation and schema audit, followed by an approved foundation stack and a minimal runnable vertical slice. Do not run npm commands until a new package manifest is created.

## Safety

Never apply preserved migrations to a hosted Supabase project during this rebuild without explicit approval. Never reset a database, drop tables, rewrite migration history, or run destructive SQL. Keep `main` unchanged until the rebuild branch is reviewed and explicitly approved for merge.
