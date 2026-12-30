# Current source index — mobile

Pinned to 8c5d0e16e355ddd8e7134e0e3e6c3839c69a31a9. Static TypeScript AST; line numbers may drift after edits. Use the actual source and its callers. Imports include external modules; symbols include local declarations and types. Not a reachability or semantic proof. See [runbook](README.md).

### [`src/industries/mobile/components.tsx:1`](../../src/industries/mobile/components.tsx#L1) (361 lines)

Imports/re-exports: `react`, `../../shared/ui`, `../../shared/ui/Field`, `../../shared/ui/DataTable`, `../../shared/ui/Feedback`, `./types`

Symbols (declarations, not evidence of behavior):
- L17 export `MobileProductRow`
- L32 export `MobileCatalogue({ products, onAdd, }: { products: MobileProductRow[] onAdd: () => void })`
- L97 export `MobileAddProduct({ onSave, }: { onSave: (product: { name: string sku: string \| null barcode: string \| null brand: string model: string variant: string imeiRequired: boolean serialRequired: boolean warrantyMonths: number accessoryType: string \| null sellingPrice: number purchasePrice: number \| null }) => void })`
- L129 local `handleSave(e: React.FormEvent)`
- L300 export `MobileSerialStock({ stock, onReserve, }: { stock: MobileBatch[] onReserve?: (unitId: string) => void })`
- L342 export `MobileWarrantyAlerts({ products, }: { products: Array<{ id: string; name: string; warrantyMonths: number; stockQty: number }> })`


### [`src/industries/mobile/index.ts:1`](../../src/industries/mobile/index.ts#L1) (27 lines)

Imports/re-exports: `./types`, `./service`, `./components`, `./route`


### [`src/industries/mobile/labels.ts:1`](../../src/industries/mobile/labels.ts#L1) (130 lines)

Imports/re-exports: `../../shared/tokens`, `../../shared/i18n/format`, `../../shared/i18n/translations`

Symbols (declarations, not evidence of behavior):
- L5 export `mobileLabels(locale: Locale)`
- L6 local `label(en: string, hi: string, mr: string)`
- L129 export `Labels`


### [`src/industries/mobile/repairs.ts:1`](../../src/industries/mobile/repairs.ts#L1) (84 lines)

Imports/re-exports: `./service`, `./types`

Symbols (declarations, not evidence of behavior):
- L5 export `RepairStatus`
- L8 export `RepairCommand`
- L25 export `RepairEvent`
- L33 export `RepairJob`
- L54 export `RepairBoard`
- L61 export `RepairResult`
- L67 export `getMobileRepairs(scope: MobileScope, search = '', offset = 0)`
- L76 export `postMobileRepair(scope: MobileScope, idempotencyKey: string, command: RepairCommand)`


### [`src/industries/mobile/route.tsx:1`](../../src/industries/mobile/route.tsx#L1) (136 lines)

Imports/re-exports: `react`, `../../app/providers/workspace-provider`, `../../app/router`, `../../shared/ui`, `../../shared/patterns`, `../../shared/i18n/translations`, `../../shared/tokens`, `./index`, `./types`

Symbols (declarations, not evidence of behavior):
- L22 export `MobileRoute({ locale }: { locale: Locale })`
- L62 local `handleAddProduct(product: { name: string sku: string \| null barcode: string \| null brand: string model: string variant: string imeiRequired: boolean serialRequired: boolean warrantyMonths: number accessoryType: string \| null sellingPrice: number purchasePrice: number \| null })`


### [`src/industries/mobile/service.ts:1`](../../src/industries/mobile/service.ts#L1) (56 lines)

Imports/re-exports: `../../lib/supabase`, `./types`

Symbols (declarations, not evidence of behavior):
- L4 export `MobileError`
- L13 export `mobileRpc(name: string, args: Record<string, unknown>): Promise<T>`
- L19 local `scopeArgs(scope: MobileScope)`
- L23 export `getMobileWorkspace(scope: MobileScope, search = '', offset = 0)`
- L29 export `getMobileInvoice(scope: MobileScope, saleId: string)`
- L33 export `postMobileCommand(scope: MobileScope, idempotencyKey: string, command: MobileCommand)`
- L39 export `receiveMobileStock(scope: MobileScope, receipt: MobileStockReceipt)`
- L51 export `getMobileSerialStock(scope: MobileScope)`


### [`src/industries/mobile/types.ts:1`](../../src/industries/mobile/types.ts#L1) (189 lines)

Symbols (declarations, not evidence of behavior):
- L1 export `MobileScope`
- L6 export `ACCESSORY_TYPES`
- L9 export `AccessoryType`
- L10 export `Tracking`
- L11 export `Disposition`
- L12 export `MobileProductInput`
- L27 export `MobileProduct`
- L32 export `MobileUnit`
- L42 export `MobileHistory`
- L63 export `MobileInvoice`
- L75 export `MobileBoard`
- L100 export `MobileReceiptLine`
- L108 export `MobileSaleLine`
- L114 export `MobileCommand`
- L123 export `MobileResult`
- L132 export `MOBILE_UNITS`
- L138 export `MobileBatch`
- L148 export `MobileStockReceiptLine`
- L150 export `MobileStockReceipt`
- L157 export `isMobileUnit(value: unknown): value is MobileUnit`
- L167 export `validateMobileSerial(serial: string \| null): boolean`
- L173 export `validateMobileUnit(unit: MobileBatch): { ok: true } \| { ok: false; error: string }`
- L182 export `defaultMobileProductOverrides(): Partial<MobileProductInput>`
