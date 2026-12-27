# Universal Business OS — System Architecture

| Field | Value |
|---|---|
| Product | Universal Business OS (UBOS), evolving from ShopOS |
| Version | 1.0 |
| Status | Proposed target architecture |
| Architecture style | Modular monolith |
| Data strategy | Shared PostgreSQL with tenant and branch isolation |
| Updated | 9 December 2026 |

This document describes the target architecture, not a claim that every capability is already implemented. For the current repository baseline and phase status, see [implementation-plan.md](implementation-plan.md). Product scope and acceptance criteria are in [PRD.md](PRD.md). Existing database and security constraints are in [database.md](database.md) and [security.md](security.md).

## 1. Vision and principles

UBOS serves multiple industries through one application, a shared business core, and independently configurable industry modules. The architecture must preserve ShopOS functionality and data while extending the application in small, reviewable increments.

1. Keep a modular monolith; do not introduce microservices without demonstrated operational or product need.
2. Keep PostgreSQL authoritative for business records and transactions.
3. Enforce organization, branch, and role access at trusted backend and database boundaries.
4. Keep industry-specific workflows out of the universal core.
5. Make module selection and navigation configuration-driven, validated, and versioned.
6. Use additive, version-controlled migrations and preserve existing data.
7. Treat offline workflows as bounded, queued operations with explicit conflict behavior.
8. Keep module boundaries typed and independently testable.

## 2. Technology architecture

### Existing foundation

The repository currently uses React 19, TypeScript, Vite, Tailwind CSS 4, Supabase JS, Supabase Auth services, PostgreSQL migrations/RLS, Vitest, and PGlite for database-oriented tests. It has organization/membership/store foundations and mobile-retail workflows. See the implementation plan for the precise current state. Do not infer that the complete target stack below is installed.

### Target choices and conditional additions

| Concern | Direction | Status |
|---|---|---|
| UI and build | React 19, TypeScript, Vite, Tailwind CSS 4 | Existing foundation |
| UI components | Existing components first; shadcn/ui/Radix where they fit | Optional |
| Routing | Add/extend a router when route needs justify it | Verify current implementation before adoption |
| Server state | TanStack Query if it materially improves remote cache/sync behavior | Optional |
| Forms and validation | React Hook Form and Zod if existing patterns need them | Optional |
| Backend and identity | Supabase Auth and Supabase APIs | Existing foundation |
| Data and authorization | PostgreSQL, constraints, RLS, migrations | Existing foundation; extend incrementally |
| Trusted operations | PostgreSQL functions/RPC and/or Supabase Edge Functions by use case | Design per operation |
| Files | Supabase Storage with tenant-aware policies | Future capability |
| Offline/PWA | IndexedDB (Dexie if useful), Vite PWA tooling | Future, workflow-scoped |
| Tests | Vitest, Testing Library, PGlite; Playwright for end-to-end needs | Existing core; Playwright optional |
| Monitoring | Sentry or equivalent after production needs are defined | Future option |
| Localization | Translation keys; i18next if justified | Future option |
| Hosting | Static frontend host plus Supabase Cloud | Provider undecided |
| CI/CD | GitHub Actions or equivalent for checks and controlled releases | Target |

These are not instructions to install dependencies in bulk. Inspect the current implementation and select the smallest compatible toolset for each approved feature. The browser receives only public Supabase configuration; service-role credentials and provider secrets must remain in trusted environments.

## 3. System overview

```mermaid
flowchart TB
  USER[Business users]
  subgraph CLIENT[Web and installable PWA]
    UI[React interface]
    ROUTER[Routes and app shell]
    CONTEXT[Validated user, organization and branch context]
  end
  subgraph DOMAIN[Modular application]
    CORE[Universal core: identity, tenants, roles, configuration]
    SHARED[Shared engines: billing, inventory, customers, finance, reports]
    INDUSTRY[Industry modules: grocery, grain, mobile, salon, clinic, restaurant, retail]
  end
  subgraph SUPABASE[Supabase]
    AUTH[Auth]
    API[PostgREST, RPC and selected Edge Functions]
    DB[(PostgreSQL)]
    RLS[Constraints and Row Level Security]
    STORAGE[Storage, when required]
    REALTIME[Realtime, when required]
  end
  USER --> UI --> ROUTER --> CONTEXT
  CONTEXT --> CORE
  CORE --> SHARED
  SHARED --> INDUSTRY
  UI <--> AUTH
  CORE --> API
  SHARED --> API
  INDUSTRY --> API
  API --> DB --> RLS
  API --> STORAGE
  DB --> REALTIME
```

