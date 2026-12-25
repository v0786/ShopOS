# ShopOS — Independent Parallel Production Hardening

Owner direction: all six phases may run concurrently, alongside existing development. No sequential phase gates. 64 candidate tasks; all are UNAUDITED until checked against latest main. This is planning only.

## Execution rules
Pull latest main and read AGENTS.md and existing architecture, business rules and trackers. Orchestrator plans and delegates; frontend and backend agents implement; independent QA verifies. Use existing three workers or additional teams within resource limits. Use separate branches/worktrees, coordinate shared files and migrations centrally, and serialize integration into main. Only real task-level dependencies may block work. Classify tasks VERIFIED, PARTIAL, TODO, BLOCKED or NOT_APPLICABLE with evidence. Do not rebuild verified features. Agents communicate directly. For each task: audit, implement, test, independent QA, update docs and memory, commit, push, integrate into main, verify remote main, mark complete, assign next available task. Never mark complete on failed push. Preserve existing features and owner policies. Request approval for paid infrastructure, credentials, irreversible actions and critical business decisions.

## PH-PERF — Performance Optimization
Branch: `hardening/performance`

| Task | Requirement | Status |
|---|---|---|
| PERF-01 | Redis caching and invalidation | UNAUDITED |
| PERF-02 | Server-side pagination | UNAUDITED |
| PERF-03 | Brotli compression | UNAUDITED |
| PERF-04 | Image lazy loading | UNAUDITED |
| PERF-05 | N+1 query elimination | UNAUDITED |
| PERF-06 | WebP/AVIF optimization | UNAUDITED |
| PERF-07 | Search debounce | UNAUDITED |
| PERF-08 | Database indexing | UNAUDITED |
| PERF-09 | Connection pooling | UNAUDITED |
| PERF-10 | Bundle optimization and code splitting | UNAUDITED |

## PH-SEC — Security Hardening
Branch: `hardening/security`

| Task | Requirement | Status |
|---|---|---|
| SEC-01 | Server-side API keys | UNAUDITED |
| SEC-02 | Distributed rate limiting | UNAUDITED |
| SEC-03 | Argon2id where application owns password hashing | UNAUDITED |
| SEC-04 | Secure HttpOnly SameSite cookies | UNAUDITED |
| SEC-05 | SQL injection prevention | UNAUDITED |
| SEC-06 | RBAC | UNAUDITED |
| SEC-07 | Tenant isolation | UNAUDITED |
| SEC-08 | CSRF and XSS protection | UNAUDITED |
| SEC-09 | Content Security Policy | UNAUDITED |
| SEC-10 | Dependency scanning | UNAUDITED |
| SEC-11 | Security audit logs | UNAUDITED |
| SEC-12 | Secrets rotation | UNAUDITED |

## PH-REL — Reliability and Observability
Branch: `hardening/reliability`

| Task | Requirement | Status |
|---|---|---|
| REL-01 | Automated deployment rollback | UNAUDITED |
| REL-02 | P50/P95/P99 latency monitoring | UNAUDITED |
| REL-03 | API timeouts | UNAUDITED |
| REL-04 | Automated backups | UNAUDITED |
| REL-05 | OpenTelemetry tracing | UNAUDITED |
| REL-06 | Integration tests | UNAUDITED |
| REL-07 | Structured logging | UNAUDITED |
| REL-08 | Health and readiness checks | UNAUDITED |
| REL-09 | Error monitoring | UNAUDITED |
| REL-10 | Disaster recovery | UNAUDITED |
| REL-11 | Graceful shutdown | UNAUDITED |
| REL-12 | Backup restoration testing | UNAUDITED |

## PH-UX — UI/UX Optimization
Branch: `hardening/ui-ux`

| Task | Requirement | Status |
|---|---|---|
| UX-01 | Responsive layouts | UNAUDITED |
| UX-02 | Smooth transitions | UNAUDITED |
| UX-03 | Skeleton loaders | UNAUDITED |
| UX-04 | Empty states | UNAUDITED |
| UX-05 | Optimistic UI with failure recovery | UNAUDITED |
| UX-06 | Layout shift prevention | UNAUDITED |
| UX-07 | Accessibility | UNAUDITED |
| UX-08 | Mobile-first optimization | UNAUDITED |
| UX-09 | Consistent design system | UNAUDITED |
| UX-10 | Error and offline states | UNAUDITED |

## PH-SCALE — Scalability
Branch: `hardening/scalability`

| Task | Requirement | Status |
|---|---|---|
| SCALE-01 | Background queues | UNAUDITED |
| SCALE-02 | Horizontal scaling | UNAUDITED |
| SCALE-03 | Load balancing | UNAUDITED |
| SCALE-04 | Circuit breakers | UNAUDITED |
| SCALE-05 | Idempotency keys | UNAUDITED |
| SCALE-06 | Stateless servers | UNAUDITED |
| SCALE-07 | CDN | UNAUDITED |
| SCALE-08 | Read replicas when justified | UNAUDITED |
| SCALE-09 | Load and stress tests | UNAUDITED |
| SCALE-10 | Tenant resource limits | UNAUDITED |

## PH-BIZ — Business Integrity
Branch: `hardening/business-integrity`

| Task | Requirement | Status |
|---|---|---|
| BIZ-01 | Atomic inventory transactions | UNAUDITED |
| BIZ-02 | Duplicate invoice prevention | UNAUDITED |
| BIZ-03 | Concurrent billing protection | UNAUDITED |
| BIZ-04 | Payment reconciliation | UNAUDITED |
| BIZ-05 | GST accuracy | UNAUDITED |
| BIZ-06 | Subscription enforcement | UNAUDITED |
| BIZ-07 | Financial ledger integrity | UNAUDITED |
| BIZ-08 | Stock reconciliation | UNAUDITED |
| BIZ-09 | Tenant leakage tests | UNAUDITED |
| BIZ-10 | Industry acceptance tests | UNAUDITED |

## Acceptance and safeguards
Targets: standard API P95 under 300ms under a documented workload; LCP <=2.5s, CLS <=0.1, INP <=200ms; zero critical vulnerabilities, cross-tenant leakage or duplicate payments; 99.9% availability objective; all critical workflow tests pass. Verify typecheck, lint, unit/integration/E2E tests, build, dependency audit, financial integrity, load tests, restore, rollback and accessibility. Redis is never the financial source of truth. Never optimistically confirm payment or stock. Do not replace managed authentication hashing or duplicate managed compression/load balancing. No million-user claim without measured capacity. Record baseline, workload, evidence and limitations.

## Documentation and reporting
Maintain independent PLAN.md and TRACKER.md under docs/production-hardening/{performance,security,reliability,ui-ux,scalability,business-integrity}/ plus MASTER-TRACKER.md, DEPENDENCY-MATRIX.md, AGENT-COORDINATION.md and PRODUCTION-ACCEPTANCE.md. This master plan is the initial source for generating those files. Report totals, statuses, agents, changed files, tests, security findings, benchmarks, commit hashes and remote push status per phase.
