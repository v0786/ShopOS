# BACKEND_CONTRACT_MATRIX.md

Purpose: map prototype fixture/service-contract expectations to real ShopOS backend/service contracts. Prototype contract source: `/data/user/0/ai.antigem/files/usr/tmp/opencode/shopos-design-v2/src/services/contracts.ts` (reference only).

| Prototype contract (v2) | Production contract/service | Status | Gap / action | Security notes |
|---|---|---|---|---|
| `AuthServiceContract.startEmailStep/verifyPasswordStep` | `src/features/auth/authService.ts` (`signIn`, `signUp`, `resetPassword`, session) | PARTIAL | Email/password flows wired. No 3-step email-first API; OAuth/MFA/session list/revoke not fully wired. | Keep Supabase Auth server-side; no client-trusted roles. |
| `OrganizationServiceContract` | `src/modules/workspace.ts`, `src/modules/platform/service.ts`, Supabase org/store/membership RPCs | PARTIAL | Workspace provisioning exists; org switch/list/create/invite UI not fully integrated. | Enforce membership/RLS/roles server-side. |
| `SubscriptionServiceContract` (Cashfree annual) | `src/modules/entitlements/service.ts`, `src/modules/entitlements/cashfree.ts` (sandbox) | PARTIAL | Sandbox service exists; no production UI wiring. Cashfree sandbox only per D-013. | No live charges; verify webhook signatures if/when enabled. |
| `PosServiceContract` | `src/modules/sale/service.ts`, grocery POS routes, E06-E09 RPCs | EXISTS | UI uses industry POS; prototype POS UI can be merged visually only. | Server totals/numbering/idempotency required. |
| `CatalogueServiceContract` | `src/modules/catalogue/service.ts` | EXISTS | Need UI route/screen wiring for generic catalogue management. | Tenant/role checks via RLS/RPC. |
| `StockServiceContract` | `src/modules/stock/service.ts` | EXISTS | UI wiring partial in grocery. | No negative stock; audited movements. |
| `CrmServiceContract` | `src/modules/crm/service.ts` | EXISTS | No dedicated route/UI yet. | PII scoped by tenant/RLS. |
| `FinanceServiceContract` | `src/modules/finance/service.ts` | EXISTS | No route/UI yet. | Audited, immutable financial records. |
| `ReportsServiceContract` | `src/modules/reports/service.ts` | EXISTS | Partial reports in grocery returns. | Read-only scoped aggregation. |
| `NotificationServiceContract` | `src/modules/notifications/service.ts` | EXISTS (sandbox) | No route/UI yet. | Consent + sandbox outbox; no live sends. |
| `SyncServiceContract` | no production equivalent | MISSING | Requires local draft queue/conflict model + explicit UX. | Drafts never confirmed transactions. |
| `HardwareServiceContract` | no production equivalent | MISSING | Owner decision/device bridge needed. | No fake device connections. |
| `ImportServiceContract` | no production equivalent | MISSING | Needs validated dry-run/commit jobs. | Validate file type/size/content; tenant scoped. |
| Pharmacy methods (`dispenseMedication`, etc.) | `src/industries/pharmacy/*` + migrations | EXISTS but REGULATED | Keep feature-gated; no activation. | Prescription/schedule/compliance rules required. |
| Repair ticket methods | `src/industries/mobile/*` | EXISTS | Public tracker needs safe scoped lookup contract. | No internal notes/passcodes/PII leakage. |

## Contract rules for migration

- UI may use typed fixtures only in tests/story/demo surfaces explicitly marked non-production.
- Every production screen must bind to an existing service/RPC or be marked BACKEND_REQUIRED.
- Financial actions require server-side confirmation/idempotency; UI loading state is not confirmation.
- Tenant/branch/role authorization enforced by Supabase RLS/RPC; client hides controls only as UX.
