# Database design and current status

## Current status

Phase 1 foundation and multi-tenancy schema has been implemented in versioned migration `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql`. Trials, workspace configuration, and server-owned business-record schema are added by `20261209000001_business_trials.sql`, `20261210000001_universal_core_configuration.sql`, and `20261210000002_business_records_and_inventory.sql`. Seed fixtures for two organizations, multiple stores, staff assignments, deactivated membership, and a platform admin are in `supabase/seed.sql`.

The PGlite suite in `src/data/database.test.ts` applies the checked-in migrations and covers tenancy/RLS, trial/configuration behavior, business-record policies, subscription billing, and Phase 3 onboarding. Subscription and onboarding migrations are local-only until deployed through the normal reviewed release process. The shared product catalog reads/writes records through existing policies/RPCs, and the Inventory screen now reads branch balances from `store_inventory` under its existing SELECT RLS policy. Stock receipt/adjustment posting, customer contacts/history, and sales remain unwired. Customer contact UI remains gated pending an approved access boundary. See `docs/implementation-plan.md` for scope and limits.

The Phase 2 registry includes declarative `capabilities` and `configuration_needs` arrays on `ubos_modules`, plus a unique partial index for non-null `navigation_key` values. These metadata fields describe module contracts; they do not grant permissions or mean the corresponding business settings have been collected. Registry tables are read-only to authenticated clients. Organization configuration reads are membership-scoped, and writes use the owner/admin `configure_organization_workspace` RPC with dependency, lifecycle, required-module, widget, duplicate-selection, and revision validation.

Phase 3 adds GST status, accepted payment methods, address details, onboarding completion, and logo metadata to `organization_business_settings`. Authenticated clients cannot update this table directly. `complete_business_onboarding` and `update_workspace_billing_profile` enforce active owner/admin authorization and validate supplied values. `complete_workspace_logo_prompt` and private `workspace-logos` storage policies scope logo reads/writes by organization and enforce paid-plan writes. PGlite exercises these policies locally; hosted Supabase and Storage have not been verified.

## Subscription plan catalog (initial delivery)

`supabase/migrations/20261211000001_saas_plan_catalog.sql` adds a centralized five-tier catalog and append-only plan versions. `subscription_plans` holds stable identity, active state, display order, and current-version pointer. `subscription_plan_versions` holds prices, annual/contract billing terms, GST configuration, application and feature entitlements, usage/user/workspace/storage/API limits, support, and trial eligibility. `subscription_admin_audit` records plan publication and activation changes. Historical versions and audit entries cannot be updated or deleted by clients. Catalog reads join on the explicit current-version pointer, even for platform administrators who can inspect history.

The seed contains Free, Startup, Professional, Business, and Enterprise. Startup is fixed at ₹499 monthly equivalent, ₹5,988 annual base, 18% GST and annual-only 12-month commitment. Professional and Business prices remain unset until platform administration configures them. Enterprise is contract-priced. Plan edits go through `publish_subscription_plan(jsonb)`, which checks the separate `platform_admins` boundary and creates a new immutable version.

This migration does not yet create subscription instances, per-workspace billing ownership, invoices, payment records, usage meters, gateway verification, or renewal lifecycle. Existing `organization_subscriptions` remains the trial record. The workspace model and payment gateway choice must be resolved before those dependent schemas and flows are implemented.

The current local database test suite contains 32 migration/RLS cases, including four plan catalog/publication authorization cases; billing unit tests cover Startup arithmetic, inclusive tax extraction, and current-version selection. The full suite most recently passed 81 tests across 13 files.

## Phase 1 Schema Definition

### Tables

1. **`public.profiles`**:
   - `id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE`
   - `full_name text NOT NULL CHECK (char_length(trim(full_name)) > 0)`
   - `phone text CHECK (phone IS NULL OR char_length(trim(phone)) >= 10)`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - `updated_at timestamptz NOT NULL DEFAULT now()`

