# UDBHAV ShopOS — Product Requirements Document

| Field | Value |
|---|---|
| Product | UDBHAV ShopOS |
| Brand | UDBHAV.AI |
| Repository | `v0786/ShopOS` |
| PRD version | 2.0 |
| Status | Active product specification; implementation is incremental |
| Last updated | 21 December 2026 |
| Platform | Responsive web application and installable PWA |
| Primary market | India |
| Product model | Multi-tenant SaaS |

> **Product promise:** One business platform for many industries, with shared operational engines and purpose-built industry workflows.

---

## 1. Product vision

UDBHAV ShopOS is a configurable business operations platform for small and growing businesses. A business chooses its industry and activates the modules it needs. It then manages day-to-day operations through one application, one secure business workspace, and shared services for billing, inventory, customers, suppliers, purchases, payments, and reports.

ShopOS must not become a collection of unrelated applications. Industry workspaces must reuse common services wherever the business rules genuinely match, while retaining their own specific workflows and records where they do not.

The product evolves from the existing ShopOS repository. Preserve working features, identifiers, business records, and the current React/Vite/Supabase architecture unless a documented technical review proves a change is necessary. Never rebuild from scratch or use destructive database resets.

## 2. Product goals

1. Deliver one multi-tenant platform for multiple business industries.
2. Give each business a configurable workspace with relevant navigation, dashboards, modules, and permissions.
3. Provide reliable shared engines for sales, billing, inventory, customers, suppliers, purchasing, payments, expenses, and reporting.
4. Build complete industry workflows for Grocery/Kirana, Restaurant/Cafe, Clinic, Mobile Shop, Salon/Spa, and the other target industries.
5. Enforce organization and branch isolation in PostgreSQL and trusted backend operations.
6. Support Indian business needs such as INR, GST configuration, UPI/payment workflows, Hindi/Marathi/English, invoices, and thermal printing.
7. Add offline workflows only when synchronization, duplicate prevention, and conflict handling are designed and tested.
8. Provide subscription and usage controls without improperly blocking access to business records.
9. Make new industry modules possible without redesigning the universal core.

## 3. Product principles

- **Preserve existing work:** extend the current repository and database through reviewed, additive changes.
- **One shared platform:** do not create duplicate billing, customer, payment, or inventory engines for every industry.
- **Correct boundaries:** share services only when their business meaning is the same; keep industry-specific data typed and relational.
- **Backend is authoritative:** UI visibility is not security. Enforce permissions, tenant boundaries, stock, payment, tax, and transaction rules on trusted server/database boundaries.
- **No fake completion:** a screen, placeholder button, local demo, or mock response is not a completed feature.
- **Audit important changes:** financial, inventory, permission, subscription, and sensitive-record actions must be traceable.
- **Incremental delivery:** implement one logical task at a time, test it, document it, and review it before moving to the next.
- **Safe release:** never apply hosted migrations, enable live payments, or deploy production changes without explicit approval.

## 4. Target users and roles

### 4.1 User types

- **Business owner:** creates and configures a business, branches, staff, modules, billing settings, and subscription.
- **Administrator:** manages permitted business settings and operations.
- **Branch manager:** oversees assigned branch operations, staff, and approvals.
- **Cashier:** creates bills and handles permitted payments and returns.
- **Staff / technician:** performs assigned work and sees only the records needed for that work.
- **Industry professional:** doctor, chef, salon professional, trainer, or repair technician with industry-specific permissions.
- **Platform administrator:** manages the SaaS platform through a separate privileged access boundary.

### 4.2 Permissions

The platform must support predefined roles and business-defined custom roles. Permission actions include view, create, update, delete, approve, export, and manage settings. Permissions can be scoped to a business, branch, module, and record type where required.

All protected operations must verify the authenticated user, active business membership, role, branch assignment, and required permission on the backend. Deactivated users must lose protected access. Platform administrator privileges must never be implied by ordinary business membership.

## 5. Supported industries

