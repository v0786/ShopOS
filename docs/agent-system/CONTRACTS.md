# Contracts

## DB01 — Canonical schema contract (P03, Phase 0 shared backend)

**Status:** Defined and recorded.  
**Location:** `supabase/contracts/canonical-schema.md`  
**Owner:** Backend / Architect.

Defines the one canonical PostgreSQL schema for all 18 shared engines (E01–E18): entity ownership matrix, composite FK scope (organization_id/store_id), monetary/quantity types (numeric, never float), immutable audit snapshot pattern, RLS default-deny, and canonical migration order. No external schema imported; all tables built against ShopOS's own organization/branch contract.

No further contracts accepted until DB01 is verified on the task board. Subsequent engine contracts (E04–E18) are recorded here as each shared engine task is implemented.

## P00 · Access and testing contracts under review, 23 December 2026

- F04.01 · lead owns `src/data/testDb.ts`. `createTestDb()` creates a fresh in-memory PGlite with all migrations sorted by version and the synthetic seed. `queryAsUser(db, userId, sql, params)` returns rows inside a transaction with a local authenticated identity or anonymous role for null. No remote URL is accepted.
- S03.01 · backend proposes `has_workspace_entitlement(organization, capability)`, `can_access_workspace_application(organization, application)` and `get_workspace_access(organization, store)`. Active membership and branch required for context. Return organization, store, role, effective status, trial and paid deadlines, plan/version, capability keys and export flag. Unknown or expired grants cannot authorize operations. Preserve manager access to owned records on expiry and allow recovery navigation. Use the existing organization subscription clock plus a plan-version link. No checkout, grace period or payment confirmation policy implied.
- A04.01 / E16.01 · backend owns server-only `require_workspace_access(organization, store, capability, allowed_roles)` for trusted commands. It derives the actor and rejects missing authentication (28000) or denied scope (42501). Store may be absent only for organization operations. No browser invocation of internal audit or lock helpers, role escalation or cross-branch reads. Support UI permission, recovery, expired and unavailable states. Read checks never confirm a write. QA tests membership, term, plan version, branch and spoofed identity separately.
