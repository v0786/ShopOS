# Mobile task cards

Pinned to 8c5d0e1. Read [current baseline](BASELINE.md) and [task index](TASK-CARDS.md). Existing task board is authoritative; verify dependencies and current status before editing.

## M05 — [BE+FE] Electronics full sales/service gap closure
- Status at snapshot: TODO; prerequisites: **Q07,M04,E04C,E05C,I06,I07,D05,U01.01**.
- Read first: [`src/industries/mobile/route.tsx`](../../src/industries/mobile/route.tsx), [`src/industries/mobile/components.tsx`](../../src/industries/mobile/components.tsx), [`src/industries/mobile/service.ts`](../../src/industries/mobile/service.ts), [`src/industries/mobile/repairs.ts`](../../src/industries/mobile/repairs.ts).
- Apply in small slices: Replace fixture state with getMobileWorkspace and postMobileCommand; connect receiveMobileStock/postMobileRepair; implement approved variant/exchange/refurbished contract with serial tracking and quote approval.
- Canonical acceptance: Variants/IMEI/serial, barcode/storage, finance reference, exchange/used/refurbished, warranty/repair quote approval, parts and technician lifecycle; no credential collection
- Existing QA anchors: [`src/data/mobileAcceptance.test.ts`](../../src/data/mobileAcceptance.test.ts), [`src/data/mobileRepairs.test.ts`](../../src/data/mobileRepairs.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## M06 — [QA] Electronics extended acceptance
- Status at snapshot: TODO; prerequisites: **M05,EOPS1**.
- Read first: [`src/industries/mobile/service.ts`](../../src/industries/mobile/service.ts), [`src/industries/mobile/repairs.ts`](../../src/industries/mobile/repairs.ts), [`src/data/mobileAcceptance.test.ts`](../../src/data/mobileAcceptance.test.ts).
- Apply in small slices: QA receipt/serial sale/return/repair/parts delivery; concurrent sale denial, immutable warranty, scoped data.
- Canonical acceptance: Receive serial/scan/store, sale, verified return, inspection, job quote/customer approval, approved parts consumption, handover and warranty/refund reconciliation
- Existing QA anchors: [`src/data/mobileAcceptance.test.ts`](../../src/data/mobileAcceptance.test.ts), [`src/data/mobileRepairs.test.ts`](../../src/data/mobileRepairs.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.