| Industry | Main workflows |
|---|---|
| Grocery / Kirana | POS, loose items, units, barcode, batches, expiry, purchases |
| Grain / Multigrain | Weight billing, KG/quintal, batches, wholesale and retail pricing |
| Restaurant / Cafe | Menu, tables, orders, kitchen display, tickets, reservations, billing |
| Doctor / Clinic | Patients, practitioners, appointments, queue, visits, prescriptions, consultation billing |
| Mobile Shop | Devices, accessories, IMEI/serial numbers, warranty, repairs, purchases, sales |
| Salon / Spa | Services, appointments, staff, commissions, packages, customer history |
| Clothing / Garment | Size/colour variants, barcodes, stock, sales, exchanges, returns |
| Pharmacy | Medicines, batches, expiry, purchases, prescription-related workflows |
| Gym / Fitness | Memberships, renewals, attendance, trainers, payment tracking |
| Electronics | Products, serial numbers, warranties, accessories, service requests |
| Repair / Service Centre | Job cards, approvals, technicians, spare parts, repair status, delivery |
| General Retail | Product catalogue, POS, inventory, customers, suppliers, reports |

Industry modules must be independently testable and registered through the shared module/configuration system. Planned industry availability must be clearly distinguished from implemented functionality.

## 6. Product architecture

UDBHAV ShopOS is a **modular monolith**: one application and one PostgreSQL database with explicit module boundaries. Microservices are not a default requirement.

### 6.1 Universal core

- Authentication and user profiles
- Business organizations/workspaces
- Branches/stores and branch assignments
- Memberships, roles, permissions, and invitations
- Industry and module registry
- Workspace configuration and module dependencies
- Dashboard and navigation configuration
- Business settings and audit records
- Subscription and entitlement checks

### 6.2 Shared business engines

- Product and service catalogue
- Sales, billing, invoices, and credit sales
- Inventory balances and immutable stock movements
- Units, fractional quantities, stock receipts, adjustments, and transfers
- Customers and customer ledgers
- Suppliers and supplier ledgers
- Purchase orders, receiving, and purchase returns
- Payments, allocations, refunds, and reconciliation
- Expenses, cash opening/closing, and financial summaries
- Reporting and analytics

### 6.3 Industry modules

Industry modules add workflows such as IMEI tracking, grain weighing, batch/expiry control, restaurant KDS, clinic patient records, salon appointments, gym memberships, clothing variants, and repair job cards.

### 6.4 Integration layer

External integrations include payment providers, WhatsApp Business, SMS/OTP, GST-related services where appropriate, printers, scanners, and accounting exports. Each integration requires secure credentials, server-side verification, retry/idempotency handling, and an observable failure state.

### 6.5 Tenant and branch data model

The existing organization represents a business tenant and existing stores represent branches. Preserve existing organization/store IDs. Every tenant-owned record must have a verifiable organization relationship. Branch-owned records must also reference a branch belonging to the same organization. Database constraints and RLS must prevent cross-tenant and cross-branch access.

Use relational, typed records for critical business workflows. Do not put all industry data into a single untyped JSON record.

## 7. Core functional requirements

### FR-01 — Business and branch management

A user can create and manage multiple independent business workspaces. Each workspace has its own industry, module configuration, business profile, tax preferences, branches, staff, and subscription. Users can switch only between workspaces and branches they are authorized to access.

### FR-02 — Onboarding

Onboarding collects business name, owner details, industry, address/contact details, branch details, required modules, GST status/GSTIN where applicable, invoice preferences, currency, and accepted payment methods. Workspace, first branch, owner membership, and initial configuration must be created safely and consistently. New workspaces receive the configured three-calendar-month trial described in Section 17.

### FR-03 — Staff and access

Owners and authorized administrators can invite, deactivate, and assign staff; select predefined/custom roles; assign branch access; and manage module permissions. Permission changes and sensitive administration are auditable.

### FR-04 — Sales and billing

The shared billing engine supports product/service search, cart handling, fractional quantities where allowed, pricing, discounts, configured tax calculations, multiple/partial payments, customer credit where enabled, invoices, sales history, returns, refunds, and receipts.

Financial writes must be transactional and idempotent where retries are possible. A payment must not be marked successful based only on a browser response. Preserve invoice snapshots for prices, tax, and relevant transaction details.

