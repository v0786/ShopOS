# Current source index — grocery

Pinned to 8c5d0e16e355ddd8e7134e0e3e6c3839c69a31a9. Static TypeScript AST; line numbers may drift after edits. Use the actual source and its callers. Imports include external modules; symbols include local declarations and types. Not a reachability or semantic proof. See [runbook](README.md).

### [`src/industries/grocery/components.tsx:1`](../../src/industries/grocery/components.tsx#L1) (520 lines)

Imports/re-exports: `react`, `../../shared/ui`, `../../shared/ui/Field`, `../../shared/ui/DataTable`, `../../shared/ui/Feedback`, `./types`

Symbols (declarations, not evidence of behavior):
- L16 export `GroceryProductRow`
- L26 export `GroceryCatalogue({ products, onAdd, }: { products: GroceryProductRow[] onAdd: () => void })`
- L86 export `GroceryUnitPicker({ value, onChange, }: { value: GroceryUnit onChange: (unit: GroceryUnit) => void })`
- L109 export `GroceryAddProduct({ onSave, }: { onSave: (product: { name: string sku: string \| null barcode: string \| null unit: GroceryUnit hsn: string retailPrice: number wholesalePrice: number \| null isLooseItem: boolean tracksBatch: boolean tracksExpiry: boolean }) => void })`
- L137 local `handleSave(e: React.FormEvent)`
- L272 export `GroceryReceiptPayload`
- L285 export `GroceryStockReceipt({ products, onComplete, }: { products: GroceryProductRow[] onComplete: (receipt: GroceryReceiptPayload) => void })`
- L305 local `addLine()`
- L309 local `removeLine(id: string)`
- L314 local `handleSubmit(e: React.FormEvent)`
- L489 export `GroceryExpiryAlerts({ batches, }: { batches: Array<{ productName: string batchNumber: string expiryDate: string quantity: number unit: GroceryUnit }> })`


### [`src/industries/grocery/index.ts:1`](../../src/industries/grocery/index.ts#L1) (69 lines)

Imports/re-exports: `./types`, `./service`, `./service.supabase`, `./pos.service`, `./returns.service`, `./components`, `./pos.components`, `./returns.components`


### [`src/industries/grocery/pos.components.tsx:1`](../../src/industries/grocery/pos.components.tsx#L1) (686 lines)

Imports/re-exports: `react`, `../../shared/ui`, `../../shared/ui/DataTable`, `../../shared/patterns`, `./types`, `./pos.service`, `../../app/providers/workspace-provider`, `../../modules/sale/service`

Symbols (declarations, not evidence of behavior):
- L24 export `PosCartItem`
- L40 export `PosCart`
- L47 export `PosSaleResult`
- L54 local `TENDER_METHODS`
- L56 export `GroceryPos()`
- L304 local `handleKeyDown(e: KeyboardEvent)`


### [`src/industries/grocery/pos.route.tsx:1`](../../src/industries/grocery/pos.route.tsx#L1) (6 lines)

Imports/re-exports: `./pos.components`

Symbols (declarations, not evidence of behavior):
- L4 export `GroceryPosRoute()`


### [`src/industries/grocery/pos.service.ts:1`](../../src/industries/grocery/pos.service.ts#L1) (267 lines)

Imports/re-exports: `../../lib/supabase`, `../../modules/sale/calculation`

Symbols (declarations, not evidence of behavior):
- L9 export `TenderMethod`
- L11 local `requireAuth(): Promise<string>`
- L18 export `lookupProductByBarcode(organizationId: string, barcode: string)`
- L40 export `lookupProductBySku(organizationId: string, sku: string)`
- L62 export `searchProducts(organizationId: string, query: string, limit = 10)`
- L85 export `getProductStock(organizationId: string, storeId: string, productId: string)`
- L115 export `postGrocerySale(request: { organizationId: string storeId: string customerId?: string \| null lines: Array<{ productId: string quantity: number unitPrice: number discountAmount?: number taxRate: number isTaxable: boolean inventoryUnitId?: string \| null }> tenders: TenderAllocation[] interState?: boolean })`
- L172 export `getGroceryInvoiceSnapshot(organizationId: string, storeId: string, saleId: string)`
- L193 local `generateRequestHash(request: { organizationId: string storeId: string customerId?: string \| null lines: Array<{ productId: string quantity: number unitPrice: number discountAmount?: number taxRate: number isTaxable: boolean inventoryUnitId?: string \| null }> tenders: TenderAllocation[] interState?: boolean }, idempotencyKey: string): Promise<string>`
- L223 export `calculateLineTotals(lines: Array<{ quantity: number unitPrice: number discountAmount?: number taxRate: number isTaxable: boolean }>)`
- L256 export `QUICK_TENDER_AMOUNTS`
- L259 export `TENDER_METHOD_LABELS`

Literal transport calls (dynamic names / SQL strings require reading service):
- L24 `supabase
    .from(products)`
- L46 `supabase
    .from(products)`
- L69 `supabase
    .from(products)`
- L92 `supabase
    .from(store_inventory)`
