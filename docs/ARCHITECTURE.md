# UDBHAV ShopOS — Architecture Baseline

**Status:** Target architecture for clean rebuild  
**Style:** Modular monolith  
**Primary data store:** PostgreSQL via Supabase  
**Client direction:** TypeScript web application, responsive and PWA-capable

## 1. Architecture decisions

1. Start with a modular monolith. Deploying one coherent product is simpler and safer than operating microservices prematurely.
2. PostgreSQL is authoritative for business data and transactional invariants.
3. Supabase Auth may provide identity; tenant membership and permissions must be validated independently.
4. Use typed domain modules and explicit service/repository boundaries.
5. Keep industry-specific behavior inside industry modules.
6. Use additive database migrations and preserve historical migration files.
7. Do not select libraries or framework versions until the foundation phase verifies compatibility, maintenance, and build constraints.
8. Keep provider integrations behind adapters.

## 2. Logical layers

### Client and experience
- Application shell, navigation, route guards, design tokens, responsive layouts.
- Feature screens and reusable interaction components.
- Typed client services; no direct business-critical calculations hidden in UI components.

### Universal core
- Identity/session
- Tenant/business context
- Branch context
- Memberships, roles, permissions
- Module registry and configuration
- Audit and notifications

### Shared business engines
- Catalog and pricing
- Inventory and stock ledger
- Purchasing and suppliers
- Sales, invoices, returns
- Payments, allocations, refunds, reconciliation
- Customers and ledgers
- Expenses and cash operations
- Reporting and exports

### Industry modules
Each module declares:
- Stable module identifier and version
- Required shared-engine capabilities
- Routes/navigation metadata
- Permissions
- Configuration schema
- Domain services and data model extensions
- Tests and migration requirements

Modules may depend on shared engines; shared engines must not import industry modules.

### Integration adapters
Payment providers, WhatsApp, printers, GST-related services, file storage, email/SMS, and accounting exports. Each adapter has explicit configuration, secrets handling, retries, logging, and failure behavior.

## 3. Dependency direction

`UI -> application use cases -> domain services/contracts -> infrastructure adapters -> Supabase/PostgreSQL`

Industry modules may call shared-engine contracts. Shared engines must not depend on presentation components or industry-specific implementations. The core must not contain sprawling `if industry === ...` branches.

## 4. Multi-tenancy and authorization

- Every tenant-owned table has a non-null tenant/business reference or an explicitly documented global scope.
- Branch-owned records include a branch reference and enforce that the branch belongs to the same tenant.
- Composite foreign keys or equivalent database constraints prevent cross-tenant references.
- RLS policies derive access from authenticated identity and trusted membership/role records.
- The browser cannot grant itself access by submitting a tenant ID, branch ID, role, or owner flag.
- Service-role credentials are server-only.
- Platform administration is separated from business roles.
- Tests include both allowed and denied access paths.

## 5. Transaction design

Sales, returns, payments, payment allocations, inventory movements, purchase receiving, and stock transfers are transactional workflows. Prefer database functions/RPC for operations requiring atomic multi-table writes. Use idempotency keys for retried requests and webhook events. Posted records are corrected through reversals/adjustments, not silent overwrites.

## 6. Data and API rules

- Use UUID identifiers unless a documented compatibility requirement says otherwise.
- Store money as integer minor units or fixed-precision numeric values; choose one consistent model per domain and document currency handling.
- Store timestamps in UTC; render in the business timezone.
- Validate input at every trust boundary.
- Use database constraints for invariants that must hold regardless of client behavior.
- Paginate large collections and avoid unbounded queries.
- Do not expose internal database errors or secrets to users.

## 7. Offline and synchronization

Offline support is feature-scoped, not a blanket promise. Start with safe read caching and explicitly queued low-risk operations. Every queued write needs a stable idempotency key, user/tenant/branch binding, expiry policy, retry behavior, and conflict strategy. Financial posting and inventory mutation remain online-only until a tested synchronization design is approved.

## 8. Testing strategy

- Unit tests for domain calculations and validation.
- Integration tests for services and transaction boundaries.
- PostgreSQL/PGlite tests for constraints, RLS, RPC, and migration behavior where compatible.
- End-to-end tests for critical user journeys.
- Security tests for cross-tenant, cross-branch, role, and inactive-membership denial.
- Regression tests for every bug fix.

## 9. Rebuild implementation status

The previous frontend source, package manifests, and Supabase Edge Function source were removed from branch `rebuild/clean-foundation`. Supabase migrations, config, and seed data remain. No replacement runtime stack has yet been installed. The foundation phase must choose and document the exact versions and restore a minimal runnable app before feature development.
