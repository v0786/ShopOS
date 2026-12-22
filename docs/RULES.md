# UDBHAV ShopOS — Engineering, Security, and Delivery Rules

## 1. Architecture
- Build a modular monolith; do not introduce microservices by default.
- Keep universal core, shared engines, industry modules, integrations, and UI boundaries explicit.
- Do not duplicate business engines or create parallel sources of truth.
- Keep domain logic out of presentation components.
- Add dependencies only for a documented requirement and compatibility review.

## 2. Tenant and branch security
- PostgreSQL is authoritative for tenant-owned data.
- Every tenant-owned record must be tied to a valid tenant.
- Branch-owned records must reference a branch belonging to the same tenant.
- RLS and trusted backend authorization are mandatory; frontend route guards are not security.
- Never trust tenant IDs, branch IDs, roles, or owner claims supplied by the browser.
- Keep platform-admin privileges separate from business roles.
- Test both permitted and denied access for each protected operation.

## 3. Financial and inventory correctness
- Use transactional writes for multi-record sales, returns, payment allocations, purchase receiving, and stock movements.
- Use idempotency for retryable commands and provider webhooks.
- Posted invoices and ledger entries are immutable in normal workflows; correct them through audited reversals or adjustments.
- Stock changes must be movements with actor, reason, source, and timestamp.
- Never calculate a final profit figure without defining cost, tax, refund, and expense assumptions.
- Verify external payment status through trusted provider callbacks or server-side verification.

## 4. Data and migrations
- Preserve all existing migrations unchanged unless the user explicitly authorizes a specific migration change.
- Audit migration dependencies, RLS, grants, functions, triggers, and compatibility before reuse.
- Add new forward migrations for approved schema changes.
- Never reset, truncate, drop, or destructively alter a hosted database without explicit approval.
- Never edit a migration already applied to a shared/production database.
- Keep secrets out of source control and browser bundles.

## 5. Code quality
- Use strict TypeScript and explicit domain types.
- Validate external input at boundaries.
- Prefer small functions and cohesive modules.
- Avoid unbounded queries and uncontrolled client-side data loading.
- Handle loading, empty, error, permission, and offline states.
- Add regression tests for bugs and tests for critical invariants.
- Do not leave dead code, placeholder controls, fake success, or unexplained TODOs.

## 6. UI/UX
- Follow `docs/design.md`.
- Build the UDBHAV design system; do not import external product screens.
- Make primary workflows mobile-first and accessible.
- Every interactive element must have a real action or be clearly disabled.

## 7. Testing and release
- Run relevant unit, integration, database, security, and end-to-end tests.
- Run typecheck, lint, and production build when available.
- Review diffs for unrelated changes and security regressions.
- Document environment requirements and deployment steps.
- Do not call a feature production-ready without evidence.

## 8. AI agent rules
- The central orchestrator is the sole planner and decision-maker.
- Subagents execute only the assigned task and do not independently re-plan.
- Work one phase at a time; report evidence and stop at the phase gate.
- Ask for explicit approval before destructive database, production, billing, or external-provider actions.
