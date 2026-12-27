# Universal Business OS — Product Requirements Document

| Field | Value |
|---|---|
| Product | Universal Business OS (UBOS) |
| Existing application | ShopOS |
| Version | 1.0 |
| Status | Proposed |
| Platform | Responsive web application / installable PWA |
| Primary market | India |
| Product model | Multi-tenant SaaS |
**Last updated:** 9 December 2026

## 1. Product vision

Universal Business OS is a configurable, modular platform for managing business operations through one application. Rather than building separate applications for each industry, UBOS provides shared business infrastructure and industry-specific workflows selected for each business workspace.

**One platform. Multiple industries. Independent workspaces. Shared business infrastructure.**

UBOS will transform the existing ShopOS repository incrementally. It must preserve working functionality and business data, avoid destructive database resets, and add capabilities through reviewed, backward-compatible changes.

## 2. Product objectives

1. Evolve ShopOS from a mobile-retail-focused product into a multi-industry business platform.
2. Support the industries in Section 5 through configurable, independently maintained modules.
3. Provide secure business and branch tenancy with backend-enforced permissions.
4. Share billing, inventory, customer, supplier, payment, and reporting capabilities where workflows genuinely overlap.
5. Give each business a relevant dashboard and navigation without exposing unrelated modules.
6. Support India-first tax, payment, language, printing, and export requirements.
7. Enable selected offline workflows with safe synchronization and explicit conflict handling.
8. Provide a sustainable subscription model without locking businesses out of their legally or operationally required records.
9. Allow new industries and modules to be added without restructuring the whole application.

## 3. Product principles

- **Preserve and extend:** keep the existing React/Vite and Supabase foundation unless an audit demonstrates a concrete incompatibility.
- **Configuration over duplicated apps:** use one application shell and module registry; configure each workspace instead of forking the product per industry.
- **Shared where appropriate:** reuse engines only where data and workflow semantics match. Keep industry-specific records and rules in their own modules.
- **Backend authority:** enforce tenant, branch, permission, tax, inventory, and payment rules in trusted database or server boundaries, not only in the UI.
- **Auditable operations:** preserve posted financial, stock, appointment, and sensitive-record history through authorized corrections and reversals.
- **Truthful capability states:** do not present mock, local-only, or incomplete screens as production functionality.
- Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.

## 4. Users and permissions

### 4.1 Personas

- **Owner:** creates businesses and workspaces; configures industry, modules, branches, staff, settings, and subscriptions; views permitted business-wide reports.
- **Administrator:** manages authorized business settings, users, inventory, and daily operations.
- **Manager:** oversees assigned branches, staff, and operational approvals.
- **Cashier:** creates bills, accepts permitted payments, and handles authorized returns.
- **Staff / technician:** performs assigned tasks and accesses only permitted records.
- **Industry professional:** doctor, salon professional, chef, trainer, or repair technician with role-appropriate module access.
- **Platform administrator:** operates the SaaS platform through a separate privileged boundary, never implied by a business role.

### 4.2 Authorization

Predefined roles are Owner, Administrator, Manager, Cashier, Staff, and Technician. The platform must support business-defined custom roles and permissions grouped as view, create, update, delete, approve, export, and manage settings. Industry modules may define additional permissions.

Permissions must be checked in the backend and database policies for every protected operation. Frontend navigation is a usability layer, not an authorization boundary. Permission changes and sensitive administrative actions must be auditable.

## 5. Target industries and workflows

| Industry | Primary workflows |
|---|---|
| Grocery / Kirana | POS, barcode, loose items, units, expiry, batches, purchases |
| Grain / Multigrain | Weight-based billing, KG/quintal units, wholesale and retail pricing, batches |
| Mobile shop | IMEI and serial tracking, devices, accessories, warranties, repairs |
| Salon / Spa | Appointments, services, staff, customer history, commissions, packages |
| Doctor / Clinic | Patients, appointments, availability, queue, consultation billing, visits, prescriptions |
| Restaurant / Cafe | Menu, tables, POS, kitchen tickets/display, order tracking, takeaway and delivery |
| Clothing / Garment store | Size and colour variants, barcodes, inventory, returns and exchanges |
| Pharmacy | Medicines, batches, expiry, purchases, prescription workflows and regulated sale controls |
| Gym / Fitness centre | Memberships, renewals, attendance, trainers and payment tracking |
| Electronics shop | Products, serials, warranty, accessories, service requests |
| Repair / Service centre | Job cards, approvals, technicians, spare parts, status and delivery |
| General retail | Products, POS, inventory, customers and reports |

