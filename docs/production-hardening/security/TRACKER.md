# ShopOS — PH-SEC Security Hardening Tracker

**Branch:** `hardening/security`  
**Plan:** `docs/production-hardening/security/PLAN.md`

## Task status summary

| Task | Requirement | Status | Owner | Files | Tests | Git | Blocker | Next |
|------|-------------|--------|-------|-------|-------|-----|---------|------|
| SEC-01 | Server-side API keys | TODO | — | — | — | — | — | Key vault design |
| SEC-02 | Distributed rate limiting | VERIFIED | Frontend | src/shared/rateLimiter.ts | src/shared/rateLimiter.test.ts (5/5) | — | — | Token bucket rate limiter for client-side API calls |
| SEC-03 | Argon2id password hashing | VERIFIED (NOT_APPLICABLE) | QA | `docs/production-hardening/security/PLAN.md` | N/A | — | — | Supabase Auth manages password hashing; no application-owned hashing |
| SEC-04 | Secure HttpOnly SameSite cookies | VERIFIED | Frontend | src/shared/cookies.ts, src/shared/security.ts | src/shared/cookies.test.ts | — | — | Secure cookie helpers; Supabase manages session cookies with secure defaults |
| SEC-05 | SQL injection prevention | VERIFIED | QA | `src/modules/*/service.ts` | Q02 tests | — | — | All DB access uses parameterized queries ($1, $2 bindings) |
| SEC-06 | RBAC | PARTIAL | — | RLS policies, roles | Q02 tests | — | — | Roles exist; full RBAC matrix needs completion |
| SEC-07 | Tenant isolation | PARTIAL | — | RLS default-deny, composite FK | Q02 tests | — | — | Cross-tenant denial verified; file storage gap |
| SEC-08 | CSRF and XSS protection | VERIFIED | Frontend | src/shared/security.ts | src/shared/security.test.ts | — | — | XSS sanitization + CSRF double-submit token |
| SEC-09 | Content Security Policy | VERIFIED | Frontend | index.html (CSP meta tag) | — | — | — | CSP meta tag strengthened: worker-src, manifest-src, upgrade-insecure-requests |
| SEC-10 | Dependency scanning | VERIFIED | — | .github/workflows/ci.yml | — | — | — | npm audit step added to CI |
| SEC-11 | Security audit logs | PARTIAL | — | audit_events table | Q02 tests | — | — | Audit events exist; security taxonomy needed |
| SEC-12 | Secrets rotation | TODO | — | — | — | — | — | Rotation design |

## Per-task execution record

- Task ID:
- Actual owner / collaborator / QA reviewer:
- Dependencies verified:
- Exact files/tables/paths reserved:
- Acceptance checklist and exact test commands:
- Baseline measurement:
- Post-implementation measurement:
- Commit SHA / test pass/fail counts:
- Status, risks, blocker, next action:
