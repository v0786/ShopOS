# P02 — Design system

**Status** · D01–D04 complete. See [accessibility evidence](../implementation/D04.md) and [component contracts](../design.md#component-contracts-for-industry-adapters).
Frontend and shared component owners implemented the changes. Independent QA verified the shared controls.
**Start condition:** D01 design contract may be planned during P00; component implementation after Z00 and tooling.

## 1. Purpose and boundary

Deliver the one original Udbhav design and reusable components for all five dashboards and Super Admin.

**One shared backend architecture:** all phases reuse the E01–E18 services, PostgreSQL/RLS, auth/tenant and typed contracts, design tokens and registry. No duplicate shared logic. Industry-specific records remain bounded to their domain and reference shared IDs. [P00](P00-shared-backend.md) is the shared-backend gate Z00; do not rebuild its completed work. Remaining/post-foundation task IDs: D01, D02, D03, D04.

## 2. What to do and how to build

1. Define tokens, typography, spacing, responsive breakpoints, light/dark, accessible color/contrast and original branding.
2. Implement primitives, forms, data tables, dialogs, tabs, navigation elements, toasts, status indicators and POS-focused keyboard/touch patterns.
3. Design states for loading, empty, validation, pending, permission denied, offline and sync conflict; use en/hi/mr locale files.
4. Document Figma-like interaction contracts in design.md, component APIs and reuse rules; validate actual mobile/tablet/desktop layout.

## 3. Task breakdown and acceptance

Task board [../tasks.md](../tasks.md) is authoritative for actual status and dependencies. This playbook explains its task scope and acceptance; do not track a second status board.

| Task | Dependencies | What to implement | Required evidence |
|---|---|---|---|
| D01 | — | Design tokens and responsive layout contracts | Approved visual direction mapped to colors, typography, spacing, breakpoints, light/dark; no vendor UI |
| D02 | D01,F03,Z00 | Shared UI primitives | Accessible buttons, fields, dialogs, tables, tabs, notifications; keyboard/focus states and responsive tests |
| D03 | D02,Z00 | Workflow patterns and localization | Form validation, POS keyboard/touch, loading/error/empty/offline/permission states; en/hi/mr translations |
| D04 | D03,Z00 | Shared dashboard, POS and form accessibility review | Keyboard, screen-reader labels, narrow phone/tablet/desktop review, contrast; document acceptance |

## 4. Shared contracts and integration

Publish design tokens, component props, interaction states and localization keys for all FE owners.

Before editing shared schema, engine or components, notify consumers, agree typed payload/error/auth/transaction semantics in [CONTRACTS.md](../agent-system/CONTRACTS.md) and reserve exact files with one editing owner. Backend authority stays trusted; use typed fixtures only while developing UI, never for integrated acceptance. Follow additive migrations and no cross-tenant data. Record actual uncertainty as blocker, not guessed behavior.

## 5. Reuse strategy

Use approved permissive primitives only when needed; FullCalendar standard packages for E12 views if approved; no external UI designs.

Follow [catalogue](../OPEN_SOURCE_REUSE_CATALOG.md) and [reuse execution plan](../implementation/REUSE-EXECUTION.md). Pin actual inspected source/version, verify file-level license/transitive dependencies and security, document permitted exact extraction or original-code decision; no blind clone/merge or license evasion. No upstream UI/auth/DB replacement.

## 6. What not to do

- No vendor dashboards, exact external screens or separate theme systems per industry.
- No decorative data or mock functions presented as real.
- No client-side authorization or financial validation as sole security.
- Do not implement unrelated PRD extensions or fake test/agent status; no real credentials, production data, destructive action or deployment without owner authorization.
- Do not block an unrelated workstream because this phase is incomplete. Maintain backward compatibility and communicate shared changes.

## 7. QA and definition of done

Keyboard navigation, focus, labels, contrast, responsiveness, language fallback, long text and workflow usability.

Run applicable targeted and actual full checks (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build` when tooling supplies them; integration/E2E per QA plan). Backend-only Phase 0 slices may be tested via real RPC/API and synthetic fixtures, not require industry UI. For final industry/fe flows, prove real UI → trusted service → database behavior. Independent QA records exact commands, environment, outcome and reproduction, fixes retested; critical security/data/financial defects block closure. All phase tasks exit on evidence; explicit deferral needs owner approved scope adjustment.

## 8. Parallel execution and handoff

Work from the single task board. After Z00, start eligible bounded tasks alongside independent phases; at most two implementers and one owner per shared file/migration by default, QA continuous. Parent tasks can split into short child tasks. Share protocol and contract changes; after QA update task/progress/reuse evidence, commit/push main, report blockers and next eligible tasks. No routine phase approval; owner approval remains for source/risk/scope/provider/production decisions where applicable.

Links: [Phase index](README.md), [master plan](../implementation-plan.md), [task board](../tasks.md), [acceptance plan](../implementation/ACCEPTANCE.md), [progress](../implementation/PROGRESS.md).

## 2026-12-28 scope reconstruction
[Operational completeness](../OPERATIONAL-COMPLETENESS.md) and canonical [task board](../tasks.md) supersede narrower historical descriptions for new scope. Keep historical tasks/evidence; Q07 audits gaps before implementation. D05 (FE): Shared inner components and responsive design gaps. One owner per task/file/migration; use dependency and contract locks before parallel dispatch. Do not duplicate shared engines, claim actual hardware or provider evidence from mocks, or activate regulated/production scope without approval. Exact dependencies/status/acceptance in tasks.md only.