The registry must permit future industries to be added without building a separate application.

## 6. Product architecture requirements

UBOS consists of five logical layers:

1. **Universal core:** authentication, business workspaces, business profiles, branches, users, roles, permissions, settings, notifications, and audit logging.
2. **Shared business engines:** sales and billing, inventory, customers, suppliers, purchases, payments, expenses, financial reporting, and analytics.
3. **Industry modules:** independently maintained workflows such as IMEI management, weight-based inventory, appointments, patient records, kitchen operations, memberships, and job cards.
4. **Configuration engine:** industry selection, enabled modules, module dependencies, navigation, dashboard widgets, custom fields, units, billing settings, workflows, and reports.
5. **Integration layer:** WhatsApp, UPI/payment providers, printers, GST services, exports, notifications, and accounting integrations.

The existing organization represents a business tenant; existing stores represent branches. The implementation must evolve these concepts incrementally and preserve existing organization/store identifiers and data. Tenant-owned records must have a verifiable organization relationship and branch-owned records must additionally have a valid branch relationship where applicable. Database constraints must prevent cross-tenant references.

Industry modules must declare their navigation entries, dashboard widgets, capabilities, configuration needs, and dependencies. The configuration engine validates that required modules are enabled; for example, inventory-based billing requires both billing and inventory capabilities. Businesses must not see navigation for disabled or unauthorized modules.

Use typed, relational domain models for important workflows. Do not force all industry data into one untyped universal record. Custom fields and configuration may be flexible, but must retain validation, access control, and auditability.

## 7. Functional requirements

### FR-01 — Business and branch management

Users can create multiple independent business workspaces; configure business name, industry, contact details, GST status, preferences, and operating hours; create multiple branches; manage branch settings; and switch only among authorized businesses and branches. Each workspace receives an independent module configuration and operational data boundary.

### FR-02 — User management

Owners and authorized administrators can invite, deactivate, and assign users; select predefined or custom roles; scope users to permitted branches; and manage module-level permissions. Deactivated users must lose protected access immediately.

### FR-03 — Sales and billing

The shared billing engine provides fast POS flows, product/service search, cart and quantity handling, price and discount controls, configurable tax calculation, multiple and partial payments, returns/refunds, invoice generation, sales history, and supported thermal/PDF receipts. Supported payment methods include cash, UPI, card, bank transfer, and customer credit where the business enables them.

All posted transactions must be stored in PostgreSQL. Financial writes must be transactional and idempotent where retries are possible. Payment status must be verified through a trusted payment source; frontend assertions alone cannot mark a payment complete.

### FR-04 — Inventory and purchases

The shared inventory engine provides product catalogues, categories, variants, branch stock, stock movements, adjustments with reasons, purchases/receiving, suppliers, reorder alerts, stock valuation, and inventory reports. Stock changes must be represented by auditable movements rather than unrestricted quantity edits. Units, batch/expiry requirements, and serial/IMEI tracking are enabled by the relevant industry module.

### FR-05 — Customer management

The platform supports customer profiles, contact details, purchase/service history, customer ledgers, outstanding balances, credit limits where enabled, notes, and communication history. Access to customer details follows business, branch, role, and sensitive-data rules.

### FR-06 — Supplier management

The platform supports supplier profiles, contacts, purchases, supplier ledgers and balances, purchase returns, and supplier reports, with tenant and branch access controls.

### FR-07 — Financial management

The platform supports income, expenses, opening/closing cash, payment reconciliation, and financial reports. Financial calculations distinguish revenue, tax collected, refunds, cost of goods sold, and operating expenses. Any “profit” metric must identify its assumptions and must not be presented as a finalized accounting result without the required source data.

### FR-08 — Analytics

Dashboards and reports may include daily sales, monthly revenue, expenses, estimated gross profit, outstanding payments, inventory valuation, best sellers, staff performance, and branch performance. Metrics must respect tenant/branch permissions and reconcile to source records.

