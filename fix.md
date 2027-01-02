# ShopOS Execution & Fix Runbook (`fix.md`)

> **Self-contained guide for OpenCode.** Start from the first unchecked `[ ]` item below. Do **one** item per cycle, follow the exact solution steps, verify with real tests after your final edit, emit a `SPOT` log, commit on `main`, and only then mark `[x]`.

## Mandatory OpenCode Execution Rules (Anti-Drift)
1. **Never trust prior `[x]` or memory**: read the exact live lines + `git status --short` + `git diff` before editing. If a `[x]` item fails in code/tests, reopen it `[ ]`.
2. **One complete vertical slice at a time**: UI -> service -> SQL/RPC -> positive + negative/cross-tenant/role/retry tests -> `typecheck` -> `lint` -> targeted tests -> commit.
3. **Never silently swallow errors**: always inspect `{ data, error }` from `supabase.rpc(...)` and query builders; never bypass RLS/auth or weaken test assertions/types.
4. **Zero scratch debris**: delete temporary `debug_*.test.*` files before committing; stage explicit file paths (`git add <paths>`), never `git add -A`.
5. **Spot Trace after every slice**:
   `SPOT | <Item> | Files: <path:lines> | Change: <summary> | Checks: <commands + exit codes + pass/fail>`
6. **Circuit breaker**: after 2 failed repair attempts on the same item, stop, run `git diff --stat`, record the blocker in `docs/implementation/PROGRESS.md`, and move to the next independent `[ ]` item (or ask owner if an external/policy gate blocks).

---

## Verified Completed Baseline (`main` @ `82fe7d5`)

- [x] **P0 · Merchant build** `src/app/routes/onboarding.tsx` JSX fixed (`86d6e29`); `workspace.integration.test.tsx` (6/6), `platform.test.tsx`, `accessibility.test.tsx` pass.
- [x] **P0 · Type checking** `asServiceRole` `.rows` fixed (`c0b650b`); `npm run typecheck` and `npm --prefix admin run typecheck` exit 0.
- [x] **P0 · Database setup** `supabase/migrations/20270110000006_s04c_catalogue_identity.sql` uses `CREATE UNIQUE INDEX product_barcode_aliases_org_code_unique` (`ebe1a14`); `src/data/e04c-catalogue-identity.test.ts` passes.
- [x] **P0 · Migration replay** `src/data/testDb.ts` replays bootstrap + all migrations (incl. `20270112000001-03_admin_*.sql`) + `seed.sql` cleanly across all 27 `src/data/*.test.ts` files.
- [x] **P0 · QR permissions** `supabase/migrations/20270110000001_restaurant_qr_least_privilege.sql` (`2452895`) revokes broad anon table grants/policies while keeping token-bound RPCs; `database.test.ts` (96/96) and `qr-customer-ordering.test.ts` (30/30) pass.
- [x] **P1 · QR menu** `src/app/routes/menu/index.tsx` (`075538b`) wires category filters + All Categories, shared `Dialog`, required customization blocking, and quantity total updates; `menu.test.tsx` (2/2) passes.
- [x] **QA · Onboarding** `src/app/workspace.integration.test.tsx` (`86d6e29`) exercises explicit consent acceptance + refusal case (no checkout created on refusal), 6/6 pass.

---

## Remaining Fixes & Exact Solutions (Execute in Order)

### Cleanup & Baseline

- [ ] **P0 · Baseline** Reconcile working tree with `main` (`82fe7d5`) before new feature edits.
  - **Problem**: Untracked scratch files `src/data/debug_createtestdb.test.ts` (times out at 20s and causes `npm test` to exit 1) and `src/data/debug_migration.test.ts` sit in the workspace alongside unstaged edits in `src/industries/grocery/pos.components.tsx` (which adds `hasCart` but misses `hasCart` in `useEffect` deps at line 329).
  - **Solution**:
    1. Delete `src/data/debug_createtestdb.test.ts` and `src/data/debug_migration.test.ts` (their coverage is already in `src/data/database.test.ts` and `src/data/e04c-catalogue-identity.test.ts`).
    2. Inspect `git status --short` and `git diff` to preserve valid concurrent work (`docs/engineering/REPOSITORY-AUDIT.md`, `docs/production-hardening/MASTER-EXECUTION.md`, etc. — keep untracked unless explicitly asked to commit/remove).
    3. Fix the `hasCart` lint warning in `src/industries/grocery/pos.components.tsx:329` under the **P0 · Grocery checkout** item below.
  - **Verify**: `git status --short` has no `debug_*` files; `npm run lint` reports 0 errors.

---

### P0 · Tenant Isolation, Consent, Pricing, Checkout, Activation & Renewals

- [ ] **P0 · Tenant isolation** Enforce caller membership and authorized roles in `get_merchant_consent_state` (already enforced in `resolve_product_by_barcode`).
  - **Problem**: In `supabase/migrations/20270110000004_s08_merchant_consent_disclosures.sql:216-243`, `get_merchant_consent_state(p_organization_id uuid)` is `SECURITY DEFINER` and granted to `authenticated`, with **no** `public.is_active_member(p_organization_id)` / `is_platform_admin()` / `service_role` check — any authenticated user can query another tenant's consent state.
  - **Solution**:
    1. Add the next additive migration (do **not** edit `20270110000004`; pick a timestamp > `20270112000003`, e.g. `20270113000001_s08_consent_state_tenant_guard.sql`).
    2. `CREATE OR REPLACE FUNCTION public.get_merchant_consent_state(p_organization_id uuid) ...` with an explicit guard at top: allow when `current_setting('role', true) = 'service_role'` OR `public.is_platform_admin()` OR `public.is_active_member(p_organization_id)`; otherwise `RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501'` (or return empty set — choose `42501` consistently with `resolve_product_by_barcode` / `require_workspace_access`, and check `src/data/s08-merchant-consent.test.ts` + `s09-subscription-activation.test.ts`). Also grant `EXECUTE` to `service_role` if needed by `activate_subscription_on_capture`.
    3. Update `src/data/s08-merchant-consent.test.ts` with negative cases: outsider org owner (`TENANT_B_OWNER`) requesting `APEX_ORG`, deactivated user (`APEX_DEACTIVATED`), and valid active member (`APEX_OWNER`).
  - **Verify**: `npm test -- src/data/s08-merchant-consent.test.ts src/data/e04c-catalogue-identity.test.ts --maxWorkers=1`

