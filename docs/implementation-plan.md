# UDBHAV ShopOS — dependency-driven master implementation plan

**Updated:** 2026-12-28. **Branch:** main. **Reconstruction baseline:** `739acd7e1abb15e9e58ef5fa57efac65288c232a`; historical implementation evidence remains in the task board. Retain P00–P17; P00 is a shared gate, not a competing workstream. The owner expansion is captured in [OPERATIONAL-COMPLETENESS.md](OPERATIONAL-COMPLETENESS.md). Q07 audits gaps before expansion coding; no production change authorized.

## 1. Delivery objective and sources of truth

Build one India-first configurable, multi-tenant SaaS: one React/TypeScript/Vite/Tailwind application, one modular backend using Supabase/PostgREST/RPC/Edge Functions as appropriate, one PostgreSQL database with RLS, one auth/role system, one dashboard framework and design system, six industry workspaces plus the separate platform internal staff/admin portal.

- Product scope and acceptance: [PRD.md](PRD.md). Architecture and contracts: [ARCHITECTURE.md](ARCHITECTURE.md), [database.md](database.md), [security.md](security.md), [billing.md](billing.md).
- Design: [design.md](design.md). Rules: [RULES.md](RULES.md). Reuse: [OPEN_SOURCE_REUSE_CATALOG.md](OPEN_SOURCE_REUSE_CATALOG.md) and [implementation/REUSE-EXECUTION.md](implementation/REUSE-EXECUTION.md).
- Executable queue: [tasks.md](tasks.md) only. Test acceptance: [implementation/ACCEPTANCE.md](implementation/ACCEPTANCE.md). Live evidence: [implementation/PROGRESS.md](implementation/PROGRESS.md).
- Governance: root [AGENTS.md](../AGENTS.md), [agent protocol](agent-system/PROTOCOL.md), contracts, decisions, blockers and communication log.

Main was documentation-only at the initial plan baseline. Concurrent commit `5af695d` added package.json/lock, TypeScript configs, index.html and .env.example; preserve those changes and verify them in F03; no accepted tests or implementation inferred. The PRD/database/security/billing documents contain historical implementation descriptions and proposed contracts. Treat them as requirements/reuse references, **not current code or deployed-state evidence**. Inspect historical Git commits and local/hosted migration state separately; never reset hosted data. A new checkout now includes partial tooling scaffolding; verify install and actual scripts before accepting it.

Approved scope includes groceries/kirana, mobile/electronics, restaurant/cafe, clinic, salon/spa and pharmacy (synthetic until regulatory gates). Industry operational completeness, configurable storage/hardware, new annual subscription plans and internal operations are specified in the 2026-12-28 baseline. Other industry extensions, hospital expansion, e-pharmacy and telemedicine are deferred pending approval.

## 2. Canonical workstreams and delivery targets

**Per-phase build playbooks:** [phase document index](phases/README.md), starting at [P00 — shared backend](phases/P00-shared-backend.md). The P00 exit gate Z00 must pass before post-foundation implementation. The shared backend includes E01–E18 with E15 trial/entitlement foundation; live provider checkout/adapters remain later phases. Existing P01/P03/P04/P05 and P13/P15 backend task ownership is retained; completed work is not rebuilt. D01 design preparation and QA planning may run during P00. Following Z00, independent phases proceed simultaneously within actual task prerequisites and ownership. No per-phase owner approval after this gate except existing risk/scope/provider/production approvals.

