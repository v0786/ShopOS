# Universal Business OS — Development Rules and Engineering Standards

| Field | Value |
|---|---|
| Project | Universal Business OS (UBOS), founded on ShopOS |
| Version | 1.0 |
| Status | Mandatory development guidelines |
| Updated | 9 December 2026 |

These rules apply to developers, contributors, and AI coding agents. They describe required practices; they do not imply that a capability is already implemented. Current implementation status and evidence are tracked in [implementation-plan.md](implementation-plan.md).

## 1. Golden rules

1. Do not rebuild the existing application from scratch.
2. Do not remove working features or delete/overwrite business data without explicit approval.
3. Do not make destructive database changes without explicit approval and a recovery plan.
4. Do not add unnecessary dependencies or change the stack without documented justification and approval.
5. Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.
6. Do not claim a test passed unless it was actually run, or a feature is complete when it is partial.
7. Data safety, tenant security, existing functionality, and business correctness take priority over architectural cleanup.

## 2. Technology rules

Preserve the existing React, TypeScript, Vite, Tailwind CSS, Supabase, PostgreSQL, Supabase Auth, RLS, Vitest, and Testing Library foundation. IndexedDB/Dexie and Playwright may be adopted for approved offline and end-to-end requirements. Verify actual package versions and implementations before changing code. The repository's package scripts are authoritative; currently they include `typecheck`, `lint`, `test`, and `build`.

Without an approved architecture decision, do not replace React, Supabase, or PostgreSQL; introduce Prisma or another ORM; split into microservices; or replace the existing UI system. Additional libraries must solve an identified requirement, be compatible with the current code, and have a clear owner/purpose.

## 3. Repository inspection and change planning

Before modifying an existing feature:

1. Read `PRD.md`, `ARCHITECTURE.md`, and this document; inspect relevant source, service, schema, migration, and test files.
2. Identify existing dependencies, affected modules, business logic, and compatibility risks.
3. Confirm the feature's actual implementation; a filename or UI alone is not evidence that a workflow works.
4. State the smallest complete scope and affected files/tables before implementing.
5. Make the minimal safe change, run relevant checks, inspect regressions, and update documentation.

Do not invent existing APIs, tables, functions, or capabilities. Do not modify unrelated screens or modules as incidental cleanup.

## 4. Architecture and module boundaries

Use a modular monolith with explicit boundaries among:

- **Universal core:** identity, organizations/tenants, branches, memberships, roles, permissions, subscriptions, and business settings.
- **Shared business modules:** billing, inventory, products, customers, suppliers, purchases, sales, finance, and reports.
- **Industry modules:** grocery, grain, mobile shop, salon, clinic, restaurant, clothing, pharmacy, gym, electronics, repair, and future industries.
- **Configuration engine:** industry/module selection, dependency validation, workflows, fields, units, settings, and navigation.
- **Integration layer:** external payments, messaging, printing, accounting, scanners, and related adapters.

Industry logic must not be hardcoded throughout the universal core. Shared business logic must not be duplicated across industries. Keep responsibilities clear, avoid circular dependencies, and reuse established data-access and authorization patterns. UI components must not own complex financial calculations. Do not create empty layers or move broad sets of existing files merely to match a proposed folder tree.

## 5. Tenant and branch security

Tenant isolation is mandatory and enforced by trusted server/database controls.

1. Validate every organization request against the authenticated user's active membership.
2. Validate branch/store access independently.
3. Protect tenant-owned rows with PostgreSQL RLS and least-privilege grants.
4. Never treat frontend tenant selection, URL values, browser storage, or client-supplied role names as authorization.
5. Never expose Supabase service-role credentials or bypass RLS for convenience.
6. Use foreign keys and composite constraints where needed to prevent cross-tenant relationships.
7. Deactivated memberships and unauthorized branch assignments must lose access; platform-admin privileges remain a separate authority boundary.
8. Apply ownership/audit fields such as organization/branch IDs, timestamps, and actor IDs according to a documented table policy.