## 8. Industry module requirements

### 8.1 Grocery / Kirana

- Barcode scanning, product variants, loose-item billing, and KG/gram/litre/piece units.
- Expiry and batch tracking, stock management, and supplier purchases.
- Retail and wholesale pricing where configured.

### 8.2 Grain / Multigrain

- Weight-based billing in KG and quintals.
- Grain varieties, batch inventory, supplier purchases, and stock movements.
- Configurable wholesale and retail prices.

### 8.3 Mobile shop

Preserve and extend existing ShopOS mobile-retail workflows: model catalogues, IMEI/serial tracking, device and accessory inventory, warranty history, repairs, supplier purchases, and sales. IMEI and serial uniqueness rules must be defined at the appropriate business scope and enforced in the database.

### 8.4 Salon / Spa

Appointments, service catalogue, staff assignment, customer history, commissions, membership packages, reminders, and service billing.

### 8.5 Doctor / Clinic

Patient registration, appointment scheduling, doctor availability, queue management, consultation billing, visit history, and prescriptions. Patient and clinical records require strict least-privilege access, audit logs, and secure data handling. Consent and applicable regulatory requirements must be designed before clinical records are enabled.

### 8.6 Restaurant / Cafe

Menu management, tables, POS, kitchen order tickets, kitchen display, order tracking, takeaway, delivery, and split bills.

### 8.7 Clothing / Garment store

Size/colour variants, barcode support, inventory, returns, and exchanges.

### 8.8 Pharmacy

Medicine catalogue, batches, expiry, purchases, prescription-related workflows, and regulated sale restrictions. Applicable regulatory requirements must be confirmed before activating regulated workflows. Regulated sale controls (prescription-gated dispensing, restricted medicine flags, batch/expiry snapshots) are server-enforced. Production activation requires owner + qualified pharmacy/legal review; development and testing use synthetic data only.

### 8.9 Gym / Fitness centre

Membership registration and packages, renewals, attendance, trainer assignment, payment tracking, and expiry notifications.

### 8.10 Electronics shop

Product catalogue, serial numbers, warranty, accessories, purchases, sales, and service requests.

### 8.11 Repair / Service centre

Job cards, repair lifecycle/status, customer approvals, technician assignment, spare parts, service history, and delivery tracking.

### 8.12 General retail

Configurable products, POS, stock, customers, and reports without irrelevant industry modules in navigation.

## 9. Industry configuration requirements

Each business configuration includes an industry identifier, enabled modules, validated module dependencies, navigation, dashboard widgets, custom fields, units, billing preferences, workflows, and report selections. The configuration belongs to the tenant and is persisted in PostgreSQL. The interface is generated from this validated configuration plus the signed-in user's permissions.

Example navigation:

- **Grocery:** Dashboard, Billing, Products, Inventory, Purchases, Customers, Suppliers, Reports.
- **Salon:** Dashboard, Appointments, Services, Customers, Staff, Billing, Reports.
- **Clinic:** Dashboard, Appointments, Patients, Doctors, Queue, Billing, Reports.

Changing industry or module settings must not delete existing data. Any data conversion or disabling behavior requires an explicit, reviewed migration and recovery strategy.

## 10. Business onboarding

Guided onboarding collects:

1. Business name and owner details.
2. Industry selection and recommended module configuration.
3. Contact information and address.
4. Required and optional modules, with dependencies explained.
5. GST status, GSTIN if applicable, invoice preferences, currency, and payment methods.
6. Owner account creation and authentication verification.
7. Business workspace, first branch, owner membership, and industry configuration.

Preserve the existing atomic organization/first-store creation RPC where practical; extend it using safe migrations. New business workspaces receive a three-calendar-month free trial. After payment is confirmed and the service is activated, ask the owner whether they want to add a business logo. Logo assets must be stored with tenant-scoped access rather than only in browser storage.

## 11. Multi-tenant security

- Enforce strict organization isolation and branch-level access in PostgreSQL RLS, constraints, trusted functions, and any server/API boundary.
- Every business-owned row has a verifiable tenant relationship; branch-owned rows also have a valid branch relationship.
- Derive access from the authenticated user, active membership, role, and branch assignment, not from client-provided IDs alone.
- Prevent cross-tenant references with foreign keys/constraints.
- Audit privileged actions, financial operations, role changes, and sensitive-record access.
- Keep platform-administrator authorization separate from business membership.
- Test allowed and denied access, including manipulated identifiers and deactivated memberships.
- Never expose service-role or privileged credentials in browser code.