| ID | Workstream | Dependencies / start gate | Exit evidence (task board owns specific tasks) |
|---|---|---|---|
| P01 | Foundation and reuse | None | Candidate decisions and coverage map; historical reuse provenance; reproducible tooling and tests; CI |
| P02 | UI/UX and component library | Design may start immediately; code needs tooling | Responsive Udbhav tokens, components, states, localized flows, accessibility |
| P03 | Database architecture | Design may start immediately; migrations need tooling | Reviewed schema/constraints/RLS strategy, isolated migrations and fixtures, transactional primitives |
| P04 | Authentication, tenancy and staff (E01–E03) | P01/P03 relevant contracts | Auth, role/branch/workspace access, atomic onboarding primitive; negative tenant tests |
| P05 | Shared business engines (E04–E14, E16–E18) | Relevant P03/P04 contracts | Catalogue, stock, sales, invoice/tax, tender/refunds, CRM, suppliers, finance, bookings, communications, reporting, audit/files/integrations; actual integrated invariants |
| P06 | Dashboard, registry and onboarding | P01/P02; tenant and E15 contracts as needed | One industry-configurable shell/registry, authorized navigation, workspace context, onboarding, dashboard/search |
| P07 | Grocery and Kirana | Initial reuse assessment F02; relevant P05/P06 contracts | Barcode, loose/fractional units, batches/expiry, stock/purchases/returns, counter billing; E2E |
| P08 | Mobile and Electronics | F02; relevant P05/P06 contracts | Model/accessory catalogue, serial/IMEI, warranty, sales and repairs; E2E |
| P09 | Restaurant and Cafe | F02; relevant P05/P06 contracts | Menu/recipes, tables, KOT/KDS, takeaway/delivery, split bills, stock/wastage; E2E |
| P10 | Clinic | F02; relevant P05/P06 contracts; privacy/regulatory gate | Patient/doctor appointments and queue, authorized visits/prescriptions, consultation billing; clinical privacy E2E |
| P11 | Salon and Spa | F02; relevant P05/P06 contracts | Service/staff resources, conflict-safe booking, client history, packages and commissions; E2E |
| P17 | Pharmacy | F02; relevant P05/P06 contracts; pharmacy regulatory/privacy gate before activation | Medicine catalogue, batches/expiry, prescription capture, regulated sale controls, shared billing; synthetic data only; production activation gated on owner + qualified review |
| P12 | Platform admin/internal operations | Tenant, dashboard and entitlement contracts | Separate platform privileges, merchant lifecycle, scoped CRM/field teams, commissions, finance/HR/support/technical ops, E15 admin UI, audits |
| P13 | Subscription and payments (E15) | Tenant and payment contracts; provider approval gate | Annual Essential/Advance/Enterprise plan versions, industry entitlements, merchant consent, verified checkout, assisted quotes/upgrades, renewal/grace/expiry/export and activation |
| P14 | Integrations and approved offline | Relevant service contracts | Print/scan/export, selected test/sandbox messaging/payment adapters, PWA and conflict-safe approved drafts/sync |
| P15 | QA, security, performance | Continuous, start test strategy now | Independent evidence across six industries plus internal operations, auth/security, finance/stock, subscription, offline and measured performance |
| P16 | Deployment and production | Staging prep can start early; release only after quality gates and owner approval | Isolated staging, migration/backup/recovery rehearsal, release decision, deployment smoke and monitoring |

Do not finish an entire workstream simply to unlock an unrelated one. Implement per-task dependencies and approved contracts. No per-phase approval for ordinary in-scope work.

## 3. Shared engine ownership and data boundaries

The IDs below are capability contracts, not 18 deployable applications. Industry modules call shared engine interfaces instead of owning duplicate tables and transaction logic. Platform roles and business roles remain separate. P04 delivers E01–E03, P13 E15; remaining engines are P05.

