# ShopOS — PH-PERF Performance Optimization Plan

**Branch:** `hardening/performance`  
**Source:** `docs/production-hardening/MASTER-PLAN.md` §PH-PERF  
**Status:** Planning — all 10 tasks UNAUDITED until checked against latest main  
**Owner:** Orchestrator (assigns backend/frontend implementers + independent QA)

## Phase objective

Improve standard API P95 latency under 300ms under a documented workload; improve Core Web Vitals (LCP <=2.5s, CLS <=0.1, INP <=200ms) for the ShopOS frontend.

## Requirements audit (against latest main)

| Task | Requirement | Audit status | Evidence |
|------|-------------|--------------|----------|
| PERF-01 | Redis caching and invalidation | TODO | No Redis client, cache layer, or invalidation logic in `src/`, `supabase/`, or CI config. |
| PERF-02 | Server-side pagination | PARTIAL | Pagination exists only in `src/app/routes/platform.tsx` (pageSize=25, offset-based). Not applied to dashboard, industry list views, or API endpoints generally. |
| PERF-03 | Brotli compression | TODO | No Brotli/Compression middleware in Vite config, no server compression config, no `.br` asset handling. |
| PERF-04 | Image lazy loading | TODO | No `loading="lazy"` on images, no IntersectionObserver-based lazy loading, no image optimization pipeline. |
| PERF-05 | N+1 query elimination | TODO | No query analysis, no join-eager-loading patterns, no N+1 detection in tests or code review. |
| PERF-06 | WebP/AVIF optimization | TODO | No image conversion pipeline, no WebP/AVIF output, no responsive image handling. |
| PERF-07 | Search debounce | TODO | No debounce utility used in search inputs; `strpos` literal search in dashboard is server-side but client-side search has no debounce. |
| PERF-08 | Database indexing | PARTIAL | Migrations create indexes on tenant/branch lookup columns (per PROGRESS.md DB04), but no index audit, no EXPLAIN ANALYZE, no missing-index detection. |
| PERF-09 | Connection pooling | TODO | PGlite test harness only; no production connection pooling (PgBouncer/pg_pool) config, no pooled Supabase client. |
| PERF-10 | Bundle optimization and code splitting | TODO | Vite build exists with no code-splitting config, no dynamic imports for routes, no bundle size budget, no tree-shaking verification. |

## Acceptance targets (from MASTER-PLAN §Acceptance and safeguards)

- Standard API P95 under 300ms under a documented workload
- LCP <= 2.5s, CLS <= 0.1, INP <= 200ms
- Record baseline, workload, evidence and limitations per task
- No million-user claim without measured capacity

## Execution approach

- Tasks run on branch `hardening/performance`
- Backend owns: PERF-01, PERF-02, PERF-05, PERF-08, PERF-09
- Frontend owns: PERF-03, PERF-04, PERF-06, PERF-07, PERF-10
- Independent QA validates each with benchmarks before/after
- Max two concurrent implementers (per AGENTS.md) plus independent QA
- Additive only — no existing feature removed or rewritten

## Tracker

See `docs/production-hardening/performance/TRACKER.md` for per-task status, owner, files, tests, and commit evidence.

## Coordination

- Shared with: PH-SEC (no overlap — caching must not leak tenant data), PH-SCALE (caching + CDN interact)
- Coordination file: `docs/production-hardening/AGENT-COORDINATION.md`
- Master tracker: `docs/production-hardening/MASTER-TRACKER.md`