The diagram is logical. A secure implementation may use direct Supabase data APIs for ordinary operations where RLS is sufficient, and transactional database functions or Edge Functions for sensitive multi-step operations, protected credentials, and webhook processing. Do not create an Edge Function for every read.

## 4. Application and module architecture

The application has five logical layers:

1. **Universal core:** authentication/session, organizations, memberships, branches, roles/permissions, subscriptions, configuration, and audit events.
2. **Shared business engines:** products, billing/tax, sales, inventory, customers, suppliers, purchases, payments, expenses, and reporting.
3. **Industry modules:** domain workflows such as IMEI/warranty, appointments, patients, kitchen orders, batches/expiry, variants, and repair jobs.
4. **Configuration engine:** industry profile, enabled modules, dependencies, custom fields, units, workflows, permissions, navigation, dashboard widgets, and invoice preferences.
5. **Integration layer:** payments, messaging, printing, barcode devices, accounting exports, and other external services.

Modules own their domain types, validation, service/data access, UI, and tests. Shared modules expose typed contracts rather than importing industry implementation details. Module dependencies are explicit and validated; for example, serial/IMEI tracking depends on catalog and inventory, while appointment billing depends on shared billing and customer identity.

Possible target organization (guide only; existing files move only through small, necessary refactors):

```text
src/
  app/          # app shell, routes, providers, guards
  core/         # auth, tenants, organizations, branches, permissions, config
  modules/      # billing, inventory, products, customers, suppliers, finance
  industries/   # grocery, grain, mobile-shop, salon, clinic, restaurant, etc.
  integrations/ # payments, messaging, printing, accounting, barcode
  shared/       # shared accessible UI, hooks, types, utilities
  services/     # Supabase boundary, offline storage, synchronization
supabase/
  migrations/
  functions/    # only for justified trusted operations
  tests/
docs/
```

## 5. Tenant, branch, and authorization model

An organization is the tenant. It can own multiple stores/branches. Reuse the existing organizations, memberships, stores, and store assignments where they already meet these responsibilities; do not create duplicate tenant sources of truth. Each authenticated user can belong to multiple organizations, with role and branch access determined by membership and assignments.

```mermaid
flowchart TD
  LOGIN[Authenticate user] --> MEMBERSHIPS[Load authorized memberships]
  MEMBERSHIPS --> ORG[Select organization]
  ORG --> BRANCH[Select authorized branch or scope]
  BRANCH --> REQUEST[Issue business request]
  REQUEST --> SERVER[Validate role and branch access]
  SERVER --> RLS[Apply PostgreSQL RLS and constraints]
  RLS --> DATA[Return authorized data]
```

The selected organization/branch in browser state is context, not authorization proof. The server and database independently validate access. Never trust client-supplied tenant IDs, frontend-only role checks, or local storage for access control. Never expose service-role keys in browser code.

For tenant-owned tables, document ownership policy per table. Records should carry `organization_id` and, where branch-scoped, `store_id`/branch ID, plus appropriate creation/update actor and timestamps. Use RLS for read/write authorization, foreign keys and composite foreign keys for tenant consistency, and restrictive grants. Sensitive clinic records require narrower permissions and auditable access. Platform administrator authorization remains separate from organization membership.

## 6. Configuration engine

Store a versioned, validated organization configuration containing at least industry identifier, enabled modules, and business settings. Optional extension points include navigation, dashboard widgets, custom fields, units, workflows, permissions, tax, and invoice preferences. Avoid an unrestricted JSON blob as the sole source of truth for data with relational integrity, query, or reporting needs.

Illustrative contract only:

```json
{
  "industry": "mobile_shop",
  "schemaVersion": 1,
  "modules": ["billing", "inventory", "customers", "imei_tracking", "warranty"],
  "settings": { "inventoryTracking": "serial_number", "gstEnabled": true }
}
```

At load time, validate the schema version, resolve module dependencies, and derive authorized navigation/workflows. Configuration may hide unavailable capabilities, but backend permission and entitlement checks remain mandatory. Configuration upgrades must be backward compatible or include explicit migrations.

## 7. Data architecture