### FR-05 — Inventory and purchasing

The shared inventory engine supports catalogues, categories, variants, branch stock, units, stock receipts, adjustments with reasons, transfers, purchase orders, receiving, supplier returns, reorder alerts, valuation, and stock reports. Stock changes must be represented through auditable movements, not arbitrary quantity edits.

Industry modules enable additional rules such as FEFO batch allocation, expiry, fractional/weight units, or serial/IMEI tracking.

### FR-06 — Customer management

Support customer profiles, contact details, purchase/service history, customer ledger, outstanding balances, credit limits where enabled, notes, and communication history. Customer information access follows tenant, branch, role, and sensitive-data rules.

### FR-07 — Supplier management

Support supplier profiles, contact details, purchase orders, receiving, purchase returns, supplier ledger, opening balances, payment records, outstanding balances, and supplier reports.

### FR-08 — Payments and refunds

Support cash, UPI, card, bank transfer, and enabled customer credit. Support partial payment allocation and refunds against confirmed original payments. Refund amounts must not exceed the refundable balance. Keep refund records append-only and idempotent. Stock restoration is a separate item-return operation and must not happen automatically merely because a payment is refunded.

### FR-09 — Financial operations

Support business expenses, cash opening/closing, payment reconciliation, outstanding balances, and financial reports. Reports must distinguish sales, tax, discounts, refunds, cost of goods sold, and expenses. Estimated gross profit must identify its assumptions and must not be presented as finalized accounting profit without complete source data.

### FR-10 — Reporting and analytics

Provide tenant- and branch-scoped dashboards and reports for sales, purchases, expenses, outstanding payments, inventory, stock movements, supplier balances, customer balances, refunds, and relevant industry KPIs. Figures must reconcile to source transactions and state the date range and scope.

## 8. Industry requirements

### 8.1 Grocery / Kirana

- Product catalogue, categories, barcode support, loose-item billing, and units such as KG, gram, litre, and piece.
- Fractional stock receipts, sales, returns, and payment allocation.
- Batch/expiry metadata, FEFO stock allocation, expired-stock blocking, quarantine, and wastage records.
- Retail/wholesale price tiers where configured.
- Supplier purchases, purchase orders, partial receiving, supplier payments, and supplier balances.
- Barcode camera scanning, label printing, purchase analytics, supplier purchase returns, and supplier opening balances.

### 8.2 Grain / Multigrain

- Grain varieties and product grades.
- Weight-based billing and stock in KG, quintal, and configured units.
- Fractional quantities, batch/lot traceability, purchases, receiving, and stock movements.
- Retail/wholesale pricing and reports by grain/grade.

### 8.3 Restaurant / Cafe

- Menu items, categories, prices, recipes/BOM, prep stations, tables, and reservations.
- Dine-in, takeaway, and delivery order workflows.
- Atomic order creation, item-level kitchen tickets, KDS queues, independent station progress, and order readiness based on all required tickets.
- Billing, split payments/bills where configured, cancellation, refunds, and stock consumption.
- Ingredient consumption and COGS snapshots through shared inventory movements.
- Kitchen timing analytics, ticket reassignment, and operational reporting.

### 8.4 Doctor / Clinic

- Patient registration, branch-scoped records, practitioner profiles, schedules, and appointment calendars.
- Check-in, queue, visit history, clinical notes, prescriptions, consultation billing, and consent records.
- Strict least-privilege access and audit logs for patient/clinical information.
- Retention, consent, and applicable legal/regulatory requirements must be reviewed before production use. Do not claim compliance without evidence and review.

### 8.5 Mobile Shop

- Product and model catalogue, device/accessory stock, IMEI/serial tracking, and uniqueness constraints.
- Supplier purchases, receiving, sales billing, returns, customer records, and stock ledger.
- Warranty registration/history, repair/service tickets, technician assignment, and repair billing.
- Replace browser-local demo transaction storage with authoritative backend services. Existing local data must not be silently discarded; any import requires a separately reviewed migration.

### 8.6 Salon / Spa

