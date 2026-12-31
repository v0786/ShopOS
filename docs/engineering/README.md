# OpenCode implementation field manual
**Audited source:** `8c5d0e16e355ddd8e7134e0e3e6c3839c69a31a9` on main, 2026-12-30 IST. Documentation supplement only. Do not treat this as authorization for any new scope or a replacement for the canonical task board.

## Read in this order (small-model safe)
1. [AGENTS](../../AGENTS.md), [FAST-CONTEXT](../FAST-CONTEXT.md), [OpenCode runbook](../agent-system/OPENCODE.md).
2. [Current baseline and urgent corrections](BASELINE.md), then [task cards](TASK-CARDS.md). Pick **one** eligible slice from [canonical tasks](../tasks.md). Respect dependencies; Q07.02 remains audit-only, Q07 remains REVIEW.
3. [Shared engine and route guide](ENGINEERING-GUIDE.md), then just the selected [industry playbook](INDUSTRIES.md). Check the existing [frontend component registry](../frontend/COMPONENT_REGISTRY.md) and [design intelligence](../frontend/DESIGN_INTELLIGENCE.md) for UI work.
4. Read the relevant current source index and open the indicated file/line, then inspect callers. Use [database/RPC index](index-database.md) for exact definitions, policies, and grants. Use [test index](index-qa.md) for exact test paths and cases.
5. Implement only the selected card, run targeted and full required checks, update evidence and canonical tasks, push verified main. Never mark DONE because a file exists.

### Source lookup (current source, not new requirements)
| Need | Open |
|---|---|
| Entry, auth, route, providers, transport/config | [App map](index-app.md) |
| E01–E18 and auth/service exports | [Engine map](index-engines.md) |
| UI props, components, translations, helpers | [Shared UI map](index-shared.md) |
| Industry exports, props, imports | [Grocery](index-grocery.md), [Mobile](index-mobile.md), [Restaurant](index-restaurant.md), [Clinic](index-clinic.md), [Salon](index-salon.md), [Pharmacy](index-pharmacy.md), [Healthcare demo](index-healthcare.md) |
| Tables, function signatures, RLS, grants/revokes | [SQL index](index-database.md) |
| Actual test declarations | [Test map](index-qa.md) |
| Earlier, more detailed audit | [Q07 source audit](../implementation/Q07-SOURCE-AUDIT.md), [backend](../implementation/Q07-BACKEND.md), [merchant UI](../implementation/Q07-MERCHANT-UI.md), [platform billing](../implementation/Q07-PLATFORM-BILLING.md), [historical source inventory](../implementation/Q07-SOURCE-INVENTORY.md) |

The refreshed AST indexes cover all 222 tracked src TS/TSX files, 1,343 named symbol/variable declaration occurrences (including local state, types), 721 import/re-export occurrences, 523 test/describe declaration occurrences, zero parser diagnostics. SQL index covers 43 migrations, 149 function declarations and 92 table declarations, including repeats/replacements; 596 policy/grant/RLS/drop occurrences (lexical extraction, not effective grants or live objects). Test declarations include suites and are not the number executed. Exact names and line numbers refer to the pinned commit. Do not assume presence means reachable, working or safe. Re-run searches after HEAD changes.

## Execution recipe
```sh
git status --short
git log -5 --oneline
git fetch origin main
git diff --name-only HEAD origin/main
# Ensure current branch and working tree are safe before fast-forwarding; never reset user work.
git rev-parse HEAD
rg -n 'NAME_OF_SYMBOL' src supabase docs/tasks.md
rg -n "rpc\('NAME_OF_RPC'|FUNCTION public.NAME_OF_RPC" src supabase/migrations
npm test -- path/to/actual.test.ts --maxWorkers=2
npm run typecheck
npm run lint
npm test -- --maxWorkers=2
npm run build
git diff --check
git status --short
# stage explicit verified file paths only, then commit, push origin main, compare remote SHA
git ls-remote origin refs/heads/main
```
Read package.json first; npm ci uses the committed package-lock. Build runs tsc, Vite and Brotli, not tests; run tests separately. Vercel build is different (does not typecheck), so deployment success is not QA.

Before editing record task ID, actual paths, owning engine, matching SQL signature, read/write actor/organization/store IDs, existing UI/test patterns, expected behavior and owner/external gates. Reserve migration IDs and shared files with actual collaborators. If no rg installed, use git grep; if a file moved use git ls-files. Don't invent new files as if they exist. A new proposed file must be labeled NEW and justified.

After a refresh, read latest git log, current task and card, reconcile uncommitted work. Do not restart audit. Copy this handoff into the existing agent memory/communication log as appropriate:
- Task / canonical dependencies / evidence baseline:
- Reserved file paths and interfaces:
- Completed behavior / remaining gap:
- Test command, exit code, result and blocked checks:
- Git commit / remote / next task:
- External owner decision (if any):

Security gates: do not use real data, live provider credentials, hosted DB mutations, raw SQL browser bridge, destructive resets, deployment or production activation. Never use app UI visibility as authorization. Keep explicit test cases for cross-tenant, branch-denied, role-denied, invalid payload, replay, transaction rollback, stale/revoked access; financial/stock reconcile. Q09 and DEP03 remain mandatory.