- [ ] **P0 · Plan pricing** Replace hardcoded checkout versions and prices in `src/app/routes/onboarding.tsx` with published plan data and exact paise GST math.
  - **Problem**: `src/app/routes/onboarding.tsx:16-21` hardcodes `PLANS` (`price: 1499`, `2599`, `4999`) and `p_plan_version: 1` (line 89), and calculates `Math.round((plan.price * GST_RATE) / 100)` in rupees instead of paise (`Math.round` vs integer paise `BigInt`/integer arithmetic matching `calculate_line_tax` / `create_subscription_checkout_order`).
  - **Solution**:
    1. Read published plans & active versions from Supabase (`subscription_plans` joined with `subscription_plan_versions` where `is_active = true` / `plan_id IN ('essential', 'advance', 'enterprise_annual')`, or add a thin typed service helper in `src/modules/entitlements/service.ts` / `src/modules/payments/`).
    2. Store/compute amounts in integer **paise** (`basePaise = Math.round(annualBaseAmount * 100)`, `gstPaise = Math.round(basePaise * 18 / 100)` matching server `create_subscription_checkout_order`), and format distinct Base Price, GST (18%), and Total in INR (`₹`).
    3. Pass the loaded `plan.version` (not hardcoded `1`) to consent and checkout.
  - **Verify**: `npm test -- src/app/workspace.integration.test.tsx src/data/subscription-plans.test.ts --maxWorkers=1`

- [ ] **P0 · Consent** Load current disclosures for the selected plan version, persist acceptance through `record_merchant_consent`, and verify before checkout.
  - **Problem**: `src/app/routes/onboarding.tsx:79-93` only checks local React state `consentGiven` and never queries `merchant_disclosure_versions` or calls `supabase.rpc('record_merchant_consent', ...)`.
  - **Solution**:
    1. On onboarding step 3 (and whenever `selectedPlan` changes), query `merchant_disclosure_versions` (`is_current = true` for `plan_id`, `plan_version`) to show the actual terms/privacy/refund/renewal URLs/summary and disclosure version/hash; reset `consentGiven = false` whenever the selected plan or disclosure version changes.
    2. After `provisionWorkspace(input)` succeeds, if a current disclosure exists for the selected plan/version, call `supabase.rpc('record_merchant_consent', { p_organization_id: id, p_disclosure_id: disclosure.disclosure_id, p_acceptance_hash: disclosure.disclosure_hash })` and check `{ error }` before calling checkout.
    3. In SQL (additive migration on `create_subscription_checkout_order`), verify a current `merchant_agreements` row exists for `(p_organization_id, p_plan_id, p_plan_version)` when disclosures are published for that plan version, rejecting checkout with `42501` if missing or stale.
    4. Keep `src/app/workspace.integration.test.tsx` passing (note: `rpc.mockImplementation` allowlist in `workspace.integration.test.tsx` and `from` mock will need to support `subscription_plans` / `merchant_disclosure_versions` / `record_merchant_consent`).
  - **Verify**: `npm test -- src/app/workspace.integration.test.tsx src/data/s08-merchant-consent.test.ts --maxWorkers=1`

- [ ] **P0 · Checkout** Handle both RPC errors and rejected results in onboarding, preserve provisioned workspace/pending order across retries, and distinguish trial from paid activation.
  - **Problem**: `src/app/routes/onboarding.tsx:83-98` ignores the `{ data, error }` return of `supabase.rpc('create_subscription_checkout_order', ...)`, creates a fresh `crypto.randomUUID()` idempotency key on retry, and re-runs `provisionWorkspace` if checkout fails after provisioning succeeds.
  - **Solution**:
    1. Hold `provisionedOrgId` + a stable `checkoutIdempotencyKey` (scoped per org + plan + version) in component state so if `provisionWorkspace` succeeds and consent/checkout fails, retrying step 3 reuses `provisionedOrgId` and `checkoutIdempotencyKey` without re-creating the org or duplicating pending orders.
    2. Check both `checkoutError` AND rejected/unexpected `checkoutData` (e.g. `!checkoutData?.order_id`) — show an actionable error banner with retry instead of navigating to `/dashboard`.
    3. Display trial status (`trialing`, `trial_ends_at`) clearly as trial access (not paid active subscription) until verified payment capture activates it.
  - **Verify**: Add retry/failure test cases in `src/app/workspace.integration.test.tsx` and run `npm test -- src/app/workspace.integration.test.tsx --maxWorkers=1`.

- [ ] **P0 · Activation** Match verified payment, organization, order, plan version, and current agreement for THAT purchased plan version before activating.
  - **Problem**: In `supabase/migrations/20270110000005_s09_subscription_activation.sql:124-131`, `activate_subscription_on_capture` queries `get_merchant_consent_state(p_organization_id) LIMIT 1` **without** filtering `plan_id = v_order.plan_id AND plan_version = v_order.plan_version`, and does not verify `v_event.amount_paise = v_order.total_paise` or `v_event.provider_order_id = v_order.provider_order_id` against stale/mismatched consent.
  - **Solution**:
    1. Add an additive migration replacing `activate_subscription_on_capture(uuid, text, text)` to enforce:
       - `v_event.amount_paise = v_order.total_paise` and `v_order.organization_id = p_organization_id`.
       - A current consent row in `merchant_agreements` joined to `merchant_disclosure_versions` where `d.plan_id = v_order.plan_id AND d.plan_version = v_order.plan_version AND d.is_current = true`.
       - If consent is missing, superseded (`is_current = false`), or for a different plan/version, raise `42501`.
    2. Add tests in `src/data/s09-subscription-activation.test.ts` for: missing consent, superseded/stale disclosure after new disclosure published, consent for wrong plan/version, amount mismatch, and cross-tenant event replay.
  - **Verify**: `npm test -- src/data/s09-subscription-activation.test.ts --maxWorkers=1`

- [ ] **P0 · Renewals** Distinguish a new paid renewal event from replay of a prior event and handle early and expired renewals.
  - **Problem**: `activate_subscription_on_capture` (`20270110000005_s09_subscription_activation.sql:134-152`) skips activation (`activated: false`) whenever `organization_subscriptions` is already `active` with `plan_id = v_order.plan_id`, `plan_version = v_order.plan_version`, and `paid_through > now()` — so a valid early renewal payment never extends `paid_through`! Conversely, it doesn't record which `(provider_payment_id, event_id)` was already applied to `organization_subscriptions`.
  - **Solution**:
    1. Track applied activation/renewal events (e.g., additive table `subscription_activation_events` keyed by `(organization_id, event_id)` / `provider_payment_id` with unique constraint, or `last_activation_event_id` + ledger).
    2. If `(p_organization_id, p_event_id)` was already applied -> idempotent replay (`activated: false`, no date extension).
    3. If it is a **new** captured payment event:
       - Early renewal (`existing.status = 'active'` and `existing.paid_through > now()`): extend `v_paid_through := existing.paid_through + interval '1 year'`.
       - Expired/trial/new (`existing.paid_through <= now()` or no row): set `v_paid_through := now() + interval '1 year'`.
    4. Test in `src/data/s09-subscription-activation.test.ts`: replay of same `event_id` does not double-extend; new paid renewal before expiry extends `paid_through` by +1 year from prior `paid_through`; expired renewal sets +1 year from `now()`.
  - **Verify**: `npm test -- src/data/s09-subscription-activation.test.ts --maxWorkers=1`

---

### P0 · Grocery POS, Cash, Idempotency, Returns & Refunds

- [ ] **P0 · Grocery stock** Align `src/industries/grocery/pos.service.ts` with the actual `store_inventory` schema (remove `reserved_quantity`).
  - **Problem**: `getProductStock` (`src/industries/grocery/pos.service.ts:91-110`) selects `'quantity_on_hand, reserved_quantity'` from `store_inventory`, which fails against PostgreSQL because `store_inventory` has `quantity_on_hand` (and no `reserved_quantity` column — reservations live on `inventory_units`).
  - **Solution**:
    1. Query `store_inventory` for `quantity_on_hand` only (and check active `inventory_units` with `status = 'reserved'` if unit-level reservation applies, or compute `onHand = Number(data?.quantity_on_hand ?? 0)` and `available = onHand`).
    2. Also verify product `is_active` / branch scope and add unit/integration tests in `src/data/grocery.test.ts` (or `src/industries/grocery/pos.service.test.ts`) for available, unavailable, and out-of-stock items by branch.
  - **Verify**: `npm test -- src/data/grocery.test.ts --maxWorkers=1`

- [ ] **P0 · Grocery checkout** Complete and clean up opening Payment by button or `F8` from a valid nonempty cart before entering tenders.
  - **Problem**: Unstaged edits in `src/industries/grocery/pos.components.tsx` (`hasCart` vs `canCompleteSale`) allow opening Payment with a nonempty cart, but omit `hasCart` from the `keydown` `useEffect` dependency array at line 329 (causing an `oxlint` `react-hooks(exhaustive-deps)` warning), and lack a component test.
  - **Solution**:
    1. Add `hasCart` to the `useEffect` dependency array at `src/industries/grocery/pos.components.tsx:329`.
    2. Keep `canCompleteSale` gating only the **Complete Sale** action on the Payment screen (`tenderTotal >= cartTotals.grandTotal - 0.01 && hasCart`).
    3. Add a React Testing Library test (`src/industries/grocery/pos.components.test.tsx`) verifying both button click and `F8` transition to Payment with 0 tenders, while Complete Sale stays disabled until tenders cover `grandTotal`.
  - **Verify**: `npm run lint` (0 warnings in `pos.components.tsx`) and `npm test -- src/industries/grocery/pos.components.test.tsx --maxWorkers=1`.

- [ ] **P0 · Cash handling** Apply clicked quick-cash amounts directly and separate cash received/change due from allocated tenders.
  - **Problem**: In `src/industries/grocery/pos.components.tsx:555-561`, clicking a quick-cash button runs `setPaymentAmount(String(amt)); handleAddTender()`, where `handleAddTender` closes over stale `paymentAmount` (`'0'`) and does nothing. Also, if cash tendered exceeds `grandTotal` (overpayment with change due), `post_sale` validates total allocated tenders against sale total — sending full tendered cash instead of allocated amount (`min(cashTendered, remainingDue)`) or handling change properly causes tender-mismatch errors or wrong split-tender records.
  - **Solution**:
    1. Refactor `handleAddTender(overrideAmount?: number)` to apply `overrideAmount ?? Number(paymentAmount)` directly when a quick-cash button is clicked.
    2. Track cash received (`cashReceived`) vs allocated tender amount (`Math.min(cashAmount, Math.max(0, cartTotals.grandTotal - nonCashAllocated))` or net allocation after change due) so `changeDue = Math.max(0, tenderTotal - cartTotals.grandTotal)` is displayed clearly while `post_sale` receives exact allocated tenders matching `grandTotal` (and record/display cash received + change due on the receipt).
    3. Test exact cash, overpayment with change due, insufficient payment rejection, and split tenders (e.g. UPI + Cash overpayment) against `post_sale` in PGlite.
  - **Verify**: `npm test -- src/industries/grocery/pos.components.test.tsx src/data/grocery.test.ts --maxWorkers=1`

