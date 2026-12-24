# P13 S02 — Payment provider and activation decision review

**Task:** S02 — Provider and activation decision
**Phase:** P13 — Subscription and entitlements (E15)
**Status:** Provider decision RECORDED — owner approved **Cashfree** (2026-12-24, [D-013](../agent-system/DECISIONS.md)). Remaining policy confirmations (settlement, confirmation, renewal, tax, refund) pending; S02 not yet DONE.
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

## 4. Decisions required from the owner (S02 gate)

| # | Decision | Recommendation | Owner answer |
|---|----------|----------------|--------------|
| 1 | Provider for subscription checkout | Razorpay (reimplement documented adapter on current contracts) | **Cashfree** (owner, 2026-12-24; D-013). Note: the review recommended Razorpay for its documented design; the owner chose Cashfree. S04 must design the Cashfree sandbox adapter on the same verified contract (server-calculated paise, HMAC/webhook verification with dedupe, idempotent capture) — the documented Razorpay flow in `docs/billing.md` remains the reference pattern. |
| 2 | Settlement policy (T+ settlements, bank, fee acceptance) | Confirm current Razorpay pricing/terms | PENDING |
| 3 | Confirmation policy (HMAC verify + server-side fetch + webhook dedupe) | As documented in `docs/billing.md` §Payment and invoice lifecycle | PENDING |
| 4 | Renewal policy (annual, grace period length, expiry behavior) | Annual renewal; grace configurable; expiry removes paid access, preserves business rows (already implemented in S03) | PENDING |
| 5 | Tax policy (GST 18% on Startup annual, CGST/SGST vs IGST from snapshots) | As documented; seller GST/address settings in platform billing console | PENDING |
| 6 | Refund policy (admin-only, captured-balance bound, credit note) | As documented in `docs/billing.md` | PENDING |
| 7 | Test-mode credentials and hosted project availability for S04 | Owner to provision Razorpay Test Mode keys + Supabase staging (ties into DEP01) | PENDING |

## 5. What this document does NOT do

- No real-money integration, credentials, or provider account actions.
- No code changes; S04 (sandbox checkout) remains blocked until decisions 1–7
  are recorded and DEP01 staging exists for hosted verification.
- No claim that any provider has approved ShopOS.

## 6. Exit criteria for S02

- Owner records answers to decisions 1–7 (this file's table or
  `docs/agent-system/DECISIONS.md`).
- S04 can then implement sandbox checkout against the approved provider on the
  current E15/E18 contracts, verified end-to-end in staging (DEP01) before any
  production keys.