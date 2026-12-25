# P16 DEP01 — Staging environment and deployment checklist

**Task:** DEP01 — Staging environment and deployment checklist
**Phase:** P16 — Deployment and production
**Status:** Stack **approved by owner: Supabase + Vercel** (2026-12-24, [D-014](../agent-system/DECISIONS.md)). Owner creates the isolated staging projects; DEP01 stays open until the checklist in §4 is verified against the real staging environment.
**Date:** 2026-12-24
**Dependencies:** F05 (DONE — CI), DB01 (DONE — schema contracts), Z00 (DONE)

## 1. What already exists in the repository (verified 2026-12-24)

| Item | Evidence | Status |
|---|---|---|
| CI pipeline | `.github/workflows/ci.yml` — `npm ci`, test, typecheck, lint, build on push/PR to main; `permissions: contents: read`; concurrency group | DONE (F05) |
| Environment validation | `src/config/env.ts` + `src/config/env.test.ts` (5 tests): public Supabase URL/anon key only, rejects missing/malformed config, no secret exposure | DONE (F03) |
| Secret hygiene | F05 clean-install scan; Q02 zero-secrets check in the security suite | DONE |
| Additive migration chain | 29 ordered migrations `20261013000001`–`20261230000003`, PGlite-verified end-to-end (235/235 tests) | DONE |
| Client env template | `.env.example` — public URL + anon key placeholders only | DONE |

## 2. Staging provisioning steps (owner action required)

The repository cannot provision hosted infrastructure. Owner must choose and
create (isolated from any production project):

1. **Hosting choice:** Supabase (hosted or self-hosted) + Vercel, or another
   approved stack. Record the choice in `docs/agent-system/DECISIONS.md`.
2. Create a **staging** Supabase project (separate from production; production
   does not exist yet — first deploy target IS staging).
3. Apply the full migration chain in order (`supabase/migrations/`,
   `20261013000001` → `20261230000003`) via the approved migration tool;
   verify with a post-apply schema check (tables, RLS enabled, grants).
4. Optionally load `supabase/seed.sql` (synthetic two-tenant fixtures only).
5. Create the staging web deployment (Vercel or approved host) pointing at the
   staging Supabase URL/anon key.
6. Configure deployment environment variables (never in the repository):
   - `SHOPOS_PUBLIC_SUPABASE_URL`, `SHOPOS_PUBLIC_SUPABASE_ANON_KEY`
   - Any future provider secrets (S02 payment, I02 messaging) go ONLY into the
     staging project's secret store after their owner decisions.
7. Confirm CI runs green on the staging-bound commit (GitHub Actions).

## 3. Least-privilege rules (non-negotiable)

- Client builds receive **public keys only** (`envPrefix: []` + exact define
  list in `vite.config.ts` enforce this today).
- `service_role` key exists only in server-side/Edge Function environments;
  never in the client bundle, repository, or logs.
- Staging database uses synthetic data only; no real customer data ever.
- RLS default-deny is already migration-enforced; staging must not weaken it.
- No production changes: DEP01 explicitly forbids touching any production
  system; there is no production system until DEP03/DEP04 owner approval.

## 4. Acceptance checklist for DEP01 DONE

- [x] Owner approved Supabase + Vercel staging stack (D-014, 2026-12-24)
- [ ] Owner creates isolated staging Supabase project (separate from production)
- [ ] Owner creates Vercel staging deployment pointing at staging Supabase URL
- [ ] Full 29-migration chain applied to staging; schema verification recorded
- [ ] Staging web deploy serves the app against staging Supabase; login +
      onboarding smoke passes with synthetic data
- [ ] Environment variables configured per §2.6; secret scan of deployed bundle
      shows public keys only (no service_role in client build)
- [ ] CI green on the deployed commit (GitHub Actions workflow verified)
- [ ] This checklist updated with actual staging URLs (non-secret), project
      ref, and verification evidence; linked from `docs/implementation/PROGRESS.md`

## 5. Downstream

- DEP02 (staging release candidate) requires DEP01 + Q06.
- S04 (sandbox subscription checkout) and I05 (integration acceptance) require
  a staging environment for hosted verification.