# Security model and current status

## Implemented controls and boundaries

### 1. Browser & client configuration
- Vite automatic env exposure is disabled. Its `define` allowlist injects only the exact `SHOPOS_PUBLIC_SUPABASE_URL` and `SHOPOS_PUBLIC_SUPABASE_ANON_KEY` values into browser modules.
- `src/config/env.ts` trims and validates required values, requiring HTTP(S) protocol.
- `vite.config.ts` defines only the two public Supabase values. The current build script does not run a built-artifact secret/sentinel scan; add that check to release automation before production claims.
- `src/lib/supabase.ts` uses lazy initialization with the public anon key only.

### 2. Multi-tenancy and store authorization (PostgreSQL & RLS)
- Every tenant table carries an explicit `organization_id` foreign key.
- Tables with store scope carry `(organization_id, store_id)` matching a composite unique constraint `(organization_id, id)` on `stores`.
- `store_assignments` enforces composite foreign keys `(organization_id, store_id)` and `(organization_id, user_id)`, guaranteeing at the database constraint level that cross-organization assignments are rejected.
- PostgreSQL Row-Level Security (RLS) is enabled on tenant tables, including the Phase 1 foundation (`profiles`, `organizations`, `organization_memberships`, `stores`, `store_assignments`, `platform_admins`), workspace configuration, and business records (`products`, `customers`, `suppliers`, `store_inventory`, receipts, inventory units, stock movements, sales, sale lines, sale payments).
- Client-supplied IDs are never trusted for authorization; access policies evaluate `auth.uid()` against active memberships and assignments via SECURITY DEFINER helper functions (`is_active_member`, `has_org_role`, `has_store_access`).
- Deactivated memberships immediately lose all access (`status = 'active'` required).
- Unassigned staff members are strictly denied access to unassigned branch stores.
- Platform administration is isolated in a separate `platform_admins` table with no client-writable access.
- Workspace registry metadata (`capabilities`, `configuration_needs`) is descriptive. Module `required_roles` only controls navigation visibility; it does not authorize business data operations. Tenant configuration writes are checked by the trusted owner/admin RPC and RLS.
- Migration `20261215000004_phase4_customers_expenses_and_settings.sql` adds a `store_id` relationship and branch-scoped customer read/create/update policies (legacy unassigned customers are owner/admin-only). The UI uses the selected branch. The PGlite bootstrap now applies this migration and has focused customer branch-scope coverage; broader migration 04 RPC/UI coverage remains incomplete.
- `organization_business_settings` reads are tenant-scoped; authenticated clients have no direct UPDATE grant. Onboarding and billing-profile writes pass through owner/admin RPC validation. Logo objects use a private organization-prefixed bucket with active-membership reads and paid-plan manager writes.
- Subscription entitlements are separate from organization roles. Workspace module access is checked by `can_access_workspace_application` and `has_workspace_entitlement`; checks enforce lifecycle/grace state and plan grants. Product/customer/supplier/inventory/sales RLS adds the corresponding subscription entitlement to existing tenant and branch checks. Configuration/navigation calls the server entitlement function for presentation filtering only.
- Versioned plans are readable for public pricing. Platform administrators publish immutable price/entitlement versions through an RPC that checks `is_platform_admin()` and writes an append-only audit row. Per-workspace subscription and billing tables use organization ownership and RLS; invoices, payment attempts, payments, refunds and credit notes are visible only to workspace owners/admins or platform admins. Payment writes are service-role-only.
- Razorpay credentials remain in Edge Function environment only. Checkout and refund operations validate active users, enforce workspace-owner/admin or platform-admin operations, verify provider amounts/currency/status on the server, and persist idempotently. Checkout signatures use the stored order ID; webhook signatures are checked over exact raw request text before JSON parsing. Webhook event IDs deduplicate retries.
- A workspace account grants workspace discovery/creation but does not grant business data access. Workspace creation is a trusted RPC and new records receive their own organization membership, store, trial, and subscription rows.
- `20261216000001_phase4_inventory_adjustment_concurrency.sql` adds an advisory transaction lock to stock adjustments, covering the missing-row case that a row-level lock alone cannot serialize. PGlite verifies the RPC path runs with the lock, but not simultaneous sessions.

### 3. Automated security integration testing
- `src/data/database.test.ts` runs PostgreSQL with RLS via `@electric-sql/pglite` and now applies migration `20261215000004_phase4_customers_expenses_and_settings.sql`. Three focused tests cover customer branch scope, tax-mode permissions, and expense branch/role behavior. They do not fully cover the migration's hardened receipt/sale RPCs or all entitlement paths. Historical counts below are from prior runs, not current verification.
- Tests prove:
  - Atomic self-service onboarding via `create_organization_with_store`
  - Cross-organization read denial
  - Cross-organization store insertion denial
  - Cross-organization update denial
  - Unassigned store read denial for staff
  - Complete read/write denial for deactivated memberships
  - Composite foreign key constraint violation on cross-organization assignments
  - Platform administrator separation and client-write denial to platform_admins table
  - Cross-tenant product access denial and owner/admin-only product creation
  - Branch inventory visibility limited to assigned stores
  - Business-settings updates limited to owners/admins
  - Append-only stock movements, including for trusted roles
  - Workspace registry metadata reads, registry/configuration write denial, anonymous RPC denial, active admin configuration, inactive-member denial, required module/dependency/widget validation, and stale revision rejection

Navigation and widget filtering are frontend safeguards, not authorization. Each future module must enforce its data permissions in RLS or a trusted backend operation. Hosted Supabase policies and migration state were not verified by the local PGlite suite. There are no focused UI/service tests for the mobile-shop operational flows and no browser E2E suite.

### Subscription billing controls

- `business_accounts` only groups workspaces. `get_my_business_workspaces()` does not insert organization memberships, and data access remains keyed to the existing organization memberships and branch assignments.
- A workspace row lock serializes checkout attempts; `claim_razorpay_order_creation()` uses a service-role compare-and-set claim before provider order creation. A timed-out provider call is reconciled by its unique receipt before retry.
- Included plan applications are checked against valid subscription lifecycle/grace state. Core dashboard, settings, configuration, and help remain reachable for recovery.
- Billing, invoice, payment, refund, and credit-note reads are restricted to workspace owners/admins and platform admins. Billing writes use role-checked RPCs or Edge Functions; provider secrets are never sent to browser code.
- The platform maintenance endpoint uses a dedicated bearer secret and can only invoke the maintenance RPC through service role.
- Promotion configuration is platform-admin-only. Redemption is reserved against a workspace payment attempt, checked for time/plan/cap before order creation, reflected in immutable tax totals, then released on definitive provider order failure or converted to redeemed on captured payment. Numeric plan limits are configurable but remain unset unless a platform admin configures them.
- A successfully created unpaid Razorpay order remains resumable and keeps the workspace checkout slot/promotion reservation. It is not locally expired because the provider order would still accept payment; support must reconcile stale attempts before changing their state.

## Outstanding before production release

- Production Supabase cloud project deployment and connection of production Auth hooks.
- Session timeout and device tracking.
- Rate limiting at API gateway / edge.
- Audit logging for administrative events (Phase 5).
- Complete Phase 4 review items listed in `docs/implementation-plan.md`, especially payment settlement, returns/refunds, idempotency, financial history, and concurrency.
- Confirm hosted migration state and provider settings before release; local files and PGlite policies do not prove cloud deployment.
