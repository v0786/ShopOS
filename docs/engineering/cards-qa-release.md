# Qa Release task cards

Pinned to 8c5d0e1. Read [current baseline](BASELINE.md) and [task index](TASK-CARDS.md). Existing task board is authoritative; verify dependencies and current status before editing.

## Q05 — Security and integrations regression
- Status at snapshot: TODO; prerequisites: **SA04,S06,I05,Q02,Q03,Z00,U01.01,D04.01,C06.01,S04.01,E05B.01,R01.01,PH04.01,L03.01,I01.01,I03.01,I04.01**.
- Read first: [`src/data/database.test.ts`](../../src/data/database.test.ts), [`src/data/qr-customer-ordering.test.ts`](../../src/data/qr-customer-ordering.test.ts), [`src/data/pharmacy-dispense-authority.test.ts`](../../src/data/pharmacy-dispense-authority.test.ts), [`src/modules/payments/cashfree-sandbox.test.ts`](../../src/modules/payments/cashfree-sandbox.test.ts).
- Apply in small slices: Run all security and integration negatives after corrective tasks; include new anon tenant access failure, role/branch, forged payment, replay and expired lots.
- Canonical acceptance: Platform role, entitlement, sandbox verify, offline conflicts, sensitive-data tests and dependency/secret review
- Existing QA anchors: [`src/data/database.test.ts`](../../src/data/database.test.ts), [`src/data/qr-customer-ordering.test.ts`](../../src/data/qr-customer-ordering.test.ts), [`src/modules/phase0.integration.test.ts`](../../src/modules/phase0.integration.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## Q06 — Performance and release QA
- Status at snapshot: TODO; prerequisites: **Q04,Q05,Z00**.
- Read first: [`docs/production-hardening/performance/INDEX-AUDIT.md`](../../docs/production-hardening/performance/INDEX-AUDIT.md), [`vite.config.ts`](../../vite.config.ts), [`supabase/migrations/20261231000001_performance_indexes.sql`](../../supabase/migrations/20261231000001_performance_indexes.sql).
- Apply in small slices: Measure route load/queries and index plans using synthetic fixtures; test full CI, responsive/recovery; distinguish local vs hosted evidence and warnings.
- Canonical acceptance: Define approved benchmark targets/test environment; run measured POS/auth/report load and browser performance, backup recovery rehearsal with synthetic data
- Existing QA anchors: [`src/app/LazyRoute.test.tsx`](../../src/app/LazyRoute.test.tsx), [`src/app/accessibility.test.tsx`](../../src/app/accessibility.test.tsx), [`src/data/database.test.ts`](../../src/data/database.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## Q07 — [ORCH+QA] Audit and reconcile all existing implementation and hardening tasks
- Status at snapshot: REVIEW; prerequisites: **Z00,F02,Q07.02**.
- Read first: [`docs/implementation/Q07-SOURCE-AUDIT.md`](../../docs/implementation/Q07-SOURCE-AUDIT.md), [`docs/implementation/Q07-SOURCE-INVENTORY.md`](../../docs/implementation/Q07-SOURCE-INVENTORY.md), [`docs/OPERATIONAL-COMPLETENESS.md`](../../docs/OPERATIONAL-COMPLETENESS.md).
- Apply in small slices: AUDIT ONLY. Reconcile current baseline and Q07.02; map evidence for all 15 checks per component, mark gaps to existing parents, no implementation in audit.
- Canonical acceptance: [Q07 report and index](implementation/Q07-SOURCE-AUDIT.md): materialized/hash-verified source, 630 named symbols, 498 import edges, domain traces, local test/build and synthetic auth probes; Q07.02 residual per-component/hardening crosswalk and evidence, audit only.
- Existing QA anchors: [`src/modules/phase0.integration.test.ts`](../../src/modules/phase0.integration.test.ts), [`src/app/App.routes.test.tsx`](../../src/app/App.routes.test.tsx). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## Q08 — [QA+SEC] Six-industry and internal portal regression gate
- Status at snapshot: TODO; prerequisites: **G06,M06,R07,C09,L06,PH09,S12,SA15,I09,Q07**.
- Read first: [`docs/implementation/ACCEPTANCE.md`](../../docs/implementation/ACCEPTANCE.md), [`docs/OPERATIONAL-COMPLETENESS.md`](../../docs/OPERATIONAL-COMPLETENESS.md), [`src/modules/phase0.integration.test.ts`](../../src/modules/phase0.integration.test.ts).
- Apply in small slices: QA all six industry end-to-end gates + staff portal, subscription and devices; verify exact tasks and cross-tenant isolation. External gaps cannot be synthetic PASS.
- Canonical acceptance: Real UI→authorized API→database proof, entitlements/consent/role/tenant negative tests, high-risk clinical/financial checks, device matrix, source evidence; integrate existing hardening tracker without duplicating tasks
- Existing QA anchors: [`src/modules/phase0.integration.test.ts`](../../src/modules/phase0.integration.test.ts), [`src/app/workspace.integration.test.tsx`](../../src/app/workspace.integration.test.tsx). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## Q09 — [QA+ORCH] Hardening reconciliation and expanded release acceptance
- Status at snapshot: TODO; prerequisites: **Q08,Q05,Q06**.
- Read first: [`docs/production-hardening/MASTER-TRACKER.md`](../../docs/production-hardening/MASTER-TRACKER.md), [`docs/production-hardening/PRODUCTION-ACCEPTANCE.md`](../../docs/production-hardening/PRODUCTION-ACCEPTANCE.md), [`docs/implementation/Q07-SOURCE-AUDIT.md`](../../docs/implementation/Q07-SOURCE-AUDIT.md).
- Apply in small slices: Reconcile hardening items, measured results/limitations, release blocking risks and evidence; no unresolved critical defects.
- Canonical acceptance: Revalidate existing 64 hardening items against latest main, map duplicates to existing IDs, evidence or approved explicit deferral for noncritical; no unresolved critical gaps; full regression/build/security/performance and release evidence
- Existing QA anchors: [`src/data/database.test.ts`](../../src/data/database.test.ts), [`src/modules/phase0.integration.test.ts`](../../src/modules/phase0.integration.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## Q07.02 — [ORCH+QA / AI_CAN_COMPLETE] Finish residual Q07 component evidence after baseline repair
- Status at snapshot: TODO; prerequisites: **Z00,F02,U01.01,D04.01,C06.01**.
- Read first: [`docs/implementation/Q07-SOURCE-AUDIT.md`](../../docs/implementation/Q07-SOURCE-AUDIT.md), [`docs/production-hardening/MASTER-TRACKER.md`](../../docs/production-hardening/MASTER-TRACKER.md), [`docs/OPERATIONAL-COMPLETENESS.md`](../../docs/OPERATIONAL-COMPLETENESS.md).
- Apply in small slices: AUDIT ONLY. Re-run all checks and walk actual component/service/SQL seams; map every hardening item and capability, include unverified external evidence; retain blockers.
- Canonical acceptance: Audit only: review all remaining component 15-check statuses including MISSING/UNVERIFIED/BLOCKED, hardening 64 crosswalk, source index and exact routes/APIs/tables/tests; fresh actual app suite/compile evidence; no code edits in audit, no production claim
- Existing QA anchors: [`src/data/database.test.ts`](../../src/data/database.test.ts), [`src/app/App.routes.test.tsx`](../../src/app/App.routes.test.tsx). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## DEP02 — Staging release candidate
- Status at snapshot: TODO; prerequisites: **DEP01,Q06,Q09,Z00**.
- Read first: [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml), [`vercel.json`](../../vercel.json), [`docs/implementation/DEP01-staging-checklist.md`](../../docs/implementation/DEP01-staging-checklist.md), [`docs/production-hardening/PRODUCTION-ACCEPTANCE.md`](../../docs/production-hardening/PRODUCTION-ACCEPTANCE.md).
- Apply in small slices: Prepare staging candidate only after dependency gates; verified staging migrations, smoke/restore/rollback, explicit authorized scope; no production.
- Canonical acceptance: All migrations applied to staging; end-to-end smoke, backup restore rehearsal, rollback plan, monitoring and error redaction
- Existing QA anchors: [`src/app/App.routes.test.tsx`](../../src/app/App.routes.test.tsx), [`src/data/database.test.ts`](../../src/data/database.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## DEP03 — Owner release approval
- Status at snapshot: TODO; prerequisites: **DEP02,Z00**.
- Read first: [`docs/production-hardening/PRODUCTION-ACCEPTANCE.md`](../../docs/production-hardening/PRODUCTION-ACCEPTANCE.md), [`docs/agent-system/DECISIONS.md`](../../docs/agent-system/DECISIONS.md), [`docs/implementation/DEP01-staging-checklist.md`](../../docs/implementation/DEP01-staging-checklist.md).
- Apply in small slices: STOP: owner explicit approval with verified evidence and qualified/live provider decisions. No deploy or bypass.
- Canonical acceptance: Evidence, open limitations, scope, payment/clinic/regulatory/provider decisions and release/rollback readiness reviewed; explicit consent
- Existing QA anchors: [`src/data/database.test.ts`](../../src/data/database.test.ts), [`src/modules/phase0.integration.test.ts`](../../src/modules/phase0.integration.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## DEP04 — Production release and post-release validation
- Status at snapshot: TODO; prerequisites: **DEP03,Z00**.
- Read first: [`docs/production-hardening/PRODUCTION-ACCEPTANCE.md`](../../docs/production-hardening/PRODUCTION-ACCEPTANCE.md), [`vercel.json`](../../vercel.json), [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml).
- Apply in small slices: Only after actual DEP03 approval: approved deployment, rollback plan, post-release smoke and monitoring. Not authorized by this documentation.
- Canonical acceptance: Approved deploy/migrations and verified smoke; monitoring, rollback if required, owner handoff; never force/reset
- Existing QA anchors: [`src/app/App.routes.test.tsx`](../../src/app/App.routes.test.tsx), [`src/data/database.test.ts`](../../src/data/database.test.ts). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.
