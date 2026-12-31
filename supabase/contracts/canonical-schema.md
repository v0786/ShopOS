# Canonical Schema Contract — DB01 (P03 Data Architecture)

**Status:** Approved contract for Phase 0 shared backend.  
**Owner:** Backend / Architect.  
**Verified against:** Historical ShopOS migrations (git history), PRD §7, ARCHITECTURE §7, RULES §6-7.

This contract defines the one canonical PostgreSQL schema for the shared backend. All 18 shared engines (E01–E18) and all industry adapters use this schema. No duplicate engines, no per-industry databases, no imported external schemas.

## 1. Core principles (non-negotiable)

- **One database.** PostgreSQL is the source of truth for all business data.
- **One tenant model.** `organizations` = tenant; `stores` = branch. Every tenant-owned row carries `organization_id`. Every branch-scoped row carries `(organization_id, store_id)` constrained to `stores(organization_id, id)`.
- **Default-deny RLS.** RLS enabled on every tenant-owned table. Helper functions (`is_active_member`, `has_org_role`, `has_store_access`, `is_platform_admin`) use `SECURITY DEFINER` with fixed `search_path = public`.
- **No client-trusted tenant IDs.** Access derives from `auth.uid()` via active membership/assignment, never from client-supplied org/store IDs.
- **Composite FK containment.** Child tables reference `(organization_id, id)` or `(organization_id, store_id)` to prevent cross-tenant references at the constraint level.
- **Monetary types.** Money stored as `numeric(14,2)` (or `numeric` with defined precision). Never `float`/`real` for currency.
- **Immutable audit snapshots.** Posted financial/inventory records are never silently overwritten. Corrections use explicit reversal/credit-note rows.
- **Additive migrations only.** No `DROP TABLE`, no `ALTER ... DROP COLUMN`, no rewriting migration history without owner approval and recovery plan.

## 2. Entity ownership matrix

