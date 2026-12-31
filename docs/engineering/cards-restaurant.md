# Restaurant task cards

Pinned to 8c5d0e1. Read [current baseline](BASELINE.md) and [task index](TASK-CARDS.md). Existing task board is authoritative; verify dependencies and current status before editing.

## R06 — [BE+FE] Restaurant and cafe front-of-house and KDS gap closure
- Status at snapshot: IN_PROGRESS — 2026-12-28: QR customer ordering database layer committed & pushed (migrations 2027010; prerequisites: **Q07,R05,E05D,EOPS1,D05,I08,R01.01**.
- Read first: [`src/app/routes/menu/index.tsx`](../../src/app/routes/menu/index.tsx), [`src/app/routes/menu/cart.ts`](../../src/app/routes/menu/cart.ts), [`src/industries/restaurant/customer-order.service.ts`](../../src/industries/restaurant/customer-order.service.ts), [`src/industries/restaurant/route.tsx`](../../src/industries/restaurant/route.tsx), [`supabase/migrations/20270104000001_restaurant_customer_order_rpcs.sql`](../../supabase/migrations/20270104000001_restaurant_customer_order_rpcs.sql).
- Apply in small slices: Read BASELINE.md P0 slices for compile, public authorization, order contract. Then owner QR sessions, guest status/service request, scoped getOrdersForKitchen/KDS double-tap, recipe, split/settle.
- Canonical acceptance: Menus/modifiers, tables/floors/waitlist/reservations, QR/takeaway/delivery, captain/waiter/chef/owner KDS, stations/courses, split/merge, recipe/BOM/yield/cost/waste, availability
- Existing QA anchors: [`src/data/qr-customer-ordering.test.ts`](../../src/data/qr-customer-ordering.test.ts), [`src/data/database.test.ts`](../../src/data/database.test.ts), [`src/data/restaurant.test.ts`](../../src/data/restaurant.test.ts), [`src/industries/restaurant/service.supabase.test.ts`](../../src/industries/restaurant/service.supabase.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## R07 — [QA] Restaurant extended acceptance
- Status at snapshot: TODO; prerequisites: **R06**.
- Read first: [`src/industries/restaurant/route.tsx`](../../src/industries/restaurant/route.tsx), [`src/app/routes/menu/index.tsx`](../../src/app/routes/menu/index.tsx), [`src/data/restaurant.test.ts`](../../src/data/restaurant.test.ts).
- Apply in small slices: QA scan→menu/modifiers→order→KOT→station status→serve→split/settle→recipe stock reconciliation; verify token/branch denial and no fake payment/duplicate KDS.
- Canonical acceptance: Order across stations, modify/cancel under permissions, chef/owner KDS, course/table moves, bill split, ingredient/waste and cash reconcile
- Existing QA anchors: [`src/data/qr-customer-ordering.test.ts`](../../src/data/qr-customer-ordering.test.ts), [`src/data/restaurant.test.ts`](../../src/data/restaurant.test.ts), [`src/app/App.routes.test.tsx`](../../src/app/App.routes.test.tsx). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.