- [ ] **P0 · Duplicate sales** Keep one stable idempotency key per logical sale and separate sale posting from receipt retrieval.
  - **Problem**: `postGrocerySale` (`src/industries/grocery/pos.service.ts:130-133`) generates a new `crypto.randomUUID()` on every call, so double-clicking or retrying after a lost network response creates duplicate sales and stock deductions.
  - **Solution**:
    1. Accept an explicit `idempotencyKey` in `postGrocerySale` (created once in `GroceryPos` when a cart/sale attempt starts, reset only on `handleNewSale` / `clearCart` or when cart lines/tenders intentionally change).
    2. Separate `postGrocerySale` (returns `{ saleId, invoiceNumber, duplicate }`) from `getGroceryInvoiceSnapshot` so receipt reload/retry calls `getGroceryInvoiceSnapshot` without re-posting the sale.
    3. Disable/guard double submit while in flight and preserve the same `idempotencyKey` on network error retry; test double submission, lost response retry (same key + payload -> `duplicate` without double stock/payment/invoice), and receipt retrieval retry.
  - **Verify**: `npm test -- src/data/grocery.test.ts src/industries/grocery/pos.components.test.tsx --maxWorkers=1`

- [ ] **P0 · Grocery returns** Map sale, payment, and purchase-order line fields from actual SQL query results in `src/industries/grocery/returns.components.tsx`.
  - **Problem**: `returns.components.tsx:98-156` reads non-existent columns from `getSaleForReturn` / `getPurchaseOrderForReturn`:
    - `sale_lines`: reads `line.sku_snapshot` and `line.unit_snapshot` (schema in `20261210000002:205` has `product_name_snapshot`, `variant_snapshot`, `quantity`, `unit_price`, `tax_rate`, **not** `sku_snapshot`/`unit_snapshot`).
    - `sales`: reads `data.customer_name` and `data.total_amount` (schema has `customer_name_snapshot` and `total`).
    - `sale_payments`: reads `p.method` (schema has `payment_method`).
    - `purchase_order_lines`: reads `line.quantity_received`, `line.product_name_snapshot`, `line.sku_snapshot`, `line.unit_snapshot`, `line.tax_rate` (schema in `20261227000004:378` only has `id`, `product_id`, `quantity`, `unit_cost`, `line_total` — join `products(name, sku, unit, gst_rate)` and subtract prior returns!).
  - **Solution**:
    1. Update `getSaleForReturn` and `getPurchaseOrderForReturn` in `src/industries/grocery/returns.service.ts` to join `products(name, sku, unit, gst_rate)` and fetch prior `sale_returns` / `sale_return_lines` (and `purchase_returns`) so `maxReturnable` equals `quantitySold - alreadyReturned`.
    2. Fix `returns.components.tsx` field mappings to use `customer_name_snapshot`, `Number(data.total)`, `p.payment_method`, and joined product metadata / `quantity`.
    3. Add tests verifying customer name, total, payment method, and remaining returnable quantity after partial prior returns.
  - **Verify**: `npm test -- src/data/grocery.test.ts --maxWorkers=1`

- [ ] **P0 · Refunds** Link refunds to eligible returns and payments, calculate remaining refundable amounts server-side, and reconcile ledger.
  - **Problem**: `returns.components.tsx` / `returns.service.ts` need end-to-end linkage between `sale_returns` (`saleReturnId`) and `record_sale_refund`, plus UI display/validation of remaining refundable balance per payment (`payment.amount - priorRefunds`).
  - **Solution**:
    1. In `getSaleForReturn` (`returns.service.ts`), also query `sale_returns` and `sale_refunds` for `saleId` (scoped by `organization_id` + `store_id`) to expose eligible returns and per-payment remaining refundable amount.
    2. In `returns.components.tsx`, pass `saleReturnId` when issuing a refund linked to a return, enforce positive amount `<= remainingRefundable`, and reuse one stable idempotency key per refund attempt in `recordGrocerySaleRefund`.
    3. Test partial refund, repeated refund up to exact limit, excessive refund rejection (`record_sale_refund` server rejection), and `get_finance_reconciliation` ledger accuracy.
  - **Verify**: `npm test -- src/data/financial.test.ts src/data/grocery.test.ts --maxWorkers=1`

---

### P0 · QR Customer Ordering End-to-End

- [ ] **P0 · QR checkout** Share one typed order adapter between `src/app/routes/menu/index.tsx` and `src/industries/restaurant/` (`service.supabase.ts`), submit an item array, decode the single JSON result, and keep cart on rejection/error.
  - **Problem**: `src/app/routes/menu/index.tsx:244-279` passes `p_items: JSON.stringify(...)` (a string instead of a `jsonb` array!) and reads `const row = (data ?? [])[0]` even though `place_customer_order` (`20270104000001:204`) returns a single `jsonb` object (`{ ok: true, ... }`), causing `row` to always be `undefined`!
  - **Solution**:
    1. Create one typed `placeCustomerOrder(...)` adapter in `src/industries/restaurant/service.supabase.ts` (used by `src/app/routes/menu/index.tsx`).
    2. Pass `p_items` as a structured JS array (`[{ product_id, quantity, modifier_selections, special_instructions }]`), not `JSON.stringify`.
    3. Decode the returned single JSON object (`data` or normalized `Array.isArray(data) ? data[0] : data`), and only clear `cartStore` when `result.ok === true`. Keep cart untouched on RPC error, rejection, or network uncertainty.
  - **Verify**: `npm test -- src/app/routes/menu/menu.test.tsx src/industries/restaurant/service.supabase.test.ts --maxWorkers=1`

