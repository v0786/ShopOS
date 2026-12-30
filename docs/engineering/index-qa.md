# Current source index — qa

Pinned to 8c5d0e16e355ddd8e7134e0e3e6c3839c69a31a9. Static TypeScript AST; line numbers may drift after edits. Use the actual source and its callers. Imports include external modules; symbols include local declarations and types. Not a reachability or semantic proof. See [runbook](README.md).

### [`src/app/App.routes.test.tsx:1`](../../src/app/App.routes.test.tsx#L1) (178 lines)

Imports/re-exports: `@testing-library/jest-dom/vitest`, `vitest`, `@testing-library/react`, `./App`

Test descriptions (declared, not pass evidence):
- L85 App route smoke/guard wiring (U01.01)
- L86 renders SignInScreen at /login without missing EmailVerifiedScreen import crash
- L94 renders CreateAccountScreen at /register
- L102 does not grant a session or workspace access from /login?email_verified=1 alone
- L111 renders informational email-verified screen when unauthenticated with email_verified marker
- L120 keeps platform route denied for non-platform users
- L131 gates healthcare demo route: unavailable for wrong access, DEV synthetic demo for active clinic access


### [`src/app/LazyRoute.test.tsx:1`](../../src/app/LazyRoute.test.tsx#L1) (123 lines)

Imports/re-exports: `@testing-library/jest-dom/vitest`, `vitest`, `@testing-library/react`, `react`, `./LazyRoute`

Test descriptions (declared, not pass evidence):
- L10 PERF-10 — Route-level code splitting (LazyRoute)
- L11 renders the lazily-loaded component once the chunk resolves
- L19 renders fallback element when provided
- L31 passes locale prop to the loaded route component
- L45 selects an explicit named export when module has multiple function exports
- L58 throws a clear error when exportName is missing or invalid
- L81 keeps lazy component identity stable across re-renders for same loader+exportName
- L100 surfaces load rejection through error boundary (no silent bad render)


### [`src/app/accessibility.test.tsx:1`](../../src/app/accessibility.test.tsx#L1) (127 lines)

Imports/re-exports: `@testing-library/jest-dom/vitest`, `@testing-library/react`, `vitest`, `./providers/workspace-provider`, `./router`, `./shell/Shell`, `./routes/dashboard`, `./routes/login`, `./routes/onboarding`

Test descriptions (declared, not pass evidence):
- L73 contains focus in the mobile drawer and restores it on Escape
- L93 exposes the selected dashboard view and dismisses the account menu by keyboard
- L109 exposes required sign-in credentials and their autocomplete purposes
- L116 announces selected industry and focuses each new form heading


### [`src/app/platform.test.tsx:1`](../../src/app/platform.test.tsx#L1) (67 lines)

Imports/re-exports: `@testing-library/jest-dom/vitest`, `@testing-library/react`, `vitest`, `../data/testDb`, `./App`

Test descriptions (declared, not pass evidence):
- L36 denies a tenant owner even with platform flags in client storage
- L45 allows an admin without membership to retry, filter and confirm a reasoned change


### [`src/app/workspace.integration.test.tsx:1`](../../src/app/workspace.integration.test.tsx#L1) (328 lines)

Imports/re-exports: `@testing-library/jest-dom/vitest`, `@testing-library/react`, `vitest`, `../data/testDb`, `../shared/i18n/format`, `./App`

Test descriptions (declared, not pass evidence):
- L72 provisions one grocery business with module dependencies and shows its server trial and scoped search
- L115 ignores forged module rights and blocks a staff deep link before requesting report data
- L132 rejects stale tenant hints and requests reports only for the selected authorized branch and period
- L166 validates onboarding dependencies, GST/phone/payment rules, and duplicate slug errors
- L218 switches across two workspaces, emits workspace change events, and preserves clinic privacy
- L290 blocks expired trial workspace in UI while preserving workspace switcher recovery


### [`src/config/env.test.ts:1`](../../src/config/env.test.ts#L1) (53 lines)

Imports/re-exports: `vitest`, `./env`

Test descriptions (declared, not pass evidence):
- L4 parsePublicEnv
- L5 returns the configured public Supabase URL and anon key
- L17 rejects missing public configuration
- L23 rejects a missing public anon key
- L31 returns only the public settings when other environment values exist
- L44 rejects a malformed Supabase URL


### [`src/data/clinic.test.ts:1`](../../src/data/clinic.test.ts#L1) (163 lines)

Imports/re-exports: `vitest`, `@electric-sql/pglite`, `./testDb`

Test descriptions (declared, not pass evidence):
- L12 P10 Clinic — patients, doctors, visits, prescriptions
- L42 schema isolation
- L43 creates clinic domain tables and RLS
- L61 patients
- L62 owner creates a patient in their org and branch (RLS allowed)
- L70 denies cross-tenant patient read (Star cannot see Apex patient)
- L78 denies staff creation of patients in a branch they are not assigned to
- L92 patient consent (append-only ledger)
- L93 records consent and reads it back for an entitled member
- L107 doctors
- L108 owner creates a clinic doctor linked to a shared service_resource
- L126 visits and prescriptions
- L127 owner creates a visit and a prescription linked to it
- L150 denies cross-tenant visit read


### [`src/data/crm.test.ts:1`](../../src/data/crm.test.ts#L1) (202 lines)

Imports/re-exports: `vitest`, `@electric-sql/pglite`, `./testDb`