## 12. India-first requirements

### Currency and language

- INR with Indian number formatting.
- English, Hindi, and Marathi user interfaces.

### GST and invoices

- GST and non-GST billing, CGST/SGST/IGST, tax-inclusive/exclusive pricing, invoice preferences, and HSN/SAC fields where applicable.
- Tax rules must be configurable and validated against applicable current requirements. The application must not invent tax rates or legal/tax advice.
- Preserve invoice tax snapshots and source data for auditability.

### Payments and communication

- Cash, UPI, card, bank transfer, and enabled customer credit.
- Integrate payment providers only through trusted verification and idempotent server-side handling.
- WhatsApp invoice sharing, notifications, and payment reminders are integration capabilities, not claims of current implementation.
- Candidate providers include Razorpay or Cashfree for payment collection, WhatsApp Business Cloud API for messaging, and an appropriate Indian SMS/OTP provider. These are options for evaluation; no provider is selected by this PRD.
- Maps and location services are optional and should be added only if a confirmed workflow needs them.

### Printing and exports

- Support target 58mm and 80mm thermal receipts and standard PDF invoices.
- Provide Excel/CSV/PDF exports subject to permissions and tenant scope.

## 13. Offline-first requirements

The PWA supports only explicitly approved offline workflows. For the POS workflows selected for offline support:

- Store drafts and queued work in IndexedDB.
- Assign stable unique transaction identifiers and process synchronization idempotently.
- Show offline, pending, synced, failed, and conflict states clearly.
- Detect conflicts; never silently overwrite conflicting financial or inventory records.
- Preserve server authority for posted transactions, prices, permissions, tax decisions, and stock.
- Define retry, duplicate prevention, recovery, and unsupported-operation behavior before enabling offline commit flows.

## 14. UI and accessibility requirements

- Responsive desktop/mobile application with installable PWA support.
- Configurable, permission-aware navigation and industry-specific dashboards.
- Global search, quick actions, accessible forms, clean tables, and fast POS interaction.
- Light and dark themes.
- Relevant loading, empty, success, validation, network, permission-denied, offline, and sync-conflict states.
- Sensitive information appears only to authorized roles.
- POS flows prioritize speed without hiding tax, payment, or transaction status.

## 15. Technical requirements

Use a modular monolith: one application and one PostgreSQL database with explicit module boundaries. Do not introduce microservices unless measured product or operational needs justify them. Retain the existing compatible stack:

| Layer | Technology |
|---|---|
| Frontend | React 19 |
| Language | TypeScript |
| Build system | Vite |
| Styling | Tailwind CSS |
| Backend platform | Supabase |
| Database | PostgreSQL |
| Authentication | Supabase Auth |
| Database security | PostgreSQL RLS and constraints |
| Testing | Vitest / PGlite |
| Offline storage | IndexedDB for approved workflows |

The current repository uses React, TypeScript, Vite, Tailwind CSS, Supabase, PostgreSQL, and Vitest/PGlite. It does not use Next.js, Prisma, or a separate application server. PostgreSQL is the source of truth for business data; browser storage must not be treated as permanent transaction storage. Continue using existing Supabase/PostgREST/RPC patterns unless the audit establishes a specific need for another trusted boundary.

Proposed additions are conditional, not required for Phase 1: React Router if current navigation needs a dedicated routing layer; TanStack Query for server-state caching/synchronization; React Hook Form and Zod for validated forms; Dexie.js for maintainable IndexedDB workflows; Vite PWA tooling for installability and service-worker management; Playwright for end-to-end coverage; Sentry for error monitoring; i18next for language management; and shadcn/ui/Radix only where they fit the current component system. Add each only when an approved feature needs it and after checking existing equivalents and compatibility. PDF generation, queues, scheduled jobs, and Edge Functions likewise require a concrete use case and a documented design. Do not install this list wholesale.

Organize new work toward clear boundaries between the app shell, core platform, shared engines, industry modules, integrations, shared UI, and services. A possible target layout is:

```text
src/
  app/          # router, providers, layouts
  core/         # auth, tenants, branches, permissions, configuration
  modules/      # billing, inventory, customers, suppliers, finance, reports
  industries/   # grocery, grain, mobile-shop, salon, clinic, restaurant, etc.
  integrations/ # payments, messaging, printing, accounting
  shared/       # components, hooks, utilities, types
  services/     # Supabase, offline storage, synchronization
```

This is a boundary guide for incremental development, not a requirement to move existing files in a large refactor. Keep modules typed, lazy-loadable where useful, and independently testable. Use Supabase Storage only for authorized files with appropriate tenant-scoped access. Use Edge Functions, database functions/RPC, or queues only where a trusted server-side boundary or asynchronous processing is needed; never trust a client-side payment status.

## 16. Annual subscription plans and mandatory merchant agreement (2026-12-28)
Essential ₹1,499 + applicable GST/year, Advance ₹2,599 + applicable GST/year, Enterprise ₹4,999 + applicable GST/year. All annual; no monthly checkout. Previous ₹5,988/year Startup and 10,000-user deferral are superseded for new onboarding; preserve historic agreements, active terms, invoices and plan versions. Trial transition is pending owner decision; do not bypass plan selection, explicit consent and verified activation. Cashfree approved per D-013; retain configurable 15-day grace/read-only/export, verified capture, refunds, tax and settlement policies.

Every merchant selects industry, reviews plan/features/exclusions/pricing/terms/privacy/refund/renewal/hardware disclosures, explicitly accepts versioned terms and completes verified payment before paid operations activate. Feature access is server enforced. Essential includes safe day-one industry operations and applicable mandatory compliance. Exact entitlements and limits require review. Upgrade interest goes to coordinator and in-person consultant; merchant accepts quote/updated agreement and verified payment activates upgrade; configurable commission only after verified eligibility. No employee accepts terms on behalf of merchant.

See [operational completeness](OPERATIONAL-COMPLETENESS.md) and [billing](billing.md) for full scope, approved vs pending decisions, and [task ownership](tasks.md) for P06/P12/P13.

## 17. Implementation roadmap

Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.

1. **Repository audit and architecture:** inspect the current application, database, RLS, local storage, reusable modules, and technical debt; deliver the audit, architecture, and implementation plan.
2. **Universal core:** industry/module registries, module contracts/dependencies, tenant configuration, dynamic navigation, and dashboard configuration.
3. **Business onboarding:** industry selection, profile/contact details, modules, tax/billing preferences, workspace, branch, and owner assignment.
4. **Shared engines:** database-backed billing, inventory, customers, suppliers, purchases, payments, expenses, and reporting.
5. **Grocery and grain:** units, weight billing, barcodes, batch/expiry, wholesale pricing, purchases.
6. **Mobile shop and salon:** preserve/extend IMEI, serial, warranty, repair, appointments, service billing, and commissions.
7. **Clinic, restaurant, and remaining industries:** patient/clinic workflows, kitchen/table operations, clothing variants, pharmacy, gym, electronics, and repair centre modules.
8. **Advanced platform:** approved offline synchronization, WhatsApp and other integrations, analytics, GST enhancements, subscription automation, and performance work.

Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.

## 18. Acceptance criteria

UBOS is successful when:

1. Users can create multiple independent business workspaces and branches.
2. Each business selects an industry and receives its configured modules and relevant navigation.
3. Modules can be enabled/disabled with dependency validation and without data loss.
4. Shared engines persist transactions and operational records in PostgreSQL.
5. Inventory is branch-aware and all stock movements are auditable.
6. Customers, suppliers, staff, branches, and transactions are tenant-isolated.
7. Backend permissions prevent unauthorized actions and cross-tenant access.
8. Existing mobile-shop functionality continues to work through its industry module.
9. Financial operations are transactional, idempotent where needed, and auditable.
10. Approved offline operations synchronize without silent conflicts or duplicate transactions.
11. GST configuration is validated for supported invoice scenarios without invented rates.
12. New industries can be added through module/configuration work without rebuilding the universal core.

## 19. Development governance and release rules