- L152 `supabase.rpc(post_sale)` named args: `p_organization_id, p_store_id, p_customer_id, p_idempotency_key, p_request_hash, p_lines, p_tenders, p_inter_state, p_draft_id`
- L179 `supabase.rpc(get_invoice_snapshot)` named args: `p_organization_id, p_store_id, p_sale_id`


### [`src/industries/grocery/returns.components.tsx:1`](../../src/industries/grocery/returns.components.tsx#L1) (630 lines)

Imports/re-exports: `react`, `../../shared/ui`, `../../shared/ui/Field`, `../../shared/ui/DataTable`, `../../shared/patterns`, `./types`, `./returns.service`, `../../app/providers/workspace-provider`

Symbols (declarations, not evidence of behavior):
- L25 export `Disposition`
- L27 export `ReturnLineItem`
- L41 export `SalePayment`
- L49 export `SaleForReturn`
- L60 export `GroceryReturns()`


### [`src/industries/grocery/returns.route.tsx:1`](../../src/industries/grocery/returns.route.tsx#L1) (6 lines)

Imports/re-exports: `./returns.components`

Symbols (declarations, not evidence of behavior):
- L4 export `GroceryReturnsRoute()`


### [`src/industries/grocery/returns.service.ts:1`](../../src/industries/grocery/returns.service.ts#L1) (413 lines)

Imports/re-exports: `../../lib/supabase`, `../../modules/sale/calculation`

Symbols (declarations, not evidence of behavior):
- L10 local `requireAuth(): Promise<string>`
- L17 export `postGrocerySaleReturn(request: { organizationId: string storeId: string saleId: string reason: string lines: Array<{ saleLineId: string quantity: number disposition: 'restock' \| 'damaged' \| 'write_off' }> })`
- L57 export `recordGrocerySaleRefund(request: { organizationId: string storeId: string saleId: string paymentId: string amount: number refundMethod: TenderMethod externalReference?: string reason: string saleReturnId?: string \| null })`
- L97 export `getSaleForReturn(organizationId: string, storeId: string, saleId: string)`
- L120 export `getPurchaseOrderForReturn(organizationId: string, storeId: string, purchaseOrderId: string)`
- L160 export `GroceryPurchaseReturnRequest`
- L186 export `postGroceryPurchaseReturn(request: GroceryPurchaseReturnRequest)`
- L274 export `getExpiringBatchesReport(organizationId: string, storeId: string, withinDays = 30)`
- L295 export `getLowStockReport(organizationId: string, storeId: string)`
- L324 export `getSalesReport(organizationId: string, storeId: string, _fromDate?: string, _toDate?: string)`
- L356 export `getCollectionsReport(organizationId: string, storeId: string, _fromDate?: string, _toDate?: string)`
- L379 export `getSupplierLedger(organizationId: string, storeId: string, supplierId?: string)`
- L407 local `generateRequestHash(request: any, idempotencyKey: string): Promise<string>`

Literal transport calls (dynamic names / SQL strings require reading service):
- L35 `supabase.rpc(post_sale_return)` named args: `p_organization_id, p_store_id, p_sale_id, p_reason, p_idempotency_key, p_request_hash, p_lines`
- L75 `supabase.rpc(record_sale_refund)` named args: `p_organization_id, p_store_id, p_sale_id, p_payment_id, p_amount, p_refund_method, p_external_reference, p_reason, p_idempotency_key, p_request_hash, p_sale_return_id`
- L104 `supabase
    .from(sales)`
- L127 `supabase
    .from(purchase_orders)`
- L213 `supabase
      .from(purchase_orders)`
- L234 `supabase
      .from(purchase_order_lines)`
- L256 `supabase.rpc(post_purchase_return)` named args: `p_organization_id, p_store_id, p_supplier_id, p_reason, p_idempotency_key, p_request_hash, p_lines`
- L281 `supabase.rpc(get_expiring_batches)` named args: `p_organization_id, p_store_id, p_within_days`
- L301 `supabase.rpc(get_low_stock_alerts)` named args: `p_organization_id, p_store_id`
- L334 `supabase.rpc(get_finance_reconciliation)` named args: `p_organization_id, p_store_id`
- L366 `supabase.rpc(get_collections_report)` named args: `p_organization_id, p_store_id`
- L386 `supabase
    .from(supplier_ledger_entries)`


### [`src/industries/grocery/route.tsx:1`](../../src/industries/grocery/route.tsx#L1) (216 lines)

Imports/re-exports: `react`, `../../shared/ui`, `../../shared/patterns`, `../../app/providers/workspace-provider`, `./index`, `./service.supabase`

Symbols (declarations, not evidence of behavior):
- L26 export `GroceryRoute({ locale }: { locale: 'en' \| 'hi' \| 'mr' })`
- L93 local `handleWorkspaceChange()`
- L98 local `handleAddProduct(product: { name: string sku: string \| null barcode: string \| null unit: 'kg' \| 'g' \| 'litre' \| 'ml' \| 'piece' hsn: string retailPrice: number wholesalePrice: number \| null isLooseItem: boolean tracksBatch: boolean tracksExpiry: boolean })`
- L135 local `handleReceiveStock(receipt: GroceryReceiptPayload)`


