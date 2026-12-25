# ShopOS — PH-SEC Security Hardening Tracker

**Branch:** `hardening/security`  
**Plan:** `docs/production-hardening/security/PLAN.md`

## Task status summary

| Task | Requirement | Status | Owner | Files | Tests | Git | Blocker | Next |
|------|-------------|--------|-------|-------|-------|-----|---------|------|
| SEC-01 | Server-side API keys | TODO | — | — | — | — | — | Key vault design |
| SEC-02 | Distributed rate limiting | TODO | — | — | — | — | — | Rate-limit middleware |
| SEC-03 | Argon2id password hashing | VERIFIED (NOT_APPLICABLE) | QA | `docs/production-hardening/security/PLAN.md` | N/A | — | — | Supabase Auth manages password hashing; no application-owned hashing |
| SEC-04 | Secure HttpOnly SameSite cookies | TODO | — | — | — | — | — | Cookie config |
| SEC-05 | SQL injection prevention | PARTIAL | — | `src/modules/*/service.ts` | — | — | SQLi test suite | Parameterized query audit |
| SEC-06 | RBAC | PARTIAL | — | `supabase/migrations/20261013000001*` | — | — | Full RBAC matrix | Role escalation tests |
| SEC-07 | Tenant isolation | PARTIAL | — | RLS policies across migrations | Q02 tests | — | File storage leakage tests | Cross-tenant RLS audit |
| SEC-08 | CSRF and XSS protection | TODO | — | — | — | — | — | CSRF tokens + sanitization |
| SEC-09 | Content Security Policy | TODO | — | — | — | — | — | CSP headers |
| SEC-10 | Dependency scanning | PARTIAL | — | `.github/workflows/ci.yml` | — | — | `npm audit` in CI | Add audit step |
| SEC-11 | Security audit logs | PARTIAL | — | `audit_events` table, E16 | — | — | Security event taxonomy | Audit event categories |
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
