# Subscription billing implementation

## Workspace and tenant model

`organizations` remains the existing ShopOS data tenant and represents one business workspace. `business_accounts` groups multiple workspaces for owner discovery and workspace creation. Account membership does not grant access to organization records; existing `organization_memberships`, branch assignments, and RLS continue to guard all workspace data.

Each workspace has one `workspace_subscriptions` row referencing a versioned plan. Invoices, payment attempts, captured payments, refunds, credit notes, plan changes, usage events, and audit rows carry the workspace organization ID. Historical invoice and seller/buyer/tax snapshots are immutable records of the values used at issue time.

## Plans and entitlements

The append-only plan catalog contains Free, Startup, Professional, Business, and Enterprise. Startup remains ₹499/month equivalent, billed annually at ₹5,988 plus GST. Professional and Business prices are unset until a platform administrator publishes a version. Enterprise is contract-priced. Plan entitlements, application IDs, usage limits, support, billing interval, and commitment settings are versioned with each plan.

### Current launch scope

As of 15 December 2026, the customer-facing launch path is limited to first-time business signups: a three-month trial and the single Startup offer at ₹499/month equivalent, charged as ₹5,988 plus 18% GST for 12 months upfront. Defer additional customer-facing billing rules and plan options until ShopOS exceeds 10,000 users. The broader billing infrastructure described below is already present in the repository; preserve its code and all billing records while keeping the rollout narrow. Revisit the broader rollout after the threshold is reached.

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
- GST is computed from plan and workspace billing snapshots. Intra-state tax is split CGST/SGST; inter-state tax is IGST. Startup's ₹5,988 annual base at 18% GST yields ₹1,077.84 GST and ₹7,065.84 payable.

Cashfree supports UPI, cards, net banking, and other account-enabled methods through Checkout. The platform does not store card or UPI credentials.

## Lifecycle and operations

Cancellation and downgrades are scheduled to the subscription boundary. Grace periods and data-access grace are platform-configurable. `subscription-maintenance` must be invoked by a trusted scheduled job using `SUBSCRIPTION_MAINTENANCE_SECRET`; it never accepts browser user authorization. Expiry removes paid application access but preserves workspace business rows. Past-due workspaces can renew through a new verified annual checkout. Enterprise renewals are handled by an authorized contract assignment.

Platform administrators can manage plan versions, seller GST/address settings, grace policies, plan distribution, enterprise contracts, refunds, and subscription views in the platform billing console. Tenant billing details are saved under the existing `organization_business_settings` owner/admin policy before checkout.

## Required Supabase configuration

Configure these Edge Function environment variables in the target Supabase project; never put secret values in the client build or repository:

- `RAZORPAY_KEY_ID` — public checkout identifier, returned to the browser only after server order creation.
- `RAZORPAY_KEY_SECRET` — server-only Razorpay API credential.
- `RAZORPAY_WEBHOOK_SECRET` — server-only HMAC secret for webhook verification.
- `SUBSCRIPTION_MAINTENANCE_SECRET` — server-only bearer value for the scheduled maintenance endpoint.

The project must also provide the standard `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` Edge Function environment values. Configure Razorpay webhooks for `payment.captured`, `payment.failed`, `refund.processed`, and `refund.failed`. Configure a scheduled invocation for `subscription-maintenance`. No credentials, hosted migration, webhook, payment, or production action was performed by this implementation task.

## Verification limits and open configuration

Local PGlite verifies migration behavior and tenant/RLS flows, while Vitest verifies Razorpay HMAC and adapter request behavior. The repository environment does not have the Supabase CLI or Deno installed, and no Razorpay test credentials or hosted project were provided; Edge Functions have not been deployed or exercised against Razorpay Test Mode. Hosted migration preflight, webhook configuration, scheduled invocation, and a Test Mode payment/refund smoke test remain release tasks.

Plan numeric quotas are intentionally configurable and initially unset where no approved numeric value was provided.