Test descriptions (declared, not pass evidence):
- L13 E09 CRM/customer ledger primitives
- L56 owner can create and read a branch-linked customer
- L69 staff can read/create only assigned-branch customers (D-010)
- L95 denies cross-tenant customer access
- L105 archives customer (no permanent delete) and blocks modifications
- L123 enforces credit limit policy for ledger writes (D-008)
- L154 rejects credit when no owner-approved limit is set
- L161 prevents staff from setting credit limit and enforces branch access on ledger
- L173 keeps ledger append-only and idempotent


### [`src/data/database.test.ts:1`](../../src/data/database.test.ts#L1) (1629 lines)

Imports/re-exports: `vitest`, `@electric-sql/pglite`, `./testDb`

Test descriptions (declared, not pass evidence):
- L19 ShopOS Database, Multi-Tenancy Security, and Workspace Configuration
- L46 Foundation schema installation
- L47 applies phase1 migration and creates all core tables
- L63 installs RLS helper functions
- L79 Seed data integrity
- L80 seeds two organizations with multiple stores
- L93 seeds memberships with active and deactivated statuses
- L108 Cross-tenant RLS denial
- L109 denies cross-organization store read
- L117 denies cross-organization store insertion
- L124 scopes an authenticated request to a transaction and resets on error
- L133 installs the product table
- L140 isolates an anonymous request inside a transaction that already has a JWT
- L149 Role-based access
- L150 allows owner to read own organization
- L157 denies deactivated membership all access
- L164 allows platform admin to select platform_admins
- L171 denies unregistered user all access
- L179 Composite FK integrity
- L180 prevents cross-organization store assignment
- L189 DB04 — migration compatibility and index verification
- L190 applies migrations cleanly from empty isolated DB with no errors
- L201 indexes exist on tenant/branch lookup columns
- L216 two unrelated tenants are fully isolated by RLS
- L228 A02 — create_organization_with_store atomic RPC
- L229 creates org, owner membership, store, and assignment atomically
- L255 rejects duplicate slug (atomic rollback, no partial org)
- L276 A03 — staff roles and branch permissions
- L277 allows an owner to add an existing user, and verifies the membership
- L289 rejects a new membership without an auth account
- L296 denies staff from creating memberships (least privilege)
- L303 allows owner to deactivate a membership
- L312 denies deactivated membership all access
- L319 restricts staff to assigned stores only
- L328 denies staff access to unassigned branch store
- L336 denies platform admin direct cross-tenant reads
- L343 E16 — audit and activity engine
- L344 keeps direct audit writes internal and allows authorized reads
- L368 denies DELETE on audit_events (append-only)
- L374 allows member to read own org audit events
- L379 denies cross-tenant audit event read
- L385 S01 — trial and plan contract
- L386 lists active subscription plans (public read)
- L391 Startup plan has annual base amount ₹5,988 and monthly equivalent ₹499
- L405 plan versions are immutable (no UPDATE on posted versions)
- L414 S03 — server entitlement enforcement
- L415 workspace subscription references exact plan version
- L427 E04 — product/service catalogue
- L428 creates a product scoped to organization with SKU/barcode uniqueness
- L445 rejects duplicate SKU within same organization
- L468 denies cross-tenant product read
- L481 allows owner to read own organization products
- L498 requires GST rate for taxable products
- L511 Q02 — RLS and auth security suite
- L512 denies anon role all tenant table access
- L522 denies cross-organization customer read
- L533 denies cross-organization supplier read
- L544 denies cross-organization stock_receipts read
- L552 denies cross-organization sales read
- L560 denies staff access to unassigned store inventory
- L569 denies storage object cross-tenant read
- L577 denies audit_events cross-tenant write via direct insert
- L588 denies stock_movements direct mutation (append-only, RPC-only)
- L600 blocks role escalation: staff cannot update organization settings
- L609 allows owner to update own organization business settings
- L618 platform admin cannot write to platform_admins via client
- L624 no service-role secret exposed in client env parsing
- L639 E05A — stock ledger and movements
- L653 posts a stock receipt atomically: receipt, lines, inventory, movements, audit
- L714 rejects duplicate stock receipt idempotency key
- L736 denies stock receipt posting to staff (least privilege)
- L749 posts a stock adjustment and rejects negative stock
- L779 posts a stock transfer between stores atomically
- L823 rejects stock transfer with insufficient source stock
- L835 E05B — inventory policies and reconciliation
- L876 adds batch_number, expiry_date and cost_basis columns to inventory_units
- L894 adds cost_basis column to store_inventory
- L905 creates an inventory unit with batch, expiry and cost basis
- L920 rejects an invalid IMEI (not 15 digits)
- L931 enforces IMEI uniqueness per organization
- L944 enforces serial number uniqueness per organization
- L957 denies staff from creating inventory units (least privilege)
- L967 reserves and releases inventory units atomically
- L1009 rejects reserving an already-reserved unit
- L1036 get_expiring_stock returns units expiring within the lookback window
- L1060 get_expiring_stock excludes reserved units
- L1086 get_reorder_alerts returns store_inventory below reorder level
- L1116 denies staff from reorder alert and expiry reads on unassigned store
- L1125 E07A — invoice/tax engine
- L1154 calculates intra-state tax as CGST + SGST (half each)
- L1169 calculates inter-state tax as IGST (full amount)
- L1184 applies discount before tax
- L1198 rounds tax half-up to paise per line
- L1209 rejects invalid GST rate
- L1215 rejects negative unit price
- L1221 generates invoice number with branch series and financial year
- L1238 uses different invoice series for different stores in same org
- L1250 creates sale_invoices table with tax snapshot columns
- L1271 denies cross-tenant sale_invoice read
- L1279 denies direct insert on sale_invoices (RPC/trusted path only)
- L1292 E06A — cart and sale contract
- L1325 posts a sale atomically with server-derived totals, stock deduction, movements and audit
- L1398 rejects sale with insufficient stock (negative-stock rule, D-007)
- L1424 rejects duplicate sale idempotency key
- L1448 denies sale posting to staff without access to the target store
- L1464 rejects unknown or inactive product
- L1477 applies discount before tax with half-up paise rounding (server-derived)
- L1496 records an audit event and invoice snapshot for the posted sale
- L1531 E05A — stock ledger and movements
- L1532 creates a product and records an auditable stock movement
- L1577 denies cross-tenant stock movement read
- L1584 denies platform admin raw stock movements across tenants
- L1592 E09 — CRM/customer ledger primitives
- L1593 creates a customer scoped to organization
- L1606 denies cross-tenant customer read
- L1613 allows owner to read own organization customers


