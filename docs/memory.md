# UDBHAV ShopOS — Durable Project Decisions

Update this file when the product owner approves a durable product or architecture decision. Time-sensitive status belongs in [context.md](context.md).

## Product decisions
- Working brand: UDBHAV.AI.
- Product: UDBHAV ShopOS.
- Product direction: multi-tenant Business Operating System, not only POS or billing.
- Target market: India first.
- Target industries include mobile/electronics, grocery/kirana, general retail, restaurant/cafe, salon/spa, clinic, clothing, pharmacy, gym, and repair/service.
- Shared engines should serve multiple industries; industry modules extend rather than duplicate them.

## Architecture and security principles
- Prefer a modular monolith.
- PostgreSQL is authoritative for business data.
- Tenant and branch access must be enforced by trusted backend/database controls.
- Posted financial and stock history must be auditable.
- Preserve migration history; audit before reuse.
- No destructive hosted database operation without explicit user approval.

## Agent decisions
- Central orchestrator is the only planner and decision-maker.
- Subagents execute bounded assignments and report evidence.
- Work one phase at a time with an explicit phase gate.
- Preserve UDBHAV-owned UI/UX; external repositories are implementation references only.

## Current rebuild decision
- The application source is being rebuilt from a clean foundation on `rebuild/clean-foundation`.
- Existing SQL migrations, Supabase config, seed file, and Git history are preserved.
- The previous runtime stack is not assumed; select and document the new foundation during Phase 2 after the schema audit.
