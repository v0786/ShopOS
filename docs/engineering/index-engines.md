# Current source index — engines

Pinned to 8c5d0e16e355ddd8e7134e0e3e6c3839c69a31a9. Static TypeScript AST; line numbers may drift after edits. Use the actual source and its callers. Imports include external modules; symbols include local declarations and types. Not a reachability or semantic proof. See [runbook](README.md).

### [`src/features/auth/authService.ts:1`](../../src/features/auth/authService.ts#L1) (107 lines)

Imports/re-exports: `../../lib/supabase`

Symbols (declarations, not evidence of behavior):
- L3 export `SignUpParams`
- L10 local `buildEmailVerificationRedirect(): string`
- L16 export `authService`

Literal transport calls (dynamic names / SQL strings require reading service):
- L57 `supabase.from(profiles)`


### [`src/modules/catalogue/errors.ts:1`](../../src/modules/catalogue/errors.ts#L1) (42 lines)

Symbols (declarations, not evidence of behavior):
- L9 export `CatalogueError`
- L21 export `catalogueError(message: string, status: number, code: string): CatalogueError`
- L25 export `CatalogueErrorCode`
- L41 export `CatalogueErrorCode`


### [`src/modules/catalogue/service.ts:1`](../../src/modules/catalogue/service.ts#L1) (232 lines)

Imports/re-exports: `./errors`, `./types`, `./validation`

Symbols (declarations, not evidence of behavior):
- L31 local `requireActor(actorId: string \| null \| undefined): string`
- L39 export `createProduct(db: DbClient, actorId: string \| null \| undefined, request: CreateProductRequest): Promise<ProductResponse>`
- L83 export `getProduct(db: DbClient, actorId: string \| null \| undefined, organizationId: string, productId: string): Promise<ProductResponse>`
- L109 export `listProducts(db: DbClient, actorId: string \| null \| undefined, organizationId: string, { isActive }: { isActive?: boolean } = {}): Promise<ProductListResponse>`
- L140 export `updateProduct(db: DbClient, actorId: string \| null \| undefined, request: UpdateProductRequest): Promise<ProductResponse>`
- L207 export `deactivateProduct(db: DbClient, actorId: string \| null \| undefined, organizationId: string, productId: string): Promise<ProductResponse>`


### [`src/modules/catalogue/types.ts:1`](../../src/modules/catalogue/types.ts#L1) (127 lines)

Symbols (declarations, not evidence of behavior):
- L10 export `ProductId`
- L11 export `OrganizationId`
- L12 export `UserId`
- L14 export `CreateProductRequest`
- L33 export `UpdateProductRequest`
- L54 export `ProductResponse`
- L78 export `ProductListResponse`
- L83 export `StockLedgerSummary`
- L97 export `DbClient`
- L102 export `mapProductRow(row: any): ProductResponse`


### [`src/modules/catalogue/validation.ts:1`](../../src/modules/catalogue/validation.ts#L1) (162 lines)

Imports/re-exports: `./errors`, `./types`

Symbols (declarations, not evidence of behavior):
- L13 export `validateName(value: unknown): string`
- L21 export `validateGstRate(value: unknown): number \| null`
- L33 export `validatePrice(value: unknown, field: string): number \| null`
- L45 export `validateSku(value: unknown): string \| null`
- L57 export `validateBarcode(value: unknown): string \| null`
- L69 export `validateGstConsistency(isTaxable: boolean, gstRate: number \| null): void`
- L90 export `validateCreateProduct(request: CreateProductRequest): CreateProductRequest`
- L125 export `validateUpdateProduct(request: UpdateProductRequest): UpdateProductRequest`


### [`src/modules/crm/errors.ts:1`](../../src/modules/crm/errors.ts#L1) (32 lines)

Symbols (declarations, not evidence of behavior):
- L5 export `CrmError`
- L17 export `crmError(message: string, status: number, code: string): CrmError`
- L21 export `CrmErrorCode`
- L31 export `CrmErrorCode`


### [`src/modules/crm/service.ts:1`](../../src/modules/crm/service.ts#L1) (46 lines)

Symbols (declarations, not evidence of behavior):
- L2 export `DbClient`
- L6 export `recordCustomerPayment(db: DbClient, actorId: string \| null \| undefined, input: { organizationId: string storeId: string customerId: string amount: number notes?: string idempotencyKey: string })`
- L33 export `getCustomerStatement(db: DbClient, actorId: string \| null \| undefined, organizationId: string, customerId: string)`