### [`src/data/eligible-lot-stock.test.ts:1`](../../src/data/eligible-lot-stock.test.ts#L1) (329 lines)

Imports/re-exports: `node:crypto`, `vitest`, `@electric-sql/pglite`, `./testDb`

Test descriptions (declared, not pass evidence):
- L28 E05B.01 eligible-lot stock consumption safety
- L133 positive: FEFO sale consumes earliest non-expired, non-quarantined lots with exact allocations/movements
- L155 negative: expired-only stock blocks post_sale atomically (no aggregate deduction, no allocation, no movement)
- L174 negative: quarantined-only stock blocks post_sale atomically
- L185 negative: mixed eligible + expired/quarantined stock consumes ONLY eligible lots
- L206 negative: expired/quarantined lot cannot be re-enabled by transfer to another branch
- L242 positive: approved write-off/disposal of expired or quarantined stock still works
- L268 positive: sale return restores original lots and does not make expired lot sale-eligible
- L303 negative: cross-tenant / unauthorized quarantine or consumption denied


### [`src/data/export.test.ts:1`](../../src/data/export.test.ts#L1) (27 lines)

Imports/re-exports: `vitest`

Test descriptions (declared, not pass evidence):
- L7 P14 I01 — Export and printing
- L8 export formats
- L9 export format types are valid
- L18 invoice snapshot RPC
- L19 get_invoice_snapshot RPC is documented


### [`src/data/files.test.ts:1`](../../src/data/files.test.ts#L1) (196 lines)

Imports/re-exports: `vitest`, `@electric-sql/pglite`, `./testDb`

Test descriptions (declared, not pass evidence):
- L17 E17 — File and document engine
- L60 allows owner to register and read tenant-scoped file metadata
- L73 allows admin to manage/register files (owner/admin manage per D-010)
- L83 allows assigned staff to register/read linked branch file metadata only
- L95 denies staff access to unassigned branch file metadata (D-010)
- L111 denies staff registration for an unassigned branch
- L115 denies staff registration for org-level (unlinked) records
- L123 rejects disallowed MIME type and oversize file
- L134 archives file metadata (soft-delete) and does not hard delete
- L158 enforces tenant isolation for reads and registration (cross-tenant denied)
- L188 rejects path/org mismatch (prevents cross-tenant path spoofing)


### [`src/data/financial.test.ts:1`](../../src/data/financial.test.ts#L1) (435 lines)

Imports/re-exports: `node:crypto`, `vitest`, `@electric-sql/pglite`, `./testDb`

Test descriptions (declared, not pass evidence):
- L19 Q03 — Financial/inventory correctness suite (stock, sales and refunds)
- L56 Q03.1 — Decimal precision: fractional quantity × unit price
- L57 stores fractional quantity exactly as numeric(14,4) with no float drift
- L99 repeated fractional additions accumulate exactly (0.1000 × 3 = 0.3000)
- L123 Q03.2 — Concurrent posting on same stock (atomic, one succeeds)
- L124 serializes stock adjustments so only one concurrent write can go negative
- L162 Q03.3 — Replayed idempotency key (no duplicate stock movement)
- L163 rejects a duplicate stock receipt idempotency key with no duplicate inventory
- L203 Q03.4 — Stock movement audit (actor, time, reason, source/destination)
- L204 every quantity change has actor, timestamp, reason, movement type, source type and id
- L318 Q03.5 — Atomic sale rollback
- L319 rejects insufficient stock and uncovered balances, then rolls back all rows after a late failure
- L353 Q03.6 — Partial returns and proportional tender refunds
- L354 requires verified UPI and allocates successive ₹200 and ₹100 returns 60:40 exactly once
- L406 Q03.7 — No double refund or unauthorized reversal
- L407 guards the remaining ₹300 after two refunds and rejects cross-tenant, staff and expired access


### [`src/data/grocery.test.ts:1`](../../src/data/grocery.test.ts#L1) (595 lines)

Imports/re-exports: `node:crypto`, `vitest`, `@electric-sql/pglite`, `./testDb`, `../modules/catalogue/types`, `../industries/grocery/service`, `../industries/grocery/types`

