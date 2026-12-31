# Shared engines, UI, routing and data contract guide
Pinned to 8c5d0e1; exact signature and import lookup: [engine index](index-engines.md), [source UI index](index-shared.md), [migration index](index-database.md). Existing [phase P05](../phases/P05-shared-business-engines.md) and [canonical schema](../../supabase/contracts/canonical-schema.md) remain authoritative.

## Architecture: where to edit
- Entry `src/main.tsx` → `src/app/App.tsx` (AppRoutes / WorkspaceRoute) → `src/app/router.tsx` (RouterProvider/useNavigate/usePathname) → Shell/Header/Sidebar in `src/app/shell/`. No external router and no separate SPA needed.
- `src/features/auth/authService.ts` (authService) → `src/lib/supabase.ts` (getSupabase, anon-key lazy singleton); `src/config/env.ts` public env only. Never expose service-role or create a SQL proxy. `src/lib/dbClient.ts` createSupabaseDbClient has execute_sql fallback and positional params wrapper: NOT a production contract. Use real named Supabase RPCs and RLS reads; DbClient SQL helpers are test/library paths unless a safe transport is verified.
- `src/app/providers/workspace-provider.tsx` WorkspaceProvider/useWorkspace → `src/modules/workspace/index.ts` listWorkspaces, provisionWorkspace, getDashboard, resolveModules. Scope through context workspace.organization.id and store.id, reload on shopos.workspace-changed, cancel stale responses on context change. UI context is not trusted by SQL.
- `src/modules/registry.ts` SHARED_ENGINE_REGISTRY is a descriptor (not router or proof of function availability). Compare each RPC name against latest SQL, especially replacements, overloads and grants. `src/shared/rbac.ts` can/roleActions only client gating; backend authority via require_workspace_access, has_org_role, has_store_access, auth.uid, actual RLS and entitlement.
- APIs in this snapshot use Supabase RPC and table query builders; no tracked api/ or supabase/functions/ server endpoints. A future privileged provider operation requires a reviewed server-side boundary, not a browser secret.

## Actual routes and integration points
| Path | Entry/export | Guard |
|---|---|---|
| /, /login, /register, /forgot-password, /verify-email | AppRoutes → LandingScreen, SignInScreen, CreateAccountScreen, ForgotPasswordScreen, VerifyEmailScreen in src/design-system/screens/ | unauthenticated, email verification marker informational |
| /platform | src/app/routes/platform.tsx PlatformRoute | hasPlatformAccess via src/modules/platform/service.ts, no merchant membership required |
| /onboarding | src/app/routes/onboarding.tsx OnboardingRoute | authenticated, missing workspace or explicit path |
| /grocery, /grocery/pos, /grocery/returns | src/industries/grocery/{route,pos.route,returns.route}.tsx, GroceryRoute/GroceryPosRoute/GroceryReturnsRoute | grocery + active access + stock/sales modules |
| /mobile | src/industries/mobile/route.tsx MobileRoute | mobile + active access + catalogue |
| /restaurant | src/industries/restaurant/route.tsx RestaurantRoute | restaurant + active access + catalogue |
| /menu/t/:qrToken | src/app/routes/menu/index.tsx CustomerMenuRoute | public before merchant shell; QR/guest/session security is DB boundary |
| /clinic | src/industries/clinic/route.tsx ClinicRoute | clinic + active access |
| /healthcare | src/industries/healthcare/route.tsx HealthcareRoute | DEV + clinic + active access; synthetic only |
| /salon | src/industries/salon/route.tsx SalonRoute | salon + active access + appointments |
| /pharmacy | src/industries/pharmacy/route.tsx PharmacyRoute | pharmacy + active access; regulated production still blocked |
| fallback | src/app/routes/dashboard.tsx DashboardRoute | WorkspaceRoute |

To add route: coordinate single owner of App.tsx and Sidebar.tsx; use LazyRoute with explicit exportName; workspace/industry/module checks in route dispatch and SQL; add tests in src/app/App.routes.test.tsx, workspace.integration.test.tsx and appropriate industry test. Public QR is intentionally separate from merchant routes; never grant global anonymous reads to make it work.

