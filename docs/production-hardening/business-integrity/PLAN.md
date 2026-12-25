# ShopOS — PH-BIZ Business Integrity Plan

**Branch:** `hardening/business-integrity`  
**Source:** `docs/production-hardening/MASTER-PLAN.md` §PH-BIZ  
**Status:** Planning — all 10 tasks UNAUDITED until checked against latest main  
**Owner:** Orchestrator (assigns backend implementer + independent QA)

## Phase objective

Zero duplicate payments, no cross-tenant leakage, financial ledger integrity, GST accuracy, stock reconciliation, atomic inventory transactions, subscription enforcement, tenant leakage tests, industry acceptance tests.

## Requirements audit (against latest main)

| Task | Requirement | Audit status | Evidence |
|------|-------------|--------------|----------|
| BIZ-01 | Atomic inventory transactions | PARTIAL | E05A/E05B stock ledger uses trusted RPCs with atomic stock → movements → audit. Verified in PGlite tests. Not verified across all inventory operations. |
| BIZ-02 | Duplicate invoice prevention | PARTIAL | `document_sequences` with branch series per FY (E07A), `next_invoice_number()` stateful increment. No explicit duplicate-invoice detection test. |
| BIZ-03 | Concurrent billing protection | PARTIAL | Advisory locks (`with_advisory_lock`) used in E05/E12. Idempotency keys in E06–E08. Not comprehensive across all billing paths. |
| BIZ-04 | Payment reconciliation | PARTIAL | `reconcile_sale_payment` RPC (E08A), `get_finance_reconciliation` (E14). Verified in PGlite. No automated reconciliation scheduler. |
| BIZ-05 | GST accuracy | PARTIAL | E07A tax engine: BigInt paise math, half-up rounding, CGST/SGST vs IGST, inclusive/exclusive modes. 9 tests pass. Not verified against live GST rules. |
| BIZ-06 | Subscription enforcement | PARTIAL | E15 entitlement enforcement (`get_organization_access_state`, `has_workspace_entitlement`). Trial clock, paid_through enforcement. No real-money checkout (S04 TODO). |
| BIZ-07 | Financial ledger integrity | PARTIAL | E11 finance service, voidable expenses, cash sessions, exact variance reconciliation. Verified in PGlite. No double-entry ledger. |
| BIZ-08 | Stock reconciliation | PARTIAL | E14 `get_finance_reconciliation` includes stock_valuation. E05B reorder alerts, expiring batches. No full stock reconciliation report. |
| BIZ-09 | Tenant leakage tests | PARTIAL | Q02 RLS/security tests cover cross-tenant denial. Not extended to all industry modules and file storage. |
| BIZ-10 | Industry acceptance tests | PARTIAL | G04 (grocery), M04 (mobile), R05 (restaurant), C05 (clinic), L04 (salon), PH06 (pharmacy, synthetic). All marked DONE in tasks.md. |

## Acceptance targets (from MASTER-PLAN §Acceptance and safeguards)

- Zero duplicate payments
- No cross-tenant leakage
- Financial ledger integrity
- All critical workflow tests pass

## Execution approach

- Tasks run on branch `hardening/business-integrity`
- Backend owns: BIZ-01, BIZ-02, BIZ-03, BIZ-04, BIZ-05, BIZ-06, BIZ-07, BIZ-08, BIZ-09, BIZ-10
- Independent QA validates financial integrity and tenant isolation
- Max one backend implementer (financial work is coupled) plus independent QA
- Additive only — no existing financial logic removed or rewritten
- Never optimistically confirm payment or stock (MASTER-PLAN safeguard)
- Redis is never the financial source of truth (MASTER-PLAN safeguard)

## Tracker

See `docs/production-hardening/business-integrity/TRACKER.md` for per-task status.

## Coordination

- Shared with: PH-SEC (tenant isolation), PH-REL (audit logs), PH-SCALE (idempotency)
- Coordination file: `docs/production-hardening/AGENT-COORDINATION.md`
