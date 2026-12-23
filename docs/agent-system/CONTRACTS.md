# Contracts — Phase 0 Shared Backend (E01–E18)

**Status:** Phase 0 integration review on top of `ef3a091`. See the task board for verified checks.
**Registry descriptor:** [`src/modules/registry.ts`](../../src/modules/registry.ts)
**Canonical schema:** [`supabase/contracts/canonical-schema.md`](../../supabase/contracts/canonical-schema.md)

All 18 engines operate inside **one PostgreSQL/Supabase/RLS database** with **default-deny RLS**, composite foreign keys `(organization_id, id)` / `(organization_id, store_id)`, `numeric(14,2)` money, `numeric(14,4)` quantities, `auth.uid()`-derived actors (never client-supplied `actor_id`/`posted_by`), advisory-locked serialization, idempotency keys with `request_hash` verification, and immutable audit events.

## Engine contract matrix


## P00 · Access and testing contracts under review, 23 December 2026

- F04.01 · lead owns `src/data/testDb.ts`. `createTestDb()` creates a fresh in-memory PGlite with all migrations sorted by version and the synthetic seed. `queryAsUser(db, userId, sql, params)` returns rows inside a transaction with a local authenticated identity or anonymous role for null. No remote URL is accepted.
- S03.01 · backend proposes `has_workspace_entitlement(organization, capability)`, `can_access_workspace_application(organization, application)` and `get_workspace_access(organization, store)`. Active membership and branch required for context. Return organization, store, role, effective status, trial and paid deadlines, plan/version, capability keys and export flag. Unknown or expired grants cannot authorize operations. Preserve manager access to owned records on expiry and allow recovery navigation. Use the existing organization subscription clock plus a plan-version link. No checkout, grace period or payment confirmation policy implied.
- A04.01 / E16.01 · backend owns server-only `require_workspace_access(organization, store, capability, allowed_roles)` for trusted commands. It derives the actor and rejects missing authentication (28000) or denied scope (42501). Store may be absent only for organization operations. No browser invocation of internal audit or lock helpers, role escalation or cross-branch reads. Support UI permission, recovery, expired and unavailable states. Read checks never confirm a write. QA tests membership, term, plan version, branch and spoofed identity separately.

| Engine | Module / Migration | Authoritative Tables | Trusted RPCs | Auth / Entitlement / Notes |
|---|---|---|---|---|
| **DB01** | `supabase/contracts/canonical-schema.md` | All canonical tables | — | Composite FK, numeric money/qty, additive migrations |
| **E01** | `src/features/auth/authService.ts` | `profiles`, `platform_admins` | `is_platform_admin()` | Supabase Auth public env only; no service-role keys |
| **E02** | `20261013000001_phase1_foundation_and_multitenancy.sql` | `organizations`, `stores` | `create_organization_with_store(...)`, `is_active_member`, `has_store_access` | Atomic org + owner membership + store + assignment |
| **E03** | `20261013000001_phase1_foundation_and_multitenancy.sql` | `organization_memberships`, `store_assignments` | `has_org_role`, `has_store_access` | Double composite FK prevents cross-org store assignments |
| **E04** | `src/modules/catalogue/` | `products`, `measurement_units` | `create_product(...)` | Owner/admin writes; GST rate required when `is_taxable`; SKU/barcode unique per org |
| **E05** | `src/modules/stock/` · `000002`, `000004` | `store_inventory`, `stock_receipts`, `stock_receipt_lines`, `stock_movements`, `inventory_units`, `inventory_batches`, `inventory_adjustments`, `stock_transfers`, `stock_transfer_lines` | `post_stock_receipt`, `adjust_stock_quantity`, `post_stock_transfer`, `get_low_stock_alerts`, `get_expiring_batches` | Fractional `numeric(14,4)`, weighted-average costing, FEFO batches, serial/IMEI, negative-stock denial, immutable movements, `inventory` entitlement |
| **E06** | `src/modules/sale/` · `000005` | `sale_drafts`, `sales`, `sale_lines` | `post_sale` | Server-authoritative prices/tax/stock, FEFO batch depletion, IMEI sold lock, draft NOT confirmed transaction, `sales` entitlement |
| **E07** | `src/modules/tax/calculation.ts` · `000003`, `000005` | `organization_business_settings`, `document_sequences` | `set_business_settings`, `get_invoice_snapshot` | Exact BigInt/paise decimal math in TS; SQL `numeric` authoritative; inclusive/exclusive GST, CGST/SGST vs IGST, Indian FY monotonic numbering, 58mm/80mm thermal formatter |
| **E08** | `src/modules/sale/service.ts` · `000005` | `sale_payments`, `sale_returns`, `sale_return_lines`, `sale_refunds` | `reconcile_sale_payment`, `post_sale_return`, `record_sale_refund` | Mixed/partial tenders, credit-note numbering, restock/damaged/write_off dispositions, immutable refunds preventing double/over-refund |
| **E09** | `src/modules/crm/service.ts` · `000005` | `customers`, `customer_credit_policies`, `customer_ledger_entries` | `record_customer_payment`, `get_customer_statement` | Credit disabled by default; requires explicit org + customer policy & limit; immutable ledger |
| **E10** | `src/modules/purchasing/service.ts` · `000004` | `suppliers`, `purchase_orders`, `purchase_order_lines`, `purchase_returns`, `purchase_return_lines`, `supplier_ledger_entries` | `create_purchase_order`, `receive_purchase_order`, `post_purchase_return`, `record_supplier_payment` | Atomic PO receiving → stock receipt + WAC + supplier payable ledger |
| **E11** | `src/modules/finance/service.ts` · `000006` | `expenses`, `cash_sessions` | `record_expense`, `void_expense`, `open_cash_session`, `close_cash_session` | Voidable expenses (never silently deleted); cash variance reconciles opening + cash sales − cash refunds − active cash expenses |
| **E12** | `src/modules/scheduling/service.ts` · `000006` | `service_resources`, `appointments` | `book_appointment`, `reschedule_appointment`, `cancel_appointment` | Per-resource advisory lock rejects overlapping holds/bookings (`23P01`); timezone-aware `timestamptz` |
| **E13** | `src/modules/notifications/service.ts` · `000006` | `notification_consents`, `notification_outbox` | `enqueue_notification` | Consent/opt-out gate (`suppressed_no_consent`), `dedupe_key`; **sandbox adapter only — zero live sends** |
| **E14** | `src/modules/reports/service.ts` · `000006` | Source-reconciled RPCs | `get_finance_reconciliation`, `get_collections_report` | Branch-scoped; net sales, net tax, refunds, active expenses, COGS basis label, dues, stock valuation |
| **E15** | `src/modules/entitlements/service.ts` · `000003` | `subscription_plans`, `subscription_plan_versions`, `subscription_admin_audit`, `organization_subscriptions` | `get_organization_access_state`, `has_workspace_entitlement`, `publish_subscription_plan` | Enforces trial clock & paid `paid_through`; tenant self-activation denied; live checkout deferred to P13 |
| **E16** | `20261223000001`, `20261227000003` | `audit_events` | Internal `append_audit_event` (revoked from `authenticated`) | Strictly append-only (`BEFORE UPDATE OR DELETE` trigger rejects mutation); direct `record_audit_event` revoked from clients |
| **E17** | `src/modules/files/service.ts` · `000006` | `storage_objects` | `register_storage_object`, `soft_delete_storage_object` | Enforces `organization_id/` path prefix, MIME allowlist, 10 MB cap, soft delete + audit |
| **E18** | `src/modules/integrations/service.ts` · `000006` | `integration_adapters`, `integration_events` | `record_integration_event` | Owner/admin only, direction/dedupe key uniqueness, constant-time HMAC-SHA256 verifier; **sandbox only — no live calls** |