2. **`public.organizations`**:
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `name text NOT NULL CHECK (char_length(trim(name)) > 0)`
   - `slug text UNIQUE NOT NULL CHECK (char_length(trim(slug)) > 0)`
   - `created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - `updated_at timestamptz NOT NULL DEFAULT now()`

3. **`public.organization_memberships`**:
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE`
   - `user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`
   - `role text NOT NULL CHECK (role IN ('owner', 'admin', 'staff', 'technician'))`
   - `status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'deactivated'))`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - `updated_at timestamptz NOT NULL DEFAULT now()`
   - **Constraint**: `CONSTRAINT uq_org_membership_user UNIQUE (organization_id, user_id)`
   - **Indexes**: `(user_id, status)`, `(organization_id, status)`

4. **`public.stores`**:
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE`
   - `name text NOT NULL CHECK (char_length(trim(name)) > 0)`
   - `code text NOT NULL CHECK (char_length(trim(code)) > 0)`
   - `address text`, `phone text`
   - `is_active boolean NOT NULL DEFAULT true`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - `updated_at timestamptz NOT NULL DEFAULT now()`
   - **Constraint**: `CONSTRAINT uq_store_org_id UNIQUE (organization_id, id)` — composite unique key enabling foreign key containment for store-owned child records.
   - **Constraint**: `CONSTRAINT uq_store_org_code UNIQUE (organization_id, code)`
   - **Index**: `(organization_id, is_active)`

5. **`public.store_assignments`**:
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `organization_id uuid NOT NULL`
   - `store_id uuid NOT NULL`
   - `user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - **Constraint**: `CONSTRAINT fk_store_assignment_store FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE CASCADE`
   - **Constraint**: `CONSTRAINT fk_store_assignment_membership FOREIGN KEY (organization_id, user_id) REFERENCES public.organization_memberships(organization_id, user_id) ON DELETE CASCADE`
   - **Constraint**: `CONSTRAINT uq_store_assignment UNIQUE (store_id, user_id)`
   - *Integrity Guarantee*: It is physically impossible to assign a user to a store in Organization A if they are only a member of Organization B.

6. **`public.platform_admins`**:
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - Dedicated boundary; never an organization role or profile attribute.

## Row-Level Security (RLS) & Helper Functions

