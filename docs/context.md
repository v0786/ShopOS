# UDBHAV ShopOS — Current Working Context

**Updated:** 22 December 2026  
**Branch:** `rebuild/clean-foundation`  
**Status:** Clean application rebuild, Phase 0.

## Repository state
- A dedicated rebuild branch was created from `main`.
- 91 previous application source/runtime files were removed from this branch.
- The `src/` application tree and `supabase/functions/` source tree are absent.
- Previous package manifests and Vite/TypeScript runtime configs are absent. There is no runnable app yet.
- All 30 files in `supabase/migrations/` remain unchanged from `main`.
- `supabase/config.toml` and `supabase/seed.sql` are preserved.
- Git history and `main` are unchanged.
- Core PRD, architecture, database, design, rules, roadmap, task board, README, and agent contract are being reset for the new foundation.

## Product direction
UDBHAV ShopOS is a multi-tenant Business Operating System for multiple industries, with shared business engines and separately bounded industry modules. India is the first market. See `PRD.md` and `ARCHITECTURE.md`.

## Agent operating model
The central orchestrator is the only planner. Subagents execute bounded assignments and report evidence. One phase at a time, with an explicit gate before continuing. See `../AGENTS.md`.

## Main-branch documentation integration
- All 33 Markdown documents from `main` were enumerated and reviewed.
- Useful prior implementation discoveries are consolidated in `docs/legacy/MAIN_BRANCH_REUSE_REFERENCE.md`.
- Active rebuild requirements remain authoritative; legacy feature status, test counts, old billing terms and provider choices are not automatically carried forward.

## Immediate next steps
1. Finish Phase 0 documentation/tree verification.
2. Audit all preserved SQL migrations and schema/security behavior without hosted writes.
3. Map old schema assets to the new product/domain model.
4. Select the application stack and restore a minimal runnable foundation only after the audit and architecture decision.

## Safety
Do not apply migrations to the hosted Supabase project, reset a database, or change production credentials. The existing migration files are historical assets, not a verified production schema snapshot.