| Table | Engine | Tenant column | Branch column | Owner engine |
|---|---|---|---|---|
| `profiles` | E01 | n/a (user-scoped) | n/a | E01 |
| `organizations` | E02 | n/a (is tenant) | n/a | E02 |
| `organization_memberships` | E03 | `organization_id` | n/a | E03 |
| `stores` | E02 | `organization_id` | n/a | E02 |
| `store_assignments` | E03 | `organization_id` | `store_id` | E03 |
| `platform_admins` | E01 | n/a (platform) | n/a | E01 |
| `organization_business_settings` | E07 | `organization_id` | n/a | E07 |
| `organization_business_profiles` | P06/onboarding | `organization_id` | n/a | P06 |
| `products` | E04 | `organization_id` | n/a | E04 |
| `store_inventory` | E05 | `organization_id` | `store_id` | E05 |
| `stock_receipts` | E05/E10 | `organization_id` | `store_id` | E05/E10 |
| `stock_receipt_lines` | E05/E10 | `organization_id` | `store_id` | E05/E10 |
| `inventory_units` | E05 | `organization_id` | `store_id` | E05 |
| `sales` | E06 | `organization_id` | `store_id` | E06 |
| `sale_lines` | E06 | `organization_id` | `store_id` | E06 |
| `sale_payments` | E08 | `organization_id` | `store_id` | E08 |
| `sale_returns` | E08 | `organization_id` | `store_id` | E08 |
| `sale_return_lines` | E08 | `organization_id` | `store_id` | E08 |
| `customers` | E09 | `organization_id` | n/a | E09 |
| `suppliers` | E10 | `organization_id` | n/a | E10 |
| `purchase_orders` | E10 | `organization_id` | `store_id` | E10 |
| `purchase_order_lines` | E10 | `organization_id` | `store_id` | E10 |
| `expenses` | E11 | `organization_id` | `store_id` | E11 |
| `cash_sessions` | E11 | `organization_id` | `store_id` | E11 |
| `appointments` | E12 | `organization_id` | `store_id` | E12 |
| `appointment_slots` | E12 | `organization_id` | `store_id` | E12 |
| `notifications` | E13 | `organization_id` | `store_id` | E13 |
| `notification_outbox` | E13 | `organization_id` | `store_id` | E13 |
| `reports` | E14 | `organization_id` | `store_id` | E14 |
| `audit_events` | E16 | `organization_id` | `store_id` (nullable) | E16 |
| `storage_objects` | E17 | `organization_id` | `store_id` (nullable) | E17 |
| `subscription_plans` | E15 | n/a (platform) | n/a | E15 |
| `subscription_plan_versions` | E15 | n/a (platform) | n/a | E15 |
| `workspace_subscriptions` | E15 | `organization_id` | n/a | E15 |
| `subscription_invoices` | E15 | `organization_id` | n/a | E15 |
| `subscription_payment_attempts` | E15 | `organization_id` | n/a | E15 |
| `subscription_payments` | E15 | `organization_id` | n/a | E15 |
| `subscription_refunds` | E15 | `organization_id` | n/a | E15 |
| `subscription_credit_notes` | E15 | `organization_id` | n/a | E15 |
| `integration_adapters` | E18 | `organization_id` | n/a | E18 |
| `integration_events` | E18 | `organization_id` | n/a | E18 |
| `platform_sales_leads` | P12/CRM | `organization_id` | `store_id` (nullable) | P12 |
| `platform_upgrade_requests` | P12/CRM | `organization_id` | `store_id` (nullable) | P12 |
| `platform_visits` | P12/CRM | `organization_id` | `store_id` | P12 |
| `platform_proposals` | P12/CRM | `organization_id` | `store_id` (nullable) | P12 |
| `platform_commission_ledger` | P12/Commission | `organization_id` | `store_id` (nullable) | P12 |
| `platform_staff` *(reserved, migration 20270110000003)* | P12 | platform-level | n/a | P12 |
| `platform_grants` *(reserved, migration 20270110000003)* | P12 | platform-level | n/a | P12 |
| `platform_territories` *(reserved, migration 20270110000003)* | P12 | platform-level | n/a | P12 |
| `platform_staff_territory_assignments` *(reserved, migration 20270110000003)* | P12 | platform-level | n/a | P12 |

## 3. Composite FK scope

All branch-scoped tables use composite foreign keys:

```sql
-- Child table references parent's composite key
FOREIGN KEY (organization_id, store_id)
  REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT

-- Tenant containment on every tenant-owned table
UNIQUE (organization_id, id)  -- enables FK containment from children
FOREIGN KEY (organization_id, id)
  REFERENCES public.<parent>(organization_id, id)
```

`store_assignments` uses a double composite FK:
```sql
FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id)
FOREIGN KEY (organization_id, user_id) REFERENCES public.organization_memberships(organization_id, user_id)
```
This makes cross-organization assignment physically impossible.

## 4. Monetary and quantity types

| Domain | SQL type | Precision/scale | Notes |
|---|---|---|---|
| Money (price, total, tax, refund) | `numeric(14,2)` | 14 digits, 2 decimals | INR; never float/real |
| Quantity (stock, sale line) | `numeric(14,4)` | 14 digits, 4 decimals | Supports fractional units (kg, litre) |
| Unit cost | `numeric(14,4)` | 14 digits, 4 decimals | Weight-based purchasing |
| GST rate | `numeric(5,2)` | 5 digits, 2 decimals | 0–100 range |
| Amounts in paise (subscription) | `bigint` | integer | Paise for exact invoicing |
| Timestamps | `timestamptz` | UTC | `now()` default |

All monetary columns carry `CHECK (value >= 0)` where negative values are not permitted. Negative adjustments use explicit reversal rows, not negative column writes.

## 5. Immutable audit snapshot pattern

Every posted transaction table includes:
- `idempotency_key uuid NOT NULL` with `UNIQUE (organization_id, store_id, idempotency_key)` to prevent duplicate posting
- `posted_by uuid NOT NULL REFERENCES auth.users(id)` — actor
- `posted_at timestamptz NOT NULL DEFAULT now()` — time
- Snapshot columns denormalizing key values at post time (e.g., `product_name_snapshot`, `gst_rate_snapshot`)
- No `UPDATE` on posted rows; corrections use `sale_returns`, `credit_notes`, `expense_voids` tables