- Service catalogue, duration/pricing, appointments, staff calendars, and customer history.
- Staff assignment, commissions, packages/memberships, reminders, service billing, payments, and reports.

### 8.7 Clothing / Garment

- Size/colour variants, barcode labels/scanning, stock by variant, sales, returns, and exchanges.
- Variant-aware purchasing, receiving, and inventory reports.

### 8.8 Pharmacy

- Medicine catalogue, batch/expiry tracking, supplier purchases, stock, billing, and prescription-related workflows.
- Enforce applicable regulated-sale restrictions only after requirements are validated. Do not enable regulated workflows based on assumptions.

### 8.9 Gym / Fitness

- Member registration, plans, memberships, renewals, attendance, trainer assignment, payment tracking, and expiry notifications.

### 8.10 Electronics

- Product catalogue, serial numbers, accessories, warranty records, purchases, sales, and service requests.

### 8.11 Repair / Service Centre

- Job cards, customer issue/intake, estimates, customer approvals, technician assignment, parts consumption, status history, service billing, and delivery.

### 8.12 General Retail

- Configurable catalogue, POS, inventory, customers, suppliers, payments, and reports without irrelevant industry navigation.

## 9. Workspace configuration

Each workspace stores its industry, enabled modules, validated dependencies, navigation, dashboard widgets, custom fields, units, billing preferences, workflows, and report selections. The UI derives available screens from validated configuration and the signed-in user's permissions.

Examples:
- Grocery: Dashboard, Billing, Products, Inventory, Purchases, Customers, Suppliers, Reports.
- Restaurant: Dashboard, Orders, Tables, Kitchen, Menu, Reservations, Billing, Reports.
- Clinic: Dashboard, Appointments, Patients, Practitioners, Queue, Prescriptions, Billing, Reports.
- Salon: Dashboard, Appointments, Services, Customers, Staff, Billing, Reports.

Disabling a module must not delete its data. Changing an industry or configuration requires validation and a safe recovery strategy. Registry metadata does not itself grant permissions or prove a workflow is implemented.

## 10. India-first requirements

### Currency, language, and formatting
- INR and Indian number formatting.
- English, Hindi, and Marathi UI support.
- Configurable date, time, and business timezone display.

### GST and invoices
- GST and non-GST billing, CGST/SGST/IGST, inclusive/exclusive pricing, invoice preferences, and HSN/SAC fields where applicable.
- Tax configuration and invoice snapshots must be explicit and auditable.
- Never invent GST rates or present unreviewed tax logic as legal/tax advice.

### Payments and communications
- Cash, UPI, card, bank transfer, and enabled customer credit.
- Payment-provider integration must use trusted server-side verification, webhook signature checks, idempotency, and reconciliation.
- WhatsApp invoice sharing, notifications, and payment reminders require approved WhatsApp Business API configuration and templates.
- Provider selection is an open implementation decision; do not assume credentials or claim an integration is live.

### Printing and exports
- Target 58mm and 80mm thermal receipts and standard PDF invoices.
- CSV/Excel/PDF exports subject to tenant, branch, and role permissions.
- Scanner and printer support must be tested against selected hardware.

## 11. Security and privacy

- Enforce organization and branch isolation through PostgreSQL RLS, constraints, trusted RPCs, and server-side checks.
- Derive authorization from authenticated identity and active membership; never trust client-supplied organization/branch IDs alone.
- Prevent cross-tenant foreign-key references.
- Keep service-role keys and provider secrets out of browser bundles.
- Audit financial operations, privileged actions, role changes, subscription changes, and sensitive-record access.
- Apply least privilege to customer, patient, employee, and business data.
- Define retention, export, deletion, backup, and recovery policies.
- Add rate limiting and abuse protection to exposed APIs/webhooks.
- Test both allowed and denied access, including manipulated IDs, inactive memberships, and branch switching.
- Keep platform-admin permissions separate from business roles.

Clinic and pharmacy features require a separate review of applicable Indian legal, privacy, consent, and sector requirements before production activation.

## 12. Offline and synchronization

Offline support is not assumed for every feature. Only approved workflows may work offline.

