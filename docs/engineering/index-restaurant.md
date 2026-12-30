# Current source index — restaurant

Pinned to 8c5d0e16e355ddd8e7134e0e3e6c3839c69a31a9. Static TypeScript AST; line numbers may drift after edits. Use the actual source and its callers. Imports include external modules; symbols include local declarations and types. Not a reachability or semantic proof. See [runbook](README.md).

### [`src/industries/restaurant/components.tsx:1`](../../src/industries/restaurant/components.tsx#L1) (425 lines)

Imports/re-exports: `react`, `../../shared/ui`, `../../shared/ui/Field`, `../../shared/ui/DataTable`, `../../shared/ui/Feedback`, `../../shared/patterns`, `../../shared/tokens`, `./types`

Symbols (declarations, not evidence of behavior):
- L19 export `MenuCatalogueProps`
- L25 export `MenuCatalogue({ items, locale, onSelect }: MenuCatalogueProps)`
- L81 export `MenuItemCardProps`
- L87 export `MenuItemCard({ item, locale, onAdd }: MenuItemCardProps)`
- L134 export `ModifierSelectorProps`
- L141 export `ModifierSelector({ groups, locale, value, onChange }: ModifierSelectorProps)`
- L144 local `toggleOption(groupId: string, optionId: string)`
- L158 local `isSelected(groupId: string, optionId: string)`
- L204 export `MenuCategoryPickerProps`
- L211 export `MenuCategoryPicker({ categories, locale, value, onChange, }: MenuCategoryPickerProps)`
- L240 export `StockReceiptFormProps`
- L253 export `StockReceiptForm({ onComplete }: StockReceiptFormProps)`
- L268 local `addLine()`
- L275 local `removeLine(id: string)`
- L280 local `handleSubmit(e: React.FormEvent)`
- L424 local `localeEn`


### [`src/industries/restaurant/customer-order.index.ts:1`](../../src/industries/restaurant/customer-order.index.ts#L1) (17 lines)

Imports/re-exports: `./customer-order.types`, `./customer-order.service`


### [`src/industries/restaurant/customer-order.service.ts:1`](../../src/industries/restaurant/customer-order.service.ts#L1) (233 lines)

Imports/re-exports: `../../lib/supabase`, `./customer-order.types`

Symbols (declarations, not evidence of behavior):
- L15 local `requireUuid(value: string \| null \| undefined, label: string): string`
- L22 export `placeCustomerOrder(request: PlaceCustomerOrderRequest): Promise<PlaceCustomerOrderResult>`
- L65 export `confirmCustomerOrder(request: ConfirmCustomerOrderRequest): Promise<ConfirmCustomerOrderResult>`
- L83 export `getCustomerOrder(orderId: string): Promise<{ ok: boolean; order?: CustomerOrder; error?: string }>`
- L134 export `getOrdersForTable(tableId: string): Promise<{ ok: boolean; orders: CustomerOrder[]; error?: string }>`
- L182 export `getOrdersForKitchen(organizationId: string, storeId: string): Promise<{ ok: boolean; orders: CustomerOrder[]; error?: string }>`

Literal transport calls (dynamic names / SQL strings require reading service):
- L43 `supabase.rpc(place_customer_order)` named args: `p_guest_token, p_customer_name, p_customer_phone, p_payment_method, p_items, p_idempotency_key`
- L71 `supabase.rpc(confirm_customer_order)` named args: `p_order_id, p_actor_id`
- L88 `supabase
    .from(restaurant_customer_orders)`
- L139 `supabase
    .from(restaurant_customer_orders)`
- L189 `supabase
    .from(restaurant_customer_orders)`


### [`src/industries/restaurant/customer-order.types.ts:1`](../../src/industries/restaurant/customer-order.types.ts#L1) (72 lines)

Symbols (declarations, not evidence of behavior):
- L6 export `CustomerOrderItem`
- L16 export `CustomerOrder`
- L36 export `PlaceCustomerOrderRequest`
- L50 export `PlaceCustomerOrderResult`
- L61 export `ConfirmCustomerOrderRequest`
- L66 export `ConfirmCustomerOrderResult`


### [`src/industries/restaurant/index.ts:1`](../../src/industries/restaurant/index.ts#L1) (42 lines)

Imports/re-exports: `./types`, `./service`, `./components`, `./route`, `./customer-order.index`


### [`src/industries/restaurant/route.tsx:1`](../../src/industries/restaurant/route.tsx#L1) (212 lines)

Imports/re-exports: `react`, `../../app/providers/workspace-provider`, `../../app/router`, `../../shared/ui`, `../../shared/patterns`, `../../shared/i18n/translations`, `../../shared/tokens`, `../../features/auth/authService`, `./index`, `./service.supabase`

Symbols (declarations, not evidence of behavior):
- L23 export `RestaurantRoute({ locale }: { locale: Locale })`
- L62 local `handleWorkspaceChange()`
- L88 local `handleSelectItem(item: MenuItemRow)`
- L92 local `handleAddToOrder(_selection: { itemId: string; modifierSelections: Record<string, string[]> })`