- Never rebuild the application from scratch or delete working functionality.
- Never reset the production database; preserve existing data.
- Use reviewed, incremental, backward-compatible migrations.
- Do not present mock/local-only workflows as complete production features.
- Do not invent GST rates, transaction/business data, subscription prices, or unresolved business rules.
- Test new modules, tenant isolation, permissions, and existing flows; fix regressions before continuing.
- Document architecture decisions, migrations, tests, risks, and open decisions.
- Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.

## 20. Open decisions

Resolve these before implementing dependent workflows:

- User-facing brand: ShopOS, Universal Business OS, or both.
- Exact tier entitlements/limits, trial transition, optional add-ons, quote proration/expiry, downgrade/refund terms, and commission/payout policies remain owner decisions (annual prices approved).
- Subscription payment route, settlement destination, manual confirmation authority, and renewal rules.
- Payment, messaging, OTP, hosting, PDF, PWA, and monitoring providers; evaluate Razorpay, Cashfree, and direct UPI against the approved subscription and transaction requirements before selection.
- Which optional client libraries provide enough value to add, based on the current repository and approved feature work.
- Industry/module launch order where dependencies or regulatory requirements require reprioritization.
- Clinic/pharmacy regulatory scope, consent requirements, data retention, and role model. Pharmacy production activation remains disabled until applicable licensing and compliance requirements are verified; synthetic data only for development and testing.
- GST invoice/tax behaviors, costing and profit definitions, returns/refund allocation, customer credit rules, and branch-specific tax/invoice policy.
- Supported printer/scanner hardware and integration method.
- Offline transaction types, conflict-resolution policies, and synchronization guarantees.
- Data retention, deletion/export, backups, recovery objectives, and audit-log retention.

## 21. Current repository baseline

The repository currently contains a Vite/React frontend, Supabase Auth client services, organization/store services, a PostgreSQL foundation migration with RLS, seed fixtures, PGlite tests, a seven-day organization-trial migration, and mobile-retail UI flows. The database foundation includes profiles, organizations, memberships, stores, store assignments, platform administrators, and organization subscriptions.

The current onboarding choices and principal dashboard workflows remain mobile-retail-specific. Inventory, sales, stock receipts, finance partners, and shop/staff settings are persisted in browser local storage, not as shared PostgreSQL business records. The current local storage keys are not scoped by organization or branch. There is no industry registry, module configuration engine, database-backed billing/inventory/customer engine, audit log for domain operations, or production offline synchronization. The live Supabase migration state must be verified separately; repository migrations are not evidence that the hosted database has applied them.


## Current delivery governance
Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.
Canonical workstream IDs and dependencies: implementation-plan.md. Historical phase numbering is superseded.

## Approved workstream roadmap
| ID | Workstream | Dependencies |
|---|---|---|
| P01 | Foundation/tooling | None |
| P02 | UI/UX and component library | None |
| P03 | Database architecture | None |
| P04 | Authentication and tenancy | P01, P03 |
| P05 | 18 shared business engines | Relevant P03/P04 contracts |
| P06 | Dashboard framework, registry and onboarding | P01, P02; tenant contracts for onboarding |
| P07 | Grocery and Kirana | Relevant P05/P06 contracts |
| P08 | Mobile and Electronics | Relevant P05/P06 contracts |
| P09 | Restaurant and Cafe | Relevant P05/P06 contracts |
| P10 | Clinic | Relevant P05/P06 contracts |
| P11 | Salon and Spa | Relevant P05/P06 contracts |
| P12 | Super Admin | Tenant and dashboard contracts |
| P13 | Subscriptions and payments | Tenant and payment contracts |
| P14 | Integrations and approved offline workflows | Relevant service contracts |
| P15 | QA, security and performance | Continuous; start test planning immediately |
| P16 | Deployment and production | Release quality gates and owner approval |

## Owner expansion 2026-12-28 — binding operational scope
The six industries, merchant-configurable storage/barcode/physical hardware requirements, new annual plans, and separate internal operations portal are specified in [OPERATIONAL-COMPLETENESS.md](OPERATIONAL-COMPLETENESS.md). It supersedes narrower historical scope/pricing descriptions for this expansion; previous code and accepted evidence remain. Audit Q07 first, then deliver the single-owner gap tasks in existing phases; no unapproved hospital, e-pharmacy, production or live provider scope.