PostgreSQL is the primary source of truth. The current foundation schema and migrations are authoritative for existing entities. The following are logical future domains, not a command to create duplicate tables or imply they already exist.

| Domain | Example responsibilities |
|---|---|
| Core | organizations, profiles, memberships, stores/branches, assignments, subscriptions, configuration, audit events |
| Catalog and stock | products, variants, categories, units, branch stock, stock movements, batches |
| Parties | customers, suppliers, ledgers and communication records |
| Operations | sales, line items, invoices, payments, purchases, expenses, returns |
| Industry | IMEI/serials and warranties; appointments and services; patients and prescriptions; restaurant tables/orders; repair jobs; pharmacy medicines, batches, expiry, prescriptions and regulated dispensing |

Create separate relational tables for industry data that needs strong validation, querying, security, or reporting. Use JSON only for genuinely flexible metadata with defined validation and access rules. Use UUIDs where suitable, foreign keys, tenant-aware uniqueness, indexes for organization/branch/time queries, decimal/numeric types for money, UTC timestamps, and explicit retention rules. Financial and stock history should be auditable rather than silently overwritten.

```mermaid
erDiagram
  ORGANIZATIONS ||--o{ STORES : owns
  ORGANIZATIONS ||--o{ MEMBERSHIPS : has
  PROFILES ||--o{ MEMBERSHIPS : joins
  ORGANIZATIONS ||--o{ PRODUCTS : owns
  ORGANIZATIONS ||--o{ CUSTOMERS : owns
  ORGANIZATIONS ||--o{ SALES : records
  STORES ||--o{ SALES : processes
  SALES ||--|{ SALE_ITEMS : contains
  PRODUCTS ||--o{ SALE_ITEMS : references
  STORES ||--o{ INVENTORY : holds
  PRODUCTS ||--o{ INVENTORY : tracked
```

This is a conceptual relationship map. Actual schema changes must preserve current entities, constraints, and production data.

## 8. Business transaction boundaries

Complex financial and inventory operations must not rely on client-side orchestration as their only integrity boundary. Validate input, authenticated membership, permissions, branch assignment, product/price/tax rules, and idempotency; then commit related writes transactionally in PostgreSQL or a trusted operation.

For a sale, the transaction boundary should atomically create the sale and lines, snapshot applicable prices/tax, record payment allocation, and write stock movements. Any failure rolls back the entire operation. Use idempotency keys for network retries and atomic updates/locking for concurrent stock changes. Do not allow an invoice, payment, or stock decrement to become detached from its parent transaction. Refunds, returns, reversals, and corrections should be explicit auditable operations.

## 9. Billing, tax, and integrations

The shared billing engine owns totals, discount application, invoice numbering, tax snapshots, payment state, refunds/credit notes, and exports. Support configurable GST/non-GST cases, CGST/SGST/IGST, inclusive/exclusive prices, and HSN/SAC where applicable. Tax behavior must be validated against current applicable rules; this architecture does not define rates or legal treatment.

Payment providers, messaging, OTP, maps, PDF generation, printing, and accounting integrations are replaceable adapters. Evaluate Razorpay, Cashfree, or direct UPI for payments; WhatsApp Business Cloud API and suitable Indian SMS providers for communication; browser/ESC-POS options for thermal printers; and accounting export formats such as Tally-compatible files. These are candidates, not selected providers. Verify webhooks/signatures and payment status on trusted infrastructure, and process external events idempotently. Keep critical GST and invoice logic within UBOS.

## 10. Offline and synchronization architecture

Offline support is progressive and limited to approved workflows. When required, keep drafts and an operation queue in IndexedDB; Dexie is an optional abstraction. Each operation has a stable unique ID, tenant/branch context, creation time, schema version, and sync state. Server processing is idempotent, validates current permissions and authoritative prices/tax/stock, and returns a durable result. Show pending, synchronized, failed, and conflict states. Never silently drop transactions or overwrite financial/inventory conflicts.

Conflict policy depends on data: a product description might allow controlled last-write-wins; inventory uses movements/reconciliation; sales are immutable idempotent records; payments require verified provider state and explicit reconciliation. Service-worker caching must not cache sensitive tenant responses in a way that leaks between users. Offline commit behavior is not implied for every module.

## 11. Security, observability, and reliability

