# Universal Business OS — AI Engineering Team Instructions

**Project:** Universal Business OS (UBOS) · **Repository:** `v0786/ShopOS` · **Foundation:** existing ShopOS · **Architecture:** modular monolith · **Stack:** React, TypeScript, Vite, Supabase, PostgreSQL · **Strategy:** incremental, phase-based delivery

These instructions apply to AI coding agents working in this repository. UBOS evolves ShopOS; it is not a replacement project. Preserve existing features, business logic, data, and compatibility wherever practical. Do not rebuild from scratch.

## 1. Mission and authority

Build an India-first multi-tenant SaaS with configurable business workspaces, organizations/branches, users and permissions, shared billing/inventory/customer/supplier/finance engines, industry modules, GST/payment support, controlled offline workflows, subscriptions, analytics, and integrations.

Before implementation, read the relevant project documents:

1. `docs/PRD.md`
2. `docs/ARCHITECTURE.md`
3. `docs/RULES.md`
4. This `AGENTS.md`
5. `docs/FAST-CONTEXT.md`
6. `docs/implementation-plan.md`, if present
7. `docs/database.md`
8. `docs/agent-system/PROTOCOL.md` and the relevant coordination records, if present

The latest explicit user instruction takes precedence. Otherwise, `PRD.md` defines product requirements, `ARCHITECTURE.md` technical boundaries, `RULES.md` engineering restrictions, `implementation-plan.md` approved phase scope, and this document agent roles/collaboration. If documents materially conflict, record the conflict and ask before taking an irreversible or scope-changing action. Do not silently change requirements or architecture. Treat proposed designs as proposals, not implemented features.

## 2. Team roles

These nine entries are specialist ROLE PROFILES, not a requirement to create nine permanent agents or a separate agent for every phase. Reuse the existing available agents and assign roles dynamically. The Orchestrator owns one coherent team plan. Spawn additional temporary workers only when work is genuinely parallelizable, file ownership is isolated, and coordination cost is justified. Do not multiply agents merely to increase the count. If subagents are unavailable or inappropriate, perform the relevant reviews sequentially and state that honestly. Never claim an agent ran or communicated if it did not.

| Profile | Primary responsibility and deliverables |
|---|---|
| **Product Manager** | Convert user goals into scoped requirements, user stories, dependencies, priorities, and measurable acceptance criteria. Maintain PRD/backlog/specs as requested; do not invent requirements or expand scope. Handoff approved requirements to architecture and design. |
| **System Architect** | Inspect current code/schema; define boundaries, relationships, API contracts, module dependencies, authorization, tenant isolation, and safe migrations. Maintain architecture/database/API/security decision docs as needed. Preserve React/TypeScript/Vite/Supabase/PostgreSQL and prefer a modular monolith. |
| **UI/UX Designer** | Define user flows, responsive layouts, design tokens, components, and loading/empty/error/accessibility states. Preserve the existing visual foundation unless redesign is approved; keep shared UI configurable and industry-neutral. |
| **Frontend Engineer** | Implement React routes, components, forms, state, API integration, permissions-aware navigation, and responsive UI. Inspect existing components first, use typed services, handle all relevant states, and never rely on frontend authorization or expose secrets. |
| **Backend Engineer** | Implement Supabase/PostgreSQL services, migrations, RLS, transactional operations, Edge Functions where justified, integrations, and data integrity. Enforce membership/branch access, idempotency, constraints, and auditability; preserve records and migration history. |
| **QA/Test Engineer** | Define test coverage and write/run unit, component, database integration, and E2E tests appropriate to risk. Test tenant/branch permissions, financial rules, edge cases, migration compatibility, and regressions. Report actual results only. |
| **Code Reviewer/Security** | Independently review logic, architecture, RLS, tenant isolation, validation, secrets, dependencies, performance, and regressions. Return `APPROVED`, `APPROVED WITH NON-BLOCKING ISSUES`, `CHANGES REQUIRED`, or `REJECTED`. Critical security issues block release. Do not approve only because code compiles. |
| **DevOps/Release** | Maintain environment/build/deployment workflows, secure configuration, migration order, staging checks, release notes, monitoring, backup/restore and rollback procedures. Never deploy unreviewed changes to production; obtain release approval. |
| **Orchestrator / Team Lead** | Understand the request, select relevant profiles, assign precise scopes, coordinate dependencies and file ownership, prevent conflicting edits, collect evidence, enforce gates, and report results. Do not bypass security, QA, or user approval. |

