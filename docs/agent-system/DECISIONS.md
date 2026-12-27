# Agent Coordination and Architecture Decisions

Record material decisions that affect multiple roles, modules, shared contracts, data, security or delivery. Product decisions and risky changes still require the user's approval where repository policy says so.

## Decision status

Use **Proposed**, **Accepted**, **Rejected**, or **Superseded**. Include the evidence and approver. Do not represent a proposal as an implemented architecture change.

## D-001 — Specialist profiles are reusable roles, not mandatory permanent agents

- **Status:** Accepted
- **Decision:** Reuse the nine specialist role profiles in root `AGENTS.md`. The Orchestrator assigns them dynamically. Additional temporary workers are permitted only for bounded, independently owned work.
- **Reason:** Avoid unnecessary agent proliferation and coordination overhead.
- **Impact:** No new permanent agent definitions are created by this protocol.
- **Authority:** Existing repository role model, clarified by the repository owner approving this coordination update.

## D-002 — Shared coordination records

- **Status:** Accepted
- **Decision:** Use `docs/tasks.md` as the single actionable task board; use this directory for communication, contracts, decisions and blockers.
- **Reason:** Avoid competing task boards and private-only project state.
- **Impact:** Keep status concise and link records rather than duplicating task lists.

## D-003 — Former sequential phase gate

- **Status:** Superseded by D-004 (historical record retained)
- **Decision:** One implementation phase remains active at a time, with explicit user approval between phases, following `docs/RULES.md` and `docs/implementation-plan.md`.
- **Reason:** Preserve the approved repository governance and prevent cross-phase integration conflicts.
- **Impact:** Parallel work is allowed only within the active phase for independent tasks, unless the user explicitly approves a governance change.

## D-004 — Dependency-driven workstreams (owner-approved)

- **Status:** Accepted (existing owner-approved governance, documented in PRD/RULES/implementation-plan on 2026-12-23).
- **Decision:** Preserve the canonical P01–P16 workstreams and schedule by task dependencies and agreed contracts. No routine sequential phase approval requirement. Default maximum two concurrent implementers, one owner per shared file/migration, independent QA.
- **Impact:** The expanded `docs/tasks.md` is the sole execution board. Initial reuse assessment F02 precedes new industry implementation; unrelated foundation/design/QA can run in parallel. Source approvals and risky scope/data/provider/production approvals remain required. No application code or production changes authorized by this planning record.
- **Evidence:** Previously approved delivery governance in root AGENTS.md, PRD.md, RULES.md, and implementation-plan.md; D-003 superseded.

## D-005 — Shared backend Phase 0 and simultaneous downstream phases

- **Status:** Accepted (owner instruction 2026-12-23).
- **Decision:** Phase 0 is the single shared Supabase/PostgreSQL/RLS backend with E01–E18 bounded capabilities, not a duplicate engine or workstream. Build its existing canonical backend tasks first and verify Z00; design/test preparation can run concurrently. After Z00, remaining phases start on satisfied task prerequisites and stable contracts simultaneously under existing ownership and concurrency limits.
- **Impact:** `docs/phases/` has P00–P16 playbooks. Existing P01/P03/P04/P05 and specified P13/P15 tasks are delivered in P00 once. F02/source approvals and provider, scope, destructive/data-risk and production release gates remain. No new implementation or deploy claimed by this documentation.
- **Authority:** Owner expressly requested Phase 0 backend first, then simultaneous remaining phases and one shared engine on 2026-12-23.

## D-006 — F06 historical source and reuse decision

- **Status:** Accepted
- **Date:** 2026-12-23
- **Context / problem:** F06 requires locating useful historical commits, inspecting exact files/contracts/licenses, and recording pinned refs and decisions per proposed extraction.
- **Options considered:** (1) Extract from historical ShopOS commits on main; (2) Import external reuse candidates; (3) Original implementation.
- **Decision and rationale:** All code on main is original ShopOS implementation (commits 6734411 through 4d031bd). No external code has been copied into ShopOS. External reuse decisions are documented in REUSE-ASSESSMENT.md (commit 6e67bd6): near 0% direct reuse, bounded adaptable logic from verified MIT/Apache domain projects only, no whole-application imports. F06 decision: proceed with original implementation for all remaining E05–E18 engines against ShopOS's own Supabase/PostgreSQL/RLS contracts; external candidates remain reference-only until per-package license/security review.
- **Affected roles/modules/files/data:** All backend engine implementations (E05A–E18), REUSE-ASSESSMENT.md, docs/tasks.md
- **Risks and compatibility:** None — all new code is original ShopOS code under the project's own terms.
- **Approver:** Orchestrator (owner-approved F02 assessment subject to per-source verification)
- **Follow-up owner and task:** F06 → Z00 gate

