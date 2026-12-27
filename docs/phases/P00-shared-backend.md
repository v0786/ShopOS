# P00 — Build the one shared backend first

**Status:** Phase 0 backend implementation is in progress; Z00 remains TODO on the task board. Preserve existing tooling, migrations and services; read the latest task board and progress report before selecting the next unfinished task. Do not repeat accepted foundation tasks or bypass the hard exit criteria. **Exit gate:** Z00. **Architecture:** one Supabase/PostgreSQL/RLS backend; one modular business engine with 18 bounded capabilities (E01–E18); one auth, one tenant/branch/permission contract, one set of transactions and typed adapters. Not an extra backend, duplicate workstream or separate application. The owner will start this phase first; the post-P00 phases can build simultaneously against its verified contracts.

## 1. What Phase 0 builds

- Reproducible development/test tooling and an isolated test database; initial reuse assessment, selected upstream source/license/security decisions and provenance.
- One canonical data model, tenant/branch relationship, default-deny RLS, roles, trusted RPC transaction boundaries, generated/typed API contracts and migration order.
- Shared auth/workspace/staff (E01–E03), catalogue/stock (E04–E05), POS/sales (E06), invoice/tax (E07), tender/refund/returns (E08), CRM (E09), purchasing (E10), finance (E11), scheduling (E12), notifications/outbox (E13), reporting (E14), trial/entitlement foundation (E15), audit (E16), files (E17) and integration adapter interface (E18).
- Real backend behavior and isolated synthetic integration tests. E15 starts trial/entitlement server checks; real payment-provider selection, checkout and operational lifecycle remain P13 after Z00. E13/E18 provide safe event/provider contracts, not live external integrations; P14 implements approved adapters later.
- Stable industry/registry contract: tenant context, module IDs, dependency and permission flags, service payloads/errors, idempotency, module extension mechanism and dashboard data contracts. Final industry UI/navigation implemented later in P02/P06.

**Not included now:** five business-specific UI applications, full dashboard screens, restaurant floor/kitchen UI, salon/clinic dashboards, real merchant payments, live notifications, production deployments. A non-business scaffold for testing is allowed; no React frontend required to prove a backend service. A provider/clinical policy decision that is needed for a shared transaction must be resolved before that transaction is accepted, not invented.

## 2. How to execute (sequence inside P00 is a dependency graph)

| Batch | IDs from the single task board | Do and prove |
|---|---|---|
| 0A Kickoff | F02, F03, D01 (design prep only), DB01, Q01 | Review existing reuse assessment, record approvals/deferrals, actual tooling, database contracts and test strategy; choose at most two implementers |
| 0B Infrastructure | F04, F05, F06, DB02, DB03, DB04 | Local isolated DB/harness, historical source review, migrations, tenant FK/RLS, atomic/idempotent transaction primitives, seed two tenants |
| 0C Identity | A01, A02, A03, A04 | Supabase Auth, organization/first branch provisioning, membership/role checks, negative cross-tenant/RPC tests |
| 0D Domain primitives | E16, E17, E04, E05A/B, E09, E10, E12, E13, E18 | Audit/files, service/item/unit catalogue, movements/supplier/CRM, collision-safe scheduling, outbox/event interfaces; independent services may overlap |
| 0E Transaction core | E07A, E06A, E08A, E06B, E07B, E08B, E09B, E11, E14 | Real trusted sale/stock/invoice/tender/return/cash/receipt/report; verify financial invariants, reconcile rows and partial quantities; backend-only service and PDF contracts, not screens |
| 0F SaaS core | S01, S03 | Trial & versioned launch plan, server entitlement and expired access policy; no provider claims; can overlap after relevant tenant contracts |
| 0G Verify | EQA, Q02, Q03, Z00 | Full real backend verification, RLS negative matrix, exact decimal/stock, idempotency, concurrency, rollback, scheduling, audit; document stable contracts and exit |

These batches are suggested priorities, not a mandatory serial sequence inside Phase 0. Task board dependencies and approved decisions are authoritative. F01 was historical documentation only. Workstreams P01/P03/P04/P05 own their canonical tasks; P13 S01/S03 and P15 Q01–Q03 are delivered here, no duplicate tasks. P02 may design tokens/contracts only; implementation of later industry/frontend phases waits for Z00.

