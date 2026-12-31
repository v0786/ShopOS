# UDBHAV.AI — ShopOS Admin Portal

This is an independent Vite application and Node host. Its entry point is `admin/index.html`. The existing merchant entry point stays at the repository root. Both use the same Supabase Auth, PostgreSQL policies, workspace lifecycle, E15 subscriptions and DB05 CRM. The installation host stores only setup state and configuration history in a private SQLite file. It does not copy merchant records or issue its own login credentials.

## Prepare an isolated installation

1. From the repository root, install the locked dependencies with `npm ci`. Use Node 24 or later with `node:sqlite`. Install once at the root. The portal uses the root dependency tree.
2. Choose an approved isolated Supabase project. An existing ShopOS project must already have its own data and verified migration history. A newly provisioned project must first receive the reviewed ShopOS baseline. Do not redirect an existing merchant deployment to an empty project.
3. Review the migration ledger against the files in `supabase/migrations`. Take a recoverable backup before any authorized hosted change. For an isolated local Supabase stack, inspect the pending list with `supabase migration list --local`, then apply approved pending migrations with `supabase migration up --local`. Inspect differences before running migration tools against any other target. Never run test bootstrap SQL, seed scripts or reset commands on hosted projects.
4. Apply the portal migrations in ascending order after DB05 and the subscription checkout contracts. The required files are `20270112000001_admin_portal.sql`, `20270112000002_admin_inbox.sql` and `20270112000003_admin_finance_review.sql`. The inbox migration links existing DB05 leads by ID and adds a trigger for new ones. The wizard checks compatibility. No browser endpoint accepts SQL or applies DDL.
5. Provision a dedicated, email-verified owner in Supabase Auth through trusted operator access. Use the existing platform admin if already provisioned. Confirm its UUID in `public.platform_admins.user_id`. A verified owner on a fresh isolated installation may be associated by the database operator with the following parameterized statement. Never give a merchant a grant via registration or metadata.

```sql
insert into public.platform_admins (user_id)
select id from auth.users where id = $1::uuid and email_confirmed_at is not null
on conflict (user_id) do nothing;
```

6. Enable authenticator-app MFA in the shared Auth project. Allow the exact portal origin and its `/?recover=1` redirect for password recovery and invitations. Retain merchant redirect URLs. Configure email delivery separately before testing real invitations. The portal has no signup form.
7. Copy `admin/.env.example` to a private file **outside the repository**. Set file permissions to owner-only. Set the exact public origin without a trailing slash, a persistent absolute state path outside the web root, the approved HTTPS project URL, and verified owner UUID. Use a random single-use token with at least 32 bytes of entropy, generated in a private terminal. Never put it in a URL or a client environment variable. The token can be generated with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
8. Use a Supabase **publishable** key starting with `sb_publishable_` in the wizard. Do not provide a database password or service-role key. A live Auth invitation requires independently authorized server-side `PORTAL_INVITES=enabled` and a private server service key. Leave both disabled for sandbox work. Provider reference variables record availability only.

## Build and run

Run from the repository root.

```sh
npm --prefix admin run build
npm --prefix admin test
node --env-file="$HOME/.config/shopos/portal.env" admin/server.mjs
```

Open the exact configured origin. The local default in the template is `http://127.0.0.1:4180`. Keep the same hostname throughout setup. The host only serves the compiled index, its JS, CSS and fonts, and the explicit same-origin JSON endpoints. It never serves the repository, environment file or installation store.

### First use

Unlock with the one-time token, test the project connection, enter the two hostnames and company details, and sign in as the pre-provisioned owner. Enroll a TOTP authenticator or verify an existing one. Enter owner contact details, choose optional integration requests, review and finish. The browser returns to sign-in. Owner verification must be less than five minutes old when saving.

The host consumes the setup token at unlock. It keeps a one-hour, HttpOnly, same-site setup cookie and saves each completed step. To resume after losing the cookie, rotate the setup token in the private server environment and restart against the **same** installation file. On completion, remove the environment token. A new token cannot reopen a completed installation. Never discard the store to repair login.

