# P04 — Auth, tenancy and staff

**Status:** planned; no implementation claimed by this document.  
**Planned owner roles:** BE / FE; orchestrator assigns actual available agents, independent QA verifies.  
**Start condition:** A01 when F03/DB02 are ready; subsequent tasks depend on A01/A02/A03.

## 1. Purpose and boundary

Implement the shared user identity, workspace/branch tenancy and staff permission system during Phase 0.

**One shared backend architecture:** all phases reuse the E01–E18 services, PostgreSQL/RLS, auth/tenant and typed contracts, design tokens and registry. No duplicate shared logic. Industry-specific records remain bounded to their domain and reference shared IDs. [P00](P00-shared-backend.md) is the shared-backend gate Z00; do not rebuild its completed work. Phase 0 task IDs in this phase: A01, A02, A03, A04. No separate post-foundation build; compatible extensions or fixes only when needed.

## 2. What to do and how to build

1. Supabase Auth sign-up/sign-in/reset/session refresh/logout; server identity and safe public browser keys only.
2. Implement transactional organization + first branch + owner membership provisioning; return typed workspace/branch context and enforce authorized switching.
3. Invite/accept staff, branch assignments, predefined/custom roles where approved, deactivate and revoke access; audit changes.
4. Test direct DB/RPC/Storage access for owner, staff, inactive member, different branch/tenant and platform admin.

## 3. Task breakdown and acceptance

Task board [../tasks.md](../tasks.md) is authoritative for actual status and dependencies. This playbook explains its task scope and acceptance; do not track a second status board.

| Task | Dependencies | What to implement | Required evidence |
|---|---|---|---|
| A01 | F03,DB02 | E01 auth/session lifecycle | Supabase sign-up/sign-in/reset/verification/logout/session; no privileged client keys |
| A02 | A01,DB02 | E02 workspace + branch creation/switching | One atomic create org/branch/owner transaction; only authorized workspace/branch selection |
| A03 | A02 | E03 staff, roles and branch permissions | Invite/accept/deactivate; least privilege and server role checks; inactive user denied |
| A04 | A03,DB04 | Authorization integration gate | Prove two tenant and multi-branch isolation; route guards are UX only, API and RLS enforce access |

## 4. Shared contracts and integration

E01–E03 auth API/session, tenant IDs, branch and role checks; frontend shell later consumes these.

Before editing shared schema, engine or components, notify consumers, agree typed payload/error/auth/transaction semantics in [CONTRACTS.md](../agent-system/CONTRACTS.md) and reserve exact files with one editing owner. Backend authority stays trusted; use typed fixtures only while developing UI, never for integrated acceptance. Follow additive migrations and no cross-tenant data. Record actual uncertainty as blocker, not guessed behavior.

## 5. Reuse strategy

Historical ShopOS auth contracts; hackathon-starter/Corteza reference only, no auth import.

Follow [catalogue](../OPEN_SOURCE_REUSE_CATALOG.md) and [reuse execution plan](../implementation/REUSE-EXECUTION.md). Pin actual inspected source/version, verify file-level license/transitive dependencies and security, document permitted exact extraction or original-code decision; no blind clone/merge or license evasion. No upstream UI/auth/DB replacement.

## 6. What not to do

- Do not add custom duplicate auth, client role claims, another tenant system or bypass RLS for convenience.
- Never expose service-role key or log credentials.
- No second platform-admin role model inside tenant membership.
- Do not implement unrelated PRD extensions or fake test/agent status; no real credentials, production data, destructive action or deployment without owner authorization.
- Do not block an unrelated workstream because this phase is incomplete. Maintain backward compatibility and communicate shared changes.

## 7. QA and definition of done

Authorized positive cases and denied ID manipulation, role escalation, revoked member, cross-tenant access; audit and cache invalidation contract.

Run applicable targeted and actual full checks (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build` when tooling supplies them; integration/E2E per QA plan). Backend-only Phase 0 slices may be tested via real RPC/API and synthetic fixtures, not require industry UI. For final industry/fe flows, prove real UI → trusted service → database behavior. Independent QA records exact commands, environment, outcome and reproduction, fixes retested; critical security/data/financial defects block closure. All phase tasks exit on evidence; explicit deferral needs owner approved scope adjustment.

## 8. Parallel execution and handoff

Work from the single task board. After Z00, start eligible bounded tasks alongside independent phases; at most two implementers and one owner per shared file/migration by default, QA continuous. Parent tasks can split into short child tasks. Share protocol and contract changes; after QA update task/progress/reuse evidence, commit/push main, report blockers and next eligible tasks. No routine phase approval; owner approval remains for source/risk/scope/provider/production decisions where applicable.

Links: [Phase index](README.md), [master plan](../implementation-plan.md), [task board](../tasks.md), [acceptance plan](../implementation/ACCEPTANCE.md), [progress](../implementation/PROGRESS.md).

## 2026-12-28 scope reconstruction
[Operational completeness](../OPERATIONAL-COMPLETENESS.md) and canonical [task board](../tasks.md) supersede narrower historical descriptions for new scope. Keep historical tasks/evidence; Q07 audits gaps before implementation. A05 (BE+SEC): Internal staff identity and permissions boundary. One owner per task/file/migration; use dependency and contract locks before parallel dispatch. Do not duplicate shared engines, claim actual hardware or provider evidence from mocks, or activate regulated/production scope without approval. Exact dependencies/status/acceptance in tasks.md only.