Test descriptions (declared, not pass evidence):
- L30 P07 G01 — grocery catalogue & batch stock adapter
- L66 catalogue adapter (pure)
- L67 validates grocery units and formats fractional quantities
- L79 batch receipt via the shared E05A contract
- L80 owner receives batch stock: aggregate + FEFO batch + movement + audit
- L131 loose lines update aggregate stock without batch rows
- L156 rejects an expiry date without a batch number
- L169 idempotency and validation
- L170 replays the same idempotency key without double-posting stock
- L201 rejects idempotency key reuse with a different payload
- L224 rejects empty receipts and non-positive lines at the service layer
- L245 authorization matrix
- L246 denies cross-tenant receipt (Star owner cannot post into Apex)
- L258 denies staff receipt posting and unassigned-branch batch reads
- L288 lists expiring batches within the requested window only
- L311 alert, reporting and purchase-return RPC contracts
- L323 get_low_stock_alerts returns a product drained to its reorder level
- L360 get_finance_reconciliation and get_collections_report execute for the org
- L421 post_purchase_return with the published signature credits the supplier ledger
- L505 end-to-end acceptance: receive, sell fractional, reconcile


### [`src/data/mobileAcceptance.test.ts:1`](../../src/data/mobileAcceptance.test.ts#L1) (306 lines)

Imports/re-exports: `node:crypto`, `@electric-sql/pglite`, `vitest`, `../industries/mobile/types`, `./testDb`

Test descriptions (declared, not pass evidence):
- L31 M04 · mobile sales and service acceptance
- L89 scopes unique IMEI and normalized serials to the business and rejects wrong identifier types
- L116 rolls back an entire purchase and its payable after a late duplicate and replays an exact receipt once
- L146 honors reservations, rejects foreign units, wrong tenders and repeated lines without partial sales
- L167 reconciles a device and accessory to E14 after returning the correct line exactly once
- L199 preserves the original warranty after a return and resale, including a non-sellable second return
- L226 separates recording cash from confirmation and never refunds a pending payment
- L241 protects invoice, warranty and repair references and enforces the linked open job return lock
- L271 checks a branch, industry, enabled modules and current entitlement before serving even an exact replay
- L288 blocks standalone tracked receipts, phantom units and supplier reversals without a device


### [`src/data/mobileRepairs.test.ts:1`](../../src/data/mobileRepairs.test.ts#L1) (181 lines)

Imports/re-exports: `@electric-sql/pglite`, `vitest`, `../industries/mobile/repairs`, `./testDb`

Test descriptions (declared, not pass evidence):
- L17 P08 M03 repair jobs
- L62 uses the workspace owner as an available technician before a profile exists
- L76 checks technician eligibility, approval evidence, state order and replay identity
- L111 deducts whole parts by one audited adjustment, rolling back invalid usage
- L145 prevents incorrect customer and file links and hides private details from staff
- L163 denies unrelated roles, unassigned branches, direct table reads and disabled CRM


### [`src/data/notifications.test.ts:1`](../../src/data/notifications.test.ts#L1) (231 lines)

Imports/re-exports: `vitest`, `@electric-sql/pglite`, `./testDb`

Test descriptions (declared, not pass evidence):
- L13 E13 — Notifications and communication
- L69 enqueues a sandbox outbox event for owner/admin
- L89 dedupe prevents duplicate outbox event for same org/store/dedupe key
- L103 opt-out blocks/marks send appropriately
- L128 records retry/failure status transitions (sandbox)
- L161 marks sent and prevents invalid resend transition
- L183 enforces tenant isolation and staff access rules (D-010)


### [`src/data/pharmacy-dispense-authority.test.ts:1`](../../src/data/pharmacy-dispense-authority.test.ts#L1) (205 lines)

Imports/re-exports: `node:crypto`, `vitest`, `@electric-sql/pglite`, `./testDb`

Test descriptions (declared, not pass evidence):
- L21 PH04.01 pharmacy dispense authority
- L99 positive: pharmacist/admin records dispensing only against verified sale allocation; inventory batch remains single quantity truth
- L135 negative: unauthorized role, wrong tenant/branch, forged actor, and missing/mismatched refs are denied
- L165 negative: expired/quarantined lot, nonpositive qty, and direct DML are denied


### [`src/data/pharmacy.test.ts:1`](../../src/data/pharmacy.test.ts#L1) (86 lines)

Imports/re-exports: `vitest`, `@electric-sql/pglite`, `./testDb`

Test descriptions (declared, not pass evidence):
- L18 P17 PH02/PH03 — Pharmacy medicine catalogue and batch/expiry adapter
- L40 schema isolation
- L41 creates pharmacy domain tables and RLS
- L55 medicines
- L56 owner creates a medicine in their org and branch (RLS allowed)
- L64 denies cross-tenant medicine read
- L77 prescriptions
- L78 owner creates a prescription linked to a medicine


### [`src/data/platform.test.ts:1`](../../src/data/platform.test.ts#L1) (147 lines)

Imports/re-exports: `vitest`, `@electric-sql/pglite`, `./testDb`