For approved POS/draft workflows:
- Store drafts and queued operations in IndexedDB.
- Assign stable transaction IDs and make synchronization idempotent.
- Display offline, pending, synced, failed, and conflict states.
- Retry safely and prevent duplicate invoices, payments, stock movements, or refunds.
- Never silently overwrite conflicting financial or inventory data.
- Server remains authoritative for permissions, posted prices, tax decisions, payments, and stock.
- Document which actions are unavailable offline and how recovery works.

## 13. User experience and accessibility

- Responsive mobile, tablet, and desktop layouts; installable PWA where supported.
- Fast POS interactions and clear transaction status.
- Industry-appropriate dashboards, navigation, search, and quick actions.
- Accessible forms, labels, keyboard behavior, and validation.
- Light/dark themes.
- Loading, empty, success, validation, permission-denied, network, offline, and sync-conflict states for important screens.
- No dead buttons, misleading status indicators, or unexplained demo data.

## 14. Technical requirements

Retain the existing stack unless a reviewed decision justifies a change.

| Layer | Current project foundation |
|---|---|
| Frontend | React 19 |
| Language | TypeScript |
| Build | Vite |
| Styling | Tailwind CSS |
| Backend platform | Supabase |
| Database | PostgreSQL |
| Authentication | Supabase Auth |
| Authorization | PostgreSQL RLS, constraints, trusted RPCs |
| Tests | Vitest, Testing Library, PGlite |
| Offline storage | IndexedDB for approved workflows |

The current repository uses Supabase/PostgREST/RPC patterns. It does not require Next.js, Prisma, or a separate application server. PostgreSQL is the source of truth for business records; browser local storage is not an authoritative transaction ledger.

Possible additions such as React Router, TanStack Query, React Hook Form, Zod, Dexie, PWA tooling, Playwright, Sentry, or i18next must be evaluated against existing equivalents and added only for an approved feature. Do not install a proposed technology list wholesale.

Suggested logical boundaries (not a mandatory mass refactor):

```text
src/
  app/           # application shell, routes, providers
  core/          # auth, tenants, branches, roles, configuration
  modules/       # billing, inventory, customers, suppliers, finance
  industries/    # grocery, restaurant, clinic, mobile, salon, etc.
  integrations/  # payments, messaging, printing, accounting
  shared/        # reusable UI, types, hooks, utilities
  services/      # Supabase, offline storage, synchronization
supabase/
  migrations/
  functions/
docs/
```

Keep modules typed, testable, and independently maintainable. Do not move existing files simply to match this suggested layout.

## 15. SaaS subscription requirements

- New business workspaces receive a three-calendar-month trial as implemented in the current onboarding foundation.
- The current first-time signup launch offer is the Startup plan: ₹499/month equivalent, billed annually at ₹5,988 plus applicable configured GST.
- Existing plan versions, subscription records, invoices, entitlements, and payment history must be preserved.
- Backend entitlements and usage limits must be authoritative.
- Support verified payment, activation, renewal, cancellation, refund, and lifecycle states.
- Do not mark payment successful from a client assertion.
- Keep customer access to legally and operationally required records and exports when a subscription expires.
- Current implementation notes describe additional plan infrastructure, Razorpay verification, and admin controls; hosted migration and Razorpay Test Mode verification remain release gates.
- The customer-facing plan rollout is intentionally narrow until the product exceeds 10,000 users; do not expand public billing options without owner approval.
- Subscription payment routing/settlement decisions must be resolved before live checkout.

## 16. Current implementation baseline (21 December 2026)

This section records repository-reported implementation status. “Implemented locally” means code/migrations/tests exist in the repository; it does **not** prove hosted Supabase deployment, external provider setup, or production readiness.

### 16.1 Foundation and universal core

**Implemented locally:**
- React/Vite/TypeScript application and Supabase/PostgreSQL foundation.
- Organization/business and store/branch concepts, memberships, assignments, and tenant foundations.
- Industry/module registry, typed module metadata, dependency validation, tenant workspace configuration, and registry-driven navigation.
- Role/entitlement-aware route handling and configured dashboard widget selection.
- Business onboarding, first branch, owner membership, trial, business/contact/address/invoice settings, GST status, and payment preferences.
- Owner/admin-controlled configuration and validated trusted operations.
- Private tenant-scoped logo storage workflow after paid activation.