## 3. Shared API contract required before another team starts

For each E01–E18 capability record in [CONTRACTS.md](../agent-system/CONTRACTS.md): exact service/RPC name and owner; typed request/response; validation/errors; tenant/branch/role and entitlement; data model and foreign keys; transaction/idempotency/locks; event and audit semantics; compatibility/versioning; examples with synthetic data; test ids and pass evidence. Avoid inventing endpoint names before schema is implemented. Publish generated database types and service adapter boundaries for frontend/industry teams. The contract must be stable at Z00; later changes require owner coordination and backward compatibility.

## 4. What not to do

- Do not create separate backends, auth systems, sales/inventory/invoice/CRM/payment/scheduling engines, databases or migrations per business.
- Do not merge whole GitHub projects, copy uncleared licenses, use enterprise/restricted paths, or copy other designs. Follow [reuse execution](../implementation/REUSE-EXECUTION.md).
- Do not accept direct client tenant IDs/roles, rely on menu hiding, expose service-role keys, store money as float, overwrite posted invoices or quantities, or mark unverified payment successful.
- Do not reset hosted databases, deploy production, run live provider transactions, use real patient data, or expose secrets.
- Do not mark code complete without actual tests or run every phase sequentially after Z00. Only agreed dependencies matter; shared code has one editing owner.

## 5. Hard exit criteria Z00 (all required)

- F02/F03/F04/F05/F06, DB04, A04, EQA, S01/S03, Q02/Q03 completed with exact evidence. Verify task prerequisites (not just file presence); license/source decisions and required initial assessment approval recorded. D01 is design prep, not a backend gate.
- On a clean isolated environment migrations apply, the same auth and membership context can access two businesses only as authorized; negative cross-tenant, branch, inactive staff, spoofed IDs and role elevation tests pass.
- Catalogue and purchase → stock → fractional sale → invoice/tender → partial return/refund/reversal → stock/cash/ledger/report reconcile under approved business rules. Concurrent/replayed posting/refund and failed mid-transaction rolls back or safely deduplicates; audit immutable.
- Scheduling rejects resource overlap; notification/outbox/adapters and private files enforce tenant scope, retry/dedupe/error conditions; no live provider setup.
- Trial/expiry and server entitlement check verified; no paid service activation from unverified frontend signal. Stable E01–E18 contract registry and typed clients available for later teams.
- Actual typecheck/lint/test/build plus database/RPC integration and security checks are recorded (build is minimal scaffold only); independent QA validates. No critical blockers; no claim of untouched industry UI completeness.
- Update task board, progress, reuse evidence, contract docs, commit and push verified Phase 0 on main. Mark Z00 DONE only after all criteria. No routine additional phase approval is needed after gate; release/risk approvals still apply.

## 6. What happens immediately after Z00

Orchestrator reads [all phase playbooks](README.md) and schedules any READY tasks from P02/P06–P14/P15/P16 preparation. Grocery, Mobile, Restaurant, Clinic and Salon adapter teams can start in parallel using contract ownership, with UI components/registry coordinated; final integrated acceptance waits for real P06 shell and corresponding shared services. P01/P03/P04/P05 backend work is already delivered; only missing approved tasks/compatible fixes remain. Default staffing at most two implementers at once, QA independent. Parallel phases do not mean unlimited agents or simultaneous edits of one shared file. The owner may deliberately approve a staffing change after architecture/ownership review. No per-phase approval for ordinary tasks.

See [master plan](../implementation-plan.md), [task board](../tasks.md) and [QA plan](../implementation/ACCEPTANCE.md). This is the starting document for OpenCode Phase 0.

## 2026-12-28 scope reconstruction
[Operational completeness](../OPERATIONAL-COMPLETENESS.md) and canonical [task board](../tasks.md) supersede narrower historical descriptions for new scope. Keep historical tasks/evidence; Q07 audits gaps before implementation. Z00 remains the single shared gate; do not restart it. One owner per task/file/migration; use dependency and contract locks before parallel dispatch. Do not duplicate shared engines, claim actual hardware or provider evidence from mocks, or activate regulated/production scope without approval. Exact dependencies/status/acceptance in tasks.md only.