Test descriptions (declared, not pass evidence):
- L11 SA04 platform authority, diagnostics and lifecycle
- L39 rejects platform reads and actions for %s
- L47 restricts support to minimized workspace summaries, never tenant membership
- L64 records scoped diagnostics with immutable actor and reason
- L74 rejects missing rationale, unknown modules and attempts to approve payments
- L86 enforces feature overrides server-side, independently of workspace suspension
- L107 blocks catalogue writes when inventory is disabled and preserves existing data
- L126 rolls back workspace controls if the audit event cannot be written
- L133 reports pending review and paid expiry without granting access by enabling the workspace


### [`src/data/qr-customer-ordering.test.ts:1`](../../src/data/qr-customer-ordering.test.ts#L1) (293 lines)

Imports/re-exports: `vitest`, `@electric-sql/pglite`, `./testDb`

Test descriptions (declared, not pass evidence):
- L14 QR Customer Ordering — schema, RLS and tenant isolation
- L28 Schema installation
- L29 creates all QR customer ordering tables
- L50 installs RLS on all new tables
- L67 CRUD and tenant isolation
- L93 owner can create and read own org floor, table, token
- L100 staff can read own org tables
- L107 cross-tenant staff cannot read another org tables
- L114 anon reads only active tables via RLS
- L121 staff cannot create tables in another org
- L132 anon cannot insert a qr token
- L143 qr token values are non-guessable (not raw ids)
- L153 Public RPCs (anon access)
- L205 anon can validate a valid QR token
- L214 anon validation rejects invalid token
- L222 anon can browse the active, available public menu
- L231 anon cannot browse inactive or unavailable products
- L241 anon can fetch the public menu for an open session
- L249 get_public_menu returns empty for a closed session
- L259 get_public_menu returns modifier groups for customization
- L271 anon can join an open dining session
- L281 joining a closed session is rejected


### [`src/data/restaurant.test.ts:1`](../../src/data/restaurant.test.ts#L1) (349 lines)

Imports/re-exports: `vitest`, `@electric-sql/pglite`, `./testDb`, `../modules/catalogue/types`, `../industries/restaurant/service`

Test descriptions (declared, not pass evidence):
- L26 P09 R01 — restaurant menu & ingredient receipt adapter
- L105 menu catalogue read
- L106 owner-built categories, modifiers and recipe units read back via getMenuItems
- L169 denies cross-tenant menu reads (Star owner sees no Apex menu)
- L183 hides unavailable and other-branch items from the menu
- L201 ingredient stock receipt via the shared E05A contract
- L202 owner receives an ingredient with batch/expiry: aggregate + FEFO batch + movement + audit
- L257 applies documented defaults when invoice fields are omitted and resolves supplier by id
- L290 denies cross-tenant and unassigned-branch receipts
- L312 replays the same idempotency key without double-posting stock


### [`src/data/salon.test.ts:1`](../../src/data/salon.test.ts#L1) (324 lines)

Imports/re-exports: `vitest`, `@electric-sql/pglite`, `./testDb`, `../modules/salon/service`

Test descriptions (declared, not pass evidence):
- L37 P11 L01 — Salon scheduling via E12 (services, staff, collision-safe bookings)
- L88 owner lists salon services and staff for the branch
- L110 books an appointment with the correct duration window
- L141 rejects an overlapping booking for the same staff with SLOT_CONFLICT
- L175 allows adjacent bookings where endsAt equals the next startsAt
- L196 reschedules to a free slot, allows its own slot, and rejects an occupied one
- L244 cancelling frees the slot for rebooking
- L283 denies cross-tenant booking and reads (Star cannot touch Apex)
- L305 denies staff booking or reading in a branch they are not assigned to


### [`src/data/testDb.ts:1`](../../src/data/testDb.ts#L1) (74 lines)

Imports/re-exports: `node:fs`, `node:path`, `@electric-sql/pglite`


### [`src/industries/healthcare/route.test.tsx:1`](../../src/industries/healthcare/route.test.tsx#L1) (136 lines)

Imports/re-exports: `@testing-library/jest-dom/vitest`, `vitest`, `@testing-library/react`, `./route`, `./state/HCContext`

Test descriptions (declared, not pass evidence):
- L49 HealthcareRoute C06.01 guard
- L50 renders synthetic demo only for DEV + authenticated clinic workspace with active access
- L56 blocks non-clinic workspace
- L66 blocks when active access is missing
- L75 blocks when workspace/store context is missing
- L81 blocks in non-DEV builds even for authorized clinic workspace
- L89 HC demo storage scoping
- L90 uses a tenant/branch/user/role scoped key (no global ./healthcare key)
- L100 does not read another tenant/branch scope and clears invalid payloads
- L126 clearAllHealthcareDemoState removes scoped demo keys only by prefix


### [`src/industries/restaurant/service.supabase.test.ts:1`](../../src/industries/restaurant/service.supabase.test.ts#L1) (308 lines)

Imports/re-exports: `vitest`, `./service.supabase`

Test descriptions (declared, not pass evidence):
- L38 restaurant Supabase production adapter (R01.01)
- L44 issues scoped menu reads (org/store/category + active/available) and maps menu rows
- L161 calls post_stock_receipt via named supabase.rpc with the exact 9-arg contract and deterministic hash
- L224 rejects missing/invalid actor, org/store/category and does not query Supabase
- L234 rejects invalid receipt lines (empty, nonpositive qty/cost, expiry without batch) before RPC
- L270 propagates Supabase query/RPC errors honestly
- L293 keeps org/store isolation in parameters (no cross-tenant/store bleed, no execute_sql)