## E01–E18 reuse table
Paths are relative to repository root. Calls listed are existing symbols; verify signature from source or SQL index and inspect later migration replacements before binding. PGlite helper services using DbClient take db/query arguments; don't import them into browser blindly.
| Engine | Code and symbols | SQL authority / test anchor |
|---|---|---|
| E01 auth | src/features/auth/authService.ts authService; src/design-system/screens/AuthShell.tsx | foundation migration 20261013000001; src/app/workspace.integration.test.tsx |
| E02 tenancy | src/modules/workspace/index.ts listWorkspaces/provisionWorkspace; WorkspaceProvider | create_organization_with_store, provision_workspace, list_workspaces; src/modules/workspace/workspace.test.ts |
| E03 roles | src/shared/rbac.ts can, roleActions | has_org_role, has_store_access, require_workspace_access; src/data/database.test.ts, src/shared/rbac.test.ts |
| E04 catalogue | src/modules/catalogue/service.ts createProduct/getProduct/listProducts/updateProduct/deactivateProduct; validation.ts validateCreateProduct/validateUpdateProduct | create_product, products, measurement_units; src/data/database.test.ts |
| E05 stock | src/modules/stock/service.ts postStockReceipt/adjustStockQuantity/postStockTransfer/getLowStockAlerts/getExpiringBatches | post_stock_receipt, consume_stock_batches, set_inventory_batch_quarantine, inventory_batches; src/data/eligible-lot-stock.test.ts, grocery.test.ts |
| E06 sale | src/modules/sale/service.ts postSale; calculation.ts validateSaleLines/checkStockAvailability | post_sale/post_sale_core; sale_lines, sales; src/data/financial.test.ts |
| E07 invoice/tax | src/modules/tax/calculation.ts computeTaxLine/computeTaxInvoice/roundMoney; sale/service.ts getInvoiceSnapshot/formatThermalReceipt | get_invoice_snapshot, sale_invoices; src/modules/tax/calculation.test.ts |
| E08 tender/refund | src/modules/sale/service.ts reconcileSalePayment/postSaleReturn/recordSaleRefund | reconcile_sale_payment, post_sale_return, record_sale_refund; src/data/financial.test.ts |
| E09 CRM | src/modules/crm/service.ts recordCustomerPayment/getCustomerStatement | upsert_customer, customer_ledger_entries, get_customer_balance, record_customer_payment; src/data/crm.test.ts |
| E10 supplier | src/modules/purchasing/service.ts createPurchaseOrder/receivePurchaseOrder/postPurchaseReturn/recordSupplierPayment | purchase_orders, supplier_ledger_entries; src/data/financial.test.ts |
| E11 finance | src/modules/finance/service.ts recordExpense/voidExpense/openCashSession/closeCashSession | expenses, cash_sessions; src/data/financial.test.ts |
| E12 scheduling | src/modules/scheduling/service.ts bookAppointment/rescheduleAppointment/cancelAppointment | service_resources, appointments, advisory overlap lock; src/data/clinic.test.ts, salon.test.ts |
| E13 notifications | src/modules/notifications/service.ts enqueueNotification/sandboxNotificationAdapter | consent + outbox; src/data/notifications.test.ts; sandbox only |
| E14 reports | src/modules/reports/service.ts getFinanceReconciliation/getCollectionsReport | get_finance_reconciliation/get_collections_report; src/data/financial.test.ts |
| E15 entitlements | src/modules/entitlements/service.ts getOrganizationAccessState/hasWorkspaceEntitlement; src/modules/payments/cashfree-sandbox.service.ts createSubscriptionOrder/verifySubscriptionPayment/handleCashfreeWebhook | get_workspace_access, organization_subscriptions, subscription_plan_versions, 20261231000003 authority; src/modules/payments/cashfree-sandbox.test.ts, src/data/platform.test.ts |
| E16 audit | supabase/migrations/20261227000001_secure_audit.sql | audit_events, immutable write controls; src/data/database.test.ts |
| E17 files | src/modules/files/service.ts validateUploadMetadata/registerStorageObject/softDeleteStorageObject | file_objects, register/archive RPC; src/data/files.test.ts; no public patient bucket |
| E18 integrations | src/modules/integrations/service.ts recordIntegrationEvent/verifyWebhookHmacSha256 | integration_adapters/events; src/modules/phase0.integration.test.ts; sandbox only |

For stock/sale/payment use atomic named RPC, never write aggregate stock directly or derive authoritative price/tax from client. Scope request hash and idempotency key to actor/tenant/branch and immutable payload; avoid generic helper if SQL expects UUID keys. Reuse E05 for business stock, E06/E08 for billing/return, E12 for resource appointments; do not merge patient or internal platform data into general CRM.

## Reusable UI and implementer checklist
Read src/shared/ui/index.ts before any imports. Canonical Button, DataTable, Dialog, Field (TextField/SelectField), Feedback (StatusBadge/NotificationBanner), Tabs, Skeleton, Transitions, LazyImage. src/shared/patterns/index.ts and StatePanel.tsx for workflow states, validation/formatters/shortcuts. src/shared/tokens.ts, theme.ts and src/app/app.css control --udbhav-* tokens; src/shared/i18n/translations.ts EN/HI/MR and i18n/format.ts; reuse existing semantic tokens. src/design-system/ui and design-system/tokens.css are a second UI family; migration under D05, not a third new family. Existing healthcare Primitives are demo-only. For signatures use [UI index](index-shared.md) and source.
1. Find real caller and current props; extend backwards compatibly and update tests in src/shared/ui/ui.test.tsx, patterns/patterns.test.tsx and relevant UI suites.
2. Screen gets tenant/branch context, calls typed service, displays loading/empty/denied/error, success from actual response. Handle reload, stale context and duplicate click; don't fake mutation success.
3. Reuse shared tokens and i18n. Test 360/390/768/1024/1440 widths, keyboard/focus, reduced motion. POS/KDS critical workflow minimal motion.
4. Verify server constraints, RLS, grant/revoke, and test PGlite with two tenants; hosted Supabase parity remains separately gated. Use src/data/testDb.ts createTestDb/queryAsUser/withTestIdentity; no URL or real patient data.