All tables have RLS enabled (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`). Helper functions use `SECURITY DEFINER` and fixed `SET search_path = public`:

- **`is_platform_admin()`**: returns true if `auth.uid()` exists in `platform_admins`.
- **`is_active_member(org_id)`**: returns true if `auth.uid()` has an `active` membership in `org_id`.
- **`has_org_role(org_id, allowed_roles)`**: returns true if `auth.uid()` has an `active` membership with `role = ANY(allowed_roles)`.
- **`has_store_access(org_id, str_id)`**: returns true if `auth.uid()` is an active owner/admin in `org_id` OR has an explicit `store_assignments` record for `(org_id, str_id, auth.uid())`.

### Access Rules Summary

- **Deactivated memberships**: `is_active_member` checks `status = 'active'`; deactivated users are denied all reads/writes.
- **Cross-organization denial**: queries only return records matching the user's active membership or store assignment.
- **Store scoping**: staff only see stores they are assigned to.
- **Role permissions**: store creation and assignments require `owner` or `admin` role.

## Trusted Self-Service RPC: `create_organization_with_store`

Transactionally executes on signup:
1. Validates non-empty names and slug.
2. Inserts `organizations` record.
3. Inserts creator as `owner` in `organization_memberships`.
4. Inserts the first `stores` record.
5. Inserts initial `store_assignments` record.
Returns atomic JSON containing `organization_id` and `store_id`. All operations succeed or roll back atomically.

## Seed Fixtures (`supabase/seed.sql`)

Two organizations:
- **Apex Mobiles** (`apex-mobiles`): Stores `Apex Downtown` (`APEX-DT`), `Apex West` (`APEX-WST`).
  - Owner (`apex_owner`), Admin (`apex_admin`), Staff 1 (DT only), Staff 2 (West only), Deactivated Staff.
- **Star Cellular** (`star-cellular`): Stores `Star Central` (`STAR-CTR`), `Star Express` (`STAR-EXP`).
  - Owner (`star_owner`), Admin (`star_admin`), Staff (`star_staff`).
- **Platform Admin** (`platform_admin`) in `platform_admins`.

## Phase 3 business onboarding profile

Migration `20261213000001_business_onboarding_profile.sql` adds `organization_business_profiles`, keyed to the existing organization ID. It stores the legal/contact and invoice profile collected by the existing onboarding form, with INR as the only supported currency, plus an onboarding completion timestamp. GSTIN is optional and format checked; PIN code is optional and six-digit checked. This is profile data and does not implement tax calculation or determine GST treatment.

Authenticated workspace members may read the profile under RLS. Browser roles cannot insert or update it directly. `complete_business_onboarding(...)` requires an active owner membership, verifies that the supplied first branch belongs to that organization and is accessible, and then stores the profile while updating the organization display name and first-branch contact/address. The RPC does not alter module configuration or create a payment/tax workflow. The migration has not been applied to or verified against hosted Supabase.

## Subscription workspace and billing tables

Migrations `20261212000001_workspace_accounts_and_billing.sql` through `20261212000005_subscription_promotions.sql` add the workspace billing model:

- `business_accounts`, `business_account_memberships`, `business_account_workspaces` group the existing organization-as-workspace records. One account is backfilled per pre-existing organization without changing organization, store, membership, configuration, or trial IDs.
- `workspace_subscriptions` references the exact immutable plan version per organization/workspace. `subscription_plan_changes` preserves upgrade, downgrade, cancellation, renewal, and contract history.
- `subscription_invoices` snapshots the seller, buyer, plan line, GST treatment, CGST/SGST/IGST, totals, and amount in paise at issue. Payment/refund changes do not rewrite the original values.
- `subscription_payment_attempts`, `subscription_payments`, `subscription_refunds`, `subscription_credit_notes`, and `subscription_webhook_events` store the Razorpay lifecycle. Unique provider IDs and idempotency constraints prevent duplicate payment/refund records.
- `workspace_usage_events` is workspace-scoped and idempotent by metric/key. Numeric plan limits are read from the referenced plan version; `NULL` is uncapped.
- `platform_billing_settings` stores seller GST/address and configurable payment/data-access grace periods. `billing_audit_log` records privileged configuration and billing actions.
- `subscription_promotions` stores platform-admin-authored codes and terms. `subscription_promotion_redemptions` reserves a code against one checkout attempt, enforces redemption caps, releases on definitive order failure, and redeems on captured payment.

RLS permits workspace owners/admins to read subscription billing and permits platform administrators to inspect platform-wide records. Inserts/updates to financial lifecycle tables are revoked from browser roles; checkout, provider callbacks, maintenance, and refunds use restricted SECURITY DEFINER RPCs via authenticated or service-role Edge Functions. Product/customer/supplier/inventory/sales RLS now requires both organization/branch authorization and its mapped workspace subscription entitlement.

## Pharmacy module tables (P17 — planned, not activated)

Pharmacy production activation remains disabled until applicable licensing and compliance requirements are verified. The following schema is planned for development and testing with synthetic data only:

- `pharmacy_medicines` — medicine catalogue linked to shared `products`; fields for salt/composition, strength, dosage form, Schedule classification (H/H1/X/OTC), HSN code, manufacturer, requires_prescription flag, `organization_id` tenant scoping, composite FK containment on `(organization_id, id)`.
- `pharmacy_prescriptions` — prescription records linked to patient and CRM customer; fields for prescriber name, prescriber registration number, patient name, medicine details, quantity, issue date, expiry, status, `organization_id`/`store_id` branch scoping; immutable once linked to a sale.
- `pharmacy_dispensing_events` — auditable record of each dispensed medicine linked to a prescription and sale; batch number, expiry date, quantity dispensed, pharmacist actor, `organization_id`/`store_id`; append-only, no silent overwrite.
- `pharmacy_stock_batches` — medicine batch-level inventory with batch number, manufacture date, expiry date, quantity, cost basis, linked to `inventory_units`/`store_inventory`; FEFO depletion at dispensing.

All pharmacy tables carry `organization_id` and, where branch-scoped, `(organization_id, store_id)` constrained to `stores(organization_id, id)`. RLS default-deny; access derives from `auth.uid()` via active membership/store assignment. Synthetic data only in development/test.

Migrations are additive and have only been exercised in PGlite here. They were not deployed. Before a hosted migration, inspect existing remote schema and migration state, check duplicate/open payment attempts and organization-account backfill conflicts, and run the migration against a non-production Supabase database.