- [ ] **P0 · QR sale posting** Align `place_customer_order` (`20270104000001_restaurant_customer_order_rpcs.sql`) with the real `post_sale` signature and JSON result, preserving guest-session and branch checks.
  - **Problem**: In `20270104000001_restaurant_customer_order_rpcs.sql:138-157`:
    - `place_customer_order` calls `public.post_sale(...)` with 13 positional arguments and assigns the result `INTO v_sale_id` (uuid), whereas the real `post_sale` overload (`20261227000005:772`) takes `(p_organization_id, p_store_id, p_customer_id, p_idempotency_key, p_request_hash, p_lines, p_tenders, p_inter_state, p_draft_id)` and returns `jsonb` (`(v_sale_res->>'sale_id')::uuid`).
    - It generates a random `p_request_hash` (`random()::text || clock_timestamp()::text`) on every call, breaking idempotent replay!
    - Also note `post_sale` checks `require_workspace_access` / `auth.uid()` — an `anon` guest calling `place_customer_order` (`SECURITY DEFINER`) must NOT bypass `post_sale` improperly or leave `auth.uid()` NULL for `sales.posted_by` (`NOT NULL REFERENCES auth.users(id)`). Check how `sales.posted_by` and `post_sale_core` handle actor attribution or record the guest order as pending/unpaid until staff confirmation/verified tender, OR attribute via validated restaurant service/session boundary per E06/E08 rules!
  - **Solution**:
    1. Inspect `20261227000005_sales_payments_returns_and_crm.sql:772-860` (`post_sale` & `post_sale_core`) and `20270104000001_restaurant_customer_order_rpcs.sql`.
    2. Add an additive migration replacing `place_customer_order`:
       - Compute a deterministic `sha256` `v_request_hash` from `(v_session.id, v_guest.id, p_customer_name, p_customer_phone, p_payment_method, p_items)` so exact retries replay idempotently and mismatched payload with same `p_idempotency_key` fails.
       - Call the actual `post_sale` / `post_sale_core` contract (or record guest order with valid staff/KOT boundary without faking paid confirmation) and extract `v_sale_id := (v_sale_res->>'sale_id')::uuid`.
       - Verify valid guest order writes once, retries return the existing order without duplicate stock/sale writes, and invalid/expired/closed guest sessions write nothing.
  - **Verify**: Add full `place_customer_order` integration tests in `src/data/qr-customer-ordering.test.ts` and run `npm test -- src/data/qr-customer-ordering.test.ts --maxWorkers=1`.

- [ ] **P0 · QR totals** Validate modifier groups/options, min/max selection limits, and option prices on the server; unify rupees/paise between SQL, cart, confirmation, and invoice.
  - **Problem**: `get_public_menu` exposes `price_paise` (`default_selling_price * 100` or decimal?) while `place_customer_order` (`20270104000001:103-134`) reads `p.default_selling_price`, ignores `modifier_selections` prices completely, never checks `modifier_groups.required` / `min_selection` / `max_selection` / option ownership, and returns `total` in numeric rupees while `menu/index.tsx` calls `formatPrice(orderResult.total)` dividing by `100`!
  - **Solution**:
    1. Audit `20270106000001_restaurant_public_menu_rpc.sql`, `20270107000001_restaurant_public_menu_modifiers.sql`, and `20270110000001_restaurant_qr_least_privilege.sql` to lock down the exact unit (`price_paise` integer = `round(default_selling_price * 100)` vs rupees `numeric(14,2)`).
    2. In the additive `place_customer_order` migration: validate every product's modifier groups (`required`, `min_selection`, `max_selection`), verify every selected option belongs to that group/product and is available, add server-side `option.price_delta` to `v_unit_price`, compute tax/total in server arithmetic, and return explicit `total_paise` (and/or `total` rupees clearly named) so UI confirmation, cart, and invoice match to the exact paisa.
    3. Fix `menu/index.tsx` confirmation display to use the matching unit formatter (`formatPaise` vs `formatRupees`).
  - **Verify**: `npm test -- src/data/qr-customer-ordering.test.ts src/app/routes/menu/menu.test.tsx --maxWorkers=1`

- [ ] **P0 · QR cart** Scope saved drafts to `(organization/store/table/session)`, preserve distinct modifier lines on quantity edits, and keep a stable retry key until order outcome is known.
  - **Problem**: `src/app/routes/menu/cart.ts:14-70` uses global `STORAGE_KEY = 'shopos.qr.cart'` (items bleed across restaurants/tables/sessions) and `setQuantity(productId, quantity)` matches only `productId`, corrupting carts when the same dish is added twice with different modifiers. Also `menu/index.tsx` uses a fresh `crypto.randomUUID()` on every submit click.
  - **Solution**:
    1. Scope `cartStore` storage key to `shopos.qr.cart:${qrToken}:${sessionCode}` (clearing stale keys or isolating by session).
    2. Give each line a stable `lineKey` (hash/canonical key of `productId + sorted modifierSelections + specialInstructions`) and update `setQuantity(lineKey, quantity)`.
    3. Store a durable `pendingOrderKey` per cart draft in session/local storage; reuse it across retries until the server confirms success (`ok: true`) or returns a definitive rejection requiring a new order, then rotate/clear.
  - **Verify**: Add unit/UI tests in `src/app/routes/menu/menu.test.tsx` covering table/session isolation, two modifier variants of the same dish, and retry idempotency key reuse.

---

### P1 · Account Recovery & Industry Workflows

- [ ] **P1 · Account recovery** Connect Supabase recovery redirect to `ResetPasswordRoute` (`src/app/routes/reset-password.tsx`).
  - **Problem**: `authService.resetPassword` (`src/features/auth/authService.ts:74`) defaults `redirectTo` to `${window.location.origin}/` instead of `/reset-password`; worse, `App.tsx:121-128` only renders `<ResetPasswordRoute>` when `!session`, whereas Supabase recovery links establish an active recovery session (`PASSWORD_RECOVERY` auth event), causing `App.tsx` to skip `/reset-password` and dump the user into onboarding/dashboard before setting a new password. Also `reset-password.tsx:74` uses `href="javascript:void(0)"`.
  - **Solution**:
    1. Set `authService.resetPassword` default `redirectTo` to `${window.location.origin}/reset-password`.
    2. In `src/app/App.tsx`, track `isRecovery` from `onAuthStateChange` (`event === 'PASSWORD_RECOVERY'`) or `pathname === '/reset-password'`, and render `<ResetPasswordRoute locale={locale} />` **before** workspace/dashboard routing when `isRecovery || pathname === '/reset-password'` (while validating an active recovery session is present before calling `updatePassword`, showing a clear expired/invalid link state if no session).
    3. Replace `href="javascript:void(0)"` in `reset-password.tsx:74` with a `<Button variant="ghost" onClick={...}>` and navigate cleanly to `/login` after password update / sign-out.
    4. Test valid recovery flow, expired/no-session error state, reused link rejection, and login after update in `src/app/App.routes.test.tsx`.
  - **Verify**: `npm test -- src/app/App.routes.test.tsx --maxWorkers=1`

