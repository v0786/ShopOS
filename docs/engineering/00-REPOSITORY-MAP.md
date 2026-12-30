# ShopOS Repository Map

**Application:** UDBHAV.AI ShopOS — India-first multi-tenant business OS  
**Stack:** React 19, TypeScript, Vite, Tailwind CSS, Supabase/PostgreSQL/RLS  
**Package manager:** npm (package-lock.json)  
**Repo:** https://github.com/v0786/ShopOS.git (branch: main)

---

## Directory Structure & Conventions

### `src/app/` — Application Shell & Routing
**Belongs here:** App entry, router, route guards, shell layout, workspace provider, route components (dashboard, onboarding, login, platform).
**Must NOT be here:** Industry-specific business logic, shared UI components, database migrations.

Key files:
- `src/app/App.tsx` — Application entry point; theme, auth session, locale, route switching (landing vs workspace vs platform)
- `src/app/router.tsx` — Minimal client-side router (pathname + navigate via context)
- `src/app/shell/Shell.tsx` — App shell with sidebar, header, theme toggle
- `src/app/shell/Shell/Header.tsx` — Header navigation
- `src/app/shell/Shell/Sidebar.tsx` — Sidebar navigation
- `src/app/providers/workspace-provider.tsx` — Workspace/branch context provider
- `src/app/routes/dashboard.tsx` — Dashboard route
- `src/app/routes/onboarding.tsx` — Industry onboarding route
- `src/app/routes/login.tsx` — Login route
- `src/app/routes/register.tsx` — Registration route
- `src/app/routes/forgot-password.tsx` — Forgot password route
- `src/app/routes/platform.tsx` — Platform admin route

### `src/shared/` — Shared Utilities & Cross-Cutting Concerns
**Belongs here:** Design tokens, theme, i18n, patterns (StatePanel, form validation), utilities (cache, debounce, idempotency, RBAC, security, logger, health).
**Must NOT be here:** Industry-specific components, database migrations, business engine services.

Key files:
- `src/shared/tokens.ts` — Design tokens (breakpoints, spacing, typography, colors)
- `src/shared/theme.ts` — Theme application (light/dark)
- `src/shared/i18n/` — Translations (EN/HI/MR) and formatters
- `src/shared/patterns/` — StatePanel (loading/empty/error/offline/permissionDenied), form validation
- `src/shared/rbac.ts` — Role-based access control
- `src/shared/security.ts` — Security utilities
- `src/shared/cache.ts` — Cache implementation
- `src/shared/debounce.ts` — Debounce utility
- `src/shared/idempotency.ts` — Idempotency keys
- `src/shared/optimistic.ts` — Optimistic updates
- `src/shared/pagination.ts` — Pagination utility
- `src/shared/rateLimiter.ts` — Rate limiter
- `src/shared/health.ts` — Health checks
- `src/shared/security-events.ts` — Security event logging
- `src/shared/cookies.ts` — Cookie utilities
- `src/shared/imageFormat.ts` — Image format utilities
- `src/shared/logger.ts` — Logger
- `src/shared/with-timeout.ts` — Timeout utility
- `src/shared/ui/` — Shared UI primitives (Button, DataTable, Dialog, TextField, StatusBadge, etc.)

### `src/design-system/` — Design System & Screens
**Belongs here:** Design tokens, UI primitives, authentication screens, landing page.
**Must NOT be here:** Industry business logic, database migrations.

Key files:
- `src/design-system/ui/` — Button, DataTable, Dialog, Drawer, TextField, SelectField, CheckboxToggle, StatusBadge, NotificationBanner, Skeleton, EmptyState, KpiCard, Pagination, Tabs, Textarea, BrandMark, LazyImage, Toast
- `src/design-system/screens/` — AuthShell, LandingScreen, SignInScreen, CreateAccountScreen, ForgotPasswordScreen, VerifyEmailScreen, EmailVerifiedScreen
- `src/design-system/screens/AuthShell.tsx` — Auth layout shell (title, subtitle, children, footer)

### `src/features/` — Feature Modules
**Belongs here:** Feature-specific code (auth service).
**Must NOT be here:** Shared engines, industry adapters.

Key files:
- `src/features/auth/authService.ts` — Supabase Auth service (signUp, signIn, resetPassword, signOut, getSession, onAuthStateChange)

### `src/industries/` — Industry Adapters
**Belongs here:** Industry-specific workflow adapters (grocery, mobile, restaurant, clinic, salon, pharmacy, healthcare). Each industry has its own route, service, types, components.
**Must NOT be here:** Shared business engine logic (should be in `src/modules/`), shared UI components.

Key directories:
- `src/industries/grocery/` — Grocery/Kirana adapter (POS, returns, catalogue, service)
- `src/industries/mobile/` — Mobile/Electronics adapter (devices, repairs, labels)
- `src/industries/restaurant/` — Restaurant/Cafe adapter (menus, tables, KOT/KDS)
- `src/industries/clinic/` — Clinic adapter (patients, doctors, visits, prescriptions)
- `src/industries/salon/` — Salon/Spa adapter (services, appointments)
- `src/industries/pharmacy/` — Pharmacy adapter (medicines, prescriptions, regulated sales)
- `src/industries/healthcare/` — Healthcare demo module (IPD, OPD, lab, radiology, portal, etc. — SYNTHETIC/DEMO ONLY)