## Downstream compatibility rules (P02 / P06–P14)

- Always import module contracts and registry from `src/modules/registry.ts` and engine services from `src/modules/<engine>/service.ts`.
- Never add duplicate tables or parallel business engines for any industry module.
- Never pass client-authoritative totals, `actor_id`, `posted_by`, or subscription status.
- Any breaking RPC signature or schema change requires coordination and an additive migration.
- Open policy decisions remain explicit and safe by default: `tax_enabled = false`, `credit_policy_enabled = false`, `allow_negative_stock = false`, notifications/integrations `sandbox`/`disabled`.

## Z00.01 review · E06B / E08 / E11 / E14

The pending SQL migrations keep the existing RPC parameters and response fields. Require exact tender coverage, including an explicit policy-backed credit allocation for every unpaid amount. Reconciliation by an entitled branch owner/admin applies only to cash pending a trusted electronic verification path. Only confirmed payments support refunds. Replays must match the original payload and produce no duplicate ledger or audit entries. Collections exclude unconfirmed allocations. Test with synthetic fixtures, denied roles, concurrent sessions and rollback. No payment provider is activated.

## Integration ownership after ef3a091

Keep published migrations intact. Extend the existing customer ledger using signed INR amounts and the customer credit limit. Use E17 file_objects and its private bucket policies. Preserve existing stock, transfer and sale entry points through delegating adapters with the same validation, entitlement, audit and idempotency boundaries. Never give browser roles direct write access to posted records.

Primary Codex provides internal `require_workspace_access(uuid,uuid,text,text[])` (returns auth.uid or 28000/42501) and read-only `get_workspace_access(uuid,uuid)` (requires active assigned branch, includes role, status, allowed capability keys and export flag). E08B `refund_sale_return(uuid,uuid,uuid,uuid,text)` accepts organization, store, return, idempotency key and reason. Allocate a return across confirmed payments using paise and original proportions, never above the remaining confirmed allocation. The response includes amount and duplicate. Independent QA owns `src/data/financial.test.ts` for rollback, partial allocation, duplicate, over-refund and negative access cases.

### P12 · SA01–03 · platform boundary

- Only the server-managed platform_admins registry grants is_platform_admin(). No membership, profile, file, customer or stock visibility comes with that role. Catalog administration retains its own existing audit. No direct subscription activation or payment assertions.
- platform_overview(p_search text, p_offset integer) returns JSON {total,disabled,pending,matched,workspaces}. Counts are global except matched. Literal case-insensitive name/slug search (100 characters maximum), nonnegative offset, 25 results ordered by name and UUID. Rows have id, name, slug, disabled, disabled_features, status (effective), plan_id, plan_version, trial_ends_at, paid_through, features (plan-permitted command controls for inventory, sales, reports and integrations including locally disabled ones). Pending means pending_review.
- platform_action(p_organization_id uuid, p_action text, p_reason text, p_feature text default null) returns JSON {stores,members,status} with active counts. Actions diagnose, disable, enable, disable_feature, enable_feature. Feature required only for feature actions. Trimmed reason 5–300 characters. Denial 42501, invalid input 22023. Serialized desired-state operations, one immutable platform_action_audit event per successful call including diagnostics and repeats. Controls only narrow access. Re-enabling grants no additional plan rights and never changes subscription dates.
- Inventory disablement also prevents legacy unit registration, reservation and release, and on-hand stock mutations inside tracked sales and returns. Re-enable inventory before posting those operations.