Security tests must cover both allowed and denied behavior, including cross-tenant reads/writes, unassigned branches, deactivated memberships, cashier attempts at owner-only actions, unauthorized updates/deletes, and cross-tenant foreign-key references.

## 6. Database and migration rules

PostgreSQL is the source of truth for important business data and transactions.

- Make every schema change through a version-controlled migration. Do not modify production schema manually as an undocumented shortcut.
- Preserve tables and records; prefer additive, backward-compatible migrations and verified backfills.
- Use foreign keys, appropriate uniqueness, tenant/branch indexes, and composite foreign keys where required.
- Use fixed-precision numeric types for money and consistent UTC timestamps.
- Define retention/deletion behavior and maintain audit history for important operations.
- Never drop tables, rewrite migration history, delete records, or rename/change types without a compatibility and recovery plan.
- Risky migrations require representative-data validation, backup/recovery planning, and explicit approval.

## 7. Financial and inventory correctness

### Sales and billing

A sale must consistently link its customer where applicable, branch, items, tax snapshot, invoice, payments, and stock movements. Related writes must be transactional. The trusted database/server path is authoritative for prices, discounts, taxes, totals, payment allocation, and balances. Do not assume unresolved GST, costing, credit, invoice, or refund policies.

### Inventory

- Record each stock change as an auditable movement with actor, time, reason, and source/destination where applicable.
- Reconcile balances against movements; adjustments are explicit and permission-controlled.
- Purchases, transfers, sales, and returns create the corresponding movements.
- Handle concurrent updates safely. Negative stock behavior requires an explicit business rule.
- Prevent duplicate active IMEI/serial allocation according to the approved identity policy.

### Payments and retries

- Payments reference valid business transactions; duplicate processing is prevented.
- Refunds and corrections use explicit reversals/adjustments; posted financial history is not silently overwritten.
- Verify provider webhook signatures and payment status on trusted infrastructure.
- Use idempotency keys for retryable writes. Network retries must not duplicate sales, payments, or stock movements.

## 8. Coding standards

### TypeScript and React

- Prefer strict types; avoid `any`, unnecessary assertions, and duplicated interfaces. Document justified boundary exceptions.
- Validate untrusted input. Keep domain types near their owning modules.
- Use focused functional components/hooks; extract reusable logic to hooks or services when there is a real reuse boundary.
- Keep business calculations out of JSX and avoid oversized components or unnecessary global state.
- Provide appropriate loading, empty, success, validation, network, error, and permission states.
- Every visible control must work as stated or clearly be unavailable; do not ship fake/placeholder actions as finished workflows.

### Naming and maintainability

| Item | Convention |
|---|---|
| Components and types | PascalCase |
| Functions and variables | camelCase |
| Constants | UPPER_SNAKE_CASE where appropriate |
| Database tables and columns | snake_case |
| Migrations | Timestamp plus descriptive name |

Remove unused imports, duplicated logic, unexplained magic numbers, and unnecessary abstractions. Use meaningful errors and comment on non-obvious business rules.

## 9. Industry configuration

Every industry uses the shared configuration engine. Avoid separate applications, duplicated billing/customer engines, and scattered industry conditionals. Validate module dependencies and persist tenant configuration. Disabled modules must be inaccessible through direct routes and backend/API operations, not merely hidden in navigation. Put industry data in validated relational structures when it needs integrity, access controls, querying, or reporting.

## 10. UI/UX and localization

Maintain responsive, accessible, consistent interfaces with reusable components, clear navigation, useful empty/error states, confirmation for destructive actions, and consistent date/currency/number formatting. Preserve dashboard and unrelated screen behavior when implementing a scoped feature. Do not introduce an inconsistent design system or fake production data.

Support India-first needs as approved: INR formatting, GST-aware billing, English/Hindi/Marathi localization, applicable phone validation, local date/time display, and target thermal printers. Use translation keys rather than hardcoding translated copy into components when localization is implemented.

## 11. Offline behavior

Offline transactions are permitted only for explicitly designed workflows. Use IndexedDB for approved persistent drafts/queues, stable operation IDs, idempotent server processing, retry/recovery, conflict detection, and visible synchronization status.

