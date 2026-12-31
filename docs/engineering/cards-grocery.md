# Grocery task cards

Pinned to 8c5d0e1. Read [current baseline](BASELINE.md) and [task index](TASK-CARDS.md). Existing task board is authoritative; verify dependencies and current status before editing.

## G05 — [BE+FE] Grocery full counter and stock workflow gap closure
- Status at snapshot: TODO; prerequisites: **Q07,G04,E04C,E05D,I06,I07,D05,E05B.01**.
- Read first: [`src/industries/grocery/route.tsx`](../../src/industries/grocery/route.tsx), [`src/industries/grocery/components.tsx`](../../src/industries/grocery/components.tsx), [`src/industries/grocery/pos.components.tsx`](../../src/industries/grocery/pos.components.tsx), [`src/industries/grocery/pos.service.ts`](../../src/industries/grocery/pos.service.ts), [`src/industries/grocery/service.supabase.ts`](../../src/industries/grocery/service.supabase.ts), [`src/industries/grocery/returns.service.ts`](../../src/industries/grocery/returns.service.ts).
- Apply in small slices: Trace GroceryStockReceipt → receiveGroceryStock; connect units/location/barcode and repack, POS postGrocerySale and partial return; use E04C/E05D/E09/E10/I06–07.
- Canonical acceptance: Loose weight and repacking/labels, storage, batch/expiry, POS/scale, credit/wholesale/promos, purchasing, returns/wastage, local delivery/repeat orders; stock and cash reconcile
- Existing QA anchors: [`src/data/grocery.test.ts`](../../src/data/grocery.test.ts), [`src/data/eligible-lot-stock.test.ts`](../../src/data/eligible-lot-stock.test.ts), [`src/data/financial.test.ts`](../../src/data/financial.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## G06 — [QA] Grocery extended acceptance
- Status at snapshot: TODO; prerequisites: **G05,EOPS1**.
- Read first: [`src/industries/grocery/pos.components.tsx`](../../src/industries/grocery/pos.components.tsx), [`src/data/grocery.test.ts`](../../src/data/grocery.test.ts).
- Apply in small slices: QA real API path bulk receipt → repack/label → weigh/scan → sale/credit → return; assert stock, cash and ledger exact and require physical device report.
- Canonical acceptance: Receive bulk, split/repack, label/locate, weigh/scan, sell, return, customer credit and reconcile; real APIs and device evidence
- Existing QA anchors: [`src/data/grocery.test.ts`](../../src/data/grocery.test.ts), [`src/data/financial.test.ts`](../../src/data/financial.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.
