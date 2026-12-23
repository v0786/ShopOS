# Development progress

**As of 2026-12-23 — Phase 0 (`Z00`) DONE; `D02` + `D03` shared UI primitives & `en`/`hi`/`mr` patterns DONE.**

| Metric | Verified status |
|---|---|
| Repository baseline | Tooling + 18 ordered additive migrations (`20261013000001`–`20261227000006`) + shared engine services (`src/modules/`) + E01–E18 registry (`src/modules/registry.ts`) + D01–D03 design system (`src/shared/`). |
| Phase 0 shared-backend gate Z00 | **DONE** — verified on combined migration chain (`6f3c111`). |
| Delivery parent tasks marked DONE | **41/90** (Phase 0 + `D01`, `D02`, `D03`; plus `Z00` gate; `F01` historical docs excluded). |
| Historical documentary completion | F01 — catalogue intake; excluded from delivery progress. |
| Reuse evidence (F06) | Recorded in `docs/REUSE-ASSESSMENT.md` §10 (`ffa36d9` / `a477675`). No external code or new dependencies added. |
| Tests/build/deployment | `npm run typecheck`, `npm run lint`, `npm run build` (`11/11` test files, `168/168` tests — see current build output). Static secret scan clean. No production deployment or live provider writes. |

**Verified test suites (`npm test`, 157/157 passed):**
- `src/data/database.test.ts` — 96 tests (schema, multi-tenancy RLS, composite FKs, A02–A04, E04–E06A, E16, S01)
- `src/data/files.test.ts` — 10 tests (E17 tenant-scoped private file metadata & archive soft-delete)
- `src/data/crm.test.ts` — 8 tests (E09 branch-scoped CRM, credit limit policy, append-only ledger)
- `src/data/financial.test.ts` — 8 tests (Q03 precision, concurrency lock, idempotency, atomic rollback, proportional return refunds, over-refund/access guards)
- `src/modules/phase0.integration.test.ts` — 6 tests (EQA + Q02 + S03 end-to-end across tenants/branches)
- `src/modules/tax/calculation.test.ts` — 9 tests (E07A BigInt-paise GST, thermal receipts, HMAC-SHA256, sandbox checks)
- `src/shared/tokens.test.ts` — 14 tests (D01 tokens, themes, INR/en-hi-mr formatters)
- `src/shared/ui/ui.test.tsx` — 6 tests (D02 accessible primitives & keyboard interactions)
- `src/shared/patterns/patterns.test.tsx` — 5 tests (D03 en/hi/mr localization, StatePanel, POS shortcuts, validation)
- `src/config/env.test.ts` — 5 tests; `vite.config.test.ts` — 1 test

**Phase 0 verified migrations (clean PGlite install via `src/data/testDb.ts`):**
- `20261013000001_phase1_foundation_and_multitenancy.sql`
- `20261209000001_business_trials.sql`
- `20261210000002_business_records_and_inventory.sql`
- `20261211000001_saas_plan_catalog.sql`
- `20261215000002_three_month_business_trials.sql`
- `20261223000001_shared_transaction_audit_infrastructure.sql`
- `20261224000001_stock_ledger_and_movements_rpcs.sql`
- `20261224000002_inventory_policies_and_reconciliation.sql`
- `20261225000001_invoice_tax_engine.sql`
- `20261226000001_cart_and_sale_contract.sql`
- `20261226000002_crm_customer_ledger_primitives.sql`
- `20261226000003_file_document_engine.sql`
- `20261227000001_secure_audit.sql`
- `20261227000002_entitlements_and_tax_settings.sql`
- `20261227000003_stock_ledger_posting_rpc.sql`
- `20261227000004_inventory_stock_and_purchasing.sql`
- `20261227000005_sales_payments_returns_and_crm.sql`
- `20261227000006_finance_scheduling_outbox_files_integrations_reports.sql`

**Open owner decisions (safe defaults active until resolved):**
- Live payment provider route for subscriptions (P13/S02): Razorpay vs Cashfree vs direct UPI.
- Clinic regulatory/privacy scope (P10/C01) before activating clinical workflows.
- Default production tax/credit/negative-stock flags remain safe (`tax_enabled = false`, `credit_policy_enabled = false`, `allow_negative_stock = false`).
- External notifications (E13) and integrations (E18) remain `sandbox` / `disabled`.

**Next eligible work (post-Z00, parallel by dependency):**
- P02 (`D04` shared dashboard/POS/form accessibility review)
- P06 (`U01` app shell & module registry integration — now unblocked by `D02`)
- P07–P11 adapters (`G01` Grocery, `M01` Mobile, `R01` Restaurant, `C01` Clinic privacy gate, `L01` Salon)
- P12 (`SA01` Super Admin authority), P13 (`S02` provider decision), P14 (`I01`–`I03` print/PWA drafts)
