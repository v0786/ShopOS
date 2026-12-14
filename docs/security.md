# Security model and current status

## Implemented controls and boundaries

### 1. Browser & client configuration
- Vite automatic env exposure is disabled. Its `define` allowlist injects only the exact `SHOPOS_PUBLIC_SUPABASE_URL` and `SHOPOS_PUBLIC_SUPABASE_ANON_KEY` values into browser modules.
- `src/config/env.ts` trims and validates required values, requiring HTTP(S) protocol.
- Production build checks verify that service-role secrets and sentinels are completely absent from `dist/` assets.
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
- `customers` currently has organization-wide read/create/update policies for active members and no branch assignment. The shared customer directory UI is withheld until its branch/role access boundary is approved and enforced in RLS; frontend hiding alone would not secure the records.
- `organization_business_settings` reads are tenant-scoped; authenticated clients have no direct UPDATE grant. Onboarding and billing-profile writes pass through owner/admin RPC validation. Logo objects use a private organization-prefixed bucket with active-membership reads and paid-plan manager writes.
- Subscription entitlements are separate from organization roles. Workspace module access is checked by `can_access_workspace_application` and `has_workspace_entitlement`; checks enforce lifecycle/grace state and plan grants. Product/customer/supplier/inventory/sales RLS adds the corresponding subscription entitlement to existing tenant and branch checks. Configuration/navigation calls the server entitlement function for presentation filtering only.
- Versioned plans are readable for public pricing. Platform administrators publish immutable price/entitlement versions through an RPC that checks `is_platform_admin()` and writes an append-only audit row. Per-workspace subscription and billing tables use organization ownership and RLS; invoices, payment attempts, payments, refunds and credit notes are visible only to workspace owners/admins or platform admins. Payment writes are service-role-only.
- Razorpay credentials remain in Edge Function environment only. Checkout and refund operations validate active users, enforce workspace-owner/admin or platform-admin operations, verify provider amounts/currency/status on the server, and persist idempotently. Checkout signatures use the stored order ID; webhook signatures are checked over exact raw request text before JSON parsing. Webhook event IDs deduplicate retries.
- A workspace account grants workspace discovery/creation but does not grant business data access. Workspace creation is a trusted RPC and new records receive their own organization membership, store, trial, and subscription rows.

### 3. Automated security integration testing
- 28 automated integration tests in `src/data/database.test.ts` execute PostgreSQL with RLS via `@electric-sql/pglite`; the full suite passed 74 tests across 12 files during Phase 2 verification.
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

Navigation and widget filtering are frontend safeguards, not authorization. Each future module must enforce its data permissions in RLS or a trusted backend operation. Hosted Supabase policies and migration state were not verified by the local PGlite suite.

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
- Customer contact least-privilege scope: add an approved organization-role/branch assignment model and RLS before exposing the server-backed directory.
