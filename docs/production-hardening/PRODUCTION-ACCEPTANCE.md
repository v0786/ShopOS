# ShopOS — Production Acceptance

**Source:** `docs/production-hardening/MASTER-PLAN.md` §Acceptance and safeguards  
**Purpose:** Define release gates, evidence requirements, and verification steps before production hardening is considered complete.

## Acceptance targets (all must be met)

| Target | Criterion | Evidence required |
|--------|-----------|-------------------|
| API latency | Standard API P95 under 300ms under a documented workload | Load test results, environment, commit |
| Core Web Vitals | LCP <= 2.5s, CLS <= 0.1, INP <= 200ms | Measured results, device, commit |
| Security | Zero critical vulnerabilities, no cross-tenant leakage, no duplicate payments | Dependency audit, pen test, financial integrity test |
| Availability | 99.9% availability objective | Uptime monitoring, rollback/restore evidence |
| Tests | All critical workflow tests pass | typecheck, lint, unit/integration/E2E, build exit 0 |
| Dependency audit | Clean (no critical vulnerabilities) | `npm audit` output, secret scan |
| Financial integrity | No duplicate payments, no cross-tenant leakage | Reconciliation reports, tenant leakage tests |
| Load tests | Measured load and stress test results | Baseline, workload, limitations |
| Backup restore | Verified restore rehearsal with synthetic data | Restore test evidence |
| Rollback | Verified rollback procedure | Rollback test evidence |
| Accessibility | Verified across views | a11y test results |

## Safeguards (must never be violated)

1. Redis is never the financial source of truth
2. Never optimistically confirm payment or stock
3. Do not replace managed authentication hashing (Supabase Auth)
4. Do not duplicate managed compression/load balancing
5. No million-user claim without measured capacity
6. Record baseline, workload, evidence and limitations per task
7. Additive migrations only — no destructive resets
8. No production changes without owner approval

## Release gate checklist

- [ ] All 64 production-hardening tasks audited (VERIFIED/PARTIAL/TODO/BLOCKED/NOT_APPLICABLE)
- [ ] All VERIFIED tasks have QA-approved evidence + commit on main
- [ ] All TODO tasks either completed or have documented blocker with owner
- [ ] `npm run typecheck` exit 0
- [ ] `npm run lint` exit 0
- [ ] `npm test` all critical tests pass
- [ ] `npm run build` exit 0
- [ ] Dependency audit clean
- [ ] Financial integrity verified (no duplicate payments, no tenant leakage)
- [ ] Load test results documented with baseline and limitations
- [ ] Backup restore rehearsal completed with synthetic data
- [ ] Rollback procedure verified
- [ ] Accessibility verified
- [ ] Owner approval for production release (DEP03 equivalent)

## Per-phase sign-off

| Phase | Tasks complete | QA sign-off | Commit verified | Remote main verified | Date |
|-------|---------------|-------------|-----------------|---------------------|------|
| PH-PERF | — | — | — | — | — |
| PH-SEC | — | — | — | — | — |
| PH-REL | — | — | — | — | — |
| PH-UX | — | — | — | — | — |
| PH-SCALE | — | — | — | — | — |
| PH-BIZ | — | — | — | — | — |

## Existing ShopOS development sign-off (parallel on main)

| Task | QA sign-off | Commit | Remote main verified | Date |
|------|-------------|--------|---------------------|------|
| S04 | — | — | — | — |
| Q05 | — | — | — | — |
| Q06 | — | — | — | — |
| DEP02 | — | — | — | — |
| DEP03 | — | — | — | — |
| DEP04 | — | — | — | — |
