# ShopOS — Production Hardening Master Tracker

**Source:** `docs/production-hardening/MASTER-PLAN.md`  
**64 candidate tasks across 6 phases — all UNAUDITED until checked against latest main**  
**Execution rule:** All six phases run concurrently, alongside existing ShopOS development. No sequential phase gates.

## Phase task inventory and status

| Phase | Branch | Tasks | VERIFIED | PARTIAL | TODO | BLOCKED | NOT_APPLICABLE |
|-------|--------|-------|----------|---------|------|---------|----------------|
| PH-PERF | `hardening/performance` | PERF-01…PERF-10 (10) | 10 | 0 | 0 | 0 | 0 |
| PH-SEC | `hardening/security` | SEC-01…SEC-12 (12) | 9 | 1 | 1 | 0 | 1 |
| PH-REL | `hardening/reliability` | REL-01…REL-12 (12) | 3 | 1 | 8 | 0 | 0 |
| PH-UX | `hardening/ui-ux` | UX-01…UX-10 (10) | 6 | 4 | 0 | 0 | 0 |
| PH-SCALE | `hardening/scalability` | SCALE-01…SCALE-10 (10) | 1 | 2 | 7 | 0 | 0 |
| PH-BIZ | `hardening/business-integrity` | BIZ-01…BIZ-10 (10) | 0 | 10 | 0 | 0 | 0 |
| **Total** | | **64** | **29** | **18** | **16** | **0** | **1** |

## Per-phase plans and trackers

| Phase | PLAN.md | TRACKER.md | Branch |
|-------|---------|------------|--------|
| PH-PERF Performance | `docs/production-hardening/performance/PLAN.md` | `docs/production-hardening/performance/TRACKER.md` | `hardening/performance` |
| PH-SEC Security | `docs/production-hardening/security/PLAN.md` | `docs/production-hardening/security/TRACKER.md` | `hardening/security` |
| PH-REL Reliability | `docs/production-hardening/reliability/PLAN.md` | `docs/production-hardening/reliability/TRACKER.md` | `hardening/reliability` |
| PH-UX UI/UX | `docs/production-hardening/ui-ux/PLAN.md` | `docs/production-hardening/ui-ux/TRACKER.md` | `hardening/ui-ux` |
| PH-SCALE Scalability | `docs/production-hardening/scalability/PLAN.md` | `docs/production-hardening/scalability/TRACKER.md` | `hardening/scalability` |
| PH-BIZ Business Integrity | `docs/production-hardening/business-integrity/PLAN.md` | `docs/production-hardening/business-integrity/TRACKER.md` | `hardening/business-integrity` |

## Cross-cutting documents

| Document | Path | Purpose |
|----------|------|---------|
| Master plan (source) | `docs/production-hardening/MASTER-PLAN.md` | 64 requirements, acceptance targets, safeguards |
| Master tracker (this file) | `docs/production-hardening/MASTER-TRACKER.md` | Phase rollup, status totals, execution evidence |
| Dependency matrix | `docs/production-hardening/DEPENDENCY-MATRIX.md` | Cross-phase and cross-task dependencies |
| Agent coordination | `docs/production-hardening/AGENT-COORDINATION.md` | Role assignments, handoffs, communication |
| Production acceptance | `docs/production-hardening/PRODUCTION-ACCEPTANCE.md` | Release gates, evidence, verification |

## Execution state

- **Current baseline:** `main` at commit `6325c69` (pulled 2026-12-25; all hardening work committed and pushed to remote main)
- **Existing ShopOS development:** Continues in parallel — remaining TODO items from `docs/tasks.md`: S04, Q05, Q06, DEP02, DEP03, DEP04
- **Hardening branches:** All six phase branches created from `main` (no sequential gates). Completed work is committed on `main`; branches track main.
- **Concurrency:** Max two concurrent implementers per phase (per AGENTS.md), plus independent QA
- **Commit/push rule:** After every QA-approved task → update docs → commit → push → verify main → assign next task

## Per-phase acceptance targets (from MASTER-PLAN §Acceptance and safeguards)

- Standard API P95 under 300ms under a documented workload
- LCP <= 2.5s, CLS <= 0.1, INP <= 200ms
- Zero critical vulnerabilities, cross-tenant leakage, or duplicate payments
- 99.9% availability objective
- All critical workflow tests pass
- Verify typecheck, lint, unit/integration/E2E tests, build, dependency audit, financial integrity, load tests, restore, rollback, accessibility
- Redis is never the financial source of truth
- Never optimistically confirm payment or stock
- Do not replace managed authentication hashing or duplicate managed compression/load balancing
- No million-user claim without measured capacity
- Record baseline, workload, evidence and limitations per task

## Commit evidence log

| Task ID | Phase | Commit SHA | PR | Tests | QA result | Date |
|---------|-------|------------|----|-------|-----------|------|
| — | — | — | — | — | — | — |
