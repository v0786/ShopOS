# Platform task cards

Pinned to 8c5d0e1. Read [current baseline](BASELINE.md) and [task index](TASK-CARDS.md). Existing task board is authoritative; verify dependencies and current status before editing.

## SA05 — [BE+FE] Internal operations shell and founder overview
- Status at snapshot: TODO; prerequisites: **Q07,SA04,A05,D05**.
- Read first: [`src/app/routes/platform.tsx`](../../src/app/routes/platform.tsx), [`src/modules/platform/service.ts`](../../src/modules/platform/service.ts), [`supabase/migrations/20261228000001_platform_admin.sql`](../../supabase/migrations/20261228000001_platform_admin.sql), [`src/shared/rbac.ts`](../../src/shared/rbac.ts).
- Apply in small slices: Shell/Sidebar, PlatformRoute, hasPlatformAccess: Build internal shell and founder metrics scoped to A05; do not show merchant data by default.
- Canonical acceptance: Separate internal route/auth guard and navigation; scoped platform roles, aggregate registrations/subscriptions/ARR/collections/renewal/churn/territory without sensitive tenant records
- Existing QA anchors: [`src/data/platform.test.ts`](../../src/data/platform.test.ts), [`src/app/platform.test.tsx`](../../src/app/platform.test.tsx). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## SA06 — [BE+FE] Merchant administration and scoped support timeline
- Status at snapshot: TODO; prerequisites: **SA05**.
- Read first: [`src/app/routes/platform.tsx`](../../src/app/routes/platform.tsx), [`src/modules/platform/service.ts`](../../src/modules/platform/service.ts), [`supabase/migrations/20261228000001_platform_admin.sql`](../../supabase/migrations/20261228000001_platform_admin.sql), [`src/shared/rbac.ts`](../../src/shared/rbac.ts).
- Apply in small slices: getOverview, performAction: Extend merchant directory/details/support timeline with assigned scope and audited reason.
- Canonical acceptance: Verification, status, plan/payment/invoice/agreement pointers, assigned representative and notes, audit; time-limited approval for exceptional support access
- Existing QA anchors: [`src/data/platform.test.ts`](../../src/data/platform.test.ts), [`src/app/platform.test.tsx`](../../src/app/platform.test.tsx). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## SA07 — [BE+FE] Internal organization, staff, territories and field calendar
- Status at snapshot: TODO; prerequisites: **SA05,E12**.
- Read first: [`src/app/routes/platform.tsx`](../../src/app/routes/platform.tsx), [`src/modules/platform/service.ts`](../../src/modules/platform/service.ts), [`supabase/migrations/20261228000001_platform_admin.sql`](../../supabase/migrations/20261228000001_platform_admin.sql), [`src/shared/rbac.ts`](../../src/shared/rbac.ts).
- Apply in small slices: E12 bookAppointment/rescheduleAppointment: Internal staff/territory + field calendar contracts separate from merchant resource tables; conflict-safe appointments.
- Canonical acceptance: Founder/ops/regional/area/coordinator/executive/consultant/finance/HR/support/tech/compliance, reporting hierarchy/PIN territories, attendance/leave/expenses/training and role-based targets; avoid merchant staff reuse as identity
- Existing QA anchors: [`src/data/platform.test.ts`](../../src/data/platform.test.ts), [`src/app/platform.test.tsx`](../../src/app/platform.test.tsx). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## SA08 — [BE+FE] Sales CRM, coordinator and lead assignment
- Status at snapshot: TODO; prerequisites: **SA06,SA07,S11**.
- Read first: [`src/app/routes/platform.tsx`](../../src/app/routes/platform.tsx), [`src/modules/platform/service.ts`](../../src/modules/platform/service.ts), [`supabase/migrations/20261228000001_platform_admin.sql`](../../supabase/migrations/20261228000001_platform_admin.sql), [`src/shared/rbac.ts`](../../src/shared/rbac.ts).
- Apply in small slices: getOverview, E15 S11 read model: Deduped acquisition/upgrade lead, assigned staff scope and coordinator assignment; test unauthorized reassignment.
- Canonical acceptance: New acquisition/upgrade interest, dedupe, assignment/availability, appointments, reminders, followups/escalation, state history; scoped read model links to E15
- Existing QA anchors: [`src/data/platform.test.ts`](../../src/data/platform.test.ts), [`src/app/platform.test.tsx`](../../src/app/platform.test.tsx). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## SA09 — [FE+BE] Executive mobile field workflow
- Status at snapshot: TODO; prerequisites: **SA08**.
- Read first: [`src/app/routes/platform.tsx`](../../src/app/routes/platform.tsx), [`src/modules/platform/service.ts`](../../src/modules/platform/service.ts), [`supabase/migrations/20261228000001_platform_admin.sql`](../../supabase/migrations/20261228000001_platform_admin.sql), [`src/shared/rbac.ts`](../../src/shared/rbac.ts).
- Apply in small slices: PlatformRoute, E12 scheduling: Mobile assigned executive leads/visits/assessment and activity; scoped records only, no employee merchant consent.
- Canonical acceptance: Assigned leads, create/qualify, visit/check-in/out, demo, assisted onboarding, followups, activity/expense/target and incentive views; never accept terms or mark payment
- Existing QA anchors: [`src/data/platform.test.ts`](../../src/data/platform.test.ts), [`src/app/platform.test.tsx`](../../src/app/platform.test.tsx). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## SA10 — [FE+BE] Consultant mobile workflow and quotation proposal
- Status at snapshot: TODO; prerequisites: **SA08,S10**.
- Read first: [`src/app/routes/platform.tsx`](../../src/app/routes/platform.tsx), [`src/modules/platform/service.ts`](../../src/modules/platform/service.ts), [`supabase/migrations/20261228000001_platform_admin.sql`](../../supabase/migrations/20261228000001_platform_admin.sql), [`src/shared/rbac.ts`](../../src/shared/rbac.ts).
- Apply in small slices: PlatformRoute, S10 quotation contract: Mobile consultant assessment and quote proposal via E15; verified merchant acceptance separate.
- Canonical acceptance: Assigned visits, assessment/gaps, demo/recommendation, proposal forwarded to S10 for verified pricing, visit report, quote status and incentive view; offline drafts only
- Existing QA anchors: [`src/data/platform.test.ts`](../../src/data/platform.test.ts), [`src/app/platform.test.tsx`](../../src/app/platform.test.tsx). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## SA11 — [BE+FE] Commission and incentive ledger
- Status at snapshot: TODO; prerequisites: **S10,SA09,SA10,E16**.
- Read first: [`src/app/routes/platform.tsx`](../../src/app/routes/platform.tsx), [`src/modules/platform/service.ts`](../../src/modules/platform/service.ts), [`supabase/migrations/20261228000001_platform_admin.sql`](../../supabase/migrations/20261228000001_platform_admin.sql), [`src/shared/rbac.ts`](../../src/shared/rbac.ts).
- Apply in small slices: E16 audit, S10 verified event: Add approved versioned commission attribution and state ledger; no payout until rule approvals; no duplicate event or refund mis-accounting.
- Canonical acceptance: Configurable rules; no assumed rate; payment event attribution, unique commission, pending/eligibility/manager+finance approval/payable/paid/reversed, refund reversal and payout reconciliation
- Existing QA anchors: [`src/data/platform.test.ts`](../../src/data/platform.test.ts), [`src/app/platform.test.tsx`](../../src/app/platform.test.tsx). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## SA12 — [BE+FE] Platform subscription finance and admin console
- Status at snapshot: TODO; prerequisites: **SA06,S09,SA11**.
- Read first: [`src/app/routes/platform.tsx`](../../src/app/routes/platform.tsx), [`src/modules/platform/service.ts`](../../src/modules/platform/service.ts), [`supabase/migrations/20261228000001_platform_admin.sql`](../../supabase/migrations/20261228000001_platform_admin.sql), [`src/shared/rbac.ts`](../../src/shared/rbac.ts).
- Apply in small slices: E15 payment/entitlements, E14 reports: Subscription finance reconciliation/credit notes/refunds and commission payable; dual approval as approved; no unverified capture.
- Canonical acceptance: Plan/policy admin UI calls E15; collections, settlement/reconciliation, refunds/credit notes authorization, expense review, commission payout and platform P&L; no duplicate E15 transactions
- Existing QA anchors: [`src/data/platform.test.ts`](../../src/data/platform.test.ts), [`src/app/platform.test.tsx`](../../src/app/platform.test.tsx). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## SA13 — [BE+FE] Customer support desk and internal knowledge base
- Status at snapshot: TODO; prerequisites: **SA06,SA07**.
- Read first: [`src/app/routes/platform.tsx`](../../src/app/routes/platform.tsx), [`src/modules/platform/service.ts`](../../src/modules/platform/service.ts), [`supabase/migrations/20261228000001_platform_admin.sql`](../../supabase/migrations/20261228000001_platform_admin.sql), [`src/shared/rbac.ts`](../../src/shared/rbac.ts).
- Apply in small slices: getOverview, E17 file metadata: Support ticket assignment, escalation and knowledge base; time-limited approved support access, no patient data.
- Canonical acceptance: Tickets, queues, priority/SLA, assignment/communication, hardware and billing help, bug/feature escalation, training, satisfaction; sandbox messaging
- Existing QA anchors: [`src/data/platform.test.ts`](../../src/data/platform.test.ts), [`src/app/platform.test.tsx`](../../src/app/platform.test.tsx). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## SA14 — [BE+FE] Technical operations and compliance console
- Status at snapshot: TODO; prerequisites: **SA05,E18**.
- Read first: [`src/app/routes/platform.tsx`](../../src/app/routes/platform.tsx), [`src/modules/platform/service.ts`](../../src/modules/platform/service.ts), [`supabase/migrations/20261228000001_platform_admin.sql`](../../supabase/migrations/20261228000001_platform_admin.sql), [`src/shared/rbac.ts`](../../src/shared/rbac.ts).
- Apply in small slices: E18 recordIntegrationEvent, E16 audit: Technical-health console scoped metrics, no secrets or arbitrary production execution; evidence for backup/incident.
- Canonical acceptance: Read-only health/API/db/job/webhook/notification/deploy/backup/security metrics; incident tracking, audited controlled feature rollout, policy links; no privileged secret browser
- Existing QA anchors: [`src/data/platform.test.ts`](../../src/data/platform.test.ts), [`src/app/platform.test.tsx`](../../src/app/platform.test.tsx). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.

