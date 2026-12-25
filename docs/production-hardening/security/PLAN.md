# ShopOS — PH-SEC Security Hardening Plan

**Branch:** `hardening/security`  
**Source:** `docs/production-hardening/MASTER-PLAN.md` §PH-SEC  
**Status:** Planning — all 12 tasks UNAUDITED until checked against latest main  
**Owner:** Orchestrator (assigns backend/frontend implementers + independent QA)

## Phase objective

Zero critical vulnerabilities, no cross-tenant leakage, no exposed secrets; security audit logs, dependency scanning, secrets rotation, and secure session handling.

## Requirements audit (against latest main)

| Task | Requirement | Audit status | Evidence |
|------|-------------|--------------|----------|
| SEC-01 | Server-side API keys | TODO | No server-side key vault, no Edge Function key storage pattern, no `service_role` key usage in client code. Supabase anon key is public-only (correct), but no server-side secret management for provider keys. |
| SEC-02 | Distributed rate limiting | TODO | No rate-limit middleware, no Redis-backed rate limiter, no per-IP or per-tenant rate limiting on any endpoint. |
| SEC-03 | Argon2id where application owns password hashing | VERIFIED (NOT_APPLICABLE) | Authentication is Supabase Auth (E01) — password hashing is managed by Supabase, not application-owned. No custom password hashing exists. Verified by inspecting `src/features/auth/authService.ts` which delegates to Supabase Auth. |
| SEC-04 | Secure HttpOnly SameSite cookies | TODO | No cookie configuration visible; Supabase Auth manages session cookies client-side. No explicit Secure/HttpOnly/SameSite cookie enforcement in app code. |
| SEC-05 | SQL injection prevention | PARTIAL | All DB access goes through Supabase client with parameterized queries (`$1`, `$2` bindings). No string-concatenation SQL found. No SQLi-specific test suite. |
| SEC-06 | RBAC | PARTIAL | Roles exist (owner, admin, staff, technician, platform_admin) with RLS policies, but no comprehensive RBAC matrix or role escalation test coverage across all endpoints. |
| SEC-07 | Tenant isolation | PARTIAL | RLS default-deny + composite FK `(organization_id, id)` on all tenant tables. Cross-tenant denial tested in Q02. No tenant leakage test for file storage or edge functions. |
| SEC-08 | CSRF and XSS protection | TODO | No CSRF tokens, no CSRF middleware, no XSS sanitization utilities, no CSP headers. |
| SEC-09 | Content Security Policy | TODO | No CSP headers in `index.html`, no Vite/ server CSP config, no `Content-Security-Policy` meta tag. |
| SEC-10 | Dependency scanning | PARTIAL | CI workflow (`F05`) runs `npm ci` with `0 vulnerabilities` recorded. `npm audit` not explicitly in CI. `oxlint` used for linting. |
| SEC-11 | Security audit logs | PARTIAL | `audit_events` table exists (E16), append-only trigger, cross-tenant denial. No dedicated security-audit log stream, no security-event taxonomy. |
| SEC-12 | Secrets rotation | TODO | No secrets rotation mechanism, no key versioning, no rotation schedule, no secrets manager integration. `.env.example` exists but no rotation docs. |

## Acceptance targets (from MASTER-PLAN §Acceptance and safeguards)

- Zero critical vulnerabilities
- No cross-tenant leakage
- No exposed secrets (service_role keys absent from client bundle)
- Dependency audit clean

## Execution approach

- Tasks run on branch `hardening/security`
- Backend owns: SEC-01, SEC-02, SEC-05, SEC-06, SEC-07, SEC-09, SEC-11, SEC-12
- Frontend owns: SEC-03 (N/A — managed auth), SEC-04, SEC-08, SEC-10
- Independent QA validates each with penetration/negative tests
- Max two concurrent implementers plus independent QA
- Additive only — no existing security control removed

## Tracker

See `docs/production-hardening/security/TRACKER.md` for per-task status.

## Coordination

- Shared with: PH-PERF (rate limiting + caching), PH-REL (audit logs + structured logging), PH-SCALE (stateless servers + rate limiting)
- Coordination file: `docs/production-hardening/AGENT-COORDINATION.md`