| Engine | Responsibility and contract boundary | Core invariants / consumers |
|---|---|---|
| E01 Auth/authorization | Supabase sessions, server/RLS authorization helpers | No browser admin/service credentials; active membership and permission checks |
| E02 Tenants/branches | Organizations, stores, membership context, active workspace | All tenant-owned records scope to org; branch references constrained; switch invalidates cache |
| E03 Staff/roles | Invites, roles, assignments and deactivation | No role escalation; branch access and staff actions audited |
| E04 Catalogue | Products, variants, services, units, barcode/SKU, prices | Tenant-scoped uniqueness and units; used by all industry adapters |
| E05 Inventory | Movements, receiving, reservations as required, stock, batches/serials, transfer/valuation, configurable location allocations, expiry and recall controls | No unaudited quantity edits; atomic stock changes, exact decimal quantities |
| E06 POS/sales | Draft/cart and trusted sale posting, sale lines | Server-calculated snapshots, atomic financial/stock/audit writes, retries safe |
| E07 Invoice/GST | Configurable tax, numbering, source/invoice snapshots, printing/export | Verified rules; no invented rates; immutable issued invoice |
| E08 Payments/returns | Tender allocations, capture/refund statuses, credits and reversals | Provider verified where required; no double capture/refund; partial allocation reconciles |
| E09 CRM | Customer identity/history/balances/credit policy | Cross-tenant denied; clinical data stays in restricted clinic domain |
| E10 Supplier/purchase | Suppliers, purchases, receipts, returns/payables | Stock/financial movements use E05/E08 contracts and audit |
| E11 Finance | Cash open/close, expense, reconciliation and defined margin | Revenue, tax, cost, cash and refunds distinguished; no unsubstantiated accounting conclusions |
| E12 Scheduling | Service/resource slot availability, reservations and bookings | Transactional collision prevention, tenant and time zone aware |
| E13 Communication | Templates, notifications and opt-in outbox | Dedupe, retry, opt-out, sandbox until selected provider approved |
| E14 Reporting | Authorized aggregate and detailed views/export | Branch filters, reconcile totals to source, privacy-safe platform metrics |
| E15 Subscription | Plan versions, industry entitlements, versioned agreements, quote/payment/activation, renewal and lifecycle | Roles separate from plans; server enforcement; expired workspace data retained, required exports preserved |
| E16 Audit | Actor, time, entity, action and change metadata | Append-only, least privilege, no sensitive secrets in logs |
| E17 Documents | Tenant-scoped storage metadata/permissions/file lifecycle | Private assets, content validation, signed access and retention decisions |
| E18 Integration | Provider/adapters, outbox event validation, retry and automation contract | No external provider or AI bypasses authorization, transactions or consent |

**Cross-engine posting contract:** sale finalization must atomically commit sale + lines + tax snapshot + appropriate stock movements + tender/ledger entries + audit; use server-derived tenant/branch, idempotent request and transactional locks. A payment provider operation is a separate verified state transition; failed/pending remote payment must not appear captured. Returns reference original invoice lines, previous returns and tender allocations, and create auditable reversals/credit notes instead of rewriting historical records. Implement decimal/currency rules consistently in database and app; test fractional units and rounding.

## 4. Execution waves (priorities, not dates)

**Phase 0 is the owner-directed hard backend gate.** W0–W2 backend portions compose P00; no new industry UI or other post-foundation implementation before Z00. The later waves may overlap after Z00; P02 component work starts then, P06 shell integrates, independent industry adapter tasks can begin with shared contracts before the shell finishes. Integrated application acceptance still requires real shell/services. The existing 16 workstreams are not all sequential gates.

| Wave | Work to schedule | Demonstrable milestone |
|---|---|---|
| W0 — kickoff | F02 reuse assessment, F03 tooling, D01 tokens, DB01 schema contracts, Q01 test plan; select at most two implementers at once | Verified source/coverage plan; reproducible local tooling; design/schema contracts; test matrix |
| W1 — foundation | F04–F06, D02–D04, DB02–DB04, A01–A04, U01/U02; start S01 trial, DEP01 staging design as eligible | Two-tenant auth and branch isolation, real shared shell, CI green |
| W2 — transaction core | E16/E17, E04, E05, E09/E10, E07A, E06/E08, E11/E14; E12/E13/E18 independently | One real sale + purchase + partial return/payment flow reconciles stock, invoice and cash; appointments reject overlap |
| W3 — vertical delivery | P07–P11/P17 per-task contracts, U03–U05, P12/P13/P14, continuous P15 | Six complete workflows wired to same engines; onboarding and entitlements rather than separate apps |
| W4 — integrated readiness | Q02–Q06, I05, S06, SA04 and DEP02 | Evidence-backed staging candidate with security, performance, backup and restore checks |
| W5 — production | DEP03 then DEP04 only after owner approval | Approved release, verified smoke and monitoring, rollback plan and handoff |

