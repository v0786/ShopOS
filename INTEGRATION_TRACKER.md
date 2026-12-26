# INTEGRATION_TRACKER.md

| Task ID | Route/Area | Status | Notes | Next action |
|---|---|---|---|---|
| INT-000 | Repo/archive baseline | DONE | Inspected prod `main@414ec6e`; extracted v2/v3 archives read-only to `/tmp/opencode/shopos-design-v2`, `shopos-design-v3`. | Commit/push docs slice. |
| INT-001 | Mapping artifacts | DONE | `ROUTE_MAPPING.md`, `FRONTEND_INTEGRATION_PLAN.md`, `COMPONENT_MIGRATION_MAP.md`, `BACKEND_CONTRACT_MATRIX.md`, `INTEGRATION_TEST_REPORT.md`, `PRODUCTION_READINESS_REPORT.md`. | None. |
| INT-002 | Dependency audit (Phase 2) | DONE | Prod deps (npm/package-lock) vs v2/v3 (vite/plugin-react/motion/Playwright). Only additive `--udbhav-ds-industry-*` tokens added; no new runtime dep installed. | None. |
| INT-003 | Prototype test/coverage verification | TODO | Run prototype tests isolated if env supports; record evidence. Do not claim prod coverage from prototype report. | Run isolated. |
| INT-004 | Translation/legal/medical/billing review | TODO | Review v2/v3 i18n flagged strings (legal/medical/billing) before import into prod copy. | Patch risky strings. |
| INT-005 | Foundation UI primitives | DONE (partial) | Drawer focus-trap a11y fix pushed (`3796911`). Dialog focus trap already present. | Motion primitives additive evaluation. |
| INT-006 | Industry theme tokens | DONE (slice) | Added `--udbhav-ds-industry-*` additive tokens to `src/design-system/tokens.css` (10 industries + public/premium). No existing token overwritten. | Build/typecheck/lint pass. |
| INT-007 | Healthcare module (HC-01/02/03/05/07/08/11/12) | DONE | `src/industries/healthcare/{types,state,components,data,index,route}` + `/healthcare` route in App.tsx. Workspaces: CommandCentre, PatientsEMR, AppointmentsOPD, DiagnosticCatalogue, DiagnosticMarketplace, LaboratoryIS, RadiologyIS, FinanceOps, PatientPortal. 155-test diagnostic seed (demo, pending review). Types namespaced; demo localStorage state; DEMONSTRATION watermarks; role-gated clinical records; no real patient data; no automated diagnosis. | HC-04/06/09/10/13 planned. |
| INT-008 | Authenticated app shell | ALREADY_IMPLEMENTED | `src/app/shell/Shell.tsx` + `Sidebar`/`Header` + `WorkspaceProvider` + entitlement gating already exist in `App.tsx`. No duplicate shell needed. | None — preserve; extend only per industry screens. |
| INT-009 | Dashboard merge | TODO | Real workspace metrics only. | Map to `getDashboard`. |
| INT-010 | Pharmacy/regulatory gates | BLOCKED_POLICY | Pharmacy UI exists but activation/compliance gated. | No activation; owner/regulatory decision. |
| INT-011 | Sync/import/hardware/help/legal | BACKEND_REQUIRED / OWNER_DECISION | No fake backends. | Build only after contracts/decisions. |
| INT-012 | Production validation/reporting | TODO | Tests/typecheck/build/smoke/deploy. | After migration slices. |

## Regulatory/policy status
- Pharmacy module locked (P17); no activation claim.
- Healthcare demo-only; synthetic data; DEMONSTRATION watermark; no compliance claims.
- Live Cashfree disabled (sandbox only, D-013).
