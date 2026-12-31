import { beforeEach, describe, expect, it, vi } from 'vitest'

const authGetUser = vi.fn()
const fromMock = vi.fn()
const rpcMock = vi.fn()

vi.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getUser: (...args: unknown[]) => authGetUser(...args) },
    from: (...args: unknown[]) => fromMock(...args),
    rpc: (...args: unknown[]) => rpcMock(...args),
  },
}))

import { getMenuItemsSupabase, receiveRestaurantStockSupabase } from './service.supabase'

const ACTOR_ID = '00000000-0000-0000-0000-000000000001'
const ORG_ID = '10000000-0000-0000-0000-000000000001'
const STORE_ID = '12000000-0000-0000-0000-000000000001'
const OTHER_STORE_ID = '12000000-0000-0000-0000-000000000099'
const CATEGORY_ID = '30000000-0000-0000-0000-000000000001'
const PRODUCT_ID = '40000000-0000-0000-0000-000000000001'
const MODIFIER_ID = '50000000-0000-0000-0000-000000000001'

function makeBuilder(result: { data?: unknown; error?: unknown }) {
  const builder: any = {}
  const terminal = vi.fn().mockResolvedValue(result)
  builder.select = vi.fn(() => builder)
  builder.eq = vi.fn(() => builder)
  builder.in = vi.fn(() => builder)
  builder.order = vi.fn(() => builder)
  builder.maybeSingle = terminal
  builder.then = (onFulfilled: (value: unknown) => unknown, onRejected: (reason: unknown) => unknown) =>
    terminal().then(onFulfilled, onRejected)
  return builder
}