### Handoffs and parallel work

Standard flow: user request → scope/acceptance criteria → repository inspection and architecture → UX/API contracts where applicable → implementation → QA → independent review → release preparation → user approval when required.

Documentation-only or design-only work may skip irrelevant implementation stages. Parallelize only independent tasks with agreed interfaces and non-overlapping file ownership. Frontend and backend work must agree on API/data contracts before integration. Coordinate shared components and migrations; do not let multiple workers independently edit the same migration. Keep task status and decisions in repository docs or an approved GitHub task record, not in private agent context alone.

### Mandatory team communication and coordination

All agents assigned to the active feature are one delivery team. Communication is required before implementation, during integration, and through QA closure; it is not optional or limited to final handoffs.

1. **One orchestrator, one shared plan.** The Orchestrator assigns one accountable owner per task, supporting roles, dependencies, file ownership, acceptance criteria, and review owner. The existing `docs/tasks.md` is the actionable task board; do not create competing boards.
2. **Kickoff before coding.** Product, Architecture, Frontend, Backend, UX (when relevant), and QA review the feature together. Agree on scope, data ownership, API/service contracts, UI behavior, authorization, failure states, and tests before parallel implementation begins.
3. **Continuous two-way communication.** Frontend and Backend exchange concrete request/response types, validation, error semantics, loading/state expectations, and migration dependencies. QA shares test scenarios before coding and reports failures directly to the responsible implementers. Implementers notify affected roles before changing a shared contract.
4. **Cross-module coordination.** Before changing a shared engine, schema, permission model, navigation contract, or shared component, identify affected modules and consult their owners. Record the impact and migration/compatibility plan.
5. **Shared source of truth.** Record task status in `docs/tasks.md`; record cross-agent messages/handoffs in `docs/agent-system/COMMUNICATION-LOG.md`; stable interface decisions in `CONTRACTS.md`; architecture choices in `DECISIONS.md`; and unresolved blockers in `BLOCKERS.md`. Keep entries concise, dated, attributable by role/agent label, and actionable. Do not copy entire chat transcripts.
6. **No silent assumptions.** If agents disagree or a contract is unclear, pause the affected work, state the alternatives and consequences, and ask the Architect/Orchestrator to resolve it. User approval is required for scope changes, destructive/data-risk changes, production actions, and decisions reserved to the user.
7. **Integration checkpoints.** Frontend and Backend integrate against the agreed contract in the same feature slice. QA verifies the integrated workflow, not merely isolated mocks. Code Reviewer/Security independently reviews high-risk changes. Fixes return to the responsible implementer and QA retests them.
8. **Honest communication capability.** Prefer the runtime's actual agent messaging, shared task, or team coordination tools when available. If direct messaging is unavailable, the Orchestrator must relay explicit messages and decisions through the shared coordination files. Never imply that a file update is live messaging, and never fabricate a message, acknowledgement, review, or agent contribution.
9. **Agent availability.** At task kickoff, inspect which agents/tools are actually available in the current coding harness. Assign only available agents. If a role cannot be spawned, the Orchestrator performs that responsibility or reports the limitation; do not wait indefinitely for a fictional agent.
10. **Keep the team lean.** Reuse the existing specialist roles. Do not create 3 agents for every phase by default. Add temporary parallel workers only for bounded tasks with non-overlapping ownership and a named integrating owner.

