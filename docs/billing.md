# Subscription billing implementation

## Workspace and tenant model

`organizations` remains the existing ShopOS data tenant and represents one business workspace. `business_accounts` groups multiple workspaces for owner discovery and workspace creation. Account membership does not grant access to organization records; existing `organization_memberships`, branch assignments, and RLS continue to guard all workspace data.

Each workspace has one `workspace_subscriptions` row referencing a versioned plan. Invoices, payment attempts, captured payments, refunds, credit notes, plan changes, usage events, and audit rows carry the workspace organization ID. Historical invoice and seller/buyer/tax snapshots are immutable records of the values used at issue time.

## Plans and entitlements (2026-12-28)
For new onboarding: Essential ₹1,499, Advance ₹2,599, Enterprise ₹4,999 plus applicable GST per 12 months, no monthly checkout. Prior Startup price and 10,000-user gate superseded; preserve old plan versions and commitments. Existing trial behavior cannot bypass required merchant plan review/express consent and verified payment activation; owner must decide new trial transition. Industry feature entitlements and limits are versioned; mandatory core safety, compliance and access/export cannot be paywalled. Exact entitlement matrix, trial transition and upgrade commercial policies pending owner approval; examples at 18% configured GST ₹1,768.82/₹3,066.82/₹5,898.82. See [operational completeness](OPERATIONAL-COMPLETENESS.md), D-017 and S07–S12.
Merchant must view plan comparison/disclosures, terms/privacy/refund/renewal/hardware conditions and explicitly accept versioned terms. Server checks authenticated merchant actor and agreement version before checkout and activation. Record consent, price/tax/terms snapshot and payment proof; no staff acceptance.
All upgrade interest is routed via P12 CRM/coordinator/consultant in-person consultation and recommendation. E15 owns authenticated quote pricing/expiry/terms acceptance and verified upgrade transaction; no unrestricted direct upgrade checkout. Preserve prior subscription data, release new entitlements only after confirmed payment; emit unique eligible event to P12 commission ledger. Never hardcode unapproved commission percentage/proration/expiry policy.

Application access is checked by `can_access_workspace_application` and `has_workspace_entitlement` on the server. Business-record RLS includes the appropriate subscription entitlement. UI navigation and module configuration call the server application check to hide unavailable modules; these UI checks are not an authorization boundary. Plan features remain separate from workspace user roles.

Usage is recorded in `workspace_usage_events` with per-workspace idempotency. The generic `consume_workspace_usage` operation enforces configured limits; member and workspace creation also meter their respective quantities. A `NULL` configured limit means uncapped. Set numeric limits in the platform plan editor before relying on quota enforcement.

## Payment and invoice lifecycle

Cashfree is the approved subscription payment provider for the launch path. Checkout orders are created only by the authenticated Edge Function from server-calculated invoice paise. The browser receives only the public Cashfree key ID and order details.

- `create-subscription-order` starts a workspace-owner/admin checkout or resumes its pending attempt. Workspace subscription row locking serializes checkout starts; a service-only claim prevents concurrent Cashfree order creation for one attempt.
- Unknown order-creation results are reconciled by unique receipt through Cashfree's Fetch Orders API before another creation attempt.
- A provider order that was successfully created but left unpaid stays open and resumable. It is not automatically expired because the Cashfree Orders API does not provide a payment-blocking expiry/close field for these orders; automatic local expiration could allow a later provider capture with no valid subscription. The workspace keeps one pending order until it is paid or support reconciles it. Promotion reservations remain tied to that order to avoid exceeding an offer cap.
- `verify-subscription-payment` validates the Cashfree checkout HMAC against the stored order ID, fetches order and payment server-side, checks receipt, amount, currency, and captured status, then records payment through a service-only RPC.
- `cashfree-webhook` verifies the HMAC over the exact raw body and deduplicates on Cashfree's event ID. Capture processing is idempotent.
- Refund requests are platform-admin-only, bounded by captured balance, use Cashfree refund idempotency, and create a GST credit-note snapshot after provider confirmation.
- Platform administrators can publish time-bounded promotion codes with plan scope, percentage/fixed taxable discounts, and redemption caps. A workspace-owner checkout applies a promotion before order creation; its GST snapshot is recalculated from the discounted taxable value. A reservation is released on provider order failure and becomes redeemed only when payment is captured.
- GST is computed from plan and workspace billing snapshots. Intra-state tax is split CGST/SGST; inter-state tax is IGST. New annual bases use server-calculated configured tax; historical Startup snapshots remain immutable.

Cashfree supports UPI, cards, net banking, and other account-enabled methods through Checkout. The platform does not store card or UPI credentials.

## Lifecycle and operations

Cancellation and downgrades are scheduled to the subscription boundary. Grace periods and data-access grace are platform-configurable. `subscription-maintenance` must be invoked by a trusted scheduled job using `SUBSCRIPTION_MAINTENANCE_SECRET`; it never accepts browser user authorization. Expiry removes paid application access but preserves workspace business rows. Past-due workspaces can renew through a new verified annual checkout. Enterprise follows the new annual plan; any separate legacy contract commitment remains honored.

Platform administrators can manage plan versions, seller GST/address settings, grace policies, plan distribution, enterprise contracts, refunds, and subscription views in the platform billing console. Tenant billing details are saved under the existing `organization_business_settings` owner/admin policy before checkout.

## Required Supabase configuration and verification
Cashfree is the approved provider (D-013); legacy Razorpay configuration/function references are historical only. Inspect actual S04 adapter, official provider contract, environment variable names, signature format, event IDs, verification and deployed/staging state rather than assuming credentials or webhooks. Never commit secrets or expose them in Vite. Use server-only sandbox config; live gateway requires separate approval. The earlier implementation descriptions above are requirements/historical context, not proof of the current adapter. Q07 and S09 verify actual source, signatures, server fetch, amount/tenant/currency, deduplication, and refund/settlement paths. DEP02 needs hosted staging evidence. No production changes in this document.
Plan numeric quotas are intentionally configurable and initially unset where no approved numeric value was provided.
