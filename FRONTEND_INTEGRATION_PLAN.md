# FRONTEND_INTEGRATION_PLAN.md

## Baseline (inspected 2026-12-26)

- Production repo: `v0786/ShopOS` `main` @ `daedf86` (post-Phase 1 auth/landing integration). Vercel prod: `https://shop-os-green-five.vercel.app` (public). Git clean except local `.claude*`/skills artifacts (not product code).
- Production stack: Vite + React 19 + TS + Tailwind v4 + Supabase. Modular monolith with shared modules (`src/modules/*`) and industry routes (`src/industries/*`). Real auth/RLS/RPC paths exist.
- New prototype: `/storage/emulated/0/Download/shopos-by-udbhav (2).zip` extracted read-only to `/data/user/0/ai.antigem/files/usr/tmp/opencode/shopos-design-v2`. Vite prototype, 43 screen components, 40 `ScreenId`s, fixture-driven (`src/data/fixtures.ts`, `extendedFixtures.ts`), typed service contracts (`src/services/contracts.ts`), motion primitives (`motion` package), Playwright/Vitest tests included (37 tests / 80.55% statements per prototype report).
- Older prototype already integrated in Phase 1: auth/landing/verify screens + design-system tokens/UI subset (commit `daedf86`).

## Constraints (non-negotiable)

- Do not overwrite production with prototype. Do not replace real services/RPCs/RLS with fixtures.
- Preserve existing routes/workflows: `/dashboard`, `/onboarding`, `/grocery*`, `/mobile`, `/restaurant`, `/clinic`, `/salon`, `/pharmacy` (regulated/locked), `/platform`.
- No duplicate business logic; reuse `src/modules/*` and existing industry services.
- Regulated pharmacy remains policy-gated; no activation claim. No fake financial confirmation. No passcodes/credentials in UI.
- UI/UX Pro Max direction: business SaaS, clean/trustworthy, mobile-first, no generic demo clutter.

## Phase plan

### Phase 0 — Baseline/comparison (this slice) ✅
- Inspect repo + both archives; extract v2 read-only.
- Produce mapping artifacts: `ROUTE_MAPPING.md`, `COMPONENT_MIGRATION_MAP.md`, `BACKEND_CONTRACT_MATRIX.md`, `INTEGRATION_TRACKER.md`, this plan.
- Classification recorded (reuse/merge/migrate/backend-required/regulatory/owner-decision).

### Phase 1 — Already integrated (done, `daedf86`)
- Public landing + auth shell/sign-in/register/forgot/verify wired to real auth service. Namespaced `--udbhav-ds-*` tokens.

### Phase 2 — Outstanding checks / safe fixes
- Dependency audit: compare prototype deps (`motion`, Playwright/Vitest/axe test stack) vs prod (`tailwindcss/vite`, no motion). Only add deps needed for adopted components; prefer no new runtime deps unless required. Use npm (package-lock present).
- Prototype tests: run in extracted prototype dir (isolated) if env supports; record evidence. Do not claim prod coverage from prototype report.
- Translation review: inspect `src/design-system/ui/StatusPill.tsx` / prototype `src/data/i18n.ts` flagged legal/medical/billing terms; fix only where production uses them; avoid regulated overclaims.
- A11y/responsive sanity for integrated screens (keyboard/focus/390px).

### Phase 3 — Foundation migration (small slices)
- Adopt missing safe UI primitives from prototype into `src/design-system/ui/` only when needed by a migrated screen: Dialog/Drawer focus-trap/motion parity (already partially present), Table, StatusPill, EmptyState, Skeleton, Toast, Search/filters, Form primitives.
- Token alignment: keep existing `--udbhav-*` compatibility; extend `--udbhav-ds-*` only where needed; do not break existing inline token consumers.
- Motion: evaluate adding `motion` (already used by prototype) only for migrated screens; otherwise CSS transitions. No heavy animation on financial/critical flows.

### Phase 4 — Application integration (dependency-ordered)
1. App shell/layout migration for authenticated workspace (sidebar/topbar/mobile nav) wrapping existing route components without changing business logic.
2. Dashboard merge (real metrics only).
3. Onboarding/settings/staff/subscription/integrations/notifications/audit/files screens mapped to existing services/RPCs.
4. Domain screens by existing backend readiness: catalogue/stock/POS/customers/finance/purchasing/appointments/reports.
5. Adapters (grocery/restaurant/clinic/salon/mobile) visual merge; pharmacy remains locked.
6. System/404/legal/support/import/sync/hardware only when backend/product decisions exist.

### Phase 5 — Production validation
- `npm test` (prod) and targeted tests for touched areas.
- `npm run typecheck` (record pre-existing failures separately).
- `npm run build` / Vercel deploy verification.
- Manual route smoke via Playwright/browser where possible.
- Produce `INTEGRATION_TEST_REPORT.md`, `PRODUCTION_READINESS_REPORT.md`.

## Risk register

| Risk | Impact | Control |
|---|---|---|
| Prototype fixtures mistaken for production data | High | keep fixtures isolated; never import into prod routes; grep guard |
| Route overwrite breaks industry modules | High | additive routing; preserve existing route components |
| Motion/dialog regressions | Med | port a11y/focus trap; test keyboard/escape |
| Dependency bloat/conflicts | Med | npm only, minimal additions, audit before install |
| Regulated copy (pharmacy/medical/legal/billing) | High | review flagged translations; owner/legal gate |
| Cashfree live activation | High | sandbox only per D-013; no production enablement |
| Typecheck debt masks regressions | Med | record baseline; require no new errors in touched files |

## Delivery loop (per validated task)

Inspect -> map -> implement smallest slice -> test -> QA -> fix -> update docs/tracker/memory -> commit -> push -> report (`Task ID | Status | Files | Tests | Security | Git | Blocker | Next`).