**Still requiring release verification or extension:**
- Apply and verify all reviewed migrations in the intended hosted Supabase project.
- Verify real authentication provider settings and production storage policies.
- Complete staff invitations, custom roles, branch-scoped permissions, password recovery, and broader audit coverage where not yet implemented.
- Verify session handling, rate limits, backup/recovery, and monitoring.

### 16.2 Shared engines

**Implemented locally in the current repository:**
- Shared product/catalogue and branch stock reads.
- Fractional quantities through units, receipts, adjustments, transfers, invoice posting, and returns.
- Idempotent fractional stock return movement.
- Partial/deferred invoice payment allocation with owner/admin settlement confirmation.
- Append-only partial/full refund ledger against confirmed original payments, cumulative payment caps, and idempotent owner/admin operations.
- Supplier CRUD, supplier payable ledger/payments, multi-line purchase orders, approval, partial receiving, retail/wholesale price tiers, and recipe BOM foundations.
- Recipe-aware restaurant stock depletion and COGS snapshots.
- Shared CRM customer records for applicable workflows.

**Remaining shared-engine work:**
- Supplier purchase returns and opening balances.
- Complete supplier receiving flows, including multi-line receiving in one batch.
- Customer ledger and credit aging completion.
- Business expenses and cash opening/closing.
- Payment reconciliation across supported methods/providers.
- Consistent refund/return reporting and financial summaries.
- Reorder, valuation, purchase, and profitability analytics with documented calculation rules.
- Broader end-to-end testing across branches and concurrent users.

### 16.3 Grocery / Kirana

**Implemented locally:**
- Product catalogue and branch stock.
- Fractional stock receipts, billing, returns, and payment allocation.
- Batch/expiry metadata, FEFO allocation, expired-stock blocking, quarantine, wastage, and movement history.
- Retail/wholesale price tiers.
- Supplier records, payables, purchase orders, approvals, and partial receiving.

**Remaining:**
- Supplier purchase returns and opening balances.
- Camera barcode scanning and barcode label printing.
- Multi-line purchase receiving in one batch.
- Richer purchase, stock, and supplier analytics.
- Full end-to-end QA of critical workflows.

### 16.4 Restaurant / Cafe

**Implemented locally:**
- Menu records linked to shared inventory products.
- Branch tables and reservations with server-side capacity/overlap protection.
- Atomic order creation.
- Item-level KDS tickets generated by prep-station snapshot.
- Independent station ticket progression and aggregate order readiness.
- Serving/cancelling order lifecycle handling.
- Serving posts shared invoice and recipe ingredient stock deduction.

**Remaining:**
- Kitchen timing analytics and ticket reassignment.
- Complete cancellation, refund, split bill/payment, and edge-case workflows as required.
- End-to-end concurrency and operational QA.
- Confirm delivery/takeaway workflow completeness against release scope.

### 16.5 Clinic

**Implemented locally:**
- Branch-scoped patient registration.
- Shared CRM customer creation for patient identity.
- Appointments and check-in.
- Prescriptions with restricted owner/admin reads and writes.

**Remaining:**
- Practitioner management and availability calendars.
- Clinical notes and visit history.
- Consultation billing.
- Consent records and patient-facing privacy workflows.
- Security, retention, and legal/regulatory review before production use.

### 16.6 Mobile Shop and Salon

**Current baseline:** important mobile-retail workflows still include browser-local demo data and are not yet an authoritative server-backed stock/sales ledger. Salon is not a complete operational module.

**Remaining Mobile Shop:**
- Backend-backed product and device inventory.
- IMEI/serial tracking and database uniqueness.
- Purchases, receiving, sales billing, returns, and stock ledger.
- Warranty history and repair/service tickets.
- Customer/supplier links, payments, and reports.
- Safe migration/import plan for any existing local demo records.