### [`src/modules/payments/cashfree-sandbox.test.ts:1`](../../src/modules/payments/cashfree-sandbox.test.ts#L1) (477 lines)

Imports/re-exports: `vitest`, `@electric-sql/pglite`, `../../data/testDb`, `./cashfree-sandbox.service`, `../integrations/service`

Test descriptions (declared, not pass evidence):
- L36 S04 — Cashfree sandbox subscription checkout and verification
- L116 creates a sandbox checkout order with server-calculated Startup amount (owner only)
- L143 is idempotent: same key + same authoritative plan returns existing order without side effects
- L171 rejects request hash/plan mismatch for the same idempotency key
- L188 denies cross-tenant checkout (Apex owner cannot order for Star org)
- L198 denies unauthenticated checkout actor
- L208 denies merchant staff from creating checkout directly (RPC permission/authorization)
- L217 denies merchant admin from creating checkout directly (owner-only)
- L226 records a verified subscription payment event as trusted service_role with idempotency
- L276 denies direct payment recording by merchant owner/staff/anon (must use trusted service boundary)
- L305 rejects altered amount / unknown order / wrong status at trusted boundary
- L339 rejects duplicate event_id replay with different payload and prevents cross-tenant event-id probing
- L392 verifies a valid signed Cashfree webhook using trusted service role and records idempotently
- L435 skips a webhook with an invalid signature (no side effects)
- L460 denies webhook capture path when DB client is not service_role


### [`src/modules/phase0.integration.test.ts:1`](../../src/modules/phase0.integration.test.ts#L1) (780 lines)

Imports/re-exports: `vitest`, `@electric-sql/pglite`, `../data/testDb`, `./stock/service`, `./purchasing/service`, `./sale/service`, `./crm/service`, `./finance/service`, `./scheduling/service`, `./notifications/service`, `./files/service`, `./integrations/service`, `./reports/service`, `./entitlements/service`, `./registry`

Test descriptions (declared, not pass evidence):
- L30 Phase 0 Shared Backend — EQA, Q02 Security & Q03 Financial Correctness
- L53 publishes complete stable E01–E18 registry contract
- L62 S03: enforces trial clock, paid expiry, and blocks tenant self-activation
- L98 EQA + Q03: full purchase -> batch/WAC stock -> fractional sale -> mixed tender -> partial return -> refund -> cash -> reconciliation
- L436 E09B + E08A: credit policy strictly gates credit sales and tracks customer balance
- L531 E12 + E13 + E17 + E18: scheduling overlap, notification consent/dedupe, file isolation, integration dedupe
- L685 Q02: enforces cross-tenant, unassigned-branch, deactivated, anon, and immutability denials


### [`src/modules/tax/calculation.test.ts:1`](../../src/modules/tax/calculation.test.ts#L1) (145 lines)

Imports/re-exports: `vitest`, `./calculation`, `../sale/calculation`, `../integrations/service`, `../sale/service`, `../files/service`, `../notifications/service`

Test descriptions (declared, not pass evidence):
- L9 E07A / Q03 — exact BigInt paise tax & rounding math
- L10 avoids IEEE 754 float drift on half-up rounding
- L16 computes exclusive intra-state GST with odd-paise CGST+SGST exact sum
- L28 computes inclusive GST so taxable + tax equals net price exactly
- L41 supports fractional quantities (kg/litre) with exact totals
- L58 applies zero tax when taxEnabled is false (non-GST bill)
- L68 clamps discount to gross line value
- L75 formats 58mm and 80mm thermal receipts from snapshot
- L102 verifies HMAC-SHA256 webhook signatures cleanly and rejects tampering
- L123 validates file upload metadata & sandbox notification adapter makes no live calls


### [`src/modules/workspace/workspace.test.ts:1`](../../src/modules/workspace/workspace.test.ts#L1) (208 lines)

Imports/re-exports: `vitest`, `../../data/testDb`, `./index`

Test descriptions (declared, not pass evidence):
- L29 persists $id defaults and verifies trial and GST at creation
- L45 rolls back owner, trial and branch on failed GST and enforces dependencies and unique slug
- L55 provisions with taxEnabled false and empty gstin when priceTaxMode is omitted or inclusive
- L87 hides clinic customer identities from CRM search and excludes appointment notes
- L117 restricts technician role to catalogue/stock on active assigned branches and enforces live feature/clock controls
- L182 rejects forged contexts and hides unavailable branches and purchasing from staff
- L195 limits search and IST report counts by branch, date and live trial state


### [`src/shared/cache.test.ts:1`](../../src/shared/cache.test.ts#L1) (50 lines)

Imports/re-exports: `vitest`, `./cache`

Test descriptions (declared, not pass evidence):
- L7 TTLCache (PERF-01)
- L8 set and get a value
- L14 returns undefined for missing key
- L19 expires after TTL
- L28 delete removes a key
- L36 clear removes all entries
- L44 namespaced cache prefixes keys


### [`src/shared/cookies.test.ts:1`](../../src/shared/cookies.test.ts#L1) (89 lines)

Imports/re-exports: `vitest`, `./cookies`

Test descriptions (declared, not pass evidence):
- L12 Secure cookies (SEC-04)
- L19 setSecureCookie writes SameSite=Lax path=/
- L37 setSecureCookie adds Secure flag when requested
- L51 getCookie reads back the value
- L66 removeCookie sets Max-Age=0
- L81 inspectSessionCookieSecurity returns a report shape


