# Contracts

## DB01 — Canonical schema contract (P03, Phase 0 shared backend)

**Status:** Defined and recorded.  
**Location:** `supabase/contracts/canonical-schema.md`  
**Owner:** Backend / Architect.

Defines the one canonical PostgreSQL schema for all 18 shared engines (E01–E18): entity ownership matrix, composite FK scope (organization_id/store_id), monetary/quantity types (numeric, never float), immutable audit snapshot pattern, RLS default-deny, and canonical migration order. No external schema imported; all tables built against ShopOS's own organization/branch contract.

No further contracts accepted until DB01 is verified on the task board. Subsequent engine contracts (E04–E18) are recorded here as each shared engine task is implemented.
