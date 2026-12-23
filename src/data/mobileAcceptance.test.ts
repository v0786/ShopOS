import { randomUUID } from 'node:crypto'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import { afterAll, aroundEach, beforeAll, describe, expect, it } from 'vitest'
import type { MobileResult } from '../industries/mobile/types'
import { createTestDb, queryAsUser, withTestIdentity } from './testDb'

const apex = '10000000-0000-0000-0000-000000000001'
const downtown = '12000000-0000-0000-0000-000000000001'
const west = '12000000-0000-0000-0000-000000000002'
const owner = '00000000-0000-0000-0000-000000000001'
const staff = '00000000-0000-0000-0000-000000000003'
const otherStaff = '00000000-0000-0000-0000-000000000004'
const inactive = '00000000-0000-0000-0000-000000000005'
const platform = '00000000-0000-0000-0000-000000000009'
const star = {
  org: '20000000-0000-0000-0000-000000000001',
  store: '22000000-0000-0000-0000-000000000001',
  actor: '00000000-0000-0000-0000-000000000006',
}
const handset = {
  action: 'product', name: 'QA handset', brand: 'Synthetic', model: 'Q1', variant: 'Blue',
  tracking: 'imei', warrantyMonths: 12, sellingPrice: '199.99',
} as const
const supplier = { action: 'supplier', name: 'QA supply' } as const
const imei = '000000000000001'

interface Context { org?: string; store?: string; actor?: string | null; key?: string }
type ResultFor<Kind, Result = MobileResult> =
  Result extends { action: infer Action } ? Kind extends Action ? Result : never : never

