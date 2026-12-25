# INTEGRATION_TRACKER.md

| Task ID | Route/Area | Status | Notes | Next action |
|---|---|---|---|---|
| INT-000 | Repo/archive baseline | DONE | Inspected prod `main@daedf86`, extracted v2 archive read-only to `/tmp/opencode/shopos-design-v2`; confirmed 43 prototype screens / 40 ScreenIds / fixture-driven. | Proceed to Phase 2 checks. |
| INT-001 | Mapping artifacts | DONE | Created `ROUTE_MAPPING.md`, `FRONTEND_INTEGRATION_PLAN.md`, `COMPONENT_MIGRATION_MAP.md`, `BACKEND_CONTRACT_MATRIX.md`, `INTEGRATION_TRACKER.md`. | Commit/push docs slice. |
| INT-002 | Dependency audit (Phase 2) | TODO | Compare prototype deps (`motion`, Playwright/Vitest/axe) with prod; no unnecessary installs. | Produce dependency decision; install only if adopted. |
| INT-003 | Prototype test/coverage verification (Phase 2) | TODO | Run prototype tests in isolated extracted dir if feasible; capture evidence. | Run `npm test`/coverage in prototype dir. |
| INT-004 | Translation/legal/medical/billing review (Phase 2) | TODO | Review flagged strings in prototype i18n and any imported prod copy. | Patch risky strings before migration. |
| INT-005 | Foundation UI primitives (Phase 3) | TODO | Merge Dialog/Drawer/DataTable/StatusPill/EmptyState/Skeleton/Toast/Select as needed. | Start with a11y Drawer/Dialog + shared primitives. |
| INT-006 | Authenticated app shell (Phase 4) | TODO | Wrap existing real routes with migrated shell. | Design shell compatible with App.tsx routing. |
| INT-007 | Dashboard merge (Phase 4) | TODO | Use real workspace metrics only. | Map v2 dashboard widgets to `getDashboard`. |
| INT-008 | Onboarding/settings/staff/security | TODO | Wire to existing services/RPCs. | After shell. |
| INT-009 | Domain screens (catalogue/stock/POS/customers/finance/purchasing/reports) | TODO | Reuse existing modules/industry routes. | Prioritize existing-backend screens. |
| INT-010 | Pharmacy/regulatory gates | BLOCKED_POLICY | Pharmacy UI exists but activation/compliance gated. | No activation; owner/regulatory decision required. |
| INT-011 | Sync/import/hardware/help/legal | BACKEND_REQUIRED / OWNER_DECISION | No fake backends. | Build only after contracts/decisions. |
| INT-012 | Production validation/reporting (Phase 5) | TODO | Tests/typecheck/build/smoke/deploy. | After migration slices. |
