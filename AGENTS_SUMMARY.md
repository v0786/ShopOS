# ShopOS + Ruflo Integration — Working Plan

## Quick Start Each Session
1. `ruflo-launcher doctor` ✅ (already verified)
2. `ruflo memory store -k "shopos-session-$(date +%s)" --value "tasks: G04,R03,R04,C02,S02,PH01,DEP01; last-updated: $(date)"` 
3. Ruflo MCP ready — `.mcp.json` configured in OpenCode

## Task Assignment Workflow
1. **Pick task** from priority: G04(Remaining grocery E2E) → R03(KOT/KDS) → R04(Split bills) → R05(Restaurant acceptance) → C02-C05(Clinic) → L02-L04(Salon) → S02(Payment) → DEP01-DEP04(Gates)
2. **Ruflo analysis**: `ruflo mcp start` then ask Ruflo: "Analyze task G04 for ShopOS: remaining grocery E2E acceptance, dependencies, acceptance criteria, related engines E04-E08, related tasks G03,G02,U05"
3. **General subagent** implements with Ruflo-enhanced prompt: includes context from memory, related engine contracts, related task dependencies
4. **QA subagent** (separate session) validates independently using QA.md prompts
5. **Findings stored**: `ruflo memory store -k "G04-findings" --value "summary...` 
6. **Update tasks.md** on completion

## Ruflo Prompt Templates for ShopOS

### For Code Generation (services, adapters, modules)
```
ShopOS Ruflo task: [TASK_ID] [TASK_NAME]
Remaining phases: P02-P16 eligible after Z00 gate
Related engines: E04 catalogue, E05 stock, E06 sale, E07 tax, E08 payments
Related tasks: [dependency tasks from tasks.md]
Acceptance: [criteria from tasks.md]
Engine contracts: [from CONTRACTS.md]
Output: service.ts module, test fixture, migration if needed
Remember: sql.js WASM memory backend; no native modules on android-arm64
```

### For Architecture/Contract Analysis
```
ShopOS Ruflo analysis: [ENGINE] [what to analyze]
Scope: [which related engines, tasks]
Check: RPC signatures, migration order, FK contracts, RLS policies, idempotency
Related: [related engines, related tasks, owner decisions D-013..D-016]
Output: contract analysis, migration adjustments, acceptance test additions
```

### For QA/Validation
```
ShopOS QA validation: [TASK_ID] [what to validate]
Scope: [related engines, related tasks, acceptance criteria]
Test types: [unit, integration, E2E, RLS, edge cases]
Remember: prior findings in .swarm/memory.db; no fabrications; report actual results only
Output: test cases, test failures, acceptance verdict
```

### For Task Decomposition & Dependency Analysis
```
ShopOS task decomposition: [TASK_ID] [parent task]
Break into: [child sub-tasks based on tasks.md structure]
Dependencies: [from tasks.md dependency matrix]
Owner assignment: [max 2 concurrent implementers]
Acceptance: [from tasks.md]
Output: child task IDs, dependency map, ownership map
```

## Examples in Practice

### Example 1: G04 Grocery E2E Acceptance
```
User: "Help me with G04 grocery E2E acceptance"
Ruflo: Analyzes G04 → G03,U05,Z00 dependencies
Ruflo recalls: prior grocery adapter work (G01-G03), related RPCs (E04-E08)
Ruflo generates: task breakdown, test scenarios, acceptance criteria
General agent: Implements grocery e2e tests, service modules
QA agent: Validates RLS, test coverage, edge cases
Result: G04 progress, updated tasks.md, memory retained
```

### Example 2: R03 KOT/KDS and Kitchen Workflow
```
User: "Help with R03 KOT/KDS kitchen workflow"
Ruflo: Recalls restaurant workflow patterns from prior sessions
Ruflo analyzes: Related engines E06 sale, E07 tax, E12 scheduling, E18 integration
Ruflo generates: KOT/KDS module design, ticket flow, kitchen prep state machine
General agent: Implements KOT/KDS module, ticket system
QA agent: Validates concurrent table changes, cancel/reprint semantics
Result: R03 progress, workshop patterns retained in memory
```

### Example 3: C02 Clinic Privacy & Consent Design
```
User: "Help with C02 clinic privacy and consent design"
Ruflo: Recalls clinic privacy patterns (P10-clinic-c01-privacy-design.md)
Ruflo analyzes: Related C03-C05, E16 audit, E17 files, Z00 gate
Ruflo generates: Data minimization design, consent flow, retention policy
General agent: Implements privacy module, consent flow, audit logging
QA agent: Validates cross-tenant denial, privacy audit, immutable records
Result: C02 progress, privacy design retained in memory
```

## Memory-Powered Pattern Recognition
Over sessions, Ruflo's learning system will:
- Remember which Grocery patterns succeeded/failed (G01-G04)
- Remember which restaurant workflows worked (R01-R05)
- Remember clinic privacy designs that passed validation (C02-C05)
- Remember owner decisions D-013..D-016 and gate statuses
- Remember test coverage patterns that passed
- Remember integration points that worked between phases

This accumulates across sessions, making each new task easier.

## Session Example (Actual Commands)

```
# Start of session
ruflo memory store -k "active-task" --value "G04 grocery E2E acceptance - starting"
# (Ruflo retains this; next session can recall)

# During session - General agent implements
# During session - QA agent validates independently

# End of session
ruflo memory store -k "G04-completion" --value "G04 done: tests added, service module, RLS validated; next: R03"
# Next session recalls: G04-completion patterns
```

## Coordination with Two Implementers
Ruflo's swarm system coordinates:
- Agent A gets exclusive ownership of task subset
- Agent B gets exclusive ownership of complementary subset
- Both report to shared .swarm/memory.db
- Ruflo prevents overlapping edits
- Handoff recorded in communication log

## Final Notes
- **Branch**: feature/ruflo-integration (ready for owner merge)
- **Owner authorization**: Required for main merge
- **ShopOS checks**: typecheck/lint/build still pass
- **No production code modified**: Ruflo infrastructure separate
- **Memory persists**: .swarm/memory.db across all sessions
- **Start with Very Easy tasks**: G04, R01, S02, I02, C01, PH01, DEP01

## Commands Summary
- `ruflo-launcher doctor` - Verify setup
- `ruflo memory store -k "key" --value "value"` - Store pattern
- `ruflo memory retrieve -k "key"` - Recall pattern
- `ruflo mcp start` - Start MCP server (already configured)
- `ruflo metaharness score` - Get harness health score
- Task selection from tasks.md priority overlay