describe('M04 · mobile sales and service acceptance', () => {
  let cluster: PGlite
  let db: Transaction
  beforeAll(async () => {
    cluster = await createTestDb()
    await cluster.exec(`
      insert into public.workspace_configuration(organization_id,industry,modules,owner_name,payment_methods)
      select id,'mobile',array['catalogue','stock','purchases','sales','crm'],'QA',array['cash']
      from public.organizations
    `)
  }, 60_000)
  afterAll(async () => { await cluster?.close() })
  aroundEach(async run => {
    await cluster.transaction(async tx => {
      db = tx
      try { await run() } finally { await tx.rollback() }
    })
  })

  async function post<const Command extends { action: MobileResult['action'] }>(
    command: Command, { org = apex, store = downtown, actor = owner, key = randomUUID() }: Context = {},
  ) {
    const [row] = await queryAsUser<{ result: ResultFor<Command['action']> }>(db, actor,
      'select public.post_mobile_command($1,$2,$3,$4) result', [org, store, key, command])
    return row.result
  }

  const board = (actor: string | null, search = '', store = downtown) => queryAsUser(db, actor,
    'select public.get_mobile_workspace($1,$2,$3,0) result', [apex, store, search])
  const invoice = (actor: string | null, saleId: string, store = downtown) => queryAsUser(db, actor,
    'select public.get_mobile_invoice($1,$2,$3) result', [apex, store, saleId])
  const invalid = (request: Promise<unknown>) => expect(request).rejects.toMatchObject({
    code: expect.stringMatching(/^(22023|23514|23505)$/),
  })
  const denied = (request: Promise<unknown>) => expect(request).rejects.toMatchObject({ code: '42501' })
  const receipt = (supplierId: string, lines: object[], invoiceNumber = 'QA-01') => ({
    action: 'purchase' as const, supplierId, invoiceNumber, invoiceDate: '2026-12-23', lines,
  })
  const purchaseLine = (productId: string) => ({ productId, quantity: 1, unitCost: '121.07', imei })
  const sale = (productId: string, unitId: string) => ({
    action: 'sale' as const, cash: '199.99', lines: [{ productId, unitId, quantity: 1 }],
  })
  const returned = (saleId: string, saleLineId: string, disposition = 'restock') => ({
    action: 'return' as const, saleId, saleLineId, disposition, reason: 'Customer return',
  })
  async function stock() {
    const { productId } = await post(handset)
    const { supplierId } = await post(supplier)
    await post(receipt(supplierId, [purchaseLine(productId)]))
    const { rows: [unit] } = await db.query<{ id: string }>('select id from public.inventory_units where imei=$1', [imei])
    return { productId, supplierId, unitId: unit.id }
  }
  async function saleLine(saleId: string) {
    const { rows: [line] } = await db.query<{ id: string }>(
      'select id from public.sale_lines where sale_id=$1 and inventory_unit_id is not null', [saleId])
    return line.id
  }

  it('scopes unique IMEI and normalized serials to the business and rejects wrong identifier types', async () => {
    const { productId, supplierId } = await stock()
    const { productId: tablet } = await post({ ...handset, name: 'Tablet', tracking: 'serial' })
    await post(receipt(supplierId, [{ productId: tablet, serialNumber: 'QA-123', quantity: 1, unitCost: '21' }], 'QA-02'))
    for (const line of [
      purchaseLine(productId),
      { productId: tablet, quantity: 1, serialNumber: ' qa-123 ', unitCost: '21' },
    ]) {
      await expect(post(receipt(supplierId, [line], 'West-01'), { store: west }))
        .rejects.toMatchObject({ code: '23505' })
    }
    for (const values of [
      { imei: '123' }, { imei: '000000000000002', serialNumber: 'EXTRA' },
      { imei: null, serialNumber: 'ONLY' }, { productId: tablet, imei: '000000000000002' },
      { imei: '000000000000002', quantity: 1.00001 }, { imei: '000000000000002', quantity: 2 },
      { productId: tablet, imei: null, serialNumber: '   ' },
    ]) {
      await invalid(post(receipt(supplierId, [{ ...purchaseLine(productId), ...values }], 'Invalid-01')))
    }
    const { productId: otherProduct } = await post(handset, star)
    const { supplierId: otherSupplier } = await post(supplier, star)
    await post(receipt(otherSupplier, [purchaseLine(otherProduct)]), star)
    expect((await db.query('select imei from public.inventory_units where imei = $1', [imei])).rows).toHaveLength(2)
    expect(await board(owner, 'qa-123')).toMatchObject([{ result: { units: [{ productId: tablet }] } }])
    expect(await board(owner, imei, west)).toMatchObject([{ result: { units: [] } }])
  })

  it('rolls back an entire purchase and its payable after a late duplicate and replays an exact receipt once', async () => {
    const { productId } = await post(handset)
    const { supplierId } = await post(supplier)
    const first = purchaseLine(productId)
    const purchase = receipt(supplierId, [first, { ...first, imei: '000000000000002', unitCost: '150.93' }])
    const key = randomUUID()
    await expect(post(receipt(supplierId, [first, first]), { key })).rejects.toMatchObject({ code: '23505' })
    const check = async () => (await db.query(`
      select (select count(*)::int from public.purchase_orders) orders,
             (select count(*)::int from public.stock_receipts) receipts,
             (select count(*)::int from public.supplier_ledger_entries) payables,
             (select count(*)::int from public.inventory_units) units,
             (select count(*)::int from public.stock_movements) movements
    `)).rows[0]
    expect(await check()).toEqual({ orders: 0, receipts: 0, payables: 0, units: 0, movements: 0 })
    const result = await post(purchase, { key })
    expect(await post(purchase, { key })).toMatchObject({ receiptId: result.receiptId, duplicate: true })
    await expect(post({ ...purchase, invoiceNumber: 'mutated' }, { key })).rejects.toMatchObject({ code: '23505' })
    expect(await check()).toMatchObject({ orders: 1, receipts: 1, payables: 1, units: 2 })
    expect((await db.query(`
      select unit.imei, unit.cost_basis=receipt.unit_cost as matching,
             receipt.receipt_id=$1 as same_purchase, receipt.product_id=unit.product_id as same_product
        from public.inventory_units unit join public.stock_receipt_lines receipt on receipt.id=unit.receipt_line_id
       order by unit.imei
    `, [result.receiptId])).rows).toEqual([
      { imei, matching: true, same_purchase: true, same_product: true },
      { imei: '000000000000002', matching: true, same_purchase: true, same_product: true },
    ])
  })

  it('honors reservations, rejects foreign units, wrong tenders and repeated lines without partial sales', async () => {
    const { productId, unitId } = await stock()
    const next = sale(productId, unitId)
    const reservation = randomUUID()
    await queryAsUser(db, owner, "select public.reserve_inventory_units($1,$2,$3,array[$4::uuid],$5,'QA hold')",
      [apex, downtown, productId, unitId, reservation])
    await invalid(post(next))
    await queryAsUser(db, owner, "select public.release_inventory_units($1,$2,$3,'QA release')", [apex, downtown, reservation])
    await invalid(post(next, { store: west }))
    await invalid(post({ ...next, cash: '10.00' }))
    await invalid(post({ ...next, lines: [...next.lines, ...next.lines], cash: '399.98' }))
    expect((await db.query('select * from public.sale_invoices')).rows).toHaveLength(0)
    expect((await db.query('select status from public.inventory_units')).rows).toEqual([{ status: 'in_stock' }])
    const key = randomUUID()
    const { saleId } = await post(next, { key })
    expect(await post(next, { key })).toMatchObject({ saleId, duplicate: true })
    await expect(post({ ...next, cash: '200.00' }, { key })).rejects.toMatchObject({ code: '23505' })
    await invalid(post(next))
    expect((await db.query('select * from public.sale_invoices')).rows).toHaveLength(1)
  })

  it('reconciles a device and accessory to E14 after returning the correct line exactly once', async () => {
    const { productId, supplierId, unitId } = await stock()
    const { productId: cable } = await post({
      ...handset, name: 'QA cable', tracking: 'none', accessoryType: 'cable',
      sellingPrice: '10.05', warrantyMonths: 0,
    })
    await post(receipt(supplierId, [{ productId: cable, unitCost: '5.00', quantity: 2 }], 'QA-02'))
    const command = sale(productId, unitId)
    const { saleId } = await post({
      ...command, cash: '210.04', lines: [...command.lines, { productId: cable, quantity: 1 }],
    })
    const lineId = await saleLine(saleId)
    const { saleId: otherSale } = await post({
      action: 'sale', cash: '10.05', lines: [{ productId: cable, quantity: 1 }],
    })
    await invalid(post(returned(otherSale, lineId)))
    const key = randomUUID()
    const refund = await post(returned(saleId, lineId), { key })
    expect(refund).toMatchObject({ refund: '199.99', duplicate: false })
    expect(await post(returned(saleId, lineId), { key })).toMatchObject({ returnId: refund.returnId, duplicate: true })
    await invalid(post(returned(saleId, lineId)))
    expect(await board(owner)).toMatchObject([{ result: {
      report: { grossSales: '220.09', refundsTotal: '199.99', netSales: '20.10', stockValue: '121.07', supplierDues: '131.07' },
      units: [{ id: unitId, status: 'in_stock' }],
    } }])
    const { rows: [audit] } = await db.query(`
      select count(*)::int as events, bool_and(actor_id=$1 and organization_id=$2 and store_id=$3) as scoped
      from public.audit_events where entity_type in ('sale','sale_payment','sale_return','sale_refund')
    `, [owner, apex, downtown])
    expect(audit).toMatchObject({ events: 6, scoped: true })
  })

  it('preserves the original warranty after a return and resale, including a non-sellable second return', async () => {
    const { productId, unitId } = await stock()
    const next = sale(productId, unitId)
    const { saleId } = await post(next)
    const firstLine = await saleLine(saleId)
    expect(await invoice(owner, saleId)).toMatchObject([{ result: {
      saleId, total: '199.99', lines: [{ saleLineId: firstLine, warrantyMonths: 12, imei, returned: false }],
    } }])
    await post(returned(saleId, firstLine))
    const { saleId: resale } = await post(next)
    await invalid(post(returned(saleId, firstLine)))
    const currentLine = await saleLine(resale)
    expect(await board(owner, imei)).toMatchObject([{ result: {
      history: expect.arrayContaining([
        expect.objectContaining({ saleLineId: firstLine, warrantyMonths: 12, returned: true }),
        expect.objectContaining({ saleLineId: currentLine, warrantyMonths: 12, returned: false }),
      ]),
    } }])
    await post(returned(resale, currentLine, 'damaged'))
    expect(await invoice(owner, saleId)).toMatchObject([{ result: {
      total: '199.99', lines: [{ saleLineId: firstLine, warrantyMonths: 12, returned: true }],
    } }])
    expect(await board(owner, imei)).toMatchObject([{ result: { units: [{ id: unitId, status: 'returned' }] } }])
    await invalid(post(next))
    expect((await db.query('select quantity_on_hand=0 as empty from public.store_inventory')).rows).toEqual([{ empty: true }])
  })

  it('separates recording cash from confirmation and never refunds a pending payment', async () => {
    const { productId, unitId } = await stock()
    const { saleId, paymentStatus } = await post(sale(productId, unitId), { actor: staff })
    expect(paymentStatus).toBe('recorded_unverified')
    const lineId = await saleLine(saleId)
    await denied(post({ action: 'confirm', saleId }, { actor: staff }))
    await denied(post(returned(saleId, lineId), { actor: staff }))
    await invalid(post(returned(saleId, lineId)))
    expect((await db.query('select id from public.sale_returns')).rows).toHaveLength(0)
    const key = randomUUID()
    expect(await post({ action: 'confirm', saleId }, { key })).toMatchObject({ paymentStatus: 'confirmed' })
    expect(await post({ action: 'confirm', saleId }, { key })).toMatchObject({ duplicate: true })
    expect(await post(returned(saleId, lineId))).toMatchObject({ refund: '199.99' })
  })

  it('protects invoice, warranty and repair references and enforces the linked open job return lock', async () => {
    const { productId, unitId } = await stock()
    const { customerId } = await post({ action: 'customer', name: 'Checkout customer' })
    const { customerId: unrelated } = await post({ action: 'customer', name: 'Unrelated customer' })
    const { saleId } = await post({ ...sale(productId, unitId), customerId })
    const saleLineId = await saleLine(saleId)
    const repair = (id: string) => queryAsUser(db, owner, 'select public.post_mobile_repair($1,$2,$3,$4)', [
      apex, downtown, randomUUID(), {
        action: 'create', customerId: id, saleLineId, device: 'QA handset', condition: 'Scratched', issue: 'No audio',
      },
    ])
    await invalid(repair(unrelated))
    await repair(customerId)
    await expect(post(returned(saleId, saleLineId))).rejects.toMatchObject({ code: '23514' })
    expect((await db.query('select id from public.sale_refunds')).rows).toHaveLength(0)
    for (const actor of [null, otherStaff, inactive, star.actor, platform]) {
      await denied(board(actor))
      await denied(invoice(actor, saleId))
      await denied(queryAsUser(db, actor, 'select public.get_mobile_repairs($1,$2,$3,0)', [apex, downtown, imei]))
    }
    for (const table of ['mobile_warranties', 'mobile_repair_jobs', 'mobile_repair_events']) {
      await denied(queryAsUser(db, owner, 'select * from public.' + table))
      await denied(queryAsUser(db, owner, 'delete from public.' + table))
    }
    expect(await board(staff)).toMatchObject([{ result: {
      report: null, suppliers: [], canManage: false, canPurchase: false, canSell: true,
    } }])
    expect(await board(owner, imei, west)).toMatchObject([{ result: { history: [] } }])
  })

  it('checks a branch, industry, enabled modules and current entitlement before serving even an exact replay', async () => {
    const key = randomUUID()
    await post(handset, { key })
    for (const actor of [staff, otherStaff, inactive, star.actor, platform]) await denied(post(handset, { key, actor }))
    await denied(post(handset, { store: star.store }))
    await db.query("update public.workspace_configuration set industry='grocery' where organization_id=$1", [apex])
    await denied(board(owner))
    await denied(post(handset, { key }))
    await db.query("update public.workspace_configuration set industry='mobile', modules=array['stock','catalogue'] where organization_id=$1", [apex])
    await denied(post(supplier))
    await denied(post({ action: 'customer', name: 'Denied' }))
    await db.query(`update public.organization_subscriptions set status='active', paid_through=now()-interval '1 day'
      where organization_id=$1`, [apex])
    await denied(board(owner))
    await denied(post(handset, { key }))
  })

  it('blocks standalone tracked receipts, phantom units and supplier reversals without a device', async () => {
    const { productId, supplierId } = await stock()
    async function attempt(sql: string, parameters: unknown[]) {
      return withTestIdentity(db, owner, async () => {
        await db.query(sql, parameters)
        await db.exec('set constraints all immediate')
      })
    }
    const line = JSON.stringify([{ product_id: productId, quantity: 1, unit_cost: '121.07' }])
    await invalid(attempt(`select public.post_stock_receipt($1,$2,'Generic','Other',current_date,
      'manual',$3,'qa',$4)`, [apex, downtown, randomUUID(), line]))
    await invalid(attempt(`select public.create_inventory_unit($1,$2,$3,null,'000000000000099',null,null,null,121.07)`,
      [apex, downtown, productId]))
    await invalid(attempt(`select public.post_purchase_return($1,$2,$3,'Unscoped device',$4,'qa',$5)`,
      [apex, downtown, supplierId, randomUUID(), line]))
    expect((await db.query('select quantity_on_hand=1 as balanced from public.store_inventory')).rows).toEqual([{ balanced: true }])
  })
})
