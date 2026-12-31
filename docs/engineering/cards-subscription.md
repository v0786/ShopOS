# Subscription task cards

Pinned to 8c5d0e1. Read [current baseline](BASELINE.md) and [task index](TASK-CARDS.md). Existing task board is authoritative; verify dependencies and current status before editing.

## U06 — [FE] Mandatory merchant signup and plan/terms review
- Status at snapshot: TODO; prerequisites: **Q07,U05,D05,S07,S08,S09,U01.01**.
- Read first: [`src/app/routes/onboarding.tsx`](../../src/app/routes/onboarding.tsx), [`src/design-system/screens/CreateAccountScreen.tsx`](../../src/design-system/screens/CreateAccountScreen.tsx), [`src/modules/workspace/index.ts`](../../src/modules/workspace/index.ts), [`src/modules/entitlements/service.ts`](../../src/modules/entitlements/service.ts), [`src/app/App.tsx`](../../src/app/App.tsx).
- Apply in small slices: Use S07–S09 versioned read model; display plan details, explicit unchecked consent and tax, server-bound pending payment, no direct route bypass/provision before approved access.
- Canonical acceptance: Industry/business verification and annual comparison, included/excluded entitlements, tax/total, privacy/refund/renewal/hardware disclosures; unchecked explicit consent; checkout/pending state, no direct URL bypass
- Existing QA anchors: [`src/app/workspace.integration.test.tsx`](../../src/app/workspace.integration.test.tsx), [`src/modules/workspace/workspace.test.ts`](../../src/modules/workspace/workspace.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## U07 — [FE] Merchant subscription and upgrade-interest workspace
- Status at snapshot: TODO; prerequisites: **U06,S09,S11,SA08,S10**.
- Read first: [`src/app/routes/dashboard.tsx`](../../src/app/routes/dashboard.tsx), [`src/modules/workspace/index.ts`](../../src/modules/workspace/index.ts), [`src/modules/entitlements/service.ts`](../../src/modules/entitlements/service.ts), [`src/app/shell/Sidebar.tsx`](../../src/app/shell/Sidebar.tsx).
- Apply in small slices: Add guarded current plan/expiry/locked-state and interest/consultation status using S11/SA08 contract; dedupe inquiry; no self-service upgrade.
- Canonical acceptance: Current plan/expiry, locked-feature explanation, interest request and dedupe, consultation status, assigned representative, visit, quotation and merchant acceptance; no self-service upgrade charge
- Existing QA anchors: [`src/app/App.routes.test.tsx`](../../src/app/App.routes.test.tsx), [`src/modules/workspace/workspace.test.ts`](../../src/modules/workspace/workspace.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## S07 — [BE] New annual plan versions and industry entitlement registry
- Status at snapshot: TODO; prerequisites: **Q07,S01,S03,DB05**.
- Read first: [`src/modules/entitlements/service.ts`](../../src/modules/entitlements/service.ts), [`supabase/migrations/20261211000001_saas_plan_catalog.sql`](../../supabase/migrations/20261211000001_saas_plan_catalog.sql), [`supabase/migrations/20261227000002_entitlements_and_tax_settings.sql`](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql).
- Apply in small slices: Version annual Essential 1499, Advance 2599, Enterprise 4999 + GST; preserve old immutable terms, require approved per-industry tier/quotas and legacy trial policy.
- Canonical acceptance: Essential 149900, Advance 259900, Enterprise 499900 paise pre-GST; versioned six-industry features/exclusions/limits, preserve historic invoices/subscriptions, security and essential compliance never paywalled
- Existing QA anchors: [`src/data/platform.test.ts`](../../src/data/platform.test.ts), [`src/modules/workspace/workspace.test.ts`](../../src/modules/workspace/workspace.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## S08 — [BE] Versioned merchant disclosures and mandatory acceptance
- Status at snapshot: TODO; prerequisites: **S07,E17,E16**.
- Read first: [`src/modules/files/service.ts`](../../src/modules/files/service.ts), [`src/modules/entitlements/service.ts`](../../src/modules/entitlements/service.ts), [`supabase/migrations/20261231000003_subscription_payment_authority.sql`](../../supabase/migrations/20261231000003_subscription_payment_authority.sql).
- Apply in small slices: Add consent/disclosure version/hash actor timestamp; reject stale, refusal and employee acceptance; no secrets.
- Canonical acceptance: Store immutable plan/terms/privacy/refund/renewal version/hash, merchant actor/time, explicit consent; server denies checkout/activation without current accepted agreement; migration safe
- Existing QA anchors: [`src/data/platform.test.ts`](../../src/data/platform.test.ts), [`src/modules/payments/cashfree-sandbox.test.ts`](../../src/modules/payments/cashfree-sandbox.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## S09 — [BE] Annual verified payment, activation and renewal transition
- Status at snapshot: TODO; prerequisites: **S08,S04,S05,S04.01**.
- Read first: [`src/modules/payments/cashfree-sandbox.service.ts`](../../src/modules/payments/cashfree-sandbox.service.ts), [`supabase/migrations/20261231000003_subscription_payment_authority.sql`](../../supabase/migrations/20261231000003_subscription_payment_authority.sql), [`src/modules/entitlements/service.ts`](../../src/modules/entitlements/service.ts).
- Apply in small slices: Extend sandbox createSubscriptionOrder/verifySubscriptionPayment/handleCashfreeWebhook; server-derived version, consent, amount, verification; immutable invoice, expiry/renewal/grace and replay denial. Live credentials and KYC gated.
- Canonical acceptance: Cashfree sandbox, amounts and tax snapshots, payment idempotency/capture, policy acceptance, no activation by employee/client; existing grace/export and historical plans remain
- Existing QA anchors: [`src/modules/payments/cashfree-sandbox.test.ts`](../../src/modules/payments/cashfree-sandbox.test.ts), [`src/data/platform.test.ts`](../../src/data/platform.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## S10 — [BE] Consultant-led quotation and upgrade transaction
- Status at snapshot: TODO; prerequisites: **S09,SA08**.
- Read first: [`src/modules/entitlements/service.ts`](../../src/modules/entitlements/service.ts), [`src/modules/payments/cashfree-sandbox.service.ts`](../../src/modules/payments/cashfree-sandbox.service.ts), [`src/modules/platform/service.ts`](../../src/modules/platform/service.ts).
- Apply in small slices: Use assigned consultant quote + merchant acceptance of terms + verified payment; no self-upgrade, no employee consent, no unapproved proration. Emit deduped event for SA11.
- Canonical acceptance: Server-validated allowed quote validity/version/price/GST and merchant acceptance, approved proration policy required; capture atomically switches entitlements and emits unique eligible commission event
- Existing QA anchors: [`src/data/platform.test.ts`](../../src/data/platform.test.ts), [`src/modules/payments/cashfree-sandbox.test.ts`](../../src/modules/payments/cashfree-sandbox.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## S11 — [BE] Subscription inquiry and plan read-model contract
- Status at snapshot: TODO; prerequisites: **S07,S08**.
- Read first: [`src/modules/workspace/index.ts`](../../src/modules/workspace/index.ts), [`src/modules/entitlements/service.ts`](../../src/modules/entitlements/service.ts), [`src/modules/platform/service.ts`](../../src/modules/platform/service.ts).
- Apply in small slices: Expose versioned plan/upgrade-interest typed scoped read model; dedupe requests and separate merchant vs platform scopes; review with SA08/U07.
- Canonical acceptance: Expose only authorized merchant pricing, features, expiry, active request/status, quotation reference; P12 owns sales lead state, P06 owns UI
- Existing QA anchors: [`src/modules/workspace/workspace.test.ts`](../../src/modules/workspace/workspace.test.ts), [`src/data/platform.test.ts`](../../src/data/platform.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## S12 — [QA] Subscription and consent end-to-end acceptance
- Status at snapshot: TODO; prerequisites: **S10,U07**.
- Read first: [`src/modules/payments/cashfree-sandbox.service.ts`](../../src/modules/payments/cashfree-sandbox.service.ts), [`src/app/routes/onboarding.tsx`](../../src/app/routes/onboarding.tsx), [`src/data/platform.test.ts`](../../src/data/platform.test.ts).
- Apply in small slices: QA consent/version→verified sandbox capture→activation→expiry/renewal→quote; wrong amount, spoofed event, replay and cross-tenant errors; no live provider.
- Canonical acceptance: All six industries/tier matrix, terms refusal/stale acceptance/direct API deny, payment mismatch/replay/refund, renewal/expired export, assisted upgrade only; historic plan unaffected
- Existing QA anchors: [`src/modules/payments/cashfree-sandbox.test.ts`](../../src/modules/payments/cashfree-sandbox.test.ts), [`src/app/workspace.integration.test.tsx`](../../src/app/workspace.integration.test.tsx). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.