## D-007 — Inventory policy (E05A/E05B prerequisite)

- **Status:** Accepted
- **Date:** 2026-12-23
- **Context / problem:** Phase 0 E05A/E05B stock ledger needs inventory rules before shared sale posting can proceed.
- **Options considered:** (1) Reject negative stock with branch moving weighted-average cost + 4-decimal base quantities + whole serial units unique per business; (2) Allow negative stock; (3) Serial units not unique per business.
- **Decision and rationale:** Reject negative stock; use branch moving weighted-average cost; base quantities stored at four-decimal precision; serial/IMEI units unique per business (organization_id). This matches GST/India retail practice and the canonical schema's `numeric(14,4)` quantity type.
- **Affected roles/modules/files/data:** E05A stock ledger, E05B inventory policies, store_inventory, stock_movements, inventory_units tables
- **Risks and compatibility:** Costing decision must be locked before E05B/E06B/E08B/E11; changing later requires migration and reconciliation.
- **Approver:** Product + Architect (owner-approved inventory policy)
- **Follow-up owner and task:** E05A → E05B → E06B → Z00

## D-008 — Payment/credit rules (E08A/E08B prerequisite)

- **Status:** Accepted
- **Date:** 2026-12-23
- **Context / problem:** E08A tender/payment allocation and E08B returns need payment and credit rules before shared sale posting.
- **Options considered:** (1) Allow verified mixed tenders, reject overpayment, outstanding balances within owner-approved customer limits, proportional tender reversal, refund capped at remaining amount; (2) Allow overpayment; (3) Unlimited credit.
- **Decision and rationale:** Allow verified mixed tenders (cash/UPI/card/bank/approved credit); reject overpayment; allow outstanding balances only within owner-approved customer credit limits; reverse original tenders proportionally; cap refunds at remaining refundable amount; no double refund.
- **Affected roles/modules/files/data:** E08A tender/payment allocation, E08B returns/refunds/reversals, sale_payments, sale_returns tables
- **Risks and compatibility:** Credit limit policy must be owner-approved before E09B customer balances; refund cap prevents financial leakage.
- **Approver:** Owner + Backend (owner-approved payment/credit rules)
- **Follow-up owner and task:** E08A → E08B → E09B → EQA → Z00

## D-009 — Invoice/tax policy (E07A prerequisite)

- **Status:** Accepted
- **Date:** 2026-12-23
- **Context / problem:** E07A invoice/tax specification needs qualified tax input before shared sale posting with GST snapshots.
- **Options considered:** (1) Configured rates and HSN/SAC, line discount before tax, inclusive/exclusive pricing, half-up paise rounding per line, intra-state CGST/SGST or inter-state IGST, branch series per financial year; (2) Different rounding or tax split.
- **Decision and rationale:** Qualified review confirms: configured GST rates and HSN/SAC; line discount applied before tax; inclusive-or-exclusive pricing mode; half-up paise rounding per line; intra-state CGST/SGST or inter-state IGST; branch invoice series per financial year. No invented rates; tax snapshot at post time.
- **Affected roles/modules/files/data:** E07A invoice/tax specification, E06B sale posting tax snapshot, organization_business_settings table
- **Risks and compatibility:** Tax rules must be locked before E06B/E07B/E14 reporting; owner + qualified tax input required.
- **Approver:** Owner + qualified tax input where required (owner-approved tax rules)
- **Follow-up owner and task:** E07A → E06B → E07B → EQA → Z00

## D-010 — Customer and file access boundaries (E09/E17 Phase 0)

- **Status:** Accepted
- **Date:** 2026-12-23
- **Context / problem:** E09 CRM/customer ledger and E17 documents need access boundaries for Phase 0 shared backend.
- **Options considered:** (1) Owners and admins manage business records, assigned staff access only linked branch records, export access preserved for owners/admins, archive without permanent deletion pending retention policy; (2) Broader staff access; (3) Permanent deletion allowed.
- **Decision and rationale:** Owners and admins manage business records (customers, files); assigned staff access only records linked to their assigned branch; export access preserved for owners and admins; archive without permanent deletion pending a formal retention policy. This satisfies tenant privacy and the "no destructive resets" rule.
- **Affected roles/modules/files/data:** E09 CRM/customer ledger, E17 documents/files, customers table, storage.objects
- **Risks and compatibility:** Retention policy is a separate future decision; archive-only approach avoids data loss now.
- **Approver:** Owner + product (owner-approved access boundaries)
- **Follow-up owner and task:** E09 → E17 → EQA → Z00

## New decision template

### D-00X — [Short title]


