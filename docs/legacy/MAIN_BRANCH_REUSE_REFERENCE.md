# Main Branch Historical Implementation Reference

**Purpose:** Preserve useful discoveries from the pre-reset `main` branch for the clean rebuild.
**Source reviewed:** `main` documentation snapshot on 22 December 2026.
**Status:** Historical reference only. This file is not a statement that the old application source still exists on this branch or that hosted Supabase has been verified.

## 1. How to use this document

The old `main` branch described a substantially implemented React/Vite/Supabase application. Its application source and runtime configuration were removed from `rebuild/clean-foundation`, but the SQL migrations, Supabase config, seed file, and Git history were preserved.

Use this reference to identify schema and domain capabilities worth auditing. Do not copy its old task statuses into the new roadmap, assume its old application code exists, apply migrations to a hosted database, or treat local PGlite results as hosted verification.

Current product requirements and target design remain in the active root `AGENTS.md`, `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/RULES.md`, and `docs/implementation-plan.md`.

## 2. Historical technology baseline

The old application documentation described:
- React 19, TypeScript, Vite, Tailwind CSS 4.
- Supabase Auth and Supabase JavaScript client.
- PostgreSQL, RLS, SQL migrations and RPCs.
- Vitest, Testing Library and PGlite for local database tests.
- Vercel for frontend deployment.
- Supabase Edge Functions for trusted subscription/payment operations.

This is a candidate baseline, not an automatic decision for the new runtime. Re-evaluate versions, dependencies, deployment constraints, and compatibility during the foundation phase. The old app did not use Next.js or Prisma.

## 3. Historical shared database capabilities to inspect

The old `docs/database.md`, `docs/implementation-plan.md`, `docs/security.md`, and `docs/tasks.md` described these database areas. Confirm every object directly in the preserved migrations before designing new tables.

### Universal core and onboarding
- Profiles, organizations, memberships, stores/branches, store assignments and a separate platform-admin boundary.
- Composite foreign keys to prevent cross-organization branch and membership references.
- Active/deactivated membership handling and helper functions for membership, role and branch checks.
- Atomic organization-plus-first-store onboarding.
- Business profile/settings, onboarding completion, module registry and tenant module configuration.
- Declarative module capabilities, configuration needs, lifecycle, dependencies, required modules, widgets and configuration revision checks.

### Shared business records and engines
- Product/catalogue records and organization-scoped product creation.
- Customers and suppliers.
- Branch inventory balances, stock receipts, tracked inventory units and append-only stock movements.
- Sales, sale lines, payment records, returns and expense records.
- Inventory and sales functions/RPCs, including whole-unit and later fractional-quantity paths.
- Branch transfers with source/destination movements, idempotency and moving-average cost handling.
- Supplier purchasing, purchase orders, partial receiving, supplier payable ledger and price tiers.
- Weighted-average inventory cost, sale-line cost snapshots, COGS and returned-COGS reversal.
- Payment allocation and settlement confirmation.
- Shared sale refund ledger tied to confirmed original payments, with partial/full refund caps and idempotency.

### Industry-specific extensions
- **Mobile/electronics:** IMEI/serial identity and mobile-retail workflows were described, but the old UI's operational sales and inventory were partly browser-local. Do not assume the old demo screens were authoritative.
- **Grocery/kirana:** fractional units, batch/expiry metadata, FEFO allocation, expired-stock blocking, quarantine/release of returned or adjusted stock, wastage movements, retail/wholesale tiers and supplier purchasing.
- **Restaurant/cafe:** menu items mapped to shared products, branch tables, atomic orders, kitchen tickets, station-specific KDS transitions, reservations with overlap protection, recipes/BOM and ingredient stock consumption when orders are served.
- **Clinic:** branch-scoped patient registration, appointments/check-in and prescriptions. The old security documentation described restricted prescription access; diagnosis, consultation notes, consent, practitioner calendars and regulatory scope remained incomplete.

These are migration-audit leads, not guarantees that every feature is complete or production-ready.

## 4. Historical SaaS subscription and billing work

The old docs described:
- Versioned plan catalog: Free, Startup, Professional, Business and Enterprise.
- Workspace subscriptions separate from organization membership/roles.
- Workspace entitlements and usage events/limits.
- Subscription invoices with seller, buyer and tax snapshots.
- Payment attempts, captured payments, refunds, credit notes and webhook event records.
- Razorpay order creation, server-side checkout verification, webhook HMAC verification, event deduplication and refund handling.
- Promotion codes/redemption reservations and subscription maintenance operations.
- Supabase Edge Functions and service-role-only database operations for privileged lifecycle actions.

The old PRD/billing docs recorded a three-month trial and a Startup offer of ₹5,988 annually plus configured GST, with a narrow launch scope. Treat those commercial terms and provider choices as historical proposals/decisions requiring owner confirmation before reuse. Do not expose secrets or assume old Edge Function source remains present; it was removed from this rebuild branch.

## 5. Security patterns worth retaining