### `src/modules/` — Shared Business Engines (E01–E18)
**Belongs here:** Shared business engine services (catalogue, stock, sale, tax, CRM, purchasing, finance, scheduling, notifications, reports, files, integrations, entitlements, platform).
**Must NOT be here:** Industry-specific UI, database migrations.

Key directories:
- `src/modules/catalogue/` — E04 Product/service catalogue
- `src/modules/stock/` — E05 Inventory ledger, batches, serials & transfers
- `src/modules/sale/` — E06/E07/E08 Cart, sale posting, tax/invoice, tender/payments/returns
- `src/modules/tax/` — E07 Tax calculation (GST/non-GST)
- `src/modules/crm/` — E09/E09B Customer, credit ledger
- `src/modules/purchasing/` — E10 Suppliers, purchase orders
- `src/modules/finance/` — E11 Finance, expenses, cash sessions
- `src/modules/scheduling/` — E12 Appointments
- `src/modules/notifications/` — E13 Notifications (sandbox only)
- `src/modules/reports/` — E14 Reporting & analytics
- `src/modules/files/` — E17 File/document engine
- `src/modules/integrations/` — E18 Integration boundaries (sandbox only)
- `src/modules/entitlements/` — E15 Subscriptions & entitlements
- `src/modules/platform/` — Platform admin service
- `src/modules/registry.ts` — E01–E18 engine contract registry
- `src/modules/phase0.integration.test.ts` — Cross-engine integration tests

### `supabase/` — Database & Backend
**Belongs here:** Migrations, seed data, contracts, tests.
**Must NOT be here:** Frontend components, React code.

Key files:
- `supabase/migrations/` — 32 chronological migrations (20261013000001 through 20261231000002)
- `supabase/seed.sql` — Synthetic seed data
- `supabase/contracts/` — Database contracts
- `supabase/tests/` — Database tests

### `docs/` — Documentation
**Belongs here:** Architecture, PRD, rules, design, tasks, implementation plan, operational completeness, production hardening.
**Must NOT be here:** Source code.

Key files:
- `docs/AGENTS.md` — Agent instructions
- `docs/PRD.md` — Product requirements
- `docs/ARCHITECTURE.md` — Architecture
- `docs/database.md` — Database documentation
- `docs/design.md` — Design system documentation
- `docs/RULES.md` — Engineering rules
- `docs/security.md` — Security documentation
- `docs/billing.md` — Billing documentation
- `docs/tasks.md` — Task tracker (91 parent tasks, 91 DONE, 48 TODO expansion)
- `docs/implementation-plan.md` — Master implementation plan
- `docs/OPERATIONAL-COMPLETENESS.md` — Operational completeness baseline (Q07 audit reference)
- `docs/production-hardening/` — Production hardening docs (MASTER-PLAN, MASTER-TRACKER, etc.)
- `docs/agent-system/` — Agent system prompts (orchestrator, backend, frontend, QA)

### `scripts/` — Build Scripts
**Belongs here:** Build automation (brotli compression).
**Must NOT be here:** Application source code.

Key files:
- `scripts/brotli-compress.js` — Brotli compression for build output

### Root Files
- `package.json` — Dependencies and scripts (dev, build, lint, test, typecheck)
- `vite.config.ts` — Vite configuration
- `vite.config.test.ts` — Test Vite configuration
- `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json` — TypeScript configs
- `index.html` — HTML entry point
- `.env.example` — Environment variable example
- `vercel.json` — Vercel deployment config

---

## Architecture Dependency Flow

```
User Interface → Route → Screen → Workflow Component → Hook/Controller → Service/API → Authorization → Shared Engine → Database (Supabase/PostgreSQL/RLS)
```

**Key rules:**
- UI components never bypass authorization or database business rules
- Authoritative financial totals are calculated server-side, never only in React
- No Supabase service-role credentials in frontend code
- No direct access to another tenant's records
- All tenant-owned records scoped to organization; branch references constrained
- Additive migrations only; no destructive migrations

---

## Test Infrastructure
- **Framework:** Vitest (5.x)
- **Environment:** jsdom (for component tests), node (for service tests)
- **Test command:** `npm test` (`vitest run`)
- **Test files:** `*.test.ts`, `*.test.tsx` co-located with source
- **Current status:** 380/380 tests passing (45 test files)

---

## Build Infrastructure
- **Build command:** `npm run build` (`tsc -b && vite build && brotli-compress`)
- **Typecheck:** `npm run typecheck` (`tsc -b --pretty`) — currently 328 pre-existing errors
- **Lint:** `npm run lint` (`oxlint`) — warnings only, no errors
- **Vite build:** succeeds (esbuild, no type checking)
