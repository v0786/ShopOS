# UDBHAV ShopOS — Current Task Board

**Active phase:** Phase 0 — Safe reset and documentation baseline  
**Branch:** `rebuild/clean-foundation`

## Completed
- [x] Created `rebuild/clean-foundation` from `main`.
- [x] Removed 91 application source/runtime files from this branch.
- [x] Preserved all 30 SQL migration files.
- [x] Preserved `supabase/config.toml` and `supabase/seed.sql`.
- [x] Kept `main` unchanged.

## Phase 0 remaining
- [ ] Verify all core documents reflect the clean rebuild.
- [ ] Verify the migration file count and hashes are unchanged from main.
- [ ] Verify no application source or stale package manifests remain.
- [ ] Confirm CI workflow handling for the new foundation.
- [ ] Record final Phase 0 commit and branch status.

## Phase 1 — queued, do not start until Phase 0 gate
- [ ] Inspect every migration in chronological order.
- [ ] Build a schema object inventory.
- [ ] Review RLS policies, grants, security-definer functions, triggers, and tenant/branch constraints.
- [ ] Map existing database capabilities to the PRD shared engines and industry modules.
- [ ] Create migration reuse matrix and compatibility risks.
- [ ] Make no hosted database changes.

## Definition of done
A task is done only when its acceptance criteria pass, relevant tests/checks run, changed files are reviewed, and evidence is recorded. A documentation checkbox is not evidence of an implemented runtime feature.
