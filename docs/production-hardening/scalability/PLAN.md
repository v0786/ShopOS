# ShopOS — PH-SCALE Scalability Plan

**Branch:** `hardening/scalability`  
**Source:** `docs/production-hardening/MASTER-PLAN.md` §PH-SCALE  
**Status:** Planning — all 10 tasks UNAUDITED until checked against latest main  
**Owner:** Orchestrator (assigns backend/frontend implementers + independent QA)

## Phase objective

Support horizontal scaling, stateless servers, background queues, load balancing, circuit breakers, idempotency, CDN, read replicas, load/stress tests, tenant resource limits — without million-user claims without measured capacity.

## Requirements audit (against latest main)

| Task | Requirement | Audit status | Evidence |
|------|-------------|--------------|----------|
| SCALE-01 | Background queues | PARTIAL | E13 notification outbox (`notification_outbox`, `enqueue_notification`) exists as a sandbox queue pattern. No general-purpose background job queue. |
| SCALE-02 | Horizontal scaling | TODO | No horizontal scaling config, no stateless deployment topology, no replica configuration. |
| SCALE-03 | Load balancing | TODO | No load balancer config, no reverse proxy, no health-check-based routing. |
| SCALE-04 | Circuit breakers | TODO | No circuit breaker pattern, no fallback handling, no dependency circuit protection. |
| SCALE-05 | Idempotency keys | PARTIAL | E05–E08 use `idempotency_key` + `request_hash` for replay detection. Verified in financial tests. Not universal across all mutations. |
| SCALE-06 | Stateless servers | PARTIAL | Supabase client is stateless; no server-side session state in app code. Auth sessions handled by Supabase Auth. |
| SCALE-07 | CDN | TODO | No CDN config, no edge caching, no asset CDN URLs, no origin shield. |
| SCALE-08 | Read replicas when justified | TODO | No read replica setup, no read/write splitting, no replica lag monitoring. |
| SCALE-09 | Load and stress tests | PARTIAL | `src/data/performance.test.ts` exists with benchmarks (concurrent sales, tax reconciliation). Not a full load/stress suite. |
| SCALE-10 | Tenant resource limits | TODO | No tenant quotas, no rate limits per tenant, no resource enforcement, no tenant tier limits. |

## Acceptance targets (from MASTER-PLAN §Acceptance and safeguards)

- No million-user claim without measured capacity
- Record baseline, workload, evidence and limitations
- Load and stress tests with measurable results

## Execution approach

- Tasks run on branch `hardening/scalability`
- Backend owns: SCALE-01, SCALE-02, SCALE-03, SCALE-04, SCALE-05, SCALE-06, SCALE-08, SCALE-10
- Frontend owns: SCALE-07 (CDN asset references)
- Independent QA validates with load/stress tests
- Max two concurrent implementers plus independent QA
- Additive only

## Tracker

See `docs/production-hardening/scalability/TRACKER.md` for per-task status.

## Coordination

- Shared with: PH-PERF (caching + CDN), PH-REL (monitoring + health checks), PH-SEC (rate limiting)
- Coordination file: `docs/production-hardening/AGENT-COORDINATION.md`