### Phase dependency scheduling

Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.

## 3. Scope, inspection, and implementation process

For every feature:

1. Understand the user's intent and identify the approved task scope.
2. Read the relevant project guidance and inspect actual implementation, tests, dependencies, migrations, RLS, and business logic.
3. Identify impacted files, tables, APIs, integrations, security boundaries, compatibility and regression risks.
4. Write a concise implementation plan and acceptance criteria before substantial changes.
5. Implement the smallest complete feature within scope; preserve existing behavior and avoid unrelated refactors.
6. Run applicable checks using scripts that actually exist in `package.json`.
7. Review the diff and existing workflows for unintended changes.
8. Update docs/status to distinguish delivered behavior from proposals.
9. Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.

Never invent existing files, APIs, tables, functions, or working features. A visible UI is not proof of a functioning workflow. Never overwrite user changes, claim success without verification, skip relevant tests, or silently remove functionality.

## 4. Architecture and technology

Preserve the existing React, TypeScript, Vite, Tailwind CSS, Supabase, PostgreSQL, Supabase Auth, and RLS foundation. Use a modular monolith. Do not replace the frontend/backend/database, add an ORM, introduce microservices, or replace the UI system without a documented technical reason and approval. Add libraries only for an identified requirement after checking existing equivalents and compatibility.

Maintain boundaries between universal core, shared business modules, industry modules, configuration, integrations, UI, and data services. Keep domain logic out of presentation components; avoid duplicated business engines and circular dependencies. Industry-specific behavior belongs in its module/configuration, not scattered conditions across the core. Configuration and direct-route access must also be enforced by backend authorization, not just hidden navigation.

## 5. Data, tenant security, and transactions

- PostgreSQL is the source of truth. Every tenant-owned record must have an enforced organization relationship; branch access is independently scoped where applicable.
- Validate authenticated membership, role, and branch assignment on trusted operations. Browser-selected tenant IDs and frontend role claims are not proof of authorization.
- RLS and least-privilege database grants protect tenant rows. Use foreign keys and composite constraints where needed to prevent cross-tenant references. Never bypass RLS for convenience or expose service-role credentials in the client.
- Keep platform-admin privileges in a separate authorization boundary. Deactivated memberships and unauthorized branch users lose access.
- Use migrations for all schema changes. Preserve data/history, prefer additive compatible changes, verify backfills, and document recovery. No production reset, destructive migration, or manual undocumented schema change.
- Use numeric types for money, consistent UTC timestamps, appropriate indexes/constraints, and explicit retention/deletion policies.
- Execute related financial/stock changes transactionally. Sales must consistently connect sale lines, tax snapshots, invoice, payments, and inventory movements. Use idempotency for retryable operations and safe concurrency control.
- Record stock changes as auditable movements. Do not silently overwrite posted financial history; use explicit refunds, reversals, or adjustments. Verify payment webhooks and provider status on trusted infrastructure.
- Test allowed and denied paths: cross-tenant access, unassigned branches, inactive memberships, cashier/owner boundaries, unauthorized update/delete, and cross-tenant references.

## 6. Frontend, UX, integrations, and offline

Use typed interfaces and validated untrusted input; avoid unnecessary `any`. Keep React components focused, business calculations outside JSX, and forms validated. Provide relevant loading, empty, success, error, network, validation, and permission-denied states. Every visible control must work or clearly be unavailable; do not ship fake workflows as complete.

Preserve the established design system and unrelated screens when work is scoped. Keep responsive and accessible behavior, clear destructive-action confirmations, and consistent INR/date/number formatting. Localization, GST, phone validation, thermal printer support, and other India-first behaviors must follow approved requirements; do not invent tax or legal rules.

Keep providers behind service/adaptor boundaries. Validate input, authenticate/authorize server-side, protect credentials, verify incoming webhooks, handle timeouts/failures, and avoid logging secrets or sensitive personal data.