- [ ] **P1 · Restaurant staff** Connect restaurant menu selection to authorized order creation and stock receipt posting to the shared E05A workflow; remove `execute_sql` from `src/lib/dbClient.ts`.
  - **Problem**: `src/lib/dbClient.ts:32-40` calls non-existent `supabase.rpc('execute_sql', ...)`; `src/industries/restaurant/route.tsx:92-95` shows a hardcoded "not available" notice on add-to-order and does not wire `receiveRestaurantStock` (`service.supabase.ts`) to the stock receipt view.
  - **Solution**:
    1. Wire the "Receive Stock" tab in `src/industries/restaurant/route.tsx` to `receiveRestaurantStockSupabase` (`src/industries/restaurant/service.supabase.ts`) using existing product list, supplier, invoice, quantity/unit cost, and batch/expiry fields.
    2. Wire staff table/order creation in `src/industries/restaurant/route.tsx` + `service.supabase.ts` to authorized RPCs/tables (check `20261229000004_restaurant_menu_schema.sql` and `20270103000001_restaurant_customer_orders.sql` / `post_sale`), removing any dependency on `src/lib/dbClient.ts` `execute_sql` (replace/deprecate `execute_sql` fallback with explicit error or typed RPC map).
    3. Verify branch-scoped persistence across reloads and cross-tenant/staff denial in tests.
  - **Verify**: `npm test -- src/industries/restaurant/service.supabase.test.ts src/data/restaurant.test.ts --maxWorkers=1`

- [ ] **P1 · Clinic doctors** Populate the doctor resource selector from branch `service_resources` instead of existing `doctors`.
  - **Problem**: `src/industries/clinic/route.tsx:641-645` passes `doctors` to the "Doctor resource" `<SelectField>` in the Add Doctor dialog, so when a branch has 0 doctors yet, the dropdown says `No resources` and the first doctor can never be created!
  - **Solution**:
    1. Add `listClinicDoctorResourcesSupabase(organizationId, storeId)` in `src/industries/clinic/service.supabase.ts` querying `service_resources` (`organization_id`, `store_id`, `is_active = true`, `resource_type = 'doctor'` / excluding already-assigned `doctors.resource_id`, plus an option/action to create a branch `service_resource` if none exists).
    2. Reject duplicate `resource_id` or out-of-branch assignments on the server/service.
    3. Also check and resolve the Clinic role CHECK discrepancy (`organization_memberships.role` vs `doctor`/`receptionist` policies in `20261229000005`/`06`) via an additive migration if clinic doctors/receptionists need those roles.
  - **Verify**: `npm test -- src/data/clinic.test.ts --maxWorkers=1`

- [ ] **P1 · Clinic visits** Resolve patient and doctor names in visit listings using scoped relationships; handle unassigned doctors and missing records safely.
  - **Problem**: `listClinicVisitsSupabase` (`src/industries/clinic/service.supabase.ts:218-229`) runs `.from('clinic_visits').select('*')` without joining `clinic_patients(name)` or `clinic_doctors(name)`, so `clinic/route.tsx:388-389` displays `'—'` for every patient and doctor name on the Visits tab!
  - **Solution**:
    1. Update `listClinicVisitsSupabase` to `.select('*, clinic_patients(name), clinic_doctors(name)')` (matching `listClinicQueueSupabase`) and map `patientName: row.clinic_patients?.name ?? 'Unknown patient'`, `doctorName: row.clinic_doctors?.name ?? null`.
    2. Render `doctorName ?? 'Unassigned'` safely in `clinic/route.tsx` when `doctor_id` is null or missing.
  - **Verify**: Add visit mapping/unassigned-doctor tests and run `npm test -- src/data/clinic.test.ts --maxWorkers=1`.

- [ ] **P1 · Clinic scheduling** Persist departments and doctor schedules through authorized Supabase services instead of local React state.
  - **Problem**: `src/industries/clinic/route.tsx:58-63` stores `departments` and `schedules` in local `useState([])`; `handleAddDepartment` and `handleAddSchedule` never write to Postgres and vanish on reload.
  - **Solution**:
    1. Add an additive migration for `clinic_departments` and `clinic_doctor_schedules` (composite FK to `(organization_id, store_id)` and `clinic_doctors`, exclusion/overlap check per `(doctor_id, day_of_week)` time range, RLS default-deny + branch/role enforcement).
    2. Add `list/create` functions in `src/industries/clinic/service.supabase.ts` and wire `clinic/route.tsx` to load and persist them with reload, branch isolation, and overlap rejection tests.
  - **Verify**: `npm test -- src/data/clinic.test.ts --maxWorkers=1`

- [ ] **P1 · Salon** Replace hardcoded sample services, staff, and bookings in `src/industries/salon/components.tsx` with real workspace data wired to `src/modules/salon/service.ts`.
  - **Problem**: `src/industries/salon/route.tsx` renders `<SalonApp />` (`components.tsx`), which uses static fixture arrays instead of `listSalonServices`, `listStaffMembers`, `listAppointments`, `bookSalonAppointment`, `rescheduleSalonAppointment`, and `cancelSalonAppointment` in `src/modules/salon/service.ts`.
  - **Solution**:
    1. Create `src/industries/salon/service.supabase.ts` wrapping the typed Supabase queries/RPCs (`book_appointment`, `reschedule_appointment`, `cancel_appointment` — no `execute_sql`).
    2. Pass workspace `{ organizationId, storeId }` and real callbacks/state into `SalonApp` (`components.tsx` / `route.tsx`), removing sample fixture arrays.
    3. Test persistence across reload and `SLOT_CONFLICT` (23P01) handling.
  - **Verify**: `npm test -- src/data/salon.test.ts --maxWorkers=1`