### [`src/industries/restaurant/service.supabase.ts:1`](../../src/industries/restaurant/service.supabase.ts#L1) (384 lines)

Imports/re-exports: `../../lib/supabase`, `./types`, `../../modules/stock/errors`, `../../shared/hash`

Symbols (declarations, not evidence of behavior):
- L16 local `WALK_IN_SUPPLIER_NAME`
- L18 local `UUID_PATTERN`
- L21 local `ResolvedRestaurantReceipt`
- L39 local `requireActor(actorId: string \| null \| undefined): string`
- L46 local `requireUuid(value: string \| null \| undefined, label: string): string`
- L53 local `optionalCategoryId(categoryId: string \| null \| undefined): string \| null`
- L61 local `newIdempotencyKey(): string`
- L74 local `todayIsoDate(): string`
- L82 local `receiptInvoiceNumber(idempotencyKey: string): string`
- L86 local `isUuidReference(value: string): boolean`
- L90 local `requireAuthenticatedActor(expectedActorId: string \| null \| undefined): Promise<string>`
- L106 local `ProductRow`
- L115 local `MenuCategoryRow`
- L121 local `ModifierGroupRow`
- L131 local `RecipeUnitRow`
- L139 local `normalizeModifierOptions(options: unknown): unknown`
- L143 local `mapMenuItemRow(row: ProductRow, category: MenuCategoryRow \| null, modifiers: ModifierGroupRow[], recipeUnits: RecipeUnitRow[]): MenuItemRow`
- L174 local `resolveSupplierName(organizationId: string, request: Pick<ReceiveRestaurantStockRequest, 'supplierName' \| 'supplierId'>): Promise<string>`
- L199 export `getMenuItemsSupabase(actorId: string \| null \| undefined, organizationId: string, storeId: string, categoryId?: string \| null): Promise<MenuItemRow[]>`
- L312 export `receiveRestaurantStockSupabase(actorId: string \| null \| undefined, request: ReceiveRestaurantStockRequest)`

Literal transport calls (dynamic names / SQL strings require reading service):
- L183 `supabase
      .from(suppliers)`
- L214 `supabase
    .from(products)`
- L242 `supabase
          .from(menu_categories)`
- L249 `supabase
      .from(modifier_groups)`
- L254 `supabase
      .from(recipe_units)`
- L355 `supabase.rpc(post_stock_receipt)` named args: `p_organization_id, p_store_id, p_supplier_name, p_invoice_number, p_invoice_date, p_intake_method, p_idempotency_key, p_request_hash, p_lines`


### [`src/industries/restaurant/service.ts:1`](../../src/industries/restaurant/service.ts#L1) (256 lines)

Imports/re-exports: `../../modules/catalogue/types`, `./types`, `../../modules/stock/errors`, `../../shared/hash`

Symbols (declarations, not evidence of behavior):
- L18 local `requireActor(actorId: string \| null \| undefined): string`
- L24 local `WALK_IN_SUPPLIER_NAME`
- L26 local `UUID_PATTERN`
- L29 local `ResolvedRestaurantReceipt`
- L47 local `newIdempotencyKey(): string`
- L60 local `todayIsoDate(): string`
- L68 local `receiptInvoiceNumber(idempotencyKey: string): string`
- L78 local `resolveSupplierName(db: DbClient, organizationId: string, request: Pick<ReceiveRestaurantStockRequest, 'supplierName' \| 'supplierId'>): Promise<string>`
- L100 export `getMenuItems(db: DbClient, actorId: string \| null \| undefined, organizationId: string, storeId: string, categoryId?: string \| null)`
- L161 export `receiveRestaurantStock(db: DbClient, actorId: string \| null \| undefined, request: ReceiveRestaurantStockRequest)`
- L233 local `mapMenuItemRow(row: any): MenuItemRow`


### [`src/industries/restaurant/types.ts:1`](../../src/industries/restaurant/types.ts#L1) (183 lines)

Imports/re-exports: `../../modules/catalogue/types`

Symbols (declarations, not evidence of behavior):
- L9 export `MenuUnit`
- L11 export `MENU_UNITS`
- L19 export `ModifierOption`
- L27 export `ModifierGroup`
- L36 export `MenuCategory`
- L42 export `RecipeUnit`
- L49 export `MenuItem`
- L58 export `MenuItemRow`
- L95 export `ReceiveRestaurantStockRequest`
- L126 export `formatMenuQty(quantity: number, unit: MenuUnit): string`
- L133 export `isMenuUnit(unit: string): unit is MenuUnit`
- L137 export `defaultMenuItemOverrides(_base: ProductResponse): Partial<MenuItem>`
- L149 export `validateModifierGroup(group: ModifierGroup): { ok: true } \| { ok: false; error: string }`
