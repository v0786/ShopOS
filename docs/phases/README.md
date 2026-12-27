# UDBHAV ShopOS — phase documents and execution order

**Owner instruction 2026-12-23:** build Phase 0 (one shared backend) first, then build independent remaining phases simultaneously according to stable contracts and real dependencies. Current historical status: Z00 marked DONE; recheck evidence rather than restart. See the task board and progress file for current evidence rather than the historical kickoff baseline. This index complements the canonical [master plan](../implementation-plan.md) and [task board](../tasks.md); never create another task board or count the same work twice.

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
| P12 | [Platform admin and internal operations](P12-super-admin.md) | After Z00; task prerequisites and agreed contracts |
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

## 2026-12-28 expansion map (canonical board owns status)
Read [operational completeness](../OPERATIONAL-COMPLETENESS.md). The following entries are planned gap owners, not duplicate phases. Keep P00, P01 and P16 as existing gate/tooling/release owners; Q09 additionally gates DEP02.

| Phase | New task IDs | Scope |
|---|---|---|
| P02 | D05 | Shared inner components and responsive design gaps |
| P03 | DB05 | Additive schema/RLS contract and migration coordination |
| P04 | A05 | Internal staff identity and permissions boundary |
| P05 | E04C, E05C, E05D, EOPS1 | Catalogue, units and barcode identity gaps; Configurable storage location hierarchy and stock allocation; Stock lot lifecycle and replenishment gaps; Shared merchant operations gap closure |
| P06 | U06, U07 | Mandatory merchant signup and plan/terms review; Merchant subscription and upgrade-interest workspace |
| P07 | G05, G06 | Grocery full counter and stock workflow gap closure; Grocery extended acceptance |
| P08 | M05, M06 | Electronics full sales/service gap closure; Electronics extended acceptance |
| P09 | R06, R07 | Restaurant and cafe front-of-house and KDS gap closure; Restaurant extended acceptance |
| P10 | C06, C07, C08, C09 | Clinic and healthcare demo-to-real gap audit and integration; Clinic diagnostic workflows and validated catalogue; Clinic billing, followups and pharmacy referral boundary; Clinic extended acceptance |
| P11 | L05, L06 | Salon full service, resource and retail gap closure; Salon extended acceptance |
| P12 | SA05, SA06, SA07, SA08, SA09, SA10, SA11, SA12, SA13, SA14, SA15 | Internal operations shell and founder overview; Merchant administration and scoped support timeline; Internal organization, staff, territories and field calendar; Sales CRM, coordinator and lead assignment; Executive mobile field workflow; Consultant mobile workflow and quotation proposal; Commission and incentive ledger; Platform subscription finance and admin console; Customer support desk and internal knowledge base; Technical operations and compliance console; Internal operations end-to-end acceptance |
| P13 | S07, S08, S09, S10, S11, S12 | New annual plan versions and industry entitlement registry; Versioned merchant disclosures and mandatory acceptance; Annual verified payment, activation and renewal transition; Consultant-led quotation and upgrade transaction; Subscription inquiry and plan read-model contract; Subscription and consent end-to-end acceptance |
| P14 | I06, I07, I08, I09 | Shared scanner and barcode label printer adapters; Merchant-configurable device registration and storage labels; Other applicable hardware adapter capability audit; Physical integration acceptance |
| P15 | Q07, Q08, Q09 | Audit and reconcile all existing implementation and hardening tasks; Six-industry and internal portal regression gate; Hardening reconciliation and expanded release acceptance |
| P17 | PH07, PH08, PH09 | Pharmacy receiving, storage and barcode gap closure; Regulated dispensing and stock safety gap closure; Pharmacy extended acceptance |
