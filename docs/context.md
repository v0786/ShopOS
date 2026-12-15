# ShopOS working context

**Last updated:** 16 December 2026 (Asia/Kolkata)
**Purpose:** Handoff snapshot for the next implementation session. Refresh after meaningful work.

## Workspace snapshot

- Workspace: `/data/user/0/ai.antigem/files/home/UBOS`.
- Existing ShopOS foundation: React 19, Vite, strict TypeScript, Tailwind CSS 4, Supabase Auth/PostgreSQL, Vitest, Testing Library, and PGlite.
- PRD Phases 2 and 3 are implemented locally. Phase 4 operational UI and services are substantially wired to PostgreSQL but remain partial and not release-ready. See `implementation-plan.md` for the active phase map.
- No hosted Supabase migration state has been verified. GitHub repository settings show legacy GitHub Pages from `main` root at `https://v0786.github.io/ShopOS/`; the Vercel Git integration has produced a successful PR preview, but its preview URL/configuration and production target are not verified. No CI workflow, deployment manifest, or E2E runner is checked in.
- Local checks on 16 December: typecheck passed; lint exited 0 with existing React effect/purity warnings; production build passed with a 662.63 kB main chunk warning; `npm audit --audit-level=low` found zero vulnerabilities. All 57 non-database tests passed across 14 files with two workers. Five focused PGlite tests for Phase 4 customer/tax/expense policies, inventory adjustment, and server-verified sale idempotency passed. The full database suite stalled and is not recorded as passing; see `tasks.md` for exact commands and limits.

## Historical 13 October implementation notes

The entries below preserve the original foundation handoff; they are not the current repository status.

## Implemented at the original foundation snapshot

- `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql`: Complete Phase 1 schema, composite keys, constraints, helper functions, and RLS policies for profiles, organizations, organization_memberships, stores, store_assignments, platform_admins, and `create_organization_with_store` atomic RPC function.
- `supabase/seed.sql`: Seed fixtures for two organizations (Apex Mobiles, Star Cellular) with multiple stores, store assignments, active/deactivated staff, and a platform admin.
- `src/types/database.ts`: Strictly typed TypeScript models for database tables, roles, and onboarding RPC.
- `src/features/auth/authService.ts`: Supabase authentication service helpers.
- `src/features/organizations/organizationService.ts`: Organization query and atomic onboarding invocation.
- `src/features/stores/storeService.ts`: Store querying and branch creation.
- `src/components/Dashboard.tsx`: Mobile-first dashboard with organization selector, store selector, branch overview, and role display.
- `src/components/AuthScreen.tsx`: Accessible sign in and organization/first-store registration form with input validation.
- `src/App.tsx`: Foundation setup status screen with interactive navigation to Phase 1 Dashboard and AuthScreen.
- `src/data/database.test.ts`: 15 integration tests running in Vitest against real PostgreSQL with RLS, proving tenant isolation, store assignment scoping, deactivated membership denial, composite constraint enforcement, and platform admin separation.
- `src/components/Dashboard.test.tsx` and `src/components/AuthScreen.test.tsx`: Component tests verifying UI rendering and interactions.
- Maintained documentation in `docs/`: `PRD.md`, `ARCHITECTURE.md`, `database.md`, `security.md`, `RULES.md`, `implementation-plan.md`, `tasks.md`, `context.md`, `memory.md`.

## Verification recorded at the original foundation snapshot

- `npm test`: 27 tests passed across 6 test files.
- `npm run typecheck`: passed with strict mode (0 errors).
- `npm run lint`: passed with 0 warnings and 0 errors across 18 files.
- `npm run build`: passed (Vite production bundle built in 1.17s).
- Production bundle sentinel check: 0 service-role or sentinel secrets found in `dist/`.

## Next action at the original foundation snapshot

Connect cloud Supabase project and credentials for browser session persistence, then begin Phase 2: Catalog and inventory schema, store pricing, and tracked IMEI identity model.
## 13 October 2026 · Mobile shop dashboard integration

- Synced the mobile shop workspace from the separate Next.js preview into this React/Vite ShopOS repository. Preserved its existing Supabase authentication, organization/store selectors, and multi-tenant foundation.
- Added responsive shop navigation and screens for Dashboard, Inventory, Stock In, Stock Out, Billing, Invoices, Customers, Reports, Finance Partners, Settings, and Help. The old promotional mobile-app sidebar card is absent.
- Added two-step shop setup after first sign-up (shop/contact/category, then address/state/GSTIN details), and first sign-in prompts for setup when this browser has no completed shop profile.
- Billing includes product search, brand/category filters, cart quantity controls/removal, demo sale/inventory updates, and browser print receipt/invoice preview. Reports include daily/monthly/7/30/90-day and custom ranges plus CSV export. Finance partners are configurable locally, with Bajaj Finance and TVS Credit seeded.
- Shop and staff settings are browser-local; Aadhaar/PAN fields are optional and carry a warning against entering real identity numbers. No new server-authoritative operational schema or write workflows were added.
- Verification today: `npm run build` passes. `npm run lint` passes with zero warnings after refactoring the React purity and hydration warnings. The test suite was not run during this UI integration.
- Build warning: the generated JS entry is 513.34 kB minified; consider route/code splitting later. Browser data and demo transactions do not sync across users/devices.
- Workspace for this GitHub repo: `D:\Projects\ShopOS-github` (`origin` is `https://github.com/v0786/ShopOS.git`). The separate source workspace remains `D:\Projects\ShopOS`.