- Enforce RLS on tenant-owned tables and test isolation across organizations, branches, roles, and deactivated memberships.
- Validate inputs at UI boundaries and again at trusted business/database boundaries.
- Restrict file access by tenant and role; validate upload type and size.
- Keep provider secrets server-side, verify webhook signatures, rate-limit sensitive endpoints, and redact secrets/health data from logs.
- Audit security-sensitive and financial actions with actor, scope, time, operation ID, and reason where appropriate.
- Monitor application errors, database performance, migration status, and integration failures. Sentry or an equivalent is a future option, not a current dependency.
- Define backup, restore, retention, and recovery objectives before production launch; test restore procedures.

## 12. Environments, migrations, and delivery

Maintain separate local, test, staging, and production configuration and credentials. CI should type-check, lint, test, build, and validate migrations before review and staged release. Production migrations are reviewed and applied through a controlled path. Prefer additive changes; never reset production or drop tables/data without explicit approval and a recovery plan. Verify RLS/grants before a feature becomes available.

Frontend hosting may use Vercel or Cloudflare Pages; Supabase Cloud is the proposed managed backend. Hosting provider selection remains open. Keep secrets out of source control and separate environment credentials. GitHub Actions is a candidate CI/CD service, not a repository assumption.

## 13. Phased architecture delivery

Follow the dependency and release gates in [PRD.md](PRD.md) and [implementation-plan.md](implementation-plan.md): audit and baseline; universal core/configuration; onboarding; shared business engines; grocery/grain; mobile/salon; clinic/restaurant/other industries; then offline, integrations, and production readiness. Each phase must preserve existing flows, include relevant security/data tests and documentation, and stop for owner review before proceeding.

## 14. Architecture governance

- Do not rebuild ShopOS or duplicate existing organization/store sources of truth.
- Do not move broad sets of files solely to match the target tree.
- Do not mix industry-specific rules into shared engines when a module contract can express them.
- Do not trust client authorization or persist final business transactions only in browser storage.
- Do not add a dependency/provider without a concrete approved need and compatibility review.
- Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.
- Record significant decisions, migration implications, and deviations in documentation.

**Target decision:** evolve the existing React + TypeScript + Vite + Supabase + PostgreSQL foundation as a modular monolith, with RLS-protected shared tenancy, configurable industry modules, transactional business operations, and carefully bounded offline capabilities. This is incremental architecture; it does not authorize a stack replacement or imply unfinished capabilities are implemented.


## Current delivery governance
Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.
Canonical workstream IDs and dependencies: implementation-plan.md. Historical phase numbering is superseded.

## Shared engine and dashboard boundaries
- E01: Authentication and authorization
- E02: Tenant and branch management
- E03: Employee and role management
- E04: Product and service catalog
- E05: Inventory and stock management
- E06: POS and sales
- E07: Billing, invoices and GST
- E08: Payments, refunds and returns
- E09: Customer relationship management
- E10: Supplier and purchasing
- E11: Finance and accounting
- E12: Appointments and reservations
- E13: Notifications and communication
- E14: Reports and analytics
- E15: Subscription and entitlements
- E16: Audit logs and activity
- E17: Files and document management
- E18: Integration and automation
Five industry workspaces and Super Admin share a single backend, database, design system and dashboard registry. Industry-specific navigation, KPIs and workflows are configuration or module adapters; authorization remains server enforced.

## Owner expansion 2026-12-28 — architecture boundaries
[Operational completeness](OPERATIONAL-COMPLETENESS.md) and [tasks](tasks.md) define the six industries and internal operations. Keep one modular backend/database and existing E01–E18. E04 barcode identities, E05 location hierarchy/lot allocations/stock movement, E10 receipt, E06–E08 posting/payment/refunds. P14 owns printer/scanner/scale I/O only. P04 platform identity/grants distinct from merchant membership; P12 owns scoped internal organization, CRM/lead/visit/commission/support/ops (no implicit tenant data access), P13 E15 owns plan versions, industry entitlement, mandatory immutable merchant consent, validated quote and verified subscription payment/activation; P06 consumes those via merchant UI. P12 commission only consumes idempotent validated E15 event; no duplicate payment or stock ledger. DB05 coordinates additive scoped migration contracts and one owner per file; roles, cross-tenant denial, audit, sensitive approval and safe offline draft rules apply. No real patient data or production activation merely from a demo. No new backend, auth identity system, or app framework.