### [`src/modules/crm/types.ts:1`](../../src/modules/crm/types.ts#L1) (78 lines)

Symbols (declarations, not evidence of behavior):
- L11 export `CustomerId`
- L12 export `OrganizationId`
- L13 export `UserId`
- L15 export `CreateCustomerRequest`
- L25 export `UpdateCustomerRequest`
- L36 export `CustomerResponse`
- L50 export `CustomerListResponse`
- L59 export `DbClient`
- L63 export `mapCustomerRow(row: any): CustomerResponse`


### [`src/modules/crm/validation.ts:1`](../../src/modules/crm/validation.ts#L1) (20 lines)

Imports/re-exports: `./errors`

Symbols (declarations, not evidence of behavior):
- L7 export `validateName(value: unknown): string`
- L14 export `validatePhone(value: unknown): string`


### [`src/modules/entitlements/service.ts:1`](../../src/modules/entitlements/service.ts#L1) (32 lines)

Symbols (declarations, not evidence of behavior):
- L2 export `DbClient`
- L6 export `getOrganizationAccessState(db: DbClient, actorId: string \| null \| undefined, organizationId: string)`
- L19 export `hasWorkspaceEntitlement(db: DbClient, actorId: string \| null \| undefined, organizationId: string, featureKey: string): Promise<boolean>`


### [`src/modules/export/route.tsx:1`](../../src/modules/export/route.tsx#L1) (228 lines)

Imports/re-exports: `react`, `../../shared/ui`, `../../shared/patterns`, `../../app/providers/workspace-provider`, `./service`

Symbols (declarations, not evidence of behavior):
- L14 export `ExportRoute()`
- L41 local `handleDownloadStockReport()`
- L59 local `handleDownloadSalesSummary(fromDate: string)`


### [`src/modules/export/service.ts:1`](../../src/modules/export/service.ts#L1) (168 lines)

Imports/re-exports: `../../lib/supabase`

Symbols (declarations, not evidence of behavior):
- L7 export `ExportFormat`
- L10 export `downloadInvoicePdf(organizationId: string, storeId: string, saleId: string, width: '58mm' \| '80mm' = '80mm'): Promise<{ data: string; mimeType: string } \| null>`
- L37 local `padLine(left: string, right: string)`
- L86 export `downloadStockReportCsv(organizationId: string, storeId: string): Promise<{ data: string; mimeType: string } \| null>`
- L126 export `downloadSalesSummaryCsv(organizationId: string, storeId: string, fromDate: string): Promise<{ data: string; mimeType: string } \| null>`
- L162 local `requireAuth(): Promise<string>`

Literal transport calls (dynamic names / SQL strings require reading service):
- L18 `supabase.rpc(get_invoice_snapshot)` named args: `p_organization_id, p_store_id, p_sale_id`
- L92 `supabase.rpc(get_finance_reconciliation)` named args: `p_organization_id, p_store_id`
- L133 `supabase.rpc(get_collections_report)` named args: `p_organization_id, p_store_id`


### [`src/modules/files/service.ts:1`](../../src/modules/files/service.ts#L1) (89 lines)

Symbols (declarations, not evidence of behavior):
- L2 export `DbClient`
- L6 export `ALLOWED_UPLOAD_MIME_TYPES`
- L16 export `MAX_UPLOAD_BYTES`
- L18 export `validateUploadMetadata(organizationId: string, objectPath: string, mimeType: string, sizeBytes: number): void`
- L38 export `registerStorageObject(db: DbClient, actorId: string \| null \| undefined, input: { organizationId: string storeId?: string \| null bucketId: string objectPath: string mimeType: string sizeBytes: number purpose?: 'product_image' \| 'invoice_document' \| 'receipt_document' \| 'purchase_document' \| 'customer_document' \| 'compliance_document' \| 'export' \| 'other' sha256?: strin`
- L75 export `softDeleteStorageObject(db: DbClient, actorId: string \| null \| undefined, organizationId: string, fileId: string, reason = 'Archived by authorized user')`


### [`src/modules/finance/service.ts:1`](../../src/modules/finance/service.ts#L1) (85 lines)