describe('restaurant Supabase production adapter (R01.01)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    authGetUser.mockResolvedValue({ data: { user: { id: ACTOR_ID } }, error: null })
  })

  it('issues scoped menu reads (org/store/category + active/available) and maps menu rows', async () => {
    const productsBuilder = makeBuilder({
      data: [
        {
          id: PRODUCT_ID,
          name: 'Margherita Pizza',
          default_selling_price: 299,
          prep_time_minutes: 12,
          available: true,
          menu_category_id: CATEGORY_ID,
        },
      ],
      error: null,
    })
    const categoriesBuilder = makeBuilder({
      data: [{ id: CATEGORY_ID, name: 'Starters', sort_order: 1 }],
      error: null,
    })
    const modifiersBuilder = makeBuilder({
      data: [
        {
          id: MODIFIER_ID,
          menu_item_id: PRODUCT_ID,
          name: 'Spice Level',
          required: false,
          min_selection: 0,
          max_selection: 1,
          options: [{ id: 'opt-1', name: 'Extra Hot', priceDelta: 20, isDefault: false, available: true }],
        },
      ],
      error: null,
    })
    const recipeUnitsBuilder = makeBuilder({
      data: [
        {
          menu_item_id: PRODUCT_ID,
          product_id: '60000000-0000-0000-0000-000000000001',
          quantity: 0.15,
          unit: 'kg',
          wastage_percent: 2,
        },
      ],
      error: null,
    })

    fromMock.mockImplementation((table: string) => {
      if (table === 'products') return productsBuilder
      if (table === 'menu_categories') return categoriesBuilder
      if (table === 'modifier_groups') return modifiersBuilder
      if (table === 'recipe_units') return recipeUnitsBuilder
      throw new Error(`unexpected table ${table}`)
    })

    const rows = await getMenuItemsSupabase(ACTOR_ID, ORG_ID, STORE_ID, CATEGORY_ID)

    expect(fromMock).toHaveBeenCalledTimes(4)
    expect(fromMock).toHaveBeenNthCalledWith(1, 'products')
    expect(productsBuilder.select).toHaveBeenCalledWith(
      'id, name, default_selling_price, prep_time_minutes, available, menu_category_id',
    )
    expect(productsBuilder.eq).toHaveBeenCalledWith('organization_id', ORG_ID)
    expect(productsBuilder.eq).toHaveBeenCalledWith('store_id', STORE_ID)
    expect(productsBuilder.eq).toHaveBeenCalledWith('is_active', true)
    expect(productsBuilder.eq).toHaveBeenCalledWith('available', true)
    expect(productsBuilder.eq).toHaveBeenCalledWith('menu_category_id', CATEGORY_ID)
    expect(productsBuilder.order).toHaveBeenCalledWith('name', { ascending: true })

    expect(fromMock).toHaveBeenNthCalledWith(2, 'menu_categories')
    expect(categoriesBuilder.eq).toHaveBeenCalledWith('organization_id', ORG_ID)
    expect(categoriesBuilder.eq).toHaveBeenCalledWith('store_id', STORE_ID)
    expect(categoriesBuilder.in).toHaveBeenCalledWith('id', [CATEGORY_ID])

    expect(fromMock).toHaveBeenNthCalledWith(3, 'modifier_groups')
    expect(modifiersBuilder.eq).toHaveBeenCalledWith('organization_id', ORG_ID)
    expect(modifiersBuilder.in).toHaveBeenCalledWith('menu_item_id', [PRODUCT_ID])

    expect(fromMock).toHaveBeenNthCalledWith(4, 'recipe_units')
    expect(recipeUnitsBuilder.eq).toHaveBeenCalledWith('organization_id', ORG_ID)
    expect(recipeUnitsBuilder.in).toHaveBeenCalledWith('menu_item_id', [PRODUCT_ID])

    expect(rows).toEqual([
      {
        id: PRODUCT_ID,
        name: 'Margherita Pizza',
        category: 'Starters',
        price: 299,
        prepTimeMinutes: 12,
        available: true,
        modifierCount: 1,
        modifiers: [
          {
            id: MODIFIER_ID,
            name: 'Spice Level',
            required: false,
            minSelection: 0,
            maxSelection: 1,
            options: [{ id: 'opt-1', name: 'Extra Hot', priceDelta: 20, isDefault: false, available: true }],
          },
        ],
        recipeUnits: [
          {
            productId: '60000000-0000-0000-0000-000000000001',
            quantity: 0.15,
            unit: 'kg',
            wastagePercent: 2,
          },
        ],
      },
    ])

    // No raw SQL / execute_sql path.
    expect(rpcMock).not.toHaveBeenCalled()
    const rendered = JSON.stringify(fromMock.mock.calls) + JSON.stringify(productsBuilder.select.mock.calls)
    expect(rendered).not.toContain('execute_sql')
    expect(rendered).not.toContain('SELECT ')
  })

  it('calls post_stock_receipt via named supabase.rpc with the exact 9-arg contract and deterministic hash', async () => {
    rpcMock.mockResolvedValue({ data: { status: 'posted', duplicate: false, receipt_id: 'r1' }, error: null })

    const result = await receiveRestaurantStockSupabase(ACTOR_ID, {
      organizationId: ORG_ID,
      storeId: STORE_ID,
      supplierName: 'Farm Fresh Supplies',
      invoiceNumber: 'GR-2001',
      invoiceDate: '2026-12-24',
      intakeMethod: 'manual',
      idempotencyKey: '80000000-0000-0000-0000-000000000001',
      lines: [
        {
          productId: PRODUCT_ID,
          quantity: 12.5,
          unitCost: 30,
          batchNumber: 'TOM-2026-12',
          expiryDate: '2026-12-31',
          productNameSnapshot: 'Tomatoes',
          variantSnapshot: 'Grade A',
        },
      ],
    })

    expect(rpcMock).toHaveBeenCalledTimes(1)
    expect(rpcMock).toHaveBeenCalledWith('post_stock_receipt', {
      p_organization_id: ORG_ID,
      p_store_id: STORE_ID,
      p_supplier_name: 'Farm Fresh Supplies',
      p_invoice_number: 'GR-2001',
      p_invoice_date: '2026-12-24',
      p_intake_method: 'manual',
      p_idempotency_key: '80000000-0000-0000-0000-000000000001',
      p_request_hash: expect.any(String),
      p_lines: [
        {
          product_id: PRODUCT_ID,
          quantity: 12.5,
          unit_cost: 30,
          batch_number: 'TOM-2026-12',
          expiry_date: '2026-12-31',
          product_name_snapshot: 'Tomatoes',
          variant_snapshot: 'Grade A',
        },
      ],
    })
    const payload = rpcMock.mock.calls[0][1] as Record<string, unknown>
    expect(Object.keys(payload).sort()).toEqual([
      'p_idempotency_key',
      'p_intake_method',
      'p_invoice_date',
      'p_invoice_number',
      'p_lines',
      'p_organization_id',
      'p_request_hash',
      'p_store_id',
      'p_supplier_name',
    ])
    expect(String(payload.p_request_hash)).toMatch(/^[0-9a-f]+$/)
    expect(result).toEqual({ status: 'posted', duplicate: false, receipt_id: 'r1' })
    expect(fromMock).not.toHaveBeenCalled()
  })

  it('rejects missing/invalid actor, org/store/category and does not query Supabase', async () => {
    await expect(getMenuItemsSupabase(null, ORG_ID, STORE_ID)).rejects.toThrow(/authenticated/i)
    await expect(getMenuItemsSupabase('not-a-uuid', ORG_ID, STORE_ID)).rejects.toThrow()
    await expect(getMenuItemsSupabase(ACTOR_ID, 'bad-org', STORE_ID)).rejects.toThrow(/organizationId/i)
    await expect(getMenuItemsSupabase(ACTOR_ID, ORG_ID, 'bad-store')).rejects.toThrow(/storeId/i)
    await expect(getMenuItemsSupabase(ACTOR_ID, ORG_ID, STORE_ID, 'bad-category')).rejects.toThrow(/categoryId/i)
    expect(fromMock).not.toHaveBeenCalled()
    expect(rpcMock).not.toHaveBeenCalled()
  })

  it('rejects invalid receipt lines (empty, nonpositive qty/cost, expiry without batch) before RPC', async () => {
    await expect(
      receiveRestaurantStockSupabase(ACTOR_ID, {
        organizationId: ORG_ID,
        storeId: STORE_ID,
        lines: [],
      }),
    ).rejects.toThrow(/At least one receipt line/)

    await expect(
      receiveRestaurantStockSupabase(ACTOR_ID, {
        organizationId: ORG_ID,
        storeId: STORE_ID,
        lines: [{ productId: PRODUCT_ID, quantity: 0, unitCost: 10 }],
      }),
    ).rejects.toThrow(/quantity must be positive/)

    await expect(
      receiveRestaurantStockSupabase(ACTOR_ID, {
        organizationId: ORG_ID,
        storeId: STORE_ID,
        lines: [{ productId: PRODUCT_ID, quantity: 1, unitCost: 0 }],
      }),
    ).rejects.toThrow(/unit cost must be positive/)

    await expect(
      receiveRestaurantStockSupabase(ACTOR_ID, {
        organizationId: ORG_ID,
        storeId: STORE_ID,
        lines: [{ productId: PRODUCT_ID, quantity: 1, unitCost: 10, expiryDate: '2026-12-31' }],
      }),
    ).rejects.toThrow(/expiry date requires a batch number/)

    expect(rpcMock).not.toHaveBeenCalled()
  })

  it('propagates Supabase query/RPC errors honestly', async () => {
    const productsBuilder = makeBuilder({ data: null, error: { message: 'RLS denied' } })
    fromMock.mockImplementation((table: string) => {
      if (table === 'products') return productsBuilder
      throw new Error(`unexpected table ${table}`)
    })

    await expect(getMenuItemsSupabase(ACTOR_ID, ORG_ID, STORE_ID)).rejects.toThrow(/Failed to load menu: RLS denied/)

    rpcMock.mockResolvedValue({ data: null, error: { message: 'duplicate key' } })
    await expect(
      receiveRestaurantStockSupabase(ACTOR_ID, {
        organizationId: ORG_ID,
        storeId: STORE_ID,
        supplierName: 'Farm Fresh Supplies',
        invoiceNumber: 'GR-2002',
        invoiceDate: '2026-12-24',
        idempotencyKey: '80000000-0000-0000-0000-000000000002',
        lines: [{ productId: PRODUCT_ID, quantity: 1, unitCost: 10 }],
      }),
    ).rejects.toThrow(/Stock receipt failed: duplicate key/)
  })

  it('keeps org/store isolation in parameters (no cross-tenant/store bleed, no execute_sql)', async () => {
    const productsBuilder = makeBuilder({ data: [], error: null })
    fromMock.mockImplementation((table: string) => {
      if (table === 'products') return productsBuilder
      throw new Error(`unexpected table ${table}`)
    })

    await getMenuItemsSupabase(ACTOR_ID, ORG_ID, OTHER_STORE_ID)

    expect(productsBuilder.eq).toHaveBeenCalledWith('organization_id', ORG_ID)
    expect(productsBuilder.eq).toHaveBeenCalledWith('store_id', OTHER_STORE_ID)
    expect(productsBuilder.eq).not.toHaveBeenCalledWith('store_id', STORE_ID)
    expect(rpcMock).not.toHaveBeenCalled()
  })
})