### [`src/industries/grocery/service.supabase.ts:1`](../../src/industries/grocery/service.supabase.ts#L1) (267 lines)

Imports/re-exports: `../../lib/supabase`, `./types`, `./service`, `../../modules/stock/errors`

Symbols (declarations, not evidence of behavior):
- L22 local `requireAuth(): Promise<string>`
- L28 local `newIdempotencyKey(): string`
- L45 local `resolveSupplierName(organizationId: string, request: Pick<ReceiveGroceryStockRequest, 'supplierName' \| 'supplierId'>): Promise<string>`
- L67 local `resolveReceipt(request: ReceiveGroceryStockRequest, idempotencyKey: string): Promise<Omit<ResolvedGroceryReceipt, 'idempotencyKey'>>`
- L88 export `receiveGroceryStock(request: ReceiveGroceryStockRequest)`
- L131 export `getGroceryExpiringBatches(organizationId: string, storeId: string, withinDays = 30): Promise<GroceryBatch[]>`
- L178 export `createGroceryProduct(request: { organizationId: string name: string sku?: string \| null barcode?: string \| null unit: 'kg' \| 'g' \| 'litre' \| 'ml' \| 'piece' hsn: string retailPrice: number wholesalePrice?: number \| null isLooseItem: boolean tracksBatch: boolean tracksExpiry: boolean isTaxable: boolean gstRate?: number \| null })`
- L224 export `listGroceryProducts(organizationId: string, isActive = true)`
- L249 export `getGroceryStock(organizationId: string, storeId: string)`

Literal transport calls (dynamic names / SQL strings require reading service):
- L54 `supabase
      .from(suppliers)`
- L111 `supabase.rpc(post_stock_receipt)` named args: `p_organization_id, p_store_id, p_supplier_name, p_invoice_number, p_invoice_date, p_intake_method, p_idempotency_key, p_request_hash, p_lines`
- L138 `supabase.rpc(get_expiring_batches)` named args: `p_organization_id, p_store_id, p_within_days`
- L197 `supabase.rpc(create_product)` named args: `p_organization_id, p_name, p_sku, p_barcode, p_brand, p_model, p_variant, p_description, p_unit, p_hsn, p_is_taxable, p_gst_rate, p_tracks_imei, p_tracks_serial, p_selling_price, p_purchase_price`
- L230 `supabase
    .from(products)`
- L255 `supabase
    .from(store_inventory)`


### [`src/industries/grocery/service.ts:1`](../../src/industries/grocery/service.ts#L1) (261 lines)

Imports/re-exports: `../../modules/catalogue/types`, `./types`, `../../modules/stock/errors`, `../../shared/hash`

Symbols (declarations, not evidence of behavior):
- L15 local `requireActor(actorId: string \| null \| undefined): string`
- L26 export `toDateString(value: unknown): string \| null`
- L38 export `WALK_IN_SUPPLIER_NAME`
- L40 local `UUID_PATTERN`
- L49 export `groceryRequestHash(receipt: Omit<ResolvedGroceryReceipt, 'idempotencyKey'>): string`
- L56 export `ResolvedGroceryReceipt`
- L75 local `newIdempotencyKey(): string`
- L88 export `todayIsoDate(): string`
- L96 export `receiptInvoiceNumber(idempotencyKey: string): string`
- L100 export `isUuidReference(value: string): boolean`
- L111 export `resolveGrocerySupplierName(db: DbClient, organizationId: string, request: Pick<ReceiveGroceryStockRequest, 'supplierName' \| 'supplierId'>): Promise<string>`
- L133 export `normalizeReceiptLines(request: ReceiveGroceryStockRequest): ResolvedGroceryReceipt['lines']`
- L156 export `receiveGroceryStock(db: DbClient, actorId: string \| null \| undefined, request: ReceiveGroceryStockRequest)`
- L222 export `getGroceryExpiringBatches(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, withinDays = 30): Promise<GroceryBatch[]>`
- L254 export `validateGroceryUnit(unit: string): { ok: boolean; unit?: string; error?: string }`


### [`src/industries/grocery/types.ts:1`](../../src/industries/grocery/types.ts#L1) (122 lines)

Imports/re-exports: `../../modules/catalogue/types`

Symbols (declarations, not evidence of behavior):
- L8 export `GroceryUnit`
- L10 export `GROCERY_UNITS`
- L18 export `GroceryProduct`
- L29 export `GroceryBatch`
- L49 export `ReceiveGroceryStockRequest`
- L80 export `GroceryStockReceipt`
- L89 export `GroceryStockReceiptLine`
- L98 export `formatGroceryQty(quantity: number, unit: GroceryUnit): string`
- L105 export `isGroceryUnit(unit: string): unit is GroceryUnit`
- L109 export `defaultGroceryProductOverrides(base: ProductResponse): Partial<GroceryProduct>`
