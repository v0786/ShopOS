# UDBHAV ShopOS — Current Task Board

**Active phase:** Phase 0 — Safe reset and documentation baseline  
**Branch:** `rebuild/clean-foundation`

## Completed
- [x] Created `rebuild/clean-foundation` from `main`.
- [x] Removed 91 application source/runtime files from this branch.
- [x] Preserved all 30 historical SQL migration files.
- [x] Preserved `supabase/config.toml` and `supabase/seed.sql`.
- [x] Verified all 30 migration blob hashes match `main` exactly.
- [x] Verified `src/`, `supabase/functions/`, and old package/runtime manifests are absent.
- [x] Rewrote README, PRD, architecture, database, design, rules, roadmap, security, context, memory, audit, and agent instructions.
- [x] Removed the old npm-based CI workflow and stale environment example.
- [x] Kept `main` unchanged.

- [x] Enumerated and reviewed all 33 Markdown documents from `main` (root and nested `docs/`).
- [x] Compared `main` documentation with this branch and captured reusable historical implementation findings in `docs/legacy/MAIN_BRANCH_REUSE_REFERENCE.md`.
- [x] Linked the historical reference from the active database and implementation plans.

## Phase 0 remaining
- [ ] Review the reset branch diff and documentation for consistency.
- [ ] Confirm whether the preserved public assets and remaining historical supporting docs should stay as reference material or be archived.
- [ ] Record final Phase 0 completion commit and branch status.

## Phase 1 — queued, do not start until Phase 0 gate
- [ ] Inspect every migration in chronological order.
- [ ] Build a schema object inventory.
- [ ] Review RLS policies, grants, security-definer functions, triggers, and tenant/branch constraints.
- [ ] Map existing database capabilities to the PRD shared engines and industry modules.
- [ ] Create migration reuse matrix and compatibility risks.
- [ ] Make no hosted database changes.

## Definition of done
A task is done only when its acceptance criteria pass, relevant tests/checks run, changed files are reviewed, and evidence is recorded. A documentation checkbox is not evidence of an implemented runtime feature.