**Remaining Salon / Spa:**
- Service catalogue and pricing.
- Appointments and calendars.
- Staff scheduling and assignment.
- Customer history, packages, memberships, and commissions.
- Service billing, payments, and reports.

### 16.7 Other industries

Grain, Clothing, Pharmacy, Gym, Electronics, Repair/Service Centre, and General Retail require implementation and integration against the shared engines. Their screens must not be treated as complete until the relevant backend workflows, permissions, migrations, and tests exist.

### 16.8 Advanced platform and production readiness

Remaining platform-wide work includes:
- Staff invitation and full custom permission management.
- Notifications and communication preferences.
- Approved offline queue and synchronization.
- WhatsApp Business integration and template handling.
- GST/invoice validation and configuration completion.
- Printer/scanner integrations and device QA.
- Accounting exports.
- Subscription Test Mode and lifecycle verification.
- Hosted migrations, security review, backup/recovery, monitoring, performance, end-to-end testing, and production smoke tests.

No statement in this PRD confirms that hosted migrations have been applied, live payment providers are configured, or production deployment is complete.

## 17. Implementation roadmap and work order

Development follows this order. Each item is completed, tested, documented, and reviewed before moving on. The implementation plan and task checklist must be updated with evidence.

### Phase 0 — Repository and release verification
1. Inspect latest main and confirm the working tree/repository state.
2. Install dependencies and run tests, typecheck, lint, and production build.
3. Fix existing failures and record exact outputs.
4. Review migration order, schema assumptions, RLS, and current hosted-vs-local verification limits.
5. Confirm no working functionality or data is removed.

### Phase 1 — Finish shared business engine
1. Customer ledger and outstanding/credit balance workflows.
2. Supplier opening balances and purchase returns.
3. Complete purchase order receiving and stock posting.
4. Expenses and cash opening/closing.
5. Payment reconciliation and refund/return reporting.
6. Financial, inventory, supplier, and customer reports.
7. Add transaction, permission, tenant, branch, idempotency, and concurrency tests.

### Phase 2 — Finish Grocery / Kirana
1. Camera barcode scanning.
2. Barcode label printing.
3. Supplier purchase returns and opening balances.
4. Multi-line purchase receiving.
5. Purchase and inventory analytics.
6. Full workflow QA.

### Phase 3 — Finish Restaurant / Cafe
1. Kitchen timing analytics.
2. Ticket reassignment with audit history.
3. Complete billing, payment, cancellation, refund, and order edge cases.
4. Verify takeaway/delivery scope.
5. KDS, stock, and concurrent-order QA.

### Phase 4 — Finish Clinic
1. Practitioner records and branch assignments.
2. Availability and appointment calendars.
3. Clinical notes and visit history.
4. Consultation billing.
5. Consent and patient privacy workflows.
6. Security and legal/regulatory review before release.

### Phase 5 — Build Mobile Shop backend
1. Server-backed catalogue and device inventory.
2. IMEI/serial tracking and uniqueness.
3. Purchases, receiving, sales, returns, and stock ledger.
4. Warranty records and repair jobs.
5. Customer/supplier/payment/report integration.
6. Safe handling of existing local demo data and end-to-end QA.

### Phase 6 — Build Salon / Spa
1. Service catalogue and pricing.
2. Appointments and calendars.
3. Staff schedules and assignments.
4. Customer history, packages, memberships, and commissions.
5. Billing, payments, reminders, and reports.
6. End-to-end QA.

### Phase 7 — Build remaining industry workspaces
1. Grain / Multigrain.
2. Clothing / Garment.
3. Pharmacy, subject to regulatory review.
4. Gym / Fitness.
5. Electronics.
6. Repair / Service Centre.
7. General Retail.
8. Connect every workflow to shared engines and test industry-specific rules.

### Phase 8 — Complete universal platform
1. Staff invitations and deactivation.
2. Custom roles and permission editor.
3. Branch-scoped access and approval workflows.
4. Password recovery and session handling.
5. Audit logs and notifications.
6. Dashboard/report configuration.
7. Approved offline workflows and synchronization.