Audit and reuse only after inspecting the SQL:
1. RLS on tenant-owned tables and least-privilege grants.
2. Composite tenant/branch foreign keys to prevent cross-tenant references.
3. SECURITY DEFINER helper functions with fixed search paths and narrowly granted execution.
4. Separate platform-admin authorization from tenant roles.
5. Active membership and branch assignment checks on trusted operations.
6. Owner/admin-only configuration and sensitive financial operations.
7. Append-only stock movements and auditable void/refund/reversal records.
8. Idempotency keys and request/payload checks for retryable operations.
9. Server-side payment amount/status verification and webhook signature verification.
10. Explicitly restricted access to clinic/prescription records.
11. Public browser configuration restricted to Supabase URL and anon key; privileged credentials remain server-only.

The old security document also recorded known gaps: hosted Supabase state was not verified, customer access boundaries required care, and production operational controls such as rate limiting, session/device controls and administrative audit coverage needed further work.

## 6. Historical quality and release evidence — do not inherit as current

The old docs reported local PGlite/Vitest, typecheck, lint and build results at different points in time. They also recorded unresolved CI failures, migrations awaiting hosted rollout, unverified Vercel deployment, and no production end-to-end smoke test for the latest work.

All old test counts, CI states, code paths, and feature-completion claims are historical. The clean rebuild currently has no runnable app/package manifest. Re-run tests against the actual preserved migration chain and new runtime when available.

## 7. Reuse decision matrix

| Area | Initial disposition | Required evidence before reuse |
|---|---|---|
| Tenant/branch schema and RLS | Audit first; likely reuse/adapt | All migration definitions, grants, policies, helper functions and PGlite cases |
| Module registry/configuration | Audit first; likely reuse/adapt | Registry schema, dependency validation, server-side config RPC and route/permission semantics |
| Product/catalogue and inventory | Audit first; likely reuse/adapt | Quantity model, stock ledger invariants, fractional behavior, concurrency and branch scoping |
| Sales, invoices, payments, returns | Audit first; likely reuse/adapt | Transaction boundaries, tax snapshots, payment allocation, idempotency, reversals and money precision |
| Supplier/purchasing | Audit first; likely reuse/adapt | PO lifecycle, receipt atomicity, supplier ledger and payable reconciliation |
| Weighted-average costing | Audit first; domain decision required | Cost formula, opening stock assumptions, transfer/return treatment and COGS snapshots |
| Grocery batches/FEFO | Reuse as optional industry extension if verified | Lot lineage, expired/quarantined stock rules and transfer/wastage correctness |
| Restaurant orders/KDS/recipes | Reuse as optional industry extension if verified | Order lifecycle, station tickets, ingredient deduction and idempotency |
| Clinic/prescriptions | Hold for privacy/regulatory review | Data minimization, access matrix, consent, retention, audit and applicable compliance |
| Subscription/Razorpay | Hold pending commercial/provider approval | Current migrations, Edge Function source/history, webhook security, Test Mode and plan decisions |
| Old frontend screens/local storage | Do not reuse as authoritative implementation | Rebuild presentation in UDBHAV design system; migrate only after explicit data policy |
| Open-source candidates | Evaluate individually | Repository identity, license, maintenance, security, compatibility and bounded reuse plan |

## 8. Important conflicts to resolve during the rebuild

- The old documentation assumed an existing React/Vite app; the new branch intentionally has no runtime. Select the stack only after the migration/domain audit.
- The old docs describe many implemented local workflows; the new branch has removed their source code. Database capability and application capability are separate.
- Old subscription documentation names Razorpay and specific plan terms; current product decisions must be confirmed before enabling commercial flows.
- Old stock transfer docs describe immediate-posting transfers; a future dispatch/receive approval workflow would be a distinct product decision.
- Old weighted-average costing and fractional quantity work must be checked against each other and the intended universal unit model.
- Old clinic data models require a dedicated sensitive-data and regulatory review before any production activation.

## 9. Source documents reviewed on `main`

All 33 Markdown files at the root/under `docs/` were enumerated and fetched from `main` on 22 December 2026, including:
- Root: `AGENTS.md`, `README.md`.
- Product/engineering: `PRD.md`, `ARCHITECTURE.md`, `RULES.md`, `design.md`, `guide.md`, `database.md`, `security.md`, `implementation-plan.md`, `tasks.md`, `context.md`, `memory.md`, `billing.md`, `auth-setup.md`, `AUDIT.md`, `remediation-checklist.md`, `review-prompt.md`, `OPEN_SOURCE_REUSE_CATALOG.md`.
- Agent coordination: all six files under `docs/agent-system/`.
- Implementation and operations: `docs/implementation/COMPLETION_ROADMAP.md`, `PROGRESS.md`, and all three files under `docs/operations/`.
- Historical plans/specifications: both files under `docs/superpowers/plans/` and the file under `docs/superpowers/specs/`.

The branch already contains identical copies of several historical reference documents. The active rebuild documents remain authoritative wherever they differ.
