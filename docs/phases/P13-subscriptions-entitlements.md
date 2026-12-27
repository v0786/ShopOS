# P13 — Subscription and entitlements (E15)

**Status:** planned; no implementation claimed by this document.  
**Planned owner roles:** BE / FE / Security; orchestrator assigns actual available agents, independent QA verifies.  
**Start condition:** S01 and S03 run in P00; after Z00 S02 owner decision before S04; S05/06 integrate actual sandbox flow.

## 1. Purpose and boundary

Deliver E15 centrally. Historical S01–S06 implemented the legacy offer; new S07–S12 implement D-017 without invalidating history.

**One shared backend architecture:** all phases reuse the E01–E18 services, PostgreSQL/RLS, auth/tenant and typed contracts, design tokens and registry. No duplicate shared logic. Industry-specific records remain bounded to their domain and reference shared IDs. [P00](P00-shared-backend.md) is the shared-backend gate Z00; do not rebuild its completed work. Phase 0 task IDs in this phase: S01, S03. Remaining/post-foundation task IDs: S02, S04, S05, S06.

## 2. What to do and how to build

1. Implement new versioned Essential ₹1,499, Advance ₹2,599, Enterprise ₹4,999 annually plus GST; mandatory merchant plan/terms consent and payment; preserve legacy commitments; trial transition pending.
2. Confirm owner-approved payment route and settlement/activation controls, configured GST, renewal/grace/refund decisions; Cashfree approved by D-013, staging verification required.
3. Implement selected test/sandbox provider server-calculated order and verification, signature validation, idempotency, mismatch/pending/capture and manual confirmation only with verified evidence.
4. Implement annual subscription invoicing, expiry/grace/renewal/refunds, preserve business data/required exports, owner logo prompt after activation; publish only D-017 approved tiers after entitlement/policy and acceptance gates.

## 3. Task breakdown and acceptance

Task board [../tasks.md](../tasks.md) is authoritative for actual status and dependencies. This playbook explains its task scope and acceptance; do not track a second status board.

| Task | Dependencies | What to implement | Required evidence |
|---|---|---|---|
| S01 | A02,DB03 | Trial and plan contract | 3 calendar month trial per new business; Startup ₹499/mo equivalent, ₹5,988 annual pre-tax; versioned limits and entitlement semantics |
| S02 | S01,E08A,Z00 | Provider and activation decision | Review historical Razorpay adapter vs unresolved Cashfree/direct UPI; owner approves provider, settlement, confirmation, renewal, tax and refund policy before real-money integration |
| S03 | S01,A04 | Server entitlement enforcement | Trusted plan state, application eligibility and roles; grace/export access, expiry and renewal boundaries; no data deletion |
| S04 | S02,E08A,E16,Z00 | Sandbox subscription checkout and verification | Server-calculated amount, verified provider event, signature/replay checks, idempotent capture; manual approval only with verified evidence |
| S05 | S03,S04,E07B,Z00 | Subscription billing lifecycle and admin activation | Invoice, annual renewal, failure/grace, reconciliation, subscription refund adjustments; authorized logo prompt after activation |
| S06 | S05,U05,Z00 | Subscription acceptance | Trial clock, paid/failed/duplicate/wrong amount/expired, secure exports and admin activation; defer extra customer-facing tiers until documented threshold |

## 4. Shared contracts and integration

E15 entitlement/plan/trial lifecycle, E08 payment state and E07 invoice; provider adapter via trusted RPC/Edge boundary.

Before editing shared schema, engine or components, notify consumers, agree typed payload/error/auth/transaction semantics in [CONTRACTS.md](../agent-system/CONTRACTS.md) and reserve exact files with one editing owner. Backend authority stays trusted; use typed fixtures only while developing UI, never for integrated acceptance. Follow additive migrations and no cross-tenant data. Record actual uncertainty as blocker, not guessed behavior.

## 5. Reuse strategy

Review historical billing/verification logic and exact licenses; no unrelated SaaS billing stacks.

Follow [catalogue](../OPEN_SOURCE_REUSE_CATALOG.md) and [reuse execution plan](../implementation/REUSE-EXECUTION.md). Pin actual inspected source/version, verify file-level license/transitive dependencies and security, document permitted exact extraction or original-code decision; no blind clone/merge or license evasion. No upstream UI/auth/DB replacement.

## 6. What not to do

- No monthly checkout, guessed tier prices, payment by client assertion, real-money test or production keys without approval.
- No deleting customer records on expiry or conflating plan and role authorization.
- Do not claim a live provider based on historical code or sandbox proof.
- Do not implement unrelated PRD extensions or fake test/agent status; no real credentials, production data, destructive action or deployment without owner authorization.
- Do not block an unrelated workstream because this phase is incomplete. Maintain backward compatibility and communicate shared changes.

## 7. QA and definition of done

Legacy trial boundary, new plan and consent boundary; successful sandbox, failed/pending, duplicate event, mismatched amount/tenant, unauthorized activation, expiry/export and renewal.

Run applicable targeted and actual full checks (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build` when tooling supplies them; integration/E2E per QA plan). Backend-only Phase 0 slices may be tested via real RPC/API and synthetic fixtures, not require industry UI. For final industry/fe flows, prove real UI → trusted service → database behavior. Independent QA records exact commands, environment, outcome and reproduction, fixes retested; critical security/data/financial defects block closure. All phase tasks exit on evidence; explicit deferral needs owner approved scope adjustment.

## 8. Parallel execution and handoff

Work from the single task board. After Z00, start eligible bounded tasks alongside independent phases; at most two implementers and one owner per shared file/migration by default, QA continuous. Parent tasks can split into short child tasks. Share protocol and contract changes; after QA update task/progress/reuse evidence, commit/push main, report blockers and next eligible tasks. No routine phase approval; owner approval remains for source/risk/scope/provider/production decisions where applicable.

Links: [Phase index](README.md), [master plan](../implementation-plan.md), [task board](../tasks.md), [acceptance plan](../implementation/ACCEPTANCE.md), [progress](../implementation/PROGRESS.md).

## 2026-12-28 scope reconstruction
[Operational completeness](../OPERATIONAL-COMPLETENESS.md) and canonical [task board](../tasks.md) supersede narrower historical descriptions for new scope. Keep historical tasks/evidence; Q07 audits gaps before implementation. S07 (BE): New annual plan versions and industry entitlement registry; S08 (BE): Versioned merchant disclosures and mandatory acceptance; S09 (BE): Annual verified payment, activation and renewal transition; S10 (BE): Consultant-led quotation and upgrade transaction; S11 (BE): Subscription inquiry and plan read-model contract; S12 (QA): Subscription and consent end-to-end acceptance. One owner per task/file/migration; use dependency and contract locks before parallel dispatch. Do not duplicate shared engines, claim actual hardware or provider evidence from mocks, or activate regulated/production scope without approval. Exact dependencies/status/acceptance in tasks.md only.