### [`src/shared/debounce.test.ts:1`](../../src/shared/debounce.test.ts#L1) (71 lines)

Imports/re-exports: `vitest`, `./debounce`

Test descriptions (declared, not pass evidence):
- L7 debounce (PERF-07)
- L8 calls callback once after delay with no further invocations
- L22 resets timer on each invocation
- L37 cancel prevents invocation
- L48 flush invokes immediately
- L59 pending reports timer state


### [`src/shared/health.test.ts:1`](../../src/shared/health.test.ts#L1) (33 lines)

Imports/re-exports: `vitest`, `./health`

Test descriptions (declared, not pass evidence):
- L19 health check (REL-08)
- L20 returns healthy when all checks pass
- L28 readinessCheck returns true when healthy


### [`src/shared/idempotency.test.ts:1`](../../src/shared/idempotency.test.ts#L1) (51 lines)

Imports/re-exports: `vitest`, `./idempotency`

Test descriptions (declared, not pass evidence):
- L11 idempotency keys (SCALE-05)
- L12 generates deterministic keys for same namespace + payload
- L19 generates different keys for different namespaces
- L26 generates different keys for different payloads
- L32 validates well-formed keys
- L37 rejects malformed keys
- L44 extracts namespace from key


### [`src/shared/imageFormat.test.ts:1`](../../src/shared/imageFormat.test.ts#L1) (27 lines)

Imports/re-exports: `vitest`, `./imageFormat`

Test descriptions (declared, not pass evidence):
- L8 image format detection (PERF-06)
- L9 returns a boolean for WebP support
- L13 returns a boolean for AVIF support
- L17 bestImageFormat returns jpeg when neither webp nor avif supported
- L22 bestImageFormat returns the candidate itself for jpeg/png


### [`src/shared/logger.test.ts:1`](../../src/shared/logger.test.ts#L1) (65 lines)

Imports/re-exports: `vitest`, `./logger`

Test descriptions (declared, not pass evidence):
- L7 structured logger (REL-07)
- L19 outputs JSON with level, message, timestamp
- L32 suppresses below current level
- L43 createLogger includes default context
- L54 error outputs to console.error


### [`src/shared/offline-indicator.test.tsx:1`](../../src/shared/offline-indicator.test.tsx#L1) (45 lines)

Imports/re-exports: `vitest`, `@testing-library/react`, `./offline-indicator`, `@testing-library/jest-dom/vitest`

Test descriptions (declared, not pass evidence):
- L12 UX-10 — OfflineIndicator
- L21 renders nothing when online
- L26 shows the offline banner when offline
- L34 updates when online/offline events fire


### [`src/shared/optimistic.test.ts:1`](../../src/shared/optimistic.test.ts#L1) (79 lines)

Imports/re-exports: `vitest`, `./optimistic`

Test descriptions (declared, not pass evidence):
- L7 Optimistic UI (UX-05)
- L8 applies optimistic update and calls onSuccess
- L35 reverts on failure
- L65 optimisticUpdate applies and reverts
- L74 pendingCount starts at 0


### [`src/shared/pagination.test.ts:1`](../../src/shared/pagination.test.ts#L1) (62 lines)

Imports/re-exports: `vitest`, `./pagination`

Test descriptions (declared, not pass evidence):
- L13 pagination (PERF-02)
- L14 normalizes default pagination
- L21 clamps pageSize to MAX_PAGE_SIZE
- L26 computes offset correctly
- L31 paginates with hasNext/hasPrevious
- L42 hasNext false on last page
- L49 hasPrevious false on first page
- L55 paginationLimitOffset produces SQL and values


### [`src/shared/patterns/patterns.test.tsx:1`](../../src/shared/patterns/patterns.test.tsx#L1) (118 lines)

Imports/re-exports: `../ui`, `@testing-library/jest-dom/vitest`, `vitest`, `@testing-library/react`, `./index`

Test descriptions (declared, not pass evidence):
- L22 D03 — Workflow patterns and en/hi/mr localization
- L23 translates en, hi, mr strings and interpolates placeholders
- L31 formats INR with Indian grouping, quantities, and IST timestamps
- L38 validates required, positive amount, GSTIN, and Indian phone numbers
- L49 renders loading, empty, error with retry, offline, and permissionDenied StatePanels
- L65 handles POS quick amounts and F2/F8/Escape keyboard shortcuts
- L89 D04: suppresses background POS shortcuts in dialogs and repeated or modified checkout keys


### [`src/shared/rateLimiter.test.ts:1`](../../src/shared/rateLimiter.test.ts#L1) (48 lines)

Imports/re-exports: `vitest`, `./rateLimiter`

Test descriptions (declared, not pass evidence):
- L7 RateLimiter (SEC-02)
- L10 allows requests up to maxTokens
- L17 rejects requests when bucket is empty
- L24 refills tokens over time
- L34 resetAfterMs is positive when rate limited
- L42 createRateLimiter returns a working limiter


### [`src/shared/rbac.test.ts:1`](../../src/shared/rbac.test.ts#L1) (73 lines)

Imports/re-exports: `vitest`, `./rbac`

Test descriptions (declared, not pass evidence):
- L7 RBAC matrix (SEC-06)
- L8 lists all known roles
- L12 owner can perform every action
- L33 admin cannot manage organization or billing
- L38 admin can manage staff and modules
- L43 staff cannot refund sales or view audit log
- L49 staff can create sales and receive stock
- L54 technician can only schedule appointments and view customer data
- L61 unknown role is denied everything (least privilege)
- L67 roleActions returns a sorted, deduplicated list


