# Contracts — DB05 (P03 Data Architecture)

**Task:** DB05 — Additive schema/RLS contract and migration coordination  
**Status:** Recorded  
**Owner:** Implementer A (DB05)  
**Dependencies:** Q07 (DONE), DB04 (DONE)

## 1. Migration

| Item | Decision |
|------|----------|
| Migration file | `supabase/migrations/20270110000002_platform_crm_commission_schema.sql` |
| Migration ID | `20270110000002` (next after `20270110000001_restaurant_qr_least_privilege.sql`) |
| Change type | Additive only. No `DROP TABLE`, no `ALTER ... DROP COLUMN`, no edits to existing migrations. |
| Existing domains | E17 `file_objects`, E13 `notification_consents`/`notification_outbox`, E15 `organization_subscriptions`/`subscription_plans`/`subscription_plan_versions` verified present — **not duplicated**. |
| New domain | P12/SA platform CRM/commission: `platform_sales_leads`, `platform_upgrade_requests`, `platform_visits`, `platform_proposals`, `platform_commission_ledger`. |

## 2. Reserved migration IDs (platform CRM/commission)

| Reserved ID | Intended content | Rationale |
|-------------|------------------|-----------|
| `20270110000003` | `platform_staff`, `platform_grants`, `platform_territories`, `platform_staff_territory_assignments` | Platform-level actor/grant model, separate from merchant membership (Q07-PLATFORM-BILLING §4). |
| `20270110000004` | Platform CRM/commission refinements (visit outcomes, proposal versioning, commission payout batches) | Future extension of the domain added in DB05. |

## 3. Schema contract (applied to new tables)

- Tenant column `organization_id` on every table; branch column `store_id` where applicable.
- `UNIQUE (organization_id, id)` on every table to enable composite FK containment.
- Composite FK `(organization_id, store_id) → public.stores(organization_id, id)`.
- Composite FK containment between new tables:
  - `platform_proposals(organization_id, upgrade_request_id) → platform_upgrade_requests(organization_id, id)`
  - `platform_commission_ledger(organization_id, proposal_id) → platform_proposals(organization_id, id)`
- Monetary columns `numeric(14,2)` / `numeric(5,2)` — never `float`/`real`.
- Timestamps `timestamptz`, default `now()`.
- `gen_random_uuid()` primary keys.

## 4. RLS and privileges

- RLS enabled (default-deny) on every new tenant-owned table.
- Policies evaluate `auth.uid()` via `is_active_member`, `has_org_role`, `has_store_access`, `is_platform_admin` (`SECURITY DEFINER`, `search_path = public`).
- `REVOKE ALL` on new tables from `PUBLIC, anon, authenticated`; `GRANT SELECT` to authenticated only.
- Writes flow exclusively through trusted `SECURITY DEFINER` RPCs (`create_platform_sales_lead`, `create_platform_upgrade_request`, `record_platform_visit`, `create_platform_proposal`, `record_platform_commission`) which validate actor membership/org-scope server-side and append audit events via `append_audit_event`.
- RPCs revoked from `PUBLIC, anon, authenticated`, then `GRANT EXECUTE` to `authenticated`.

## 5. Verification

- Migration applies cleanly in isolated PGlite test DB via `createTestDb()` (full chain `20261013000001`–`20270110000002`).
- Two-tenant RLS denial: tenant A cannot read tenant B's rows; platform admin reads across tenants; direct DML rejected (`42501`).
- Test file: `src/data/platform-crm-commission.test.ts`.