## SA15 — [QA] Internal operations end-to-end acceptance
- Status at snapshot: TODO; prerequisites: **SA09,SA10,SA12,SA13,SA14,S10**.
- Read first: [`src/app/routes/platform.tsx`](../../src/app/routes/platform.tsx), [`src/modules/platform/service.ts`](../../src/modules/platform/service.ts), [`supabase/migrations/20261228000001_platform_admin.sql`](../../supabase/migrations/20261228000001_platform_admin.sql), [`src/shared/rbac.ts`](../../src/shared/rbac.ts).
- Apply in small slices: PlatformRoute, getOverview and staff permissions: QA executive→consultant→quote→verified payment→commission→support/tech; merchant cannot access internal screens; no external approval fabrication.
- Canonical acceptance: Lead→coordinator→consultant visit→quote→merchant consent→verified payment→commission→approval/payout; negative role/access/refund/duplicate checks
- Existing QA anchors: [`src/data/platform.test.ts`](../../src/data/platform.test.ts), [`src/app/platform.test.tsx`](../../src/app/platform.test.tsx). Add focused tests for new behavior; run relevant suites plus typecheck/lint/full suite/build.
- Verify tenant + branch + role/entitlement negative cases applicable to this task; use synthetic fixtures, no production access. Record actual result, remaining blockers, diff, verified commit and remote before DONE.