- [ ] **P1 · Salon packages** Implement authorized package deductions, redemption ledger entries, refund validation, and auditable reversals.
  - **Problem**: `src/modules/salon/service.ts:347-360` has `TODO` stubs in `redeemPackage` and `processPackageRefund`, and queries a non-existent `public.packages` table.
  - **Solution**:
    1. Add an additive migration creating `salon_packages`, `customer_packages`, and `salon_package_ledger` (append-only redemption/refund/reversal ledger with `idempotency_key`, RLS default-deny, composite FKs to `organizations`, `stores`, `customers`), plus trusted RPCs `redeem_salon_package` and `refund_salon_package` with `FOR UPDATE` locking and balance >= 0 constraints.
    2. Wire `src/modules/salon/service.ts` to those RPCs, preventing duplicate deductions/refunds and reconciling ledger entries.
  - **Verify**: Add PGlite tests in `src/data/salon.test.ts` and run `npm test -- src/data/salon.test.ts --maxWorkers=1`.

- [ ] **P1 · Mobile** Connect the existing repair (`src/industries/mobile/repairs.ts`) and invoice (`get_mobile_invoice`) services to `src/industries/mobile/route.tsx` with serial/IMEI tracking.
  - **Problem**: `src/industries/mobile/route.tsx` only wires `getMobileWorkspace` and `postMobileCommand` (catalogue & serial stock); `repairs.ts` and `get_mobile_invoice` are neither exported in `src/industries/mobile/index.ts` nor wired into tabs/views in `route.tsx`.
  - **Solution**:
    1. Export `getMobileRepairs`, `postMobileRepair`, and invoice helpers from `src/industries/mobile/index.ts`.
    2. Add Repairs (create job, estimate, customer approve, assign technician, deduct whole spare part, ready/deliver/cancel) and Billing/Invoice (device sale with IMEI/serial selection + `get_mobile_invoice` lookup) tabs in `src/industries/mobile/route.tsx` / `components.tsx`.
    3. Verify IMEI/serial tracking, repair-return lock, and cross-branch isolation in UI + `mobileAcceptance.test.ts` / `mobileRepairs.test.ts`.
  - **Verify**: `npm test -- src/industries/mobile/components.test.tsx src/data/mobileAcceptance.test.ts src/data/mobileRepairs.test.ts --maxWorkers=1`

- [ ] **P1 · Pharmacy** Connect authorized medicine, stock, and dispensing actions in `src/industries/pharmacy/route.tsx` to `service.supabase.ts` and `20261231000005_pharmacy_dispense_authority.sql`.
  - **Problem**: `src/industries/pharmacy/route.tsx:172` displays a static warning notice when clicking "Add medicine", and provides no UI for creating medicines, receiving batch/expiry stock (`post_stock_receipt` + `record_pharmacy_stock_batch_metadata`), capturing prescriptions, or dispensing (`record_pharmacy_dispensing_event` linked to verified sale).
  - **Solution**:
    1. Wire real forms/dialogs in `src/industries/pharmacy/route.tsx` to `service.supabase.ts` (`create_product` + pharmacy metadata, `post_stock_receipt`, prescription creation, and verified-sale-linked dispensing via `record_pharmacy_dispensing_event`), keeping regulated activation behind explicit compliance/licensing checks.
    2. Reconcile `pharmacist` role eligibility (`organization_memberships.role` vs `20261231000005`) if needed via additive migration.
    3. Test prescription requirement, batch/expiry FEFO, quarantine/recall denial, and verified-sale checks.
  - **Verify**: `npm test -- src/data/pharmacy.test.ts src/data/pharmacy-dispense-authority.test.ts --maxWorkers=1`

- [ ] **P1 · Payment integration** Complete sandbox subscription checkout confirmation, cancellation, retry, and renewal UI + webhook verification endpoint.
  - **Problem**: `src/modules/payments/cashfree-sandbox.service.ts` is tested in PGlite (`cashfree-sandbox.test.ts` 14/14), but has no merchant UI for confirming/cancelling/retrying/renewing pending orders and no server/edge handler wiring `handleCashfreeWebhook` -> `activate_subscription_on_capture` (keeping live credentials and production activation behind owner/provider approval).
  - **Solution**:
    1. Add merchant subscription status/checkout/retry/renewal view (linked from Dashboard / U07) reading `organization_subscriptions` & `subscription_checkout_orders` and using sandbox adapter states clearly labeled sandbox-only.
    2. Ensure signed HMAC verification (`verifyWebhookHmacSha256`), amount/order matching, and `activate_subscription_on_capture` only run in a trusted server/edge boundary (never expose `service_role` or live Cashfree secrets in `src/`).
  - **Verify**: `npm test -- src/modules/payments/cashfree-sandbox.test.ts --maxWorkers=1`

- [ ] **P1 · Merchant CRM** Connect customer and ledger actions to `src/modules/crm/service.ts` (`upsert_customer`, `record_customer_payment`, `get_customer_statement`).
  - **Problem**: `src/modules/crm/service.ts` is backend-only (tested in `src/data/crm.test.ts`), with no mounted merchant CRM UI route.
  - **Solution**: Add a typed Supabase CRM adapter + merchant route wired into `App.tsx` and `Sidebar.tsx` (gated by `crm` module entitlement, hiding clinical records from ordinary CRM), testing branch permissions, credit balances, and statements.
  - **Verify**: `npm test -- src/data/crm.test.ts --maxWorkers=1`

- [ ] **P1 · Purchasing** Connect supplier and purchase-order creation, receiving, and returns to `src/modules/purchasing/service.ts`.
  - **Problem**: `src/modules/purchasing/service.ts` has no mounted merchant purchasing UI route.
  - **Solution**: Add a typed Supabase purchasing adapter + merchant route wired into `App.tsx` and `Sidebar.tsx` (gated by `purchasing` module), with idempotent retry keys and stock/supplier-ledger reconciliation tests.
  - **Verify**: `npm test -- src/modules/phase0.integration.test.ts --maxWorkers=1`

