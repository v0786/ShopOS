# Salon task cards

Pinned to 8c5d0e1. Read [current baseline](BASELINE.md) and [task index](TASK-CARDS.md). Existing task board is authoritative; verify dependencies and current status before editing.

## L05 — [BE+FE] Salon full service, resource and retail gap closure
- Status at snapshot: TODO; prerequisites: **Q07,L04,E05D,EOPS1,D05,L03.01,U01.01**.
- Read first: [`src/industries/salon/components.tsx`](../../src/industries/salon/components.tsx), [`src/industries/salon/route.tsx`](../../src/industries/salon/route.tsx), [`src/modules/salon/service.ts`](../../src/modules/salon/service.ts).
- Apply in small slices: Replace SalonApp fixture/local mutations using authorized E12 transport for list/book/reschedule/cancel; link resource availability, E04/E05 retail and E06/E08 billing; commission policy gate.
- Canonical acceptance: Calendar/chairs/cabins, consultation/consent, retail/consumables, packages/membership/vouchers/wallet, tips and commission rules, cancellation and reminders
- Existing QA anchors: [`src/data/salon.test.ts`](../../src/data/salon.test.ts), [`src/data/financial.test.ts`](../../src/data/financial.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## L06 — [QA] Salon extended acceptance
- Status at snapshot: TODO; prerequisites: **L05**.
- Read first: [`src/industries/salon/components.tsx`](../../src/industries/salon/components.tsx), [`src/data/salon.test.ts`](../../src/data/salon.test.ts).
- Apply in small slices: QA conflict-safe book/reschedule/cancel, service/product consumption, package redemption and refund ledger; stale context and role denial.
- Canonical acceptance: Booking conflict, resource/staff assignment, retail/service invoice, package/voucher partial redemption and approved commission/refund reconciliation
- Existing QA anchors: [`src/data/salon.test.ts`](../../src/data/salon.test.ts), [`src/data/financial.test.ts`](../../src/data/financial.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## L03.01 — [BE+FE+QA / AI_CAN_COMPLETE] P1 salon ledger and reminder integrity correction
- Status at snapshot: TODO; prerequisites: **L03,E12,E11**.
- Read first: [`src/modules/salon/service.ts`](../../src/modules/salon/service.ts), [`src/modules/scheduling/service.ts`](../../src/modules/scheduling/service.ts), [`src/modules/notifications/service.ts`](../../src/modules/notifications/service.ts).
- Apply in small slices: Fix TODO redeemPackage/processPackageRefund with approved atomic ledger and getCustomerReminders/setReminderOptIn through E13 consent; do not invent package/refund or commission rules.
- Canonical acceptance: Resolve missing package/commission ledger and reminder schema/service gaps against approved merchant rules; configure only approved policy, no platform commission reuse or live messages; test idempotency/refund
- Existing QA anchors: [`src/data/salon.test.ts`](../../src/data/salon.test.ts), [`src/data/notifications.test.ts`](../../src/data/notifications.test.ts), [`src/data/financial.test.ts`](../../src/data/financial.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.