- `localStorage` is not a permanent transaction source of truth.
- Never silently discard queued transactions or duplicate them during synchronization.
- Do not automatically overwrite financial conflicts.
- Offline access is limited to the user's authorized scope and previously approved data.
- Clearly distinguish local drafts from server-confirmed records.

## 12. APIs and integrations

Validate inputs, authenticate and authorize on trusted boundaries, protect credentials, verify webhooks, use appropriate timeouts/retries, handle provider failures, and log important integration events without exposing secrets or sensitive personal data. Keep integrations behind replaceable adapters; external providers must not be tightly coupled to core business logic.

## 13. Testing and verification

Meaningful changes require behavior-focused tests appropriate to the risk: unit tests for calculations/validation/permissions; component tests for forms and workflows; database integration tests for transactions and RLS; end-to-end tests for critical user journeys when configured. Critical changes must test denied as well as permitted paths.

Before reporting implementation completion, run the relevant available checks from `package.json` (currently `npm run typecheck`, `npm run lint`, `npm run test`, and `npm run build`) and report the exact commands/results. Add Playwright coverage for critical journeys when Playwright is installed and configured. Never represent an unexecuted check as passing.

## 14. Git and review

Use descriptive commits (for example, `feat: add industry configuration`, `fix: enforce branch access`, `test: cover tenant isolation`, `docs: update architecture`). Do not force-push or overwrite shared work without authorization. Changes submitted for review should explain scope, motivation, files, migrations, tests, security impact, and regression risks.

## 15. Dependency management

Check existing capabilities first; choose maintained, compatible packages only when they materially satisfy an approved requirement. Review security advisories, update the lockfile, and document architecturally important dependencies. Do not install packages for minor convenience or adopt the entire proposed stack at once.

## 16. Documentation

Keep `PRD.md`, `ARCHITECTURE.md`, `RULES.md`, `implementation-plan.md`, and relevant database/security/API/change records accurate. Update documentation when architecture, schema, modules, integrations, security behavior, or phase status changes. Distinguish implemented behavior from proposed design. Do not create documentation that claims unimplemented features exist.

## 17. Phase-based development

Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.

## 18. Mandatory phase completion report

At a phase gate, report:

- **Phase and status:** name/number; completed, partial, or blocked.
- **Implemented:** verified behavior delivered.
- **Files changed:** created and modified paths.
- **Database:** migrations, tables/columns, indexes, constraints, and policies.
- **Tests:** exact commands and actual results.
- **Security and regressions:** tenant/branch/permission checks and existing flows reviewed.
- **Known issues and risks:** outstanding work, limitations, and migration concerns.
- **Next phase:** proposed scope only.
- Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.

## 19. AI coding agent rules

Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.

## 20. Final principle

UBOS evolves the existing ShopOS application; it is not a replacement project. Every change must prioritize data safety, tenant security, preservation of working features, business correctness, maintainability, performance, extensibility, and user experience—in that order where they conflict. All changes are incremental, testable, documented, and governed by phase approval.


## Current delivery governance
Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.
Canonical workstream IDs and dependencies: implementation-plan.md. Historical phase numbering is superseded.

## 2026-12-28 operational expansion and reconstruction
Read [operational completeness](OPERATIONAL-COMPLETENESS.md), canonical [tasks](tasks.md), and D-017 before selecting work. Q07 is audit-only; do not redo historical DONE work without evidence. Use original P00–P17 owners and newly assigned gap tasks; P05 owns location/stock, P14 hardware, P12 internal portal/CRM/commission and P13 E15 commercial rules while P06 owns merchant UI. Annual plans Essential ₹1,499, Advance ₹2,599, Enterprise ₹4,999 + applicable GST; merchant must review, consent and complete verified payment; consultant-assisted upgrades, no employee consent/payment bypass. Preserve historical contracts; unapproved policy and live/regulated release gates remain. The new documented scope does not activate deferred corporate/domain roadmap. Dependency-driven parallel work, two implementers globally, exclusive file/migration/contract ownership, QA, docs/memory update, push main and verify before DONE. Q09 is required before staging candidate.