Waves are scheduling preferences, not deadlines. Phase 0 Z00 is the only initial shared-backend exit gate; safe work inside it may overlap and remaining waves may overlap after it. The initial reuse evaluation (F02) is required before new industry development; foundation, design and QA preparation may proceed meanwhile. A newer `REUSE-ASSESSMENT.md` was committed during planning (6e67bd6); use its existing inventory, mapping and historical clone evidence as input, not a fresh clone mandate. The report explicitly awaits assessment approval; F02 verifies unresolved source-level findings and records that approval before new industry implementation. Treat estimates as hypotheses and license-file blob hashes as license evidence rather than pinned source commits. Each actual reuse must pass its per-candidate gate; do not stall tasks that have an evidence-backed original-code decision.

## 5. Implementation architecture and suggested ownership

Proposed paths for the fresh baseline; confirm actual files before editing and avoid unnecessary structure churn:

- `src/app/`: providers, router, registry, shell and dashboard framework (frontend).
- `src/core/`: auth, tenant context, permissions, configuration and shared types; coordinate FE/BE contract ownership.
- `src/modules/`: one module per shared engine, typed service adapters and reusable UI; domain rules server-validated.
- `src/industries/`: grocery, mobile, restaurant, clinic, salon workflow adapters and domain-only records (one owner per industry slice).
- `src/shared/`: components, tokens, i18n, formatters, validation and utilities (frontend).
- `src/integrations/`, `src/services/`: provider, offline/sync, Supabase client boundaries (BE/FE coordinated).
- `supabase/migrations/`, `supabase/functions/`, test-only fixtures; database/RLS/RPC and trusted integration boundaries (backend).
- Test/CI directories chosen by tooling task F03; keep test fixtures free of real PII. Add automated checks to actual package scripts and CI, not invented commands.

Data contracts are recorded in [agent-system/CONTRACTS.md](agent-system/CONTRACTS.md) before coding interdependent work. Each contract describes tables/types, input validation, authorization, transaction/idempotency, error semantics, compatibility, UI states and QA tests. The backend owns server decisions; UI is never an authorization or payment-verification boundary.

## 6. Product and risk decisions (dependencies, not invented defaults)

| Decision needed | Before | Owner / evidence |
|---|---|---|
| GST/non-GST, intra/inter-state, invoice numbering, inclusive/exclusive rounding, tax snapshots, HSN/SAC | E07A/posted E06B | Owner + qualified tax input where required; documented approved test examples, no invented rates |
| Costing/valuation, oversell, units/precision, stock adjustment, return disposition | E05B/E08B | Product + architect; exact decimal fixtures and audit expectations |
| Credit limits, partial/mixed tenders, overpayments, refund allocation and cash reconciliation | E08A/E08B/E09B/E11 | Owner + backend; invariants and approved examples |
| IMEI/serial scope, warranty and repair acceptance | M01–M03 | Owner + architect; uniqueness scope and service lifecycle |
| Restaurant recipe quantity/wastage, stock timing, split bill and ticket cancellation | R01/R04 | Product + backend; test contract |
| Clinic roles, patient consent, clinical records, applicable law and retention; regulated pharmacy only if approved | C01/C03/C05 | Owner + qualified privacy/healthcare review before real records or activation |
| Salon schedule collision, package redemption/expiry, commissions and refunds | L01/L03 | Owner + product; examples and edge tests |
| Subscription payment route, merchant settlement, verification/activation authority, tax, grace/renewal | S02/S04 | Cashfree D-013 approved; sandbox/hosted verification and tax/settlement conditions still required; no real charge or provider assumption |
| Messaging/OTP provider, template/consent, printer/scanner, offline conflict semantics, permitted transaction list | I01/I02/I04 | Product + architect; sandbox and hardware evidence |
| Retention/deletion/export, recovery objectives, production hosting/monitoring and release | E17/DEP02–04 | Owner + security/DevOps; verified recovery decision |

