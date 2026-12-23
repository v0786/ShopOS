# UDBHAV ShopOS — phase documents and execution order

**Owner instruction 2026-12-23:** build Phase 0 (one shared backend) first, then build independent remaining phases simultaneously according to stable contracts and real dependencies. Current status: Phase 0 development is in progress; Z00 is not complete. See the task board and progress file for current evidence rather than the historical kickoff baseline. This index complements the canonical [master plan](../implementation-plan.md) and [task board](../tasks.md); never create another task board or count the same work twice.

**One shared engine platform:** E01–E18 are bounded modules within one modular backend, not separate apps/backends/databases. Industry phases call those shared services plus only their own domain-specific adapters. All use one Udbhav design and dashboard shell. Phase 0 is a cross-workstream backend milestone, not a seventeenth independent implementation workstream; P01–P16 still have unique canonical owners. Z00 is the Phase 0 exit task. Tasks completed in P00 remain completed in their original workstream, never rebuilt.

## Phase documents

| Phase | Document | Start rule |
|---|---|---|
| P00 | [Shared backend foundation](P00-shared-backend.md) | Start now; Z00 must pass before post-foundation application implementation |
| P01 | [Foundation and reuse](P01-foundation-tooling.md) | Backend tasks execute in P00; later only remaining work |
| P02 | [Design system](P02-ui-ux-design-system.md) | D01 design prep can start in P00; component implementation after Z00 |
| P03 | [Data architecture](P03-database-architecture.md) | Backend tasks execute in P00; later only remaining work |
| P04 | [Auth, tenancy and staff](P04-auth-tenancy-staff.md) | Backend tasks execute in P00; later only remaining work |
| P05 | [Shared business engines E04–E18](P05-shared-business-engines.md) | Backend tasks execute in P00; later only remaining work |
| P06 | [Dashboard and onboarding](P06-dashboard-onboarding.md) | After Z00; task prerequisites and agreed contracts |
| P07 | [Grocery and Kirana](P07-grocery-kirana.md) | After Z00; task prerequisites and agreed contracts |
| P08 | [Mobile and Electronics](P08-mobile-electronics.md) | After Z00; task prerequisites and agreed contracts |
| P09 | [Restaurant and Cafe](P09-restaurant-cafe.md) | After Z00; task prerequisites and agreed contracts |
| P10 | [Clinic](P10-clinic.md) | After Z00; task prerequisites and agreed contracts |
| P11 | [Salon and Spa](P11-salon-spa.md) | After Z00; task prerequisites and agreed contracts |
| P12 | [Platform Super Admin](P12-super-admin.md) | After Z00; task prerequisites and agreed contracts |
| P13 | [Subscription and entitlements (E15)](P13-subscriptions-entitlements.md) | S01/S03 in P00; remaining checkout/lifecycle after Z00 |
| P14 | [Integrations and offline](P14-integrations-offline.md) | After Z00; task prerequisites and agreed contracts |
| P15 | [QA, security and performance](P15-qa-security-performance.md) | Q01/Q02/Q03 in P00; remaining QA continuous after Z00 |
| P16 | [Deployment and production](P16-deployment-production.md) | After Z00; task prerequisites and agreed contracts |
| P17 | [Pharmacy](P17-pharmacy.md) | After Z00/F02; pharmacy regulatory/privacy gate before production activation; synthetic data only |

## Parallel start after Phase 0

- Design/components, app registry/shell, business-specific data adapters, subscription provider decisions, Super Admin, integration adapters, QA and staging prep may progress on independent tasks after Z00.
- Each industry can work independently against the stable backend contract immediately after Z00 and F02, provided its specific prerequisite/decision is satisfied. Industry frontends agree component/navigation contracts with P02/P06, use typed fixtures temporarily only when necessary, and integrate real APIs for acceptance. Final workflow completion requires actual shell and shared service integration.
- At most two concurrent implementers by default (per AGENTS.md) plus independent QA. The queue is not limited to one active phase, and no routine phase approval is required. Increasing concurrency needs a deliberate ownership review; do not pretend agents exist.
- P00 and each phase have objective exit checks. Critical issues block the affected work; remaining independent work continues. Production release and data-risk/scope/provider approvals remain explicit.

Start with [P00-shared-backend.md](P00-shared-backend.md). Update [progress](../implementation/PROGRESS.md), [contract log](../agent-system/CONTRACTS.md) and [reuse evidence](../REUSE-ASSESSMENT.md) as work actually completes.