- **Status:** Proposed / Accepted / Rejected / Superseded
- **Date:**
- **Context / problem:**
- **Options considered:**
- **Decision and rationale:**
- **Affected roles/modules/files/data:**
- **Risks and compatibility:**
- **Approver:**
- **Follow-up owner and task:**

## D-011 — Phase 0 synthetic acceptance (2026-12-23)

The owner approved test cases for GST/non-GST with inclusive/exclusive prices, intra/inter-state split, line-level paise rounding and unique branch invoices. Inventory tests use four-decimal units, weighted-average cost, audited adjustments, no overselling and sellable restocks only. Mixed tenders must allocate exactly, customer credit must be explicit and limited, and refunds cannot exceed confirmed receipts. Reconcile cash by branch. Electronic payment claims remain unverified. Files use private, authorized reads and soft deletion without permanent purge. This decision covers synthetic tests only. Live tax, providers, release and production access retain their own approval gates.

## D-012 — Device warranty and repair lifecycle

- Accepted by the owner on 2026-12-23 for P08. Keep D-007 uniqueness per organization across branches. Record the shop's warranty term when a device is sold and retain the original sale and return history.
- A repair needs a customer-approved estimate and an assigned technician before work starts or parts are used. Track the handover at delivery. Record approval evidence without collecting unlock credentials.
- Stock, payment, tax and customer/file access continue to follow D-007 through D-010. An estimate alone never posts a payment. No live provider or production action is included.

## D-013 — Subscription payment provider: Cashfree (owner, 2026-12-24)

- **Status:** Accepted (owner decision via orchestrator question, 2026-12-24).
- **Decision:** Cashfree is the approved subscription payment provider for the launch path (three-month trial + Startup ₹5,988/year plus GST). The review at `docs/implementation/S02-payment-provider-decision-review.md` recommended Razorpay (documented historical adapter); the owner chose Cashfree instead. No Cashfree code, credentials or hosted calls exist in the repository; S04 must implement the sandbox adapter on the current E15/E18 contracts (server-calculated paise, HMAC/webhook verification with dedupe, idempotent capture) before any real-money integration.

### D-013.1 — Payment provider
- **Decision:** Cashfree is the approved payment provider. Remove outdated Razorpay-specific implementation references.

### D-013.2 — Settlement
- **Decision:** Use Cashfree's standard contracted settlement cycle and fee structure. Settlement must go to the registered and verified business bank account. Keep actual settlement timing, fees and bank configuration pending until merchant onboarding is completed. Do not assume or hardcode provider charges.

### D-013.3 — Payment confirmation
- **Decision:** Approved. Use Cashfree-specific webhook signature verification, server-side payment status verification, webhook deduplication, idempotency, amount validation and transaction reconciliation. Never trust frontend payment success alone.

### D-013.4 — Renewal
- **Decision:** Use annual manual subscriptions initially, with a configurable default grace period of 15 days. Send renewal reminders 30, 15, 7 and 1 day before expiry. Allow normal operations during the grace period. After grace expiry, restrict paid operations while preserving read-only access and data export. Restore access after successful renewal. Do not automatically delete customer business data.

### D-013.5 — Tax
- **Decision:** Startup annual subscription pricing is ₹5,988 before applicable GST. Configure an initial GST rate of 18%, subject to statutory applicability and accountant verification. Implement CGST/SGST and IGST using seller and customer billing snapshots and applicable place-of-supply rules. Keep tax rates and seller GST registration details configurable.

### D-013.6 — Refund
- **Decision:** Approved. Only authorized platform administrators may initiate refunds. Refunds must not exceed the remaining captured payment balance. Support full and partial refunds, mandatory refund reasons, provider confirmation, audit logs and applicable credit-note generation.

### D-013.7 — Credentials
- **Decision:** Use Cashfree sandbox credentials only during development. Ask me for credentials when required and provide instructions for securely configuring them through environment variables or a secrets manager. Never commit credentials to GitHub.

- **Remaining S02 gate:** All decisions D-013.1 through D-013.7 are now accepted. S02 may be marked DONE pending DEP01 staging verification and S04 sandbox adapter implementation on current E15/E18 contracts.

- **Follow-up:** orchestrator to prepare the Cashfree sandbox adapter contract for S04 once staging (D-014) exists. Record decisions in `docs/billing.md` and task tracker.

## D-014 — Staging stack: Supabase + Vercel (owner, 2026-12-24)

- **Status:** Accepted (owner decision, 2026-12-24).
- **Decision:** Isolated staging uses Supabase (hosted) + Vercel, matching the repository target and existing CI. The owner creates both staging projects; provisioning steps, least-privilege rules and the acceptance checklist are recorded in `docs/implementation/DEP01-staging-checklist.md`. Staging receives the full additive migration chain and synthetic data only. DEP01 remains open until the owner-created staging environment is verified per the checklist; no production system exists or may be touched.