Record decisions in agent-system/DECISIONS.md or relevant product docs with approver and date; blockers in BLOCKERS.md. Continue unrelated tasks; unresolved decisions block only affected production behavior, not independent planning/testing.

Current approved annual prices: Essential ₹1,499, Advance ₹2,599, Enterprise ₹4,999 plus applicable GST. Prior Startup price and 10,000-user trigger superseded for new merchants; historical commitments remain. Mandatory plan comparison/versioned terms acceptance/verified payment; consultant-assisted upgrades only. Cashfree D-013 retained; trial transition, proration, expiry treatment, entitlements and limits, commission and other detailed commercial policies pending. No direct UPI/client-only verified capture.

## 7. Team operating procedure

Orchestrator owns dependencies, assignment, contracts, integration decisions and closure; actual implementers write code, QA independently validates. Reuse specialist roles in [ROSTER.md](agent-system/ROSTER.md); no invented agents, responses or reviews. At most two concurrent implementers by default, one editing owner per shared file/migration; QA can review concurrently. If the harness cannot delegate, execute stages sequentially and disclose.

Loop: select READY task → agree exact scope, files, tests, source decision and interfaces → implement smallest complete slice → targeted tests → independent QA and fixes → verify diff/full checks at integration gates → update board/progress/contracts/provenance → commit/push main when authorized (no force) → select next eligible task. Two failed repair attempts trigger blocker record; pause affected work, not unrelated work. Ordinary in-scope tasks do not require repeated phase permission. Scope, risk/destructive actions, sensitive real-data usage, provider commitments and production release require appropriate approval.

## 8. Quality, release and honest progress

Use [implementation/ACCEPTANCE.md](implementation/ACCEPTANCE.md) to prove working software, not screenshots or cloned repos. Establish actual scripts: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` and agreed integration/E2E commands; if absent, F03 establishes them. A passing local unit suite cannot substitute for real staging integration, tenant security, migration and release tests.

Task board has 91 parent tasks (including Z00): one historical catalogue documentation item completed, 90 remaining delivery tasks as of this plan, plus 6 P17 Pharmacy extension tasks (PH01–PH06) for a total of 96 planned delivery parents. No implementation claimed. Progress is verified DONE delivery parent tasks / 90 planned delivery parents, excluding F01 and separately tracked child tasks; denominator changes must be documented. Also report independent workstream integrated exits /16 and release status; a planning task contributes to task delivery count, not proof of a working application. No percentage inferred from lines of code, cloned repos or untested UI. Pharmacy production activation remains disabled until applicable licensing and compliance requirements are verified; synthetic data only for development and testing.

Release starts with an isolated staging project using synthetic fixtures. Production deployment, live provider setup, destructive/schema-risk operations, real patient records and release approval are separate explicit gates. Preserve data; back up and verify restore, use additive migrations, record rollback/recovery steps and smoke tests. Do not claim any deployment without evidence.

## 9. Owner-approved 2026-12-28 task reconstruction
See the detailed [requirements/audit baseline](OPERATIONAL-COMPLETENESS.md) and canonical [task board](tasks.md). All P00–P17 considered; historical task IDs and evidence preserved. P01/P00 and P16 gain no duplicate implementation parent: reuse existing tooling/foundation and require Q09 before DEP02. P02–P06 shared contracts; P07–P11/P17 industry adaptations consume them; P12 internal operations/commission uses E15 event/read models; P13 owns commercial transactions and consent; P14 owns adapters; P15 Q07/Q08/Q09 owns evidence. Existing hardening workstreams remain cross-cutting and Q09 reconciles by reference. No reimplementation of a verified capability. Scheduler task dependencies (not phase numbers) decide parallel starts; max two implementers globally, one writer per file/migration, actual agent assignment at dispatch; QA independent. Gate production on actual device/provider/regulatory evidence plus owner approval.
