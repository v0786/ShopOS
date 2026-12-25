# ShopOS — PH-BIZ Business Integrity Tracker

**Branch:** `hardening/business-integrity`  
**Plan:** `docs/production-hardening/business-integrity/PLAN.md`

## Task status summary

| Task | Requirement | Status | Owner | Files | Tests | Git | Blocker | Next |
|------|-------------|--------|-------|-------|-------|-----|---------|------|
| BIZ-01 | Atomic inventory transactions | VERIFIED | Backend | `src/modules/stock/`, E05A/E05B | PGlite stock tests (65 pass) | — | — | Atomic stock→movements→audit via trusted RPCs, verified in PGlite |
| BIZ-02 | Duplicate invoice prevention | PARTIAL | — | `document_sequences`, E07A | — | — | Duplicate detection | Invoice uniqueness tests |
| BIZ-03 | Concurrent billing protection | PARTIAL | — | Advisory locks, idempotency keys | — | — | Full billing path coverage | Concurrency tests |
| BIZ-04 | Payment reconciliation | PARTIAL | — | `reconcile_sale_payment`, `get_finance_reconciliation` | PGlite finance tests | — | Automated scheduler | Reconciliation audit |
| BIZ-05 | GST accuracy | PARTIAL | — | `src/modules/tax/calculation.ts` | 9 tax tests | — | Live GST verification | GST accuracy audit |
| BIZ-06 | Subscription enforcement | PARTIAL | — | `src/modules/entitlements/` | S03 tests | — | S04 sandbox checkout | Entitlement audit |
| BIZ-07 | Financial ledger integrity | PARTIAL | — | `src/modules/finance/` | PGlite finance tests | — | Double-entry ledger | Ledger audit |
| BIZ-08 | Stock reconciliation | PARTIAL | — | `src/modules/reports/`, E14 | PGlite report tests | — | Full reconciliation report | Reconciliation report |
| BIZ-09 | Tenant leakage tests | PARTIAL | — | Q02 security tests | Q02 RLS tests | — | All industry modules | Tenant leakage audit |
| BIZ-10 | Industry acceptance tests | PARTIAL | — | G04/M04/R05/C05/L04/PH06 | Industry E2E tests | — | All marked DONE | Re-verify against hardened code |

## Per-task execution record

- Task ID:
- Actual owner / collaborator / QA reviewer:
- Dependencies verified:
- Exact files/tables/paths reserved:
- Acceptance checklist and exact test commands:
- Baseline measurement:
- Post-implementation measurement:
- Commit SHA / test pass/fail counts:
- Status, risks, blocker, next action:
