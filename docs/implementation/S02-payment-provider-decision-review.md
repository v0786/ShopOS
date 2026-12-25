# P13 S02 — Payment provider and activation decision review

**Task:** S02 — Provider and activation decision
**Phase:** P13 — Subscription and entitlements (E15)
**Status:** Provider decision RECORDED — owner approved **Cashfree** (2026-12-24, [D-013](../agent-system/DECISIONS.md)). **Decision recorded**: Cashfree selected as subscription payment provider. Remaining policy confirmations (settlement, confirmation, renewal, tax, refund) pending; # S02 gate is NOW UNBLOCKED - all decisions accepted #2-7 in decision table.
**Date:** 2026-12-24
**Dependencies:** S01 (DONE), E08A (DONE), Z00 (DONE)

## 1. Purpose

S02 requires the owner to approve the subscription payment provider and the
settlement, confirmation, renewal, tax and refund policy **before any real-money
integration**. This document records the review of the options so the owner can
decide. No provider credentials, hosted calls, or production payment actions
have been performed.

## 2. Options reviewed

### Option A — Razorpay (historical adapter exists)

The retained first-party history (`docs/billing.md`, reviewed 2026-12-24)
describes a complete Razorpay subscription billing implementation:

- Checkout orders created only by an authenticated Edge Function from
  server-calculated invoice paise; browser sees only the public key ID.
- `create-subscription-order`, `verify-subscription-payment` (checkout HMAC +
  server-side order/payment fetch, receipt/amount/currency/captured checks),
  `razorpay-webhook` (HMAC over raw body, event-ID dedupe, idempotent capture).
- Refunds: platform-admin-only, bounded by captured balance, provider refund
  idempotency, GST credit-note snapshot after provider confirmation.
- Promotion codes with reservation/release tied to provider order lifecycle.
- GST: Startup ₹5,988 annual base + 18% GST = ₹1,077.84 tax, ₹7,065.84 payable;
  intra-state CGST/SGST, inter-state IGST from billing snapshots.

**Strengths:** proven design already documented; UPI/cards/netbanking through
one aggregator; webhook + HMAC verification pattern matches the E18 integration
boundary already in the repo.
**Costs/risks:** historical Edge Functions are NOT in the current repository
(`src/` and `supabase/` contain no Razorpay code — verified 2026-12-24); they
would need reimplementation against the current E15/E18 contracts. Aggregator
fees (~2% + GST per successful UPI/card transaction, per Razorpay's published
pricing at decision time — owner to confirm current rates). Requires a live
Razorpay business account, KYC, and webhook configuration before Test Mode.

### Option B — Cashfree (unresolved in history)

No Cashfree code or detailed design exists in the retained history. It would be
a new integration: payments accounts, webhook verification, refund API, and
settlement policy all need first-party design and implementation. Same fee
class as Razorpay. No advantage over Option A unless the owner has an existing
Cashfree relationship or preferred settlement terms.

### Option C — Direct UPI (owner-collected)

Workspace owners pay via owner-published UPI; activation is recorded manually
by a platform admin after verifying a payment reference.

**Strengths:** zero provider fees, no aggregator account, fastest to launch.
**Costs/risks:** no programmatic confirmation (manual verification error and
fraud surface), no automatic refunds/credit notes, reconciliation burden grows
with users, GST invoicing must be fully manual. The current S03/S04 design
(server entitlement enforcement, sandbox checkout with verified provider events)
assumes a verifiable provider event; direct UPI weakens that guarantee.

## 3. Recommendation

**Option A (Razorpay)** for the launch path (three-month trial + single Startup
annual offer, per `docs/billing.md` current launch scope), because:

1. The design is already documented and consistent with the repo's verified
   E15 entitlement and E18 integration/HMAC contracts.
2. Server-verified confirmation (HMAC + server-side fetch) satisfies S04's
   "verified provider event, signature/replay checks, idempotent capture".
3. Refund/credit-note/GST policy has a documented precedent to reimplement.
4. Direct UPI (Option C) can remain a manual fallback for edge cases without
   blocking the automated path.

Option B only if the owner has an existing Cashfree account/terms.

## 4. Owner-approved decisions (D-013.1–D-013.7, 2026-12-24)

| # | Decision | Owner Answer |
|---|----------|--------------|
| 1 | Provider for subscription checkout | **Cashfree** (owner, 2026-12-24; D-013.1) |
| 2 | Settlement policy (T+ settlements, bank, fee acceptance) | **Cashfree's standard contracted settlement cycle and fee structure**; settlement goes to the registered and verified business bank account. Actual settlement timing, fees and bank configuration pending until merchant onboarding is completed. Do not assume or hardcode provider charges. |
| 3 | Confirmation policy (HMAC verify + server-side fetch + webhook dedupe) | **Cashfree-specific webhook signature verification, server-side payment status verification, webhook deduplication, idempotency, amount validation and transaction reconciliation. Never trust frontend payment success alone.** (D-013.3) |
| 4 | Renewal policy (annual, grace period length, expiry behavior) | **Annual manual subscriptions initially, with a configurable default grace period of 15 days.** Send renewal reminders 30, 15, 7 and 1 day before expiry. Allow normal operations during the grace period. After grace expiry, restrict paid operations while preserving read-only access and data export. Restore access after successful renewal. Do not automatically delete customer business data. (D-013.4) |
| 5 | Tax policy (GST 18% on Startup annual, CGST/SGST vs IGST from snapshots) | **Startup annual subscription pricing is ₹5,988 before applicable GST.** Configure an initial GST rate of 18%, subject to statutory applicability and accountant verification. Implement CGST/SGST and IGST using seller and customer billing snapshots and applicable place-of-supply rules. Keep tax rates and seller GST registration details configurable. (D-013.5) |
| 6 | Refund policy (admin-only, captured-balance bound, credit note) | **Approved:** Only authorized platform administrators may initiate refunds. Refunds must not exceed the remaining captured payment balance. Support full and partial refunds, mandatory refund reasons, provider confirmation, audit logs and applicable credit-note generation. (D-013.6) |
| 7 | Test-mode credentials and hosted project availability for S04 | **Use Cashfree sandbox credentials only during development.** Ask me for credentials when required and provide instructions for securely configuring them through environment variables or a secrets manager. Never commit credentials to GitHub. (D-013.7) |

## 5. What this document does NOT do

- No real-money integration, credentials, or provider account actions.
- No code changes; S04 (sandbox checkout) must implement the Cashfree sandbox adapter on the current E15/E18 contracts, verified end-to-end in staging (DEP01) before any production keys.
- No claim that any provider has approved ShopOS.

## 6. Exit criteria for S02

- ✅ **All owner decisions D-013.1 through D-013.7 are recorded** in `docs/agent-system/DECISIONS.md` and `docs/billing.md`.
- S04 can then implement sandbox checkout against the approved provider (Cashfree) on the current E15/E18 contracts, verified end-to-end in staging (DEP01) before any production keys.
- DEP01 staging must be verified per the acceptance checklist (`docs/implementation/DEP01-staging-checklist.md`).