Symbols (declarations, not evidence of behavior):
- L2 export `DbClient`
- L6 export `recordExpense(db: DbClient, actorId: string \| null \| undefined, input: { organizationId: string storeId: string category: string amount: number paymentMethod: 'cash' \| 'upi' \| 'card' \| 'bank_transfer' \| 'other' expenseDate: string description?: string idempotencyKey: string })`
- L37 export `voidExpense(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, expenseId: string, reason: string)`
- L53 export `openCashSession(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, openingCash: number, notes = '')`
- L69 export `closeCashSession(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, sessionId: string, actualClosingCash: number, notes = '')`


### [`src/modules/integrations/service.ts:1`](../../src/modules/integrations/service.ts#L1) (68 lines)

Symbols (declarations, not evidence of behavior):
- L8 export `DbClient`
- L12 export `IntegrationAdapterContract`
- L18 export `recordIntegrationEvent(db: DbClient, actorId: string \| null \| undefined, input: { organizationId: string adapterKey: string direction: 'inbound' \| 'outbound' eventType: string dedupeKey: string payload: Record<string, unknown> })`
- L46 export `verifyWebhookHmacSha256(rawBody: string, secret: string, signatureHex: string): Promise<boolean>`


### [`src/modules/notifications/service.ts:1`](../../src/modules/notifications/service.ts#L1) (65 lines)

Symbols (declarations, not evidence of behavior):
- L5 export `DbClient`
- L9 export `NotificationChannel`
- L11 export `NotificationDeliveryAdapter`
- L22 export `sandboxNotificationAdapter`
- L30 export `enqueueNotification(db: DbClient, actorId: string \| null \| undefined, input: { organizationId: string storeId?: string \| null channel: NotificationChannel recipient: string payload?: Record<string, unknown> dedupeKey: string templateId?: string \| null provider?: 'sandbox' maxAttempts?: number })`


### [`src/modules/payments/cashfree-sandbox.service.ts:1`](../../src/modules/payments/cashfree-sandbox.service.ts#L1) (288 lines)

Imports/re-exports: `../integrations/service`, `../../shared/hash`

Symbols (declarations, not evidence of behavior):
- L25 export `DbClient`
- L29 export `CreateSubscriptionOrderRequest`
- L36 export `CreateSubscriptionOrderResult`
- L45 export `VerifySubscriptionPaymentRequest`
- L59 export `VerifySubscriptionPaymentResult`
- L67 export `CashfreeWebhookInput`
- L76 export `CashfreeWebhookResult`
- L85 local `assertServiceRoleDb(db: DbClient): Promise<void>`
- L97 export `createSubscriptionOrder(db: DbClient, actorId: string \| null \| undefined, req: CreateSubscriptionOrderRequest): Promise<CreateSubscriptionOrderResult>`
- L129 export `verifySubscriptionPayment(db: DbClient, _actorId: string \| null \| undefined, req: VerifySubscriptionPaymentRequest): Promise<VerifySubscriptionPaymentResult>`
- L186 export `handleCashfreeWebhook(db: DbClient, actorId: string \| null \| undefined, input: CashfreeWebhookInput): Promise<CashfreeWebhookResult>`


### [`src/modules/platform/labels.ts:1`](../../src/modules/platform/labels.ts#L1) (37 lines)

Imports/re-exports: `../../shared/tokens`

Symbols (declarations, not evidence of behavior):
- L3 export `platformLabels(locale: Locale)`
- L4 local `label(en: string, hi: string, mr: string)`


### [`src/modules/platform/service.ts:1`](../../src/modules/platform/service.ts#L1) (60 lines)

Imports/re-exports: `../../lib/supabase`

Symbols (declarations, not evidence of behavior):
- L3 export `PlatformWorkspace`
- L17 export `Overview`
- L25 export `Action`
- L29 export `Diagnostics`
- L35 export `PlatformDenied`
- L37 local `request(name: string, args?: Record<string, unknown>): Promise<T>`
- L44 export `hasPlatformAccess()`
- L48 export `getOverview(search: string, offset: number)`
- L52 export `performAction(id: string, action: Action, reason: string)`


### [`src/modules/purchasing/service.ts:1`](../../src/modules/purchasing/service.ts#L1) (129 lines)

Symbols (declarations, not evidence of behavior):
- L2 export `DbClient`
- L6 export `createPurchaseOrder(db: DbClient, actorId: string \| null \| undefined, input: { organizationId: string storeId: string supplierId: string idempotencyKey: string lines: Array<{ productId: string; quantity: number; unitCost: number }> notes?: string })`
- L39 export `receivePurchaseOrder(db: DbClient, actorId: string \| null \| undefined, input: { organizationId: string storeId: string purchaseOrderId: string invoiceNumber: string invoiceDate: string idempotencyKey: string requestHash: string })`
- L68 export `postPurchaseReturn(db: DbClient, actorId: string \| null \| undefined, input: { organizationId: string storeId: string supplierId: string reason: string idempotencyKey: string requestHash: string lines: Array<{ productId: string; quantity: number; unitCost: number }> })`
- L103 export `recordSupplierPayment(db: DbClient, actorId: string \| null \| undefined, input: { organizationId: string storeId: string supplierId: string amount: number notes?: string idempotencyKey: string })`


### [`src/modules/registry.ts:1`](../../src/modules/registry.ts#L1) (159 lines)

Symbols (declarations, not evidence of behavior):
- L8 export `EngineId`
- L13 export `EngineContractDescriptor`
- L23 export `SHARED_ENGINE_REGISTRY`


### [`src/modules/reports/service.ts:1`](../../src/modules/reports/service.ts#L1) (33 lines)

Symbols (declarations, not evidence of behavior):
- L2 export `DbClient`
- L6 export `getFinanceReconciliation(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId?: string \| null)`
- L20 export `getCollectionsReport(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId?: string \| null)`


### [`src/modules/sale/calculation.ts:1`](../../src/modules/sale/calculation.ts#L1) (107 lines)

Imports/re-exports: `../tax/calculation`

Symbols (declarations, not evidence of behavior):
- L14 export `SaleId`
- L15 export `OrganizationId`
- L16 export `StoreId`
- L17 export `UserId`
- L18 export `CustomerId`
- L19 export `TenderMethod`
- L21 export `SaleLineInput`
- L35 export `TenderAllocation`
- L41 export `StockAvailabilityCheck`
- L48 export `validateSaleLines(lines: SaleLineInput[], options: TaxInvoiceOptions = { taxEnabled: true, interState: false, priceTaxMode: 'exclusive' }): TaxInvoiceResult`
- L83 export `checkStockAvailability(db: { query<T = any>(sql: string, params?: any[]): Promise<{ rows: T[] }> }, organizationId: OrganizationId, storeId: StoreId, lines: Array<{ productId: string; quantity: number }>): Promise<StockAvailabilityCheck[]>`


### [`src/modules/sale/service.ts:1`](../../src/modules/sale/service.ts#L1) (231 lines)

Imports/re-exports: `./calculation`

Symbols (declarations, not evidence of behavior):
- L7 export `DbClient`
- L11 export `PostSaleRequest`
- L28 export `PostSaleReturnRequest`
- L42 export `RecordSaleRefundRequest`
- L56 local `requireActor(actorId: string \| null \| undefined)`
- L60 export `postSale(db: DbClient, actorId: string \| null \| undefined, req: PostSaleRequest)`
- L97 export `reconcileSalePayment(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, paymentId: string, externalReference: string)`
- L113 export `postSaleReturn(db: DbClient, actorId: string \| null \| undefined, req: PostSaleReturnRequest)`
- L141 export `recordSaleRefund(db: DbClient, actorId: string \| null \| undefined, req: RecordSaleRefundRequest)`
- L169 export `getInvoiceSnapshot(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, saleId: string)`
- L185 export `formatThermalReceipt(snapshot: { sale: any; lines: any[]; payments: any[] }, shopName: string, width: '58mm' \| '80mm' = '80mm'): string`
- L192 local `padLine(left: string, right: string)`


### [`src/modules/salon/service.ts:1`](../../src/modules/salon/service.ts#L1) (436 lines)

Imports/re-exports: `./types`

Symbols (declarations, not evidence of behavior):
- L30 export `DbClient`
- L35 local `requireActor(actorId: string \| null \| undefined): string`
- L43 local `dbError(err: unknown, fallbackMessage: string): SalonError`
- L74 local `mapServiceRow(row: any): SalonService`
- L87 local `mapStaffRow(row: any): StaffMember`
- L97 local `mapAppointmentRow(row: any): SalonAppointment`
- L113 export `listSalonServices(db: DbClient, actorId: string \| null \| undefined, input: ListSalonServicesInput): Promise<SalonService[]>`
- L146 export `listStaff(db: DbClient, actorId: string \| null \| undefined, input: ListStaffInput): Promise<StaffMember[]>`
- L174 export `listAppointments(db: DbClient, actorId: string \| null \| undefined, input: ListAppointmentsInput): Promise<SalonAppointment[]>`
- L224 export `bookSalonAppointment(db: DbClient, actorId: string \| null \| undefined, input: BookSalonAppointmentInput): Promise<{ appointmentId: string; status: string; startsAt: string; endsAt: string }>`
- L266 export `rescheduleSalonAppointment(db: DbClient, actorId: string \| null \| undefined, input: RescheduleSalonAppointmentInput): Promise<{ appointmentId: string; startsAt: string; endsAt: string }>`
- L293 export `cancelSalonAppointment(db: DbClient, actorId: string \| null \| undefined, input: CancelSalonAppointmentInput): Promise<{ appointmentId: string; status: string }>`
- L323 export `calculatePackageCommission(_db: DbClient, actorId: string \| null \| undefined, input: { organizationId: string; storeId: string; packageId: string; redemptionPrice: number; commissionRate: number }): Promise<{ commission: number; netToProvider: number }>`
- L334 export `redeemPackage(db: DbClient, actorId: string \| null \| undefined, input: { organizationId: string; storeId: string; customerId: string; packageId: string; redeemPrice: number; commissionRate: number; redeemedBy: string }): Promise<{ commission: number; netToProvider: number; packageId: string }>`
- L352 export `processPackageRefund(_db: DbClient, _actorId: string \| null \| undefined, _input: { organizationId: string; storeId: string; packageId: string; refundPrice: number; refundReason: string; refundedBy: string }): Promise<{ commission: number; netRefund: number }>`
- L365 export `listCustomerPackages(db: DbClient, actorId: string \| null \| undefined, input: { organizationId: string; storeId: string; customerId: string; onlyActive?: boolean }): Promise<{ packageId: string; name: string; purchasePrice: number; redeemPrice: number; redeemCount: number; redeemMax: number; isActive: boolean }[]>`
- L386 export `listCustomerAppointments(db: DbClient, actorId: string \| null \| undefined, input: { organizationId: string; storeId: string; customerId: string; status?: 'hold' \| 'booked' \| 'completed' \| 'cancelled' \| 'no_show' }): Promise<SalonAppointment[]>`
- L403 export `setReminderOptIn(db: DbClient, actorId: string \| null \| undefined, input: { organizationId: string; storeId: string; customerId: string; optIn: boolean; grantedBy: string }): Promise<{ success: boolean }>`
- L420 export `getCustomerReminders(db: DbClient, actorId: string \| null \| undefined, input: { organizationId: string; storeId: string; customerId: string; onlyOptIn?: boolean }): Promise<{ appointmentId: string; startsAt: string; endsAt: string; status: string; reminderOptIn: boolean }[]>`


### [`src/modules/salon/types.ts:1`](../../src/modules/salon/types.ts#L1) (111 lines)

Symbols (declarations, not evidence of behavior):
- L7 export `SalonServiceId`
- L8 export `StaffId`
- L9 export `SalonAppointmentId`
- L10 export `OrganizationId`
- L11 export `StoreId`
- L13 export `SalonService`
- L23 export `StaffMember`
- L30 export `SalonAppointment`
- L43 export `BookSalonAppointmentInput`
- L55 export `RescheduleSalonAppointmentInput`
- L63 export `CancelSalonAppointmentInput`
- L70 export `ListSalonServicesInput`
- L75 export `ListStaffInput`
- L81 export `ListAppointmentsInput`
- L90 export `SalonError`
- L95 export `salonError(message: string, status: number, code: string): SalonError`
- L99 export `SalonErrorCode`
- L110 export `SalonErrorCode`


### [`src/modules/scheduling/service.ts:1`](../../src/modules/scheduling/service.ts#L1) (76 lines)

Symbols (declarations, not evidence of behavior):
- L2 export `DbClient`
- L6 export `bookAppointment(db: DbClient, actorId: string \| null \| undefined, input: { organizationId: string storeId: string resourceId: string startsAt: string endsAt: string customerId?: string \| null serviceProductId?: string \| null status?: 'hold' \| 'booked' timezone?: string notes?: string })`
- L44 export `rescheduleAppointment(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, appointmentId: string, newStartsAt: string, newEndsAt: string)`
- L61 export `cancelAppointment(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, appointmentId: string, reason = 'Cancelled')`


### [`src/modules/stock/errors.ts:1`](../../src/modules/stock/errors.ts#L1) (30 lines)

Symbols (declarations, not evidence of behavior):
- L5 export `StockError`
- L17 export `stockError(message: string, status: number, code: string): StockError`
- L21 export `StockErrorCode`
- L29 export `StockErrorCode`


### [`src/modules/stock/service.ts:1`](../../src/modules/stock/service.ts#L1) (180 lines)

Imports/re-exports: `./types`, `./errors`

Symbols (declarations, not evidence of behavior):
- L18 local `requireActor(actorId: string \| null \| undefined): string`
- L25 export `postStockReceipt(db: DbClient, actorId: string \| null \| undefined, request: PostStockReceiptRequest): Promise<PostStockReceiptResponse>`
- L89 export `adjustStockQuantity(db: DbClient, actorId: string \| null \| undefined, request: AdjustStockRequest): Promise<{ adjustmentId: string; quantityOnHand?: number; duplicate: boolean }>`
- L125 export `postStockTransfer(db: DbClient, actorId: string \| null \| undefined, request: StockTransferRequest): Promise<{ transferId: string; duplicate: boolean }>`
- L152 export `getLowStockAlerts(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string)`
- L166 export `getExpiringBatches(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, withinDays = 30)`


### [`src/modules/stock/types.ts:1`](../../src/modules/stock/types.ts#L1) (68 lines)

Symbols (declarations, not evidence of behavior):
- L8 export `StockReceiptId`
- L9 export `ProductId`
- L10 export `OrganizationId`
- L11 export `StoreId`
- L13 export `StockReceiptLineInput`
- L22 export `PostStockReceiptRequest`
- L36 export `PostStockReceiptResponse`
- L44 export `AdjustStockRequest`
- L55 export `StockTransferRequest`
- L65 export `DbClient`


### [`src/modules/tax/calculation.ts:1`](../../src/modules/tax/calculation.ts#L1) (251 lines)

Symbols (declarations, not evidence of behavior):
- L9 export `TaxCategory`
- L10 export `PriceTaxMode`
- L12 export `TaxLineInput`
- L23 export `TaxLineResult`
- L37 export `TaxBreakdownRow`
- L46 export `TaxInvoiceOptions`
- L54 export `TaxInvoiceResult`
- L64 local `PAISE_SCALE`
- L65 local `QTY_SCALE`
- L66 local `RATE_SCALE`
- L69 local `divRoundHalfUp(numerator: bigint, denominator: bigint): bigint`
- L78 local `toScaledBigInt(value: number \| string, scaleDigits: number): bigint`
- L95 local `fromPaise(paise: bigint): number`
- L104 export `roundMoney(value: number): number`
- L109 export `computeTaxLine(input: TaxLineInput, options: TaxInvoiceOptions = { taxEnabled: true, interState: false, priceTaxMode: 'exclusive' }): TaxLineResult`
- L182 export `computeTaxInvoice(lines: readonly TaxLineInput[], options: TaxInvoiceOptions = { taxEnabled: true, interState: false, priceTaxMode: 'exclusive' }): TaxInvoiceResult`


### [`src/modules/workspace/index.ts:1`](../../src/modules/workspace/index.ts#L1) (83 lines)

Imports/re-exports: `../../lib/supabase`

Symbols (declarations, not evidence of behavior):
- L3 export `INDUSTRIES`
- L11 export `ALL_MODULES`
- L20 export `resolveModules(ids: string[], industry?: string)`
- L31 export `Workspace`
- L40 export `ProvisionInput`
- L57 export `Dashboard`
- L63 local `request(name: string, params: Record<string, unknown>): Promise<T>`
- L70 export `listWorkspaces()`
- L74 export `provisionWorkspace(input: ProvisionInput)`
- L78 export `getDashboard(organizationId: string, storeId: string, days: 1 \| 7 \| 30, query: string)`
