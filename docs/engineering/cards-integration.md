# Integration task cards

Pinned to 8c5d0e1. Read [current baseline](BASELINE.md) and [task index](TASK-CARDS.md). Existing task board is authoritative; verify dependencies and current status before editing.

## I06 — [BE+FE] Shared scanner and barcode label printer adapters
- Status at snapshot: TODO; prerequisites: **Q07,I01,E04C,D05**.
- Read first: [`src/industries/grocery/pos.service.ts`](../../src/industries/grocery/pos.service.ts), [`src/shared/ui/Field.tsx`](../../src/shared/ui/Field.tsx), [`src/modules/sale/service.ts`](../../src/modules/sale/service.ts), [`src/modules/export/service.ts`](../../src/modules/export/service.ts).
- Apply in small slices: Extend barcode lookup after E04C; create reviewed scanner/label capability adapter (NEW only if needed); HID/manual fallback, test scan format, collision and print errors, do not pretend device connected.
- Canonical acceptance: USB/HID keyboard-wedge and supported Bluetooth/camera, barcode generation/map, label templates/test scan/print, supported browser/OS/device matrix, queue/retry/duplicate prevention; no fake hardware success
- Existing QA anchors: [`src/data/grocery.test.ts`](../../src/data/grocery.test.ts), [`src/shared/ui/ui.test.tsx`](../../src/shared/ui/ui.test.tsx). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## I07 — [BE+FE] Merchant-configurable device registration and storage labels
- Status at snapshot: TODO; prerequisites: **I06,E05C**.
- Read first: [`src/modules/integrations/service.ts`](../../src/modules/integrations/service.ts), [`src/modules/stock/service.ts`](../../src/modules/stock/service.ts), [`src/app/providers/workspace-provider.tsx`](../../src/app/providers/workspace-provider.tsx).
- Apply in small slices: Define tenant/branch device registration and templates linked to E05C location code, scoped defaults and test print; no extra stock mutation on retry.
- Canonical acceptance: Per-branch defaults and names, printer settings, label size, storage location barcode, receiving workflow, permission and disconnect fallback; physical hardware verification recorded
- Existing QA anchors: [`src/data/database.test.ts`](../../src/data/database.test.ts), [`src/modules/phase0.integration.test.ts`](../../src/modules/phase0.integration.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## I08 — [BE+FE] Other applicable hardware adapter capability audit
- Status at snapshot: TODO; prerequisites: **Q07,I01,D05**.
- Read first: [`src/modules/integrations/service.ts`](../../src/modules/integrations/service.ts), [`src/modules/sale/service.ts`](../../src/modules/sale/service.ts), [`src/industries/restaurant/route.tsx`](../../src/industries/restaurant/route.tsx).
- Apply in small slices: Inventory weighing-scale, thermal/KOT printer, display/drawer/payment terminal support; adapter/fallback capability matrix, no invented compatibility.
- Canonical acceptance: Thermal/A4 invoice and kitchen printers, digital scale, cash drawer, customer display, token/KDS, QR/card terminal; RFID/biometric optional approval; interface status/manual fallback and no unverified payment
- Existing QA anchors: [`src/modules/phase0.integration.test.ts`](../../src/modules/phase0.integration.test.ts), [`src/data/restaurant.test.ts`](../../src/data/restaurant.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## I09 — [QA] Physical integration acceptance
- Status at snapshot: TODO; prerequisites: **I07,I08,I05**.
- Read first: [`docs/implementation/I02-adapter-review.md`](../../docs/implementation/I02-adapter-review.md), [`src/modules/integrations/service.ts`](../../src/modules/integrations/service.ts), [`src/data/grocery.test.ts`](../../src/data/grocery.test.ts).
- Apply in small slices: QA real devices/model/OS/browser connection, scan/print accuracy/disconnect/retry and fallback. External evidence unavailable remains blocked, not passed.
- Canonical acceptance: Device/browser/OS test results for scanner, barcode label and receipt printers, scale/KDS where supported, disconnect/duplicate/retry/manual fallback; unavailable devices BLOCKED not DONE
- Existing QA anchors: [`src/data/grocery.test.ts`](../../src/data/grocery.test.ts), [`src/data/restaurant.test.ts`](../../src/data/restaurant.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## I01.01 — [BE+FE+QA / AI_CAN_COMPLETE] P1 authorized export and valid PDF/CSV repair
- Status at snapshot: TODO; prerequisites: **I01,E07B,E14**.
- Read first: [`src/modules/export/service.ts`](../../src/modules/export/service.ts), [`src/modules/export/route.tsx`](../../src/modules/export/route.tsx), [`src/modules/sale/service.ts`](../../src/modules/sale/service.ts).
- Apply in small slices: downloadInvoicePdf currently plain receipt text labelled PDF: implement valid PDF bytes via approved approach, authorized invoice snapshot and browser Blob; proper escaping/date filtering, formula injection protection. Wire approved route via App owner.
- Canonical acceptance: Actual PDF bytes and correct report data/date filters, scoped read authorization, browser Blob/object URL handling, mounted route with U01 ownership handoff, test mime/content, two tenants and expiry
- Existing QA anchors: [`src/data/export.test.ts`](../../src/data/export.test.ts), [`src/data/financial.test.ts`](../../src/data/financial.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## I03.01 — [FE+BE+QA / AI_CAN_COMPLETE] P1 truthful offline and PWA draft foundation repair
- Status at snapshot: TODO; prerequisites: **I03,U01.01,A04**.
- Read first: [`src/shared/offline-indicator.tsx`](../../src/shared/offline-indicator.tsx), [`src/shared/patterns/StatePanel.tsx`](../../src/shared/patterns/StatePanel.tsx), [`src/app/App.tsx`](../../src/app/App.tsx), [`src/app/providers/workspace-provider.tsx`](../../src/app/providers/workspace-provider.tsx).
- Apply in small slices: OfflineIndicator promises sync without durable implementation: correct copy; approved installable shell and local non-sensitive drafts scoped to user/tenant/branch; clear on signout/switch, no clinical/confirmed payment cache.
- Canonical acceptance: Accurate connection state, authorized tenant/user/branch-scoped draft storage, logout/branch switch cleanup, no regulated payload/cache or confirmed offline posts; installability/browser tests
- Existing QA anchors: [`src/shared/offline-indicator.test.tsx`](../../src/shared/offline-indicator.test.tsx), [`src/app/workspace.integration.test.tsx`](../../src/app/workspace.integration.test.tsx). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## I04.01 — [BE+FE+QA / AI_CAN_COMPLETE] P1 allowed offline draft conflict/replay correction
- Status at snapshot: TODO; prerequisites: **I04,I03.01,E06B,E08B**.
- Read first: [`src/shared/idempotency.ts`](../../src/shared/idempotency.ts), [`src/shared/optimistic.ts`](../../src/shared/optimistic.ts), [`src/industries/grocery/pos.service.ts`](../../src/industries/grocery/pos.service.ts), [`src/modules/sale/service.ts`](../../src/modules/sale/service.ts).
- Apply in small slices: Use scoped draft-only queue with explicit replay allowlist and stable UUID/hash as RPC expects, conflict/retry/unknown result resolution; offline never confirms stock/sales/payments.
- Canonical acceptance: Revalidate auth, stock, tax/payment state, unique keys, reject nonallowlisted/conflicts; no offline capture, observable retry/errors, synthetic replay and logout tests
- Existing QA anchors: [`src/shared/idempotency.test.ts`](../../src/shared/idempotency.test.ts), [`src/shared/optimistic.test.ts`](../../src/shared/optimistic.test.ts), [`src/data/financial.test.ts`](../../src/data/financial.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.