### Phase 9 — Integrations
1. WhatsApp Business Cloud API.
2. Payment providers and webhook verification.
3. GST and invoice integrations/configuration.
4. Thermal printers and barcode scanners.
5. Accounting exports.
6. Provider sandbox tests and failure/retry handling.

### Phase 10 — Subscription and production release
1. Verify trial and Startup entitlements.
2. Test payment, activation, renewal, cancellation, and refund in Test Mode.
3. Review and apply hosted migrations only after explicit approval.
4. Complete tenant/branch security and privacy testing.
5. Verify backups, restore process, monitoring, and operational alerts.
6. Run complete unit, integration, database, and end-to-end tests.
7. Complete performance/accessibility checks and production smoke tests.
8. Deploy only after explicit production approval.

## 18. Definition of done

A feature is complete only when all applicable points are satisfied:

- Existing implementation and dependencies were inspected first.
- The frontend workflow is usable on supported screen sizes.
- Backend/API and database operations are real, validated, and connected.
- Tenant, branch, role, and permission checks are enforced server-side.
- Financial and stock operations are transactional and idempotent where needed.
- Audit history and error states exist for important operations.
- Loading, empty, success, validation, and failure states are handled.
- Unit/integration/database tests cover success, failure, unauthorized access, and important edge cases.
- Typecheck, lint, and production build pass, or any known pre-existing warning is documented.
- Documentation and implementation checklist are updated.
- No unrelated working feature regresses.

A UI-only screen, hardcoded sample, browser-local demo, or unverified external integration must be labelled as incomplete/demo.

## 19. Development and Git governance

- Work from the latest approved repository state.
- Use a dedicated feature or documentation branch for each change.
- Keep commits focused and descriptive.
- Do not push unreviewed work directly to `main`.
- Open a pull request with summary, files changed, migration impact, tests, and risks.
- Do not merge a pull request without explicit owner approval.
- Never run destructive production migrations or reset production data.
- Do not use live payment credentials or production provider actions during development.
- At each task/phase end, report what was already present, what changed, exact files/migrations, actual test results, remaining work, and the next proposed task.
- Stop at approval gates where production, financial, privacy, or irreversible actions are involved.

## 20. Open product and release decisions

The following decisions must be confirmed before dependent implementation:
- Exact launch industry order and the first production-ready industry set.
- GST invoice edge cases, tax configuration ownership, and branch-specific tax rules.
- Customer credit policy, refund approval rules, supplier settlement rules, and cash reconciliation.
- Selected payment provider(s), settlement destination, and subscription checkout route.
- WhatsApp provider setup, message templates, and consent/opt-out policy.
- Printer/scanner hardware and supported connection methods.
- Offline transaction scope and conflict-resolution rules.
- Clinic and pharmacy legal/regulatory scope, consent, retention, and access requirements.
- Data retention/deletion/export policy, backup frequency, recovery objectives, and audit retention.
- Hosting, monitoring, and production support arrangements.

Do not invent decisions or encode assumptions in database schema. Record approved decisions in the relevant documentation before implementation.

## 21. Success criteria

UDBHAV ShopOS is ready for its intended production scope when:
1. A business can onboard, configure its industry, create branches, and manage staff securely.
2. Enabled modules appear correctly and disabled modules cannot be accessed directly.
3. Shared engines support real, persistent business workflows.
4. Industry workspaces perform their complete target workflows without disconnected demo data.
5. No tenant or branch can access another tenant's or unauthorized branch's records.
6. Financial, payment, inventory, and refund records reconcile to source transactions.
7. Offline workflows, if enabled, prevent duplicate posting and silent conflicts.
8. Integrations are verified in sandbox and then explicitly approved for production.
9. Database migrations, backups, monitoring, security, and recovery procedures are verified.
10. Critical tests and production smoke tests pass, and release limitations are documented.

---

**Document authority:** This PRD defines product requirements and target behavior. `docs/implementation-plan.md`, `docs/tasks.md`, and `docs/AUDIT.md` track repository progress and evidence. If implementation status differs from this target, report the gap; do not silently rewrite the requirement as completed.
