# Dependency-driven implementation plan

Approved 2026-12-23. Documentation-only baseline; accepted progress 0%. This is the canonical workstream numbering, replacing the old eight-phase sequence.

Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.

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

## Shared capabilities
One modular backend, one PostgreSQL database with tenant/branch RLS, one auth system, one design system, one configurable dashboard framework, five industry workspaces and a Super Admin portal. Engine IDs are capability boundaries, not separate deployable services; P04 implements E01–E03 foundations and P05 extends/reuses them, P13 implements E15 with shared payment services.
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

## Scheduler
Task states: TODO, READY, IN_PROGRESS, REVIEW, BLOCKED, DONE. Orchestrator checks prerequisites, assigns exact files and acceptance criteria, and selects ready tasks across workstreams. At most two concurrent implementers by default; QA can plan and validate independently. One owner per shared migration, contract or file. No duplicate engines. Split work into small slices. If blocked, record evidence and continue independent work. After two unsuccessful repair attempts escalate. Integrate real backend and frontend, run targeted checks, then full checks at integration/release boundaries. Update task board, progress and relevant contracts; commit verified changes to main without force. No mock-only completion. Preserve user approval for risky actions.

## First wave
P01 foundation, P02 design and P03 database design can begin together, subject to available agents and ownership. P15 test planning begins immediately. Implementation of migrations waits for tooling and schema contracts. P04/P06 start when their relevant dependencies are ready. Industry tasks may overlap once their specific contracts are stable; final integration requires real engines.

## Product decisions
Resolve GST/invoice rules, costing, credit/refunds, printer/scanner compatibility, subscription terms, offline conflicts, retention and recovery before dependent implementation. Existing PRD, billing, security and database requirements remain authoritative. Historical implementation evidence is available in Git history, not current progress.
