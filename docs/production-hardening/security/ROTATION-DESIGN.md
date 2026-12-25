# SEC-12 — Secrets Rotation Design

**Requirement:** Secrets rotation mechanism — key versioning, rotation schedule, no hardcoded credentials.

## Current state

ShopOS does not embed provider credentials in client code or the repository:
- Supabase uses the public `anon` key only in the browser; `service_role` is never exposed to the client (E01).
- Payment provider (Cashfree, per D-013) uses sandbox credentials configured via environment variables / secrets manager, never committed to Git.
- No application-owned password hashing (Supabase Auth manages it — SEC-03 NOT_APPLICABLE).

## Rotation design

1. **Storage:** All secrets live in environment variables or the hosting platform's secrets manager (Vercel Environment Variables / Supabase secrets). None are committed to the repository.
2. **Versioning:** Provider credentials are referenced by environment variable name; rotation is performed by updating the secret value in the platform and redeploying. The app reads the current value at startup/runtime, so no in-app key versioning is required.
3. **Schedule:** Rotation on a defined cadence (e.g. every 90 days) and immediately on any suspected compromise. Rotation is an operational procedure, not an in-app feature.
4. **No hardcoded credentials:** A CI secret-scan step (SEC-10) runs `npm audit` and the codebase is reviewed for committed secrets before merge.
5. **Provider rotation:** When the payment provider rotates its webhook signing key or API key, the new value is configured in secrets, the webhook endpoint is re-registered, and both old and new values are accepted during a short overlap window to avoid failed verification.

## What is NOT implemented

- An in-app secrets manager or key-versioning service (not required; the hosting platform provides secret storage).
- Automatic credential rotation (requires provider support and owner approval; manual rotation via platform secrets is the current procedure).

## Owner approval required

Introducing real (non-sandbox) provider credentials or a managed secrets integration requires explicit owner approval (credential handling is a production/gate decision per AGENTS.md).
