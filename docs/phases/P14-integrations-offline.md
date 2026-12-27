# P14 — Integrations and offline

**Status:** planned; no implementation claimed by this document.  
**Planned owner roles:** BE / FE; orchestrator assigns actual available agents, independent QA verifies.  
**Start condition:** After Z00; adapters and PWA can run separately after relevant tasks; no live integrations before decision.

## 1. Purpose and boundary

Optional selected adapters, physical POS tooling and approved PWA/offline workflows, using shared engines.

**One shared backend architecture:** all phases reuse the E01–E18 services, PostgreSQL/RLS, auth/tenant and typed contracts, design tokens and registry. No duplicate shared logic. Industry-specific records remain bounded to their domain and reference shared IDs. [P00](P00-shared-backend.md) is the shared-backend gate Z00; do not rebuild its completed work. Remaining/post-foundation task IDs: I01, I02, I03, I04, I05.

## 2. What to do and how to build

1. Implement barcode scanning, QR rendering, authorized PDF/CSV/approved Excel and 58/80mm printing; test physical hardware if available.
2. Define payment/messaging/OTP provider contract, approved consent/templates, sandbox credentials, idempotency and retry/replay.
3. Use Vite PWA cache for safe shell only; Dexie or approved alternative for tenant-scoped minimal drafts, logout cleanup and migration.
4. Design allowed sync operations, stable IDs, retry state/conflict UI; trusted server revalidates auth/price/stock/tax/payment before posting.

## 3. Task breakdown and acceptance

Task board [../tasks.md](../tasks.md) is authoritative for actual status and dependencies. This playbook explains its task scope and acceptance; do not track a second status board.

| Task | Dependencies | What to implement | Required evidence |
|---|---|---|---|
| I01 | E07B,Z00 | Printing, barcode and export | Verify scanner and printer targets, PDF/CSV/approved Excel, 58/80mm layout, authorized downloads; physical QA noted if unavailable |
| I02 | E13,E18,Z00 | Messaging/payment/OTP adapter review | Provider decisions, sandbox/test credentials, authorized templates and opt-in; no sending real messages without approval |
| I03 | F03,D03,U01,Z00 | PWA shell and safe drafts | Installability, cache policy excludes sensitive data; IndexedDB draft ownership, logout cleanup, no offline posted records |
| I04 | I03,E06B,E08B,Z00 | POS offline sync contract | Only approved transactions; unique request key, retries, price/stock/auth checks and conflict resolution UI; server authority |
| I05 | I01,I02,I04,Z00 | Integration acceptance | Sandbox messaging/verification as approved, print/scan and retry/conflict/duplicate tests; no production credential changes |

## 4. Shared contracts and integration

Provider adapters E13/E18, E06/08 sync contracts, E17 export/receipt auth; common UI status and error states.

Before editing shared schema, engine or components, notify consumers, agree typed payload/error/auth/transaction semantics in [CONTRACTS.md](../agent-system/CONTRACTS.md) and reserve exact files with one editing owner. Backend authority stays trusted; use typed fixtures only while developing UI, never for integrated acceptance. Follow additive migrations and no cross-tenant data. Record actual uncertainty as blocker, not guessed behavior.

## 5. Reuse strategy

ZXing, node-qrcode, jsPDF, vite-plugin-pwa, Dexie, conditional pinned packages.

Follow [catalogue](../OPEN_SOURCE_REUSE_CATALOG.md) and [reuse execution plan](../implementation/REUSE-EXECUTION.md). Pin actual inspected source/version, verify file-level license/transitive dependencies and security, document permitted exact extraction or original-code decision; no blind clone/merge or license evasion. No upstream UI/auth/DB replacement.

## 6. What not to do

- No offline verified financial transactions or private patient/financial cache by default, no arbitrary provider API calls with real credentials.
- No real notifications without access/consent; QR image never proves payment.
- No separate source of inventory truth or silent sync overwrite.
- Do not implement unrelated PRD extensions or fake test/agent status; no real credentials, production data, destructive action or deployment without owner authorization.
- Do not block an unrelated workstream because this phase is incomplete. Maintain backward compatibility and communicate shared changes.

## 7. QA and definition of done

Install PWA, draft/retry/duplicate/conflict, revoked tenant and logout cache; hardware print/scan, sandbox provider validation, explicit physical test limitations.

Run applicable targeted and actual full checks (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build` when tooling supplies them; integration/E2E per QA plan). Backend-only Phase 0 slices may be tested via real RPC/API and synthetic fixtures, not require industry UI. For final industry/fe flows, prove real UI → trusted service → database behavior. Independent QA records exact commands, environment, outcome and reproduction, fixes retested; critical security/data/financial defects block closure. All phase tasks exit on evidence; explicit deferral needs owner approved scope adjustment.

## 8. Parallel execution and handoff

Work from the single task board. After Z00, start eligible bounded tasks alongside independent phases; at most two implementers and one owner per shared file/migration by default, QA continuous. Parent tasks can split into short child tasks. Share protocol and contract changes; after QA update task/progress/reuse evidence, commit/push main, report blockers and next eligible tasks. No routine phase approval; owner approval remains for source/risk/scope/provider/production decisions where applicable.

Links: [Phase index](README.md), [master plan](../implementation-plan.md), [task board](../tasks.md), [acceptance plan](../implementation/ACCEPTANCE.md), [progress](../implementation/PROGRESS.md).

## 2026-12-28 scope reconstruction
[Operational completeness](../OPERATIONAL-COMPLETENESS.md) and canonical [task board](../tasks.md) supersede narrower historical descriptions for new scope. Keep historical tasks/evidence; Q07 audits gaps before implementation. I06 (BE+FE): Shared scanner and barcode label printer adapters; I07 (BE+FE): Merchant-configurable device registration and storage labels; I08 (BE+FE): Other applicable hardware adapter capability audit; I09 (QA): Physical integration acceptance. One owner per task/file/migration; use dependency and contract locks before parallel dispatch. Do not duplicate shared engines, claim actual hardware or provider evidence from mocks, or activate regulated/production scope without approval. Exact dependencies/status/acceptance in tasks.md only.
