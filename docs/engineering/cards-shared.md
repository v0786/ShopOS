# Shared task cards

Pinned to 8c5d0e1. Read [current baseline](BASELINE.md) and [task index](TASK-CARDS.md). Existing task board is authoritative; verify dependencies and current status before editing.

## D05 — [FE] Shared inner components and responsive design gaps
- Status at snapshot: TODO; prerequisites: **Q07,D04,D04.01**.
- Read first: [`src/shared/ui/index.ts`](../../src/shared/ui/index.ts), [`src/shared/ui/Dialog.tsx`](../../src/shared/ui/Dialog.tsx), [`src/shared/patterns/index.ts`](../../src/shared/patterns/index.ts), [`src/design-system/ui/index.ts`](../../src/design-system/ui/index.ts), [`src/shared/i18n/translations.ts`](../../src/shared/i18n/translations.ts).
- Apply in small slices: Audit existing props before implementing storage picker/mobile sheet/label states; extend canonical shared UI and migrate duplicate consumers incrementally.
- Canonical acceptance: Reusable storage picker, barcode/print states, forms/tables/drawers, admin/field mobile shell primitives, EN/HI/MR, keyboard/focus, reduced motion, matching industry tokens
- Existing QA anchors: [`src/shared/ui/ui.test.tsx`](../../src/shared/ui/ui.test.tsx), [`src/shared/patterns/patterns.test.tsx`](../../src/shared/patterns/patterns.test.tsx), [`src/app/accessibility.test.tsx`](../../src/app/accessibility.test.tsx). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## DB05 — [ARCH+BE] Additive schema/RLS contract and migration coordination
- Status at snapshot: TODO; prerequisites: **Q07,DB04**.
- Read first: [`supabase/contracts/canonical-schema.md`](../../supabase/contracts/canonical-schema.md), [`supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql`](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql), [`supabase/migrations/20261231000003_subscription_payment_authority.sql`](../../supabase/migrations/20261231000003_subscription_payment_authority.sql).
- Apply in small slices: Reserve an additive migration ID after latest; agree column types/FKs, tenant/branch constraints, indexes, RLS/grants with E04C/E05C/A05/S07 owners; do not rewrite applied migration.
- Canonical acceptance: Review table/domain ownership for storage, consent, subscriptions, platform CRM/commission; reserve migrations/IDs; two tenants, no destructive migration or duplicate table
- Existing QA anchors: [`src/data/database.test.ts`](../../src/data/database.test.ts), [`src/data/testDb.ts`](../../src/data/testDb.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## A05 — [BE+SEC] Internal staff identity and permissions boundary
- Status at snapshot: TODO; prerequisites: **Q07,A04,DB05**.
- Read first: [`src/modules/platform/service.ts`](../../src/modules/platform/service.ts), [`src/shared/rbac.ts`](../../src/shared/rbac.ts), [`supabase/migrations/20261228000001_platform_admin.sql`](../../supabase/migrations/20261228000001_platform_admin.sql).
- Apply in small slices: Separate internal staff identity and scoped grants from merchant membership; extend hasPlatformAccess only through trusted contract. Negative test merchant owner and unrelated platform role.
- Canonical acceptance: Invite/offboard platform staff, separate platform grants/scopes from merchant memberships, explicit least privilege and negative RLS tests; no automatic merchant-data access
- Existing QA anchors: [`src/data/platform.test.ts`](../../src/data/platform.test.ts), [`src/app/platform.test.tsx`](../../src/app/platform.test.tsx). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## E04C — [BE+FE] Catalogue, units and barcode identity gaps
- Status at snapshot: TODO; prerequisites: **Q07,E04,DB05**.
- Read first: [`src/modules/catalogue/service.ts`](../../src/modules/catalogue/service.ts), [`src/modules/catalogue/validation.ts`](../../src/modules/catalogue/validation.ts), [`src/industries/grocery/pos.service.ts`](../../src/industries/grocery/pos.service.ts), [`supabase/migrations/20261210000002_business_records_and_inventory.sql`](../../supabase/migrations/20261210000002_business_records_and_inventory.sql).
- Apply in small slices: Extend createProduct/updateProduct and barcode lookup: establish base units, fractional/pack conversion, scoped unique aliases. Test same code across tenants, alias collision within scope and exact 750g conversion.
- Canonical acceptance: Tenant-scoped manufacturer/internal aliases, collision handling, fractional and pack conversions; scan lookup and immutable product/batch identity
- Existing QA anchors: [`src/data/database.test.ts`](../../src/data/database.test.ts), [`src/data/grocery.test.ts`](../../src/data/grocery.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## E05C — [BE+FE] Configurable storage location hierarchy and stock allocation
- Status at snapshot: TODO; prerequisites: **Q07,E05B,E04C,DB05**.
- Read first: [`src/modules/stock/service.ts`](../../src/modules/stock/service.ts), [`supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql`](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql), [`src/industries/grocery/service.supabase.ts`](../../src/industries/grocery/service.supabase.ts).
- Apply in small slices: Add merchant-configurable location hierarchy and atomic lot/serial allocation linked to postStockReceipt/postStockTransfer; reconcile sum of locations with E05 aggregate, reject oversell/cross-branch.
- Canonical acceptance: Merchant-defined branch/zone/aisle/rack/shelf/bin and location labels, batch/serial qty at location, transfer/quarantine/count/picking and reconciliation to E05; no duplicate stock ledger
- Existing QA anchors: [`src/data/grocery.test.ts`](../../src/data/grocery.test.ts), [`src/data/eligible-lot-stock.test.ts`](../../src/data/eligible-lot-stock.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## E05D — [BE+FE] Stock lot lifecycle and replenishment gaps
- Status at snapshot: TODO; prerequisites: **E05C,E10,E05B.01**.
- Read first: [`src/modules/stock/service.ts`](../../src/modules/stock/service.ts), [`src/modules/purchasing/service.ts`](../../src/modules/purchasing/service.ts), [`supabase/migrations/20261231000004_eligible_lot_stock.sql`](../../supabase/migrations/20261231000004_eligible_lot_stock.sql).
- Apply in small slices: Extend getExpiringBatches/getLowStockAlerts and existing consume_stock_batches/set_inventory_batch_quarantine; add supplier return, recall/replenishment/stocktake with purpose-bound ledger. Test expiry and quarantined denial + return/transfer conservation.
- Canonical acceptance: FIFO/FEFO, expiry alerts, supplier return and recall/quarantine, min/max stock, stocktakes and audit; cold storage conditions are configurable
- Existing QA anchors: [`src/data/eligible-lot-stock.test.ts`](../../src/data/eligible-lot-stock.test.ts), [`src/data/financial.test.ts`](../../src/data/financial.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## EOPS1 — [BE+FE] Shared merchant operations gap closure
- Status at snapshot: TODO; prerequisites: **Q07,E09B,E11,E14,DB05**.
- Read first: [`src/modules/crm/service.ts`](../../src/modules/crm/service.ts), [`src/modules/finance/service.ts`](../../src/modules/finance/service.ts), [`src/modules/sale/service.ts`](../../src/modules/sale/service.ts), [`src/modules/reports/service.ts`](../../src/modules/reports/service.ts), [`src/modules/purchasing/service.ts`](../../src/modules/purchasing/service.ts), [`src/modules/export/service.ts`](../../src/modules/export/service.ts).
- Apply in small slices: Slice credit limit/customer payment, cash session, supplier schemes/receipts and authorized reports/returns separately. Use recordCustomerPayment/openCashSession/closeCashSession/postSaleReturn/getFinanceReconciliation; ledger sums and failed rollback, no second engine.
- Canonical acceptance: Audit and close gaps in branch transfers, credit limits, cash register, supplier schemes, payment/returns, reports, authorized imports/exports, consent-safe loyalty/orders and automation; reuse E04–E18; split by contract
- Existing QA anchors: [`src/data/crm.test.ts`](../../src/data/crm.test.ts), [`src/data/financial.test.ts`](../../src/data/financial.test.ts), [`src/data/export.test.ts`](../../src/data/export.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.