- [ ] **P1 · Finance** Connect authorized expense, void/reversal, and cash-session open/close actions to `src/modules/finance/service.ts`.
  - **Problem**: `src/modules/finance/service.ts` has no mounted merchant finance/cash-register UI route.
  - **Solution**: Add a typed Supabase finance adapter + merchant route wired into `App.tsx` and `Sidebar.tsx`, testing cash session open/close variance and expense recording/voiding against `get_finance_reconciliation`.
  - **Verify**: `npm test -- src/data/financial.test.ts --maxWorkers=1`

---

### P2 · Exports, Localization, Shared UI, Sandbox Adapters & Healthcare Isolation

- [ ] **P2 · Exports** Register `ExportRoute`, replace fixed `'2026-12-01'` sales date with controlled date inputs, and fix browser Blob + PDF output.
  - **Problem**: `src/modules/export/route.tsx` is not mounted in `App.tsx` or `Sidebar.tsx`, uses Node-only `Buffer.from(...)` in browser code (lines 47, 63), hardcodes `'2026-12-01'` in `handleDownloadSalesSummary('2026-12-01')` (line 197), leaves URL object leaks, and `export/service.ts:78-83` outputs plain text with `mimeType: 'application/pdf'`.
  - **Solution**:
    1. Mount `/exports` in `App.tsx` (using `LazyRoute`) and `Sidebar.tsx` for authorized branches.
    2. Bind controlled `fromDate` / `toDate` state in `export/route.tsx`, revoke old object URLs (`URL.revokeObjectURL`), and use `new Blob([result.data], { type: result.mimeType })` / `Uint8Array` (never `Buffer` in browser).
    3. Generate valid PDF bytes (minimal valid PDF 1.4 header/objects or approved PDF library) in `downloadInvoicePdf`, and pass `fromDate`/`toDate` into the sales export query.
  - **Verify**: `npm test -- src/data/export.test.ts src/app/App.routes.test.tsx --maxWorkers=1`

- [ ] **P2 · Languages** Connect merchant locale selector (`en`, `hi`, `mr`), persist preference, and complete missing translations.
  - **Problem**: `src/app/App.tsx:42` hardcodes `const [locale] = useState<Locale>(DEFAULT_LOCALE)` (`'en'`) with no setter or selector UI, and `hi`/`mr` in `src/shared/i18n/translations.ts` fall back to English for ~20 `auth.*` keys.
  - **Solution**:
    1. Add `setLocale` state in `App.tsx` persisted to `localStorage.getItem('shopos.locale')` and expose a `<SelectField>` / locale switcher in `Header.tsx` (or `Sidebar.tsx`).
    2. Fill missing `hi` and `mr` translations in `src/shared/i18n/translations.ts` and test switching locales + fallback behavior in `src/shared/patterns/patterns.test.tsx` / `App.routes.test.tsx`.
  - **Verify**: `npm test -- src/shared/patterns/patterns.test.tsx src/app/App.routes.test.tsx --maxWorkers=1`

- [ ] **P2 · Shared UI** Consolidate `src/design-system/ui/` consumers onto `src/shared/ui/` and align `src/components/StatCard.tsx` with `--udbhav-*` tokens.
  - **Problem**: `src/design-system/ui/` (`--udbhav-ds-*`) duplicates `src/shared/ui/` (`--udbhav-*`) and is still imported by `src/design-system/screens/*` and `src/industries/healthcare/*`; `src/components/StatCard.tsx:28-33` uses hardcoded `stone-*` and hex colors instead of `--udbhav-*` tokens.
  - **Solution**:
    1. Migrate `src/design-system/screens/*` and `src/industries/healthcare/*` imports from `../ui` to `src/shared/ui` (adding any missing prop compatibility like `helperText`/`fullWidth` cleanly to `src/shared/ui` without breaking existing tests), then remove redundant `src/design-system/ui/` duplicates.
    2. Replace hardcoded `stone-*`/hex classes in `src/components/StatCard.tsx` with `--udbhav-*` semantic tokens and register/verify in `docs/frontend/COMPONENT_REGISTRY.md`.
    3. Verify keyboard nav, reduced motion (`prefers-reduced-motion`), and mobile/desktop layouts.
  - **Verify**: `npm test -- src/shared/ui/ui.test.tsx src/shared/ui/d05.test.tsx src/app/accessibility.test.tsx --maxWorkers=1`

- [ ] **P2 · Notifications and integrations** Verify approved sandbox adapters, consent, failure/retry behavior, and honest simulation labeling.
  - **Problem**: `src/modules/notifications/service.ts` and `src/modules/integrations/service.ts` are sandbox-only backends without UI surfacing or verified retry/failure visibility.
  - **Solution**: Surface sandbox-only delivery status, opt-in consent check, and retry/failure handling cleanly where notifications/webhooks appear; keep unapproved providers disabled and clearly labeled simulated/sandbox.
  - **Verify**: `npm test -- src/data/notifications.test.ts src/modules/phase0.integration.test.ts --maxWorkers=1`

- [ ] **P2 · Healthcare demo** Keep synthetic healthcare demo isolated from production clinic records and wait for lazy loading in authorized DEV tests.
  - **Problem**: `src/industries/healthcare/route.tsx` is properly DEV-gated in `App.tsx:188-206`, but ensure production bundle/navigation never exposes `/healthcare` and `App.routes.test.tsx` awaits `LazyRoute` resolution deterministically.
  - **Solution**: Verify `import.meta.env.DEV` gate in both `App.tsx` and `HealthcareRoute`, ensure zero real patient persistence, and verify `App.routes.test.tsx` + `healthcare/route.test.tsx` pass reliably.
  - **Verify**: `npm test -- src/app/App.routes.test.tsx src/industries/healthcare/route.test.tsx --maxWorkers=1`

- [ ] **QA · Regression** Run full merchant and admin checks after all in-scope repairs are complete.
  - **Commands**:
    - `npm run typecheck`
    - `npm run lint` (0 errors; check touched files for new warnings)
    - `npm test -- --maxWorkers=2`
    - `npm run build`
    - `npm --prefix admin run typecheck`
    - `npm --prefix admin test`
    - `npm --prefix admin run build`
  - **Acceptance**: All commands exit 0 with zero skipped/weakened assertions, clean `git status --short`, and verified `origin/main` push SHA.