Audit events table (`audit_events`):
- `actor_id`, `organization_id`, `store_id` (nullable), `entity_type`, `entity_id`, `action`, `change_before`, `change_after`, `reason`, `created_at`
- Append-only; `DELETE` revoked for non-platform roles

## 6. RLS default-deny pattern

```sql
ALTER TABLE public.<table> ENABLE ROW LEVEL SECURITY;
-- Default: no policy = no access for authenticated
-- Explicit policies grant SELECT/INSERT/UPDATE/DELETE scoped to org/membership
-- Anon role: REVOKE ALL on tenant tables
-- Service role: used only by trusted Edge Functions/RPC, never exposed to browser
```

RLS policies evaluate `auth.uid()` against `is_active_member(organization_id)`, `has_org_role(...)`, `has_store_access(...)`, or `is_platform_admin()`.

## 7. Migration order (canonical)

| Order | Migration | Content |
|---|---|---|
| 1 | `20261013000001_phase1_foundation_and_multitenancy` | auth.uid(), profiles, organizations, memberships, stores, assignments, platform_admins, RLS, helper functions, create_organization_with_store RPC |
| 2 | `20261210000001_universal_core_configuration` | ubos_modules registry, organization configuration |
| 3 | `20261210000002_business_records_and_inventory` | products, customers, suppliers, store_inventory, stock_receipts, stock_receipt_lines, inventory_units |
| 4 | `20261211000001_saas_plan_catalog` | subscription_plans, subscription_plan_versions, subscription_admin_audit |
| 5 | `20261212000001` through `20261212000005` | workspace accounts, subscriptions, invoices, payments, refunds, credit notes, webhook events, usage, promotions |
| 6 | `20261213000001_business_onboarding_profile` | organization_business_profiles |
| 7 | `20261215000001` through `20261215000003` | trials, google signup discovery |
| 8 | `20261216000001` through `20261216000002` | inventory adjustment concurrency, server sale idempotency |
| 9 | `20261220000001` through `20261220000004` | expense voids, sale returns/refunds, payment reconciliation, sale line unit linkage, weighted average costing |
| 10 | `20261221000001` through `20261221000011` | branch stock transfers, fractional inventory/transfers, shared transaction engine, industry workspaces, fractional sales/returns/payments/prescriptions, vertical shared engine wiring, grocery batches FIFO, supplier purchase orders, restaurant reservations/kds, shared sale refund ledger |
| 11 | `20261222000001` through `20261222000004` | customer ledger, supplier purchase returns, cash opening/closing, financial/inventory reporting |

New migrations continue from `20261222000005` onwards with timestamp-prefixed names.

## 8. Reuse evidence

- Historical ShopOS migrations reviewed (git history); schema pattern (composite FK, NUMERIC money, idempotency keys, RLS default-deny) confirmed.
- InvenTree (MIT) stock movement/serial-batch invariants reviewed as reference only — no Python code or schema imported.
- Medusa (MIT subset) product/inventory/cart/order/pricing reviewed as reference only — no Node.js service imported.
- No external schema copied into ShopOS; all tables defined against ShopOS's own organization/branch contract.

## 9. Decisions pending (require owner/qualified input)

| Decision | Needed before | Owner |
|---|---|---|
| GST/non-GST, CGST/SGST/IGST, inclusive/exclusive rounding, HSN/SAC | E07A / posted E06B | Owner + qualified tax input |
| Costing/valuation, oversell policy, units/precision, negative-stock rule | E05B / E08B | Product + Architect |
| Credit limits, partial/mixed tenders, overpayment, refund allocation | E08A/E08B/E09B/E11 | Owner + Backend |

---

**Contract record:** Record in `agent-system/CONTRACTS.md`. DB02 implements migrations from this contract. DB04 verifies migration compatibility with fixtures.
