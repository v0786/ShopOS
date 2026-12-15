import { describe, expect, it } from 'vitest'
import { calculateInvoiceTax, roundMoney } from './tax'

describe('calculateInvoiceTax', () => {
  it('splits tax into CGST and SGST for an intra-state sale', () => {
    const summary = calculateInvoiceTax(
      [{ quantity: 1, unitPrice: 1000, gstRate: 18 }],
      { taxEnabled: true, interState: false },
    )

    expect(summary.lines[0]).toMatchObject({ taxableValue: 1000, taxAmount: 180, taxRate: 18, taxCategory: 'taxable' })
    expect(summary.taxTotal).toBe(180)
    expect(summary.total).toBe(1180)
    expect(summary.breakdown).toEqual([
      { rate: 18, taxableValue: 1000, taxAmount: 180, cgst: 90, sgst: 90, igst: 0 },
    ])
  })

  it('uses IGST for an inter-state sale', () => {
    const summary = calculateInvoiceTax(
      [{ quantity: 2, unitPrice: 499.5, gstRate: 12 }],
      { taxEnabled: true, interState: true },
    )

    expect(summary.taxableSubtotal).toBe(999)
    expect(summary.taxTotal).toBe(119.88)
    expect(summary.breakdown[0]).toMatchObject({ rate: 12, igst: 119.88, cgst: 0, sgst: 0 })
  })

  it('supports mixed rates in one invoice', () => {
    const summary = calculateInvoiceTax(
      [
        { quantity: 1, unitPrice: 1000, gstRate: 18 },
        { quantity: 2, unitPrice: 100, gstRate: 5 },
      ],
      { taxEnabled: true, interState: false },
    )

    expect(summary.taxTotal).toBe(190)
    expect(summary.breakdown.map(row => row.rate)).toEqual([5, 18])
    expect(summary.breakdown.find(row => row.rate === 5)?.taxAmount).toBe(10)
    expect(summary.breakdown.find(row => row.rate === 18)?.taxAmount).toBe(180)
  })

  it('adds no tax for a non-GST sale', () => {
    const summary = calculateInvoiceTax(
      [{ quantity: 1, unitPrice: 1000, gstRate: 18 }],
      { taxEnabled: false, interState: false },
    )

    expect(summary.taxTotal).toBe(0)
    expect(summary.total).toBe(1000)
    expect(summary.lines[0].taxCategory).toBe('non_taxable')
    expect(summary.breakdown).toEqual([])
  })

  it('applies a line discount before tax and never discounts below zero', () => {
    const summary = calculateInvoiceTax(
      [
        { quantity: 1, unitPrice: 1000, gstRate: 18, discountAmount: 100 },
        { quantity: 1, unitPrice: 100, gstRate: 18, discountAmount: 500 },
      ],
      { taxEnabled: true, interState: false },
    )

    expect(summary.discountTotal).toBe(200)
    expect(summary.taxableSubtotal).toBe(900)
    expect(summary.taxTotal).toBe(162)
  })

  it('rounds paise consistently', () => {
    expect(roundMoney(1.005)).toBe(1.01)
    expect(roundMoney(1.004)).toBe(1)
    expect(roundMoney(Number.NaN)).toBe(0)
  })

  it('extracts GST for tax-inclusive pricing and marks non-taxable items as exempt', () => {
    const summary = calculateInvoiceTax(
      [
        { quantity: 1, unitPrice: 1180, gstRate: 18, isTaxable: true },
        { quantity: 1, unitPrice: 500, gstRate: 18, isTaxable: false },
      ],
      { taxEnabled: true, interState: false, priceTaxMode: 'inclusive' },
    )

    expect(summary.lines[0]).toMatchObject({ taxableValue: 1000, taxAmount: 180, taxRate: 18, taxCategory: 'taxable' })
    expect(summary.lines[1]).toMatchObject({ taxableValue: 500, taxAmount: 0, taxRate: 0, taxCategory: 'exempt' })
    expect(summary.taxableSubtotal).toBe(1500)
    expect(summary.taxTotal).toBe(180)
    expect(summary.total).toBe(1680)
  })
})
