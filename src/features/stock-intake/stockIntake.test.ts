import { describe, expect, it } from 'vitest'
import { buildStockReceiptPostingLines, type IntakeCatalogProduct, type IntakeLine } from './stockIntake'

const products: IntakeCatalogProduct[] = [
  { id: 'product-a', model: 'Phone A', brand: 'Brand', variant: '128GB', stock: 0 },
  { id: 'product-b', model: 'Phone B', brand: 'Brand', variant: '256GB', stock: 0, tracksImei: true, tracksSerial: true },
]

function line(overrides: Partial<IntakeLine> = {}): IntakeLine {
  return {
    id: crypto.randomUUID(),
    productId: 'product-a',
    model: 'Phone A',
    variant: '128GB',
    quantity: 1,
    unitCost: 100,
    serialNumbers: [''],
    imeis: [''],
    ...overrides,
  }
}

describe('buildStockReceiptPostingLines', () => {
  it('keeps different unit costs in separate receipt lines', () => {
    const result = buildStockReceiptPostingLines([
      line({ unitCost: 100 }),
      line({ unitCost: 120 }),
    ], products)

    expect(result).toEqual([
      { product_id: 'product-a', quantity: 1, unit_cost: 100 },
      { product_id: 'product-a', quantity: 1, unit_cost: 120 },
    ])
  })

  it('aggregates same-product rows only when their unit costs match', () => {
    const result = buildStockReceiptPostingLines([
      line({ quantity: 2, unitCost: 99.5 }),
      line({ quantity: 3, unitCost: 99.5 }),
    ], products)

    expect(result).toEqual([
      { product_id: 'product-a', quantity: 5, unit_cost: 99.5 },
    ])
  })

  it('preserves individual identifiers for tracked products', () => {
    const result = buildStockReceiptPostingLines([
      line({
        productId: 'product-b',
        model: 'Phone B',
        variant: '256GB',
        unitCost: 200,
        imeis: ['123456789012345'],
        serialNumbers: ['SERIAL-1'],
      }),
      line({
        productId: 'product-b',
        model: 'Phone B',
        variant: '256GB',
        unitCost: 200,
        imeis: ['543210987654321'],
        serialNumbers: ['SERIAL-2'],
      }),
    ], products)

    expect(result).toEqual([{
      product_id: 'product-b',
      quantity: 2,
      unit_cost: 200,
      units: [
        { imei: '123456789012345', serial_number: 'SERIAL-1' },
        { imei: '543210987654321', serial_number: 'SERIAL-2' },
      ],
    }])
  })

  it('rejects a missing product, invalid cost, and unsafe aggregate quantity', () => {
    expect(() => buildStockReceiptPostingLines([line({ productId: 'missing' })], products))
      .toThrow('was not found')
    expect(() => buildStockReceiptPostingLines([line({ unitCost: 0 })], products))
      .toThrow('valid unit cost')
    expect(() => buildStockReceiptPostingLines([
      line({ quantity: Number.MAX_SAFE_INTEGER }),
      line({ quantity: 1 }),
    ], products)).toThrow('safe whole-number limit')
  })
})
