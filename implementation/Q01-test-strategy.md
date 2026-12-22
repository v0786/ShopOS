# Q01 — Test Strategy and Fixtures (P15 QA, Phase 0 shared backend)

**Status:** Defined.  
**Owner:** QA / Security (independent).  
**Location:** `implementation/Q01-test-strategy.md`  
**Depends on:** None (starts at P00 kickoff).  
**Feeds:** F04 (local Supabase/PGlite harness), DB04 (fixtures), Q02 (RLS security), Q03 (financial correctness).

## 1. Purpose

Define the test strategy, synthetic fixtures, exact test commands, two-tenant matrix, and risk prioritization for Phase 0 shared backend verification. No real PII, no production data, no hosted database targeting.

## 2. Test layers

| Layer | Tool | Scope | Command |
|---|---|---|---|
| Unit | Vitest | Pure domain functions, validation, mappings, state transitions | `npm run test` |
| Database integration | PGlite (compatible SQL) | Migration apply, RLS policies, RPCs, constraints, concurrency | `npm run test` (PGlite suites) |
| Contract | TypeScript types + schema adapters | Request/response shape, error/idempotency semantics | `npm run typecheck` |
| Security | Independent negative tests | Cross-tenant/branch, ID spoof, role escalation, service-key absence | `npm run test` (security suite) |

## 3. Exact test commands

| Check | Command | Expected |
|---|---|---|
| Typecheck | `npm run typecheck` | exit 0, no TS errors in `src/` or `vite.config.ts` |
| Lint | `npm run lint` | exit 0, source files clean (node_modules ignored) |
| Unit tests | `npm run test` | all test files pass, exit 0 |
| Build | `npm run build` | exit 0, `dist/` produced |
| Full pipeline | `npm run build` (includes test + typecheck) | exit 0 |

## 4. Synthetic two-tenant matrix

Fixtures use two unrelated organizations with multiple branches each:

| Fixture | Organization A | Organization B |
|---|---|---|
| Organization | `org-a` (Apex Mobiles) | `org-b` (Star Cellular) |
| Slug | `apex-mobiles` | `star-cellular` |
| Store 1 | `APEX-DT` (Downtown) | `STAR-CTR` (Central) |
| Store 2 | `APEX-WST` (West) | `STAR-EXP` (Express) |
| Owner | `apex_owner` | `star_owner` |
| Admin | `apex_admin` | `star_admin` |
| Staff (store 1 only) | `apex_staff_dt` | `star_staff_ctr` |
| Staff (store 2 only) | `apex_staff_wst` | `star_staff_exp` |
| Deactivated | `apex_deactivated` | `star_deactivated` |
| Platform admin | `platform_admin` (cross-org) | n/a |

No real PII: names are synthetic, phone/email/GSTIN are placeholder format.

## 5. Security / negative test scenarios

Each tenant-owned table is tested for:
- Cross-tenant read/write denial (org A user cannot read/write org B rows)
- Cross-tenant store insertion denial
- Cross-tenant update denial
- Unassigned store read denial for staff (staff only sees assigned stores)
- Complete read/write denial for deactivated memberships
- Composite FK violation on cross-organization assignments
- Platform administrator separation (client write denial to `platform_admins`)
- Cross-tenant product/customer/supplier/inventory/sales access denial
- Branch inventory visibility limited to assigned stores
- Business-settings updates limited to owners/admins
- Append-only stock movements (trusted roles cannot bypass)
- Anonymous RPC denial
- Required module/dependency validation
- Stale revision rejection

## 6. Financial/inventory correctness scenarios

| Scenario | Expected |
|---|---|
| Decimal precision: fractional quantity (1.25 kg) × unit price | Exact `numeric` result, no float drift |
| Concurrent posting on same stock | Atomic, one succeeds, other waits/fails safely |
| Replayed idempotency key | No duplicate sale/payment/stock movement |
| Failed mid-transaction | Full rollback; no partial sale + stock + ledger |
| Partial refund | Links original invoice lines, previous returns, tender allocation |
| No double refund | Refund amount ≤ remaining refundable amount |
| Stock movement audit | Every quantity change has actor, time, reason, source/destination |

## 7. Risk prioritization

| Risk | Priority | Mitigation |
|---|---|---|
| Tenant leakage (cross-org data access) | Critical | RLS default-deny + composite FK + negative test matrix |
| Financial inconsistency (non-atomic posting) | Critical | Trusted RPC + transactional locks + rollback tests |
| Duplicate payment/stock movement | High | Idempotency keys + unique constraints + replay tests |
| Role escalation (staff → admin actions) | High | `has_org_role` + `has_store_access` + negative tests |
| Secret exposure (service-role in browser) | High | Env parsing returns only public keys; build-time secret scan |
| Float money rounding errors | High | `numeric` type + CHECK constraints + decimal tests |

## 8. Fixture integrity rules

- All fixtures synthetic; no real customer names, phones, GSTINs
- Two unrelated tenants with no shared IDs
- Deactivated membership included in every access matrix
- Platform admin separate from org membership
- Fixtures load into ephemeral PGlite DB only; never production

## 9. Traceability

Each test case traces to a task ID (A01–A04, DB02–DB04, E04–E18, EQA, S01/S03, Q02/Q03). QA records exact commands, environment/commit, pass/fail/skipped counts, and known limitations for every slice.

## 10. Definition of done for Q01

- Test strategy document complete (this file)
- Exact test commands defined and verified via F03 scripts
- Synthetic two-tenant fixture specification recorded
- Risk prioritization reviewed with Architect/Security
- No tests claimed as run that were not executed
