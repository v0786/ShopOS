# UDBHAV ShopOS — Security Baseline

**Status:** Required design controls; implementation must be re-verified during rebuild.

## Trust boundaries
- Browser input, route parameters, local storage, and client-side role state are untrusted.
- Authenticated identity is not equivalent to tenant membership or branch permission.
- PostgreSQL constraints, RLS, grants, and trusted server/database operations enforce authorization.
- Platform operator privileges are separate from business roles.

## Tenant and branch isolation
- Every tenant-owned record is linked to a business/tenant.
- Branch-scoped records reference a branch belonging to the same tenant.
- Composite constraints prevent cross-tenant references.
- RLS policies derive access from authenticated identity and trusted membership records.
- Test reads and writes across two tenants, unassigned branches, inactive users, and each role boundary.

## Privileged operations
- Keep service-role keys, database passwords, webhook secrets, and payment credentials server-side.
- Use least-privilege grants.
- Review every SECURITY DEFINER function for fixed safe search_path, authorization checks, ownership, and execute grants.
- Verify payment webhooks cryptographically and make handlers idempotent.
- Audit role changes, refunds, voids, stock adjustments, exports, and sensitive-record access.

## Sensitive data
Clinic and other sensitive modules require a separate least-privilege review, access audit, retention policy, and consent/legal review before activation. Do not expose sensitive details in logs, analytics, URLs, or error messages.

## Data protection and operations
- Use HTTPS and secure provider configuration.
- Define backup frequency, retention, restore testing, incident response, and credential rotation before production.
- Avoid logging secrets or unnecessary personal data.
- Validate and normalize all external input.
- Apply rate limits and abuse controls to authentication, public endpoints, and webhooks.

## Current rebuild state
The previous application source and Edge Function source were removed from the rebuild branch. This means previous client-side and function-level controls are not currently implemented in the branch. The historical SQL migrations remain available for audit; their presence is not proof that the hosted project has the same schema or that all policies are correct.

No production security certification is claimed. Complete the schema/RLS audit in Phase 1 and implement/test the controls in subsequent phases. Do not apply hosted changes without explicit approval.