## D-015 — Clinic and pharmacy regulatory scope confirmed (owner, 2026-12-24)

- **Status:** Accepted (owner decision, 2026-12-24).
- **Decision:** The owner confirmed the regulatory scope exactly as documented: Clinic — India DPDP Act 2023 + clinical establishment/medical records rules, retention default 7 years, telemedicine/AI diagnosis out of scope (`docs/implementation/P10-clinic-c01-privacy-design.md`); Pharmacy — Drugs and Cosmetics Act 1940 / Rules 1945 (Schedule H/H1/X controls), retention default 2 years from dispensing, e-pharmacy out of scope, production activation default OFF until licence verification (`docs/implementation/P17-pharmacy-ph01-privacy-design.md`). C01 and PH01 design gates are therefore cleared; C02/PH02 implementation proceeds with synthetic data only. QA acknowledgment is sequential (single-device harness; no independent worker claimed), disclosed per protocol.
- **Boundary:** production activation of clinic/pharmacy regulated workflows remains a separate owner gate; no compliance claim is made by this decision.

## D-016 — Messaging/OTP: sandbox retained (owner, 2026-12-24)

- **Status:** Accepted (owner decision, 2026-12-24).
- **Decision:** Live messaging channels (WhatsApp/SMS/email) and OTP are deferred; the E13 sandbox adapter remains the only delivery mode and no real messages may be sent without a later explicit owner approval plus staging verification (I05). OTP stays unimplemented; authentication remains Supabase Auth email/password (E01). The review at `docs/implementation/I02-adapter-review.md` records the channel options for the future launch decision. I02 (adapter review) is complete on this basis.

## D-017 — Industry completeness, annual plans and internal operations (2026-12-28)
- **Status:** Accepted owner requirements; detailed policies identified as pending below.
- Annual Essential ₹1,499 + applicable GST; Advance ₹2,599 + GST; Enterprise ₹4,999 + GST. Replaces new-customer Startup ₹5,988/year and old tier rollout gate; existing accepted agreements/plan versions/invoices/active contractual terms preserved. D-013 Cashfree, verification, settlement, configurable GST, renewal/grace and refund controls otherwise retained. No live payments authorized. D-013.5 historic price superseded for new plans only.
- Every shop reviews industry-specific plan, disclosures and terms and explicitly accepts before paid activation; only verified payment can activate. Consultant-assisted plan upgrade: express interest → coordinator assigns → in-person consultant visit/assessment → quote → merchant accepts terms/payment → verified upgrade; commission/incentive for eligible consultant/executive, not hardcoded or payable from lead alone.
- Dedicated internal admin/staff operations portal with scoped roles, CRM, field workflow, finance/commission/support and tech operations. Every supported industry audited for full operations incl. barcode scanner/label printer and merchant-chosen aisle/rack/shelf/bin. Keep shared engines; P12 owns staff operations, P13 E15 commercial domain, P06 merchant UI, P05 inventory, P14 hardware. Six industries, original phase IDs, one owner per task/file and dependency-driven execution.
- **Pending, not approved:** exact tier matrix/quotas, legacy/new trial transition, midyear pricing/proration and expiry treatment, downgrade, consultant visit fee, hardware/messaging add-ons, commission rate/eligible basis/refund reversal window/settlement, commercial refund terms; qualified regulatory/tax and supported device verification. Do not assume 15% commission from proposed example. Hospital/e-pharmacy/live messaging and corporate roadmap remain deferred.
- **Follow-up:** Q07 audit then reconstructed phase tasks listed in [tasks](../tasks.md); requirements [OPERATIONAL-COMPLETENESS](../OPERATIONAL-COMPLETENESS.md). No code/deploy/data migration authorized by saving this plan.

## D-018 — Repository-driven short-command workflow (2026-12-28)
- **Status:** Accepted by owner; workflow/documentation only.
- Store durable requirements, decisions, task graph, contracts and agent instructions in GitHub main; use concise OpenCode session prompt and commands rather than copying large prompts. ChatGPT and OpenCode may both contribute through the same governed repository; neither bypasses exclusive task/file ownership, verification or authorization.
- [OpenCode runbook](OPENCODE.md) §§6–9 defines command meanings, AI capability classification and review queue. Ordinary approved AI work can proceed autonomously; human-dependent requirements are recorded and gated, and unrelated eligible work continues. AUDIT does not authorize code changes during Q07; RELEASE prepares evidence and does not authorize DEP03/production. Preserve existing phase/task IDs, previously deferred scope and security, provider, regulatory and release decisions.
- **Follow-up:** use short `CONTINUE`, `AUDIT`, `REVIEW`, etc. from the runbook; no new delivery parent or app changes required for documenting the method.