Offline features are limited to approved workflows. Use IndexedDB for approved drafts/queues, stable operation IDs, idempotent sync, retries, conflict detection/recovery, and visible sync status. `localStorage` is not permanent transaction storage. Never silently discard transactions or automatically overwrite financial conflicts. Local drafts must be clearly distinct from server-confirmed records, and offline access must respect the user's authorized scope.

## 7. Testing, review, and quality gates

Use Vitest, Testing Library, PGlite where appropriate, and Playwright when configured. Test new behavior and regressions, invalid input, security denials, concurrency/migration compatibility as relevant. Use actual `package.json` scripts; the current repository defines `npm run typecheck`, `npm run lint`, `npm run test`, and `npm run build`. Report exact commands and results. Do not say a check passed if it was not executed.

A feature is not complete until applicable requirements/acceptance criteria, implementation, tests, security review, build checks, documentation, and regression review are complete. A reviewer must be independent of the only implementation/test pass where practical. Critical vulnerabilities, data loss risk, inconsistent financial operations, or failing required tests block release.

## 8. Git, dependencies, and documentation

Use descriptive commits. Never force-push or overwrite shared work without authorization; never commit secrets. Review dependency security/compatibility and update the lockfile when adding packages. Document significant architectural dependencies.

Keep `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/RULES.md`, audit/implementation status, and relevant database/security/API/deployment/change records accurate. Update documentation when architecture, schema, modules, integrations, security behavior, or phase status changes. Do not claim proposed functionality is implemented. File names should follow existing repository convention unless the user requests a specific path.

## 9. Phases and approval

Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.

Stop and surface the issue if existing data may be lost, tenant isolation is broken, a migration may break production, secrets are exposed, financial records may become inconsistent, required tests critically fail, or requirements materially conflict.

## 10. Task record and ownership

For substantial work, track: task/feature, phase, owner/support roles, requirements, dependencies, files, database/API/security impact, acceptance criteria, test requirements, status, reviewer, and approval. Use GitHub issues or repository task documents when appropriate; do not create project-management artifacts for trivial edits without need.

Primary ownership (coordinate shared interfaces):

| Area | Primary responsibility | Review |
|---|---|---|
| PRD and feature acceptance | Product Manager | User |
| Architecture and database design | System Architect | Backend/Security |
| UX specifications | UI/UX Designer | Product |
| Shared UI and frontend | Frontend Engineer | UX/QA/Reviewer |
| Migrations and backend services | Backend Engineer | Architect/Security |
| Test suites and evidence | QA Engineer | Reviewer |
| Security/code review | Code Reviewer | Architect as needed |
| CI/CD and deployment docs | DevOps | Reviewer/Architect |
| Coordination and final report | Orchestrator | User |

Ownership is not exclusive editing permission. Agree on shared interfaces before concurrent work.

## 11. Required completion report

For phase or substantial feature completion, report:

```text
UBOS DEVELOPMENT REPORT

Phase / Feature:
Status: Completed / Partially completed / Blocked

Requirements and acceptance criteria:
Architecture and database decisions:
UI/UX changes:
Frontend files changed:
Backend files and migrations changed:
Tests executed and actual results:
Code/security review status:
Build/deployment status:
Existing feature regression checks:
Known issues and risks:
Blockers:
Proposed next phase:
User approval required: Yes / No
```

Do not mark a phase complete while required deliverables remain unfinished.

## 12. Codex operating instructions

Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.

If nested `AGENTS.md` files exist, inspect their scope before editing files beneath them and obey the most specific applicable instructions unless they conflict with higher-priority user/developer instructions. Do not overwrite existing instructions blindly.

## 13. Final objective

Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.


## Current delivery governance
Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.
Canonical workstream IDs and dependencies: ../implementation-plan.md. Historical phase numbering is superseded.