### [`src/shared/security-events.test.ts:1`](../../src/shared/security-events.test.ts#L1) (70 lines)

Imports/re-exports: `vitest`, `./security-events`

Test descriptions (declared, not pass evidence):
- L13 Security event taxonomy (SEC-11)
- L14 exposes well-known security actions
- L22 builds a namespaced audit payload
- L46 omits secrets from the payload
- L59 identifies security events by action prefix
- L65 validates category type


### [`src/shared/security.test.ts:1`](../../src/shared/security.test.ts#L1) (147 lines)

Imports/re-exports: `vitest`, `./security`

Test descriptions (declared, not pass evidence):
- L16 XSS sanitization (SEC-08)
- L17 escapes plain text
- L21 removes script blocks
- L25 neutralizes javascript: URLs
- L34 neutralizes data: and vbscript: URLs
- L43 strips dangerous event handler attributes
- L49 escapes angle brackets so nothing renders as markup
- L53 handles non-string input
- L59 Rich text sanitization (SEC-08)
- L60 keeps safe formatting tags
- L66 removes script blocks from rich text
- L76 CSRF double-submit (SEC-08)
- L89 generates a non-empty token
- L97 round-trips token through cookie
- L105 clears the cookie
- L120 csrfHeaders includes token when cookie present
- L128 csrfHeaders omits header when no cookie
- L136 validateCsrfToken accepts matching tokens
- L140 validateCsrfToken rejects missing/mismatched tokens


### [`src/shared/tokens.test.ts:1`](../../src/shared/tokens.test.ts#L1) (148 lines)

Imports/re-exports: `vitest`, `./tokens`

Test descriptions (declared, not pass evidence):
- L22 Udbhav design tokens
- L23 exports light and dark theme token maps
- L28 resolveTheme returns dark for dark and light otherwise
- L34 defaultTheme is light
- L38 breakpoints are mobile-first ascending values
- L45 media queries are min-width mobile-first
- L51 spacing uses 4px base grid
- L63 typography has readable sizes and weights
- L70 light theme colors pass basic contrast sanity (not black-on-black)
- L75 status colors are never communicated by color alone (have light+dark variants)
- L83 layout contract includes sidebar/header/touch-target tokens
- L90 locale supports en/hi/mr and INR currency
- L97 isBreakpoint typeguard accepts valid keys
- L103 isLocale typeguard accepts supported locales only
- L109 z-index scale layers shell surfaces


### [`src/shared/ui/lazyImage.test.tsx:1`](../../src/shared/ui/lazyImage.test.tsx#L1) (41 lines)

Imports/re-exports: `vitest`, `@testing-library/react`, `./LazyImage`

Test descriptions (declared, not pass evidence):
- L9 LazyImage (PERF-04)
- L10 renders an img with loading="lazy"
- L16 renders img with width and height attributes
- L23 passes className to the img element
- L29 decodes asynchronously
- L35 passes extra props to the img element


### [`src/shared/ui/skeleton.test.tsx:1`](../../src/shared/ui/skeleton.test.tsx#L1) (41 lines)

Imports/re-exports: `vitest`, `@testing-library/react`, `./Skeleton`

Test descriptions (declared, not pass evidence):
- L9 Skeleton components (UX-03)
- L10 renders SkeletonText with aria-hidden and animate-pulse
- L17 renders SkeletonBlock
- L23 renders SkeletonCircle
- L29 renders SkeletonList with the given number of lines
- L35 renders SkeletonCard with nested skeletons


### [`src/shared/ui/transitions.test.tsx:1`](../../src/shared/ui/transitions.test.tsx#L1) (33 lines)

Imports/re-exports: `vitest`, `@testing-library/react`, `./Transitions`

Test descriptions (declared, not pass evidence):
- L9 Transitions (UX-02)
- L10 transition exports expected classes
- L16 prefersReducedMotion returns a boolean
- L20 renders PageTransition children
- L25 applies className to PageTransition root


### [`src/shared/ui/ui.test.tsx:1`](../../src/shared/ui/ui.test.tsx#L1) (161 lines)

Imports/re-exports: `@testing-library/jest-dom/vitest`, `react`, `vitest`, `@testing-library/react`, `./index`

Test descriptions (declared, not pass evidence):
- L19 D02 — Shared UI primitives (accessibility & keyboard interaction)
- L20 renders Button with loading state and prevents double submit
- L34 associates labels, hints, and error alerts on TextField and SelectField
- L56 opens Dialog and closes on Escape key and close button
- L68 renders DataTable with empty state and populated rows
- L95 supports keyboard ArrowRight/ArrowLeft navigation in Tabs
- L118 renders StatusBadge with text + non-color symbol and NotificationBanner roles
- L131 D04 — keyboard access
- L132 retains an enabled tab stop when the selected tab becomes disabled
- L147 activates rows by keyboard without intercepting nested key presses


### [`src/shared/with-timeout.test.ts:1`](../../src/shared/with-timeout.test.ts#L1) (50 lines)

Imports/re-exports: `vitest`, `./with-timeout`

Test descriptions (declared, not pass evidence):
- L29 REL-03 — fetchWithTimeout
- L30 returns parsed JSON on success
- L40 returns ok:false on HTTP error