Settings reuses the setup forms. Review an earlier version under Configuration history and verify with a fresh authenticator code to save it. Restoring preferences retains the approved connection. The history is private to the pinned owner. Concurrent edits require reloading. Switching projects requires an explicit owner-approved migration, reconciliation of identity, grants and data, and coordinated configuration of both deployments. The server rejects a mismatched project.

## How the two applications connect

- `/#/connect` accepts new business enquiries, including from prospects with no account. Use this link on an existing contact page. The authenticated sales team sees them in Connection Requests. The public RPC is `portal_enquiry(p_details, p_id, p_manual=false)`. Supply a new UUID per submission, reuse it on retries, and send business, contact, phone, email, category and description. The form in `src/admin/inbox/Enquiry.tsx` is the payload reference. Public callers get a reference only.
- Merchant dashboard → Help & feedback calls `portal_feedback` and `portal_my_cases`. Replies and ratings use `portal_case_reply`. Only the author with current membership sees merchant-visible messages. Screenshots accept PNG up to 512 KiB. Advise users to redact confidential information. Private notes stay in the staff queue.
- Sales leads and cases use scoped RPCs with explicit assignment and revision checks. The UI lists 50 per page. Exports are page-scoped and audited. Notifications show urgent items and upcoming or overdue meetings and follow-ups. No reminder messages are sent externally.
- The existing platform grant permits the founder role. Other staff receive one scoped grant through Employees. Invitations alone grant no access. Only the pinned owner controls installation settings. A signed-in staff member with a merchant account still needs explicit portal access and MFA. Staff suspension is checked by the new RPCs on every request. The shell refreshes authority every 30 seconds and requests local sign-out after idle time. For emergencies also revoke Auth sessions. Existing signed access tokens may remain valid until expiry.
- Sales and support staff see assigned work. Operations has cross-workspace intake and account management. HR sees organization and attendance. Technical users see diagnostic aggregates. Finance sees subscription summaries and the payment register. No medical, retail invoice or customer ledgers are queried. Separate existing platform controls are reused for founder diagnostics and lifecycle actions.
- ARR sums current active annual base amounts. MRR divides that amount by twelve. Actual collections sum currently captured checkout totals in the selected window. These figures may include sandbox records. Pricing and entitlements come from the existing versioned catalogue. The approved annual tiers are Essential ₹1,499, Advance ₹2,599 and Enterprise ₹4,999 plus applicable GST. The portal does not seed, replace or reprice a catalogue.
- Finance can link an **existing** external invoice reference to a matched capture and review pending orders. Refund requests require matching payment-event evidence. The requester cannot review their own request. Referral does not transfer money. Commission rows are read from the existing ledger.

## Deployment and rollback

Use a single long-running Node process behind a trusted TLS reverse proxy with a durable private volume. Deploy the built `admin/dist`, `admin/server.mjs` and its installed Supabase JS dependency. Run the host with the private environment injected. A static-only host or ephemeral function will lose installation state. Limit requests at the proxy and API gateway, preserve Origin, and never log credentials, cookies or authorization headers.

Set `PORTAL_DOMAINS` to the approved comma-separated hostnames. An authorized DNS operator can add the supplied TXT proof at `_shopos.<hostname>` and point the admin name to the reverse proxy. The checker verifies TXT ownership, then the TLS certificate. It does not edit DNS, provision a certificate or change the active origin. Changing an active hostname also requires updating Auth redirects, the proxy, TLS and `PORTAL_ORIGIN`. Keep the merchant hostname unchanged unless separately authorized.

Back up the private state file with SQLite-aware tooling or while stopped and encrypt the backup. Preserve the latest completed installation marker when reverting frontend artifacts. Restore preferences through Settings. Roll back application binaries to the previous compatible build, keep additive tables, and use reviewed forward corrections for data issues. Rehearse recovery in isolation.

## Release limits

No live deployment, provider activation, tax issuance, refund execution or database replacement is included. Provider checkboxes record requests. Status depends on available telemetry. Churn requires historical snapshots. Navigation supports English, Hindi and Marathi, with English remaining in detail forms. Knowledge articles are built in. Live MFA, domain ownership, email delivery, payment settlement, backup restoration, complete localization, provider integrations and responsive device acceptance require further verification. Existing shared platform RPCs retain their previous authentication contract. Review them separately before enforcing an installation-wide MFA policy. Q09 and DEP03 remain mandatory.
