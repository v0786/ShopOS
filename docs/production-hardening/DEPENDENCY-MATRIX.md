# ShopOS — Production Hardening Dependency Matrix

**Source:** `docs/production-hardening/MASTER-PLAN.md`  
**Purpose:** Map cross-phase and cross-task dependencies so work can proceed in parallel where independent.

## Dependency key

- `→` = hard dependency (dependent task cannot reach integrated acceptance until dependency is complete)
- `~` = soft dependency (coordination needed; typed fixtures may be used while backend proceeds)
- `-` = independent (no dependency)

## Intra-phase dependencies

### PH-PERF (performance)
- PERF-02 (pagination) → PERF-05 (N+1 elimination): pagination queries must be join-efficient
- PERF-08 (indexing) ~ PERF-02: indexes support pagination performance
- PERF-10 (bundle splitting) - independent
- PERF-03 (Brotli) - independent
- PERF-04 (image lazy loading) - independent
- PERF-06 (WebP/AVIF) - independent
- PERF-07 (search debounce) - independent
- PERF-01 (Redis caching) ~ PERF-02: cached paginated responses
- PERF-09 (connection pooling) - independent (infrastructure)

### PH-SEC (security)
- SEC-05 (SQLi prevention) → SEC-06 (RBAC): safe queries underpin role enforcement
- SEC-07 (tenant isolation) → SEC-05: parameterized queries + RLS
- SEC-08 (CSRF/XSS) → SEC-09 (CSP): defense-in-depth headers
- SEC-01 (server-side API keys) - independent
- SEC-02 (rate limiting) - independent
- SEC-03 (Argon2id) = NOT_APPLICABLE (managed auth)
- SEC-04 (secure cookies) - independent
- SEC-10 (dependency scanning) - independent
- SEC-11 (audit logs) ~ SEC-07: security events in audit trail
- SEC-12 (secrets rotation) → SEC-01: keys must exist before rotation

### PH-REL (reliability)
- REL-01 (rollback) → REL-04 (backups): rollback needs restore points
- REL-02 (latency monitoring) ~ REL-08 (health checks): monitoring endpoints
- REL-05 (OpenTelemetry) ~ REL-09 (error monitoring): trace + error correlation
- REL-11 (graceful shutdown) - independent
- REL-12 (backup restore testing) → REL-04: need backups to test restore

### PH-UX (ui-ux)
- UX-01 (responsive) → UX-06 (CLS prevention): responsive layouts must not shift
- UX-02 (transitions) → UX-01: motion on responsive breakpoints
- UX-03 (skeletons) - independent
- UX-04 (empty states) → UX-01: responsive empty states
- UX-05 (optimistic UI) ~ PH-BIZ idempotency: optimistic updates need safe replay
- UX-07 (accessibility) → UX-01: responsive accessibility
- UX-08 (mobile-first) → UX-01: mobile-first responsive
- UX-09 (design system) - independent (D01–D04 already done)
- UX-10 (error/offline) ~ PH-REL: offline states match backend offline behavior

### PH-SCALE (scalability)
- SCALE-05 (idempotency) → PH-BIZ BIZ-03 (concurrent billing): safe retries
- SCALE-06 (stateless) → SCALE-02 (horizontal scaling): stateless enables replicas
- SCALE-07 (CDN) → SCALE-03 (load balancing): CDN behind LB
- SCALE-01 (background queues) → SCALE-06: queues need stateless workers
- SCALE-08 (read replicas) → SCALE-06: stateless reads from replicas
- SCALE-09 (load tests) → SCALE-02/03/07: need scaling infra to test

### PH-BIZ (business integrity)
- BIZ-01 (atomic inventory) → E05/E06 shared engines (already DONE in Phase 0)
- BIZ-02 (duplicate invoice) → E07 (already DONE)
- BIZ-03 (concurrent billing) → E06/E08 (already DONE)
- BIZ-04 (payment reconciliation) → E08/E11/E14 (already DONE)
- BIZ-05 (GST accuracy) → E07 (already DONE)
- BIZ-06 (subscription enforcement) → E15 (already DONE)
- BIZ-07 (financial ledger) → E11 (already DONE)
- BIZ-08 (stock reconciliation) → E05/E14 (already DONE)
- BIZ-09 (tenant leakage) → SEC-07 (tenant isolation)
- BIZ-10 (industry acceptance) → all industry E2E tasks (already DONE)

## Inter-phase dependencies

- PH-SEC SEC-07 (tenant isolation) → PH-BIZ BIZ-09 (tenant leakage tests): security underpins integrity
- PH-PERF PERF-01 (Redis caching) → PH-SEC SEC-01: cache keys must not leak tenant data
- PH-SCALE SCALE-07 (CDN) → PH-SEC SEC-09 (CSP): CDN headers + CSP
- PH-REL REL-07 (structured logging) → PH-SEC SEC-11 (audit logs): logging feeds audit
- PH-UX UX-10 (offline states) → PH-SCALE SCALE-01 (background queues): offline sync uses queues

## Dependency summary

| Phase | Tasks with hard deps | Tasks with soft deps | Independent tasks |
|-------|---------------------|---------------------|-------------------|
| PH-PERF | 1 (PERF-02) | 2 (PERF-01, PERF-08) | 7 |
| PH-SEC | 2 (SEC-06, SEC-07) | 2 (SEC-11, SEC-12) | 7 (incl. SEC-03 N/A) |
| PH-REL | 2 (REL-01, REL-12) | 2 (REL-02, REL-05) | 8 |
| PH-UX | 1 (UX-01) | 2 (UX-05, UX-10) | 7 |
| PH-SCALE | 2 (SCALE-02, SCALE-08) | 3 (SCALE-01, SCALE-05, SCALE-09) | 5 |
| PH-BIZ | 0 (all built on Phase 0 DONE engines) | 1 (BIZ-09 → SEC-07) | 9 |

## Execution guidance

- Tasks marked independent can start immediately on their phase branch
- Hard dependencies must complete (QA-approved + committed) before dependent task reaches integrated acceptance
- Soft dependencies allow parallel work with typed fixtures / coordinated contracts
- No phase is gated behind another phase — all six run concurrently
- Existing ShopOS development (S04, Q05, Q06, DEP02–04) continues independently on `main`
