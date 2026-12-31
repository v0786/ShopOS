# Pharmacy task cards

Pinned to 8c5d0e1. Read [current baseline](BASELINE.md) and [task index](TASK-CARDS.md). Existing task board is authoritative; verify dependencies and current status before editing.

## PH07 — [BE+FE] Pharmacy receiving, storage and barcode gap closure
- Status at snapshot: TODO; prerequisites: **Q07,PH06,E04C,E05D,I06,I07,D05,PH04.01**.
- Read first: [`src/industries/pharmacy/route.tsx`](../../src/industries/pharmacy/route.tsx), [`src/industries/pharmacy/service.supabase.ts`](../../src/industries/pharmacy/service.supabase.ts), [`supabase/migrations/20261231000005_pharmacy_dispense_authority.sql`](../../supabase/migrations/20261231000005_pharmacy_dispense_authority.sql).
- Apply in small slices: Wire synthetic receipt/label/location using createPharmacyStockBatchSupabase and existing E05 receipt/metadata RPCs; check atomicity, never direct batch quantity update.
- Canonical acceptance: Medicine brand/generic/composition/form/strength, box/strip/tablet units, MRP/rate/GST/free schemes/batch/expiry, manufacturer scan or internal print, merchant-selected aisle/rack/shelf/bin; mandatory package information remains visible
- Existing QA anchors: [`src/data/pharmacy.test.ts`](../../src/data/pharmacy.test.ts), [`src/data/pharmacy-dispense-authority.test.ts`](../../src/data/pharmacy-dispense-authority.test.ts), [`src/data/eligible-lot-stock.test.ts`](../../src/data/eligible-lot-stock.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## PH08 — [BE+FE] Regulated dispensing and stock safety gap closure
- Status at snapshot: TODO; prerequisites: **PH07,EOPS1**.
- Read first: [`src/industries/pharmacy/service.supabase.ts`](../../src/industries/pharmacy/service.supabase.ts), [`supabase/migrations/20261231000005_pharmacy_dispense_authority.sql`](../../supabase/migrations/20261231000005_pharmacy_dispense_authority.sql), [`supabase/migrations/20261231000004_eligible_lot_stock.sql`](../../supabase/migrations/20261231000004_eligible_lot_stock.sql).
- Apply in small slices: Use record_pharmacy_dispensing_event shared verified-sale linkage, approved pharmacist and prescription; verify lot FEFO and expiry/recall. No direct client sale or e-pharmacy.
- Canonical acceptance: FEFO, prescription/pharmacist checks, approved restrictions, batch recall/quarantine, supplier expiry returns, restricted records, cold storage, consent reminders; no e-pharmacy or unsupervised substitution
- Existing QA anchors: [`src/data/pharmacy-dispense-authority.test.ts`](../../src/data/pharmacy-dispense-authority.test.ts), [`src/data/eligible-lot-stock.test.ts`](../../src/data/eligible-lot-stock.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## PH09 — [QA] Pharmacy extended acceptance
- Status at snapshot: TODO; prerequisites: **PH08**.
- Read first: [`src/industries/pharmacy/route.tsx`](../../src/industries/pharmacy/route.tsx), [`src/data/pharmacy-dispense-authority.test.ts`](../../src/data/pharmacy-dispense-authority.test.ts).
- Apply in small slices: QA synthetic PO→receive→barcode→location→authorized dispensing→invoice/return/recall; expiry/quarantine/cross-tenant denial, physical and license review external.
- Canonical acceptance: Synthetic PO/receipt/scan/label/locate/batch count/dispense/payment/return/recall; deny expired/restricted/unlicensed/cross-tenant actions; physical device and qualified review gate
- Existing QA anchors: [`src/data/pharmacy.test.ts`](../../src/data/pharmacy.test.ts), [`src/data/pharmacy-dispense-authority.test.ts`](../../src/data/pharmacy-dispense-authority.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.
