/**
 * Central GST calculation for invoices.
 *
 * Money is rounded to paise. Every displayed or persisted total must come from this module so
 * the cart, the saved sale, and the printed invoice cannot drift apart.
 */

export type TaxCategory = 'taxable' | 'zero_rated' | 'exempt' | 'non_taxable'

export type PriceTaxMode = 'inclusive' | 'exclusive'

export interface InvoiceLineInput {
  quantity: number
  unitPrice: number
  gstRate: number
  isTaxable?: boolean
  /** Absolute line-level discount in rupees. */
  discountAmount?: number
}

export interface TaxedLine {
  quantity: number
  unitPrice: number
  discountAmount: number
  taxableValue: number
  taxAmount: number
  taxRate: number
  taxCategory: TaxCategory
}

export interface TaxBreakupRow {
  rate: number
  taxableValue: number
  taxAmount: number
  cgst: number
  sgst: number
  igst: number
}

export interface InvoiceTaxSummary {
  lines: TaxedLine[]
  taxableSubtotal: number
  discountTotal: number
  taxTotal: number
  total: number
  breakdown: TaxBreakupRow[]
}

export interface InvoiceTaxOptions {
  /** False for a non-GST sale: no tax is added even if a product has a rate configured. */
  taxEnabled: boolean
  interState: boolean
  priceTaxMode?: PriceTaxMode
}

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function normalizeRate(rate: number): number {
  if (!Number.isFinite(rate) || rate <= 0) return 0
  return Math.min(100, rate)
}

export function calculateInvoiceTax(
  inputs: readonly InvoiceLineInput[],
  options: InvoiceTaxOptions,
): InvoiceTaxSummary {
  const mode = options.priceTaxMode ?? 'exclusive'
  const lines = inputs.map(input => {
    const quantity = Math.max(0, Math.trunc(input.quantity))
    const unitPrice = Math.max(0, input.unitPrice)
    const gross = roundMoney(quantity * unitPrice)
    const discountAmount = roundMoney(Math.min(Math.max(input.discountAmount ?? 0, 0), gross))
    const netAmount = roundMoney(gross - discountAmount)
    const isTaxable = input.isTaxable ?? true
    if (options.taxEnabled && isTaxable) {
      const taxRate = normalizeRate(input.gstRate)
      const taxCategory: TaxCategory = taxRate === 0 ? 'zero_rated' : 'taxable'
      const taxableValue = mode === 'inclusive'
        ? roundMoney(netAmount / (1 + taxRate / 100))
        : netAmount
      const taxAmount = mode === 'inclusive'
        ? roundMoney(netAmount - taxableValue)
        : roundMoney(taxableValue * taxRate / 100)
      return { quantity, unitPrice, discountAmount, taxableValue, taxAmount, taxRate, taxCategory }
    }
    return {
      quantity,
      unitPrice,
      discountAmount,
      taxableValue: netAmount,
      taxAmount: 0,
      taxRate: 0,
      taxCategory: (!isTaxable ? 'exempt' : 'non_taxable') as TaxCategory,
    }
  })

  const taxableSubtotal = roundMoney(lines.reduce((sum, line) => sum + line.taxableValue, 0))
  const discountTotal = roundMoney(lines.reduce((sum, line) => sum + line.discountAmount, 0))
  const taxTotal = roundMoney(lines.reduce((sum, line) => sum + line.taxAmount, 0))
  const total = roundMoney(taxableSubtotal + taxTotal)

  const byRate = new Map<number, { taxableValue: number; taxAmount: number; cgst: number; sgst: number; igst: number }>()
  for (const line of lines) {
    if (line.taxAmount <= 0 && line.taxRate <= 0) continue
    const current = byRate.get(line.taxRate) ?? { taxableValue: 0, taxAmount: 0, cgst: 0, sgst: 0, igst: 0 }
    current.taxableValue = roundMoney(current.taxableValue + line.taxableValue)
    current.taxAmount = roundMoney(current.taxAmount + line.taxAmount)
    if (options.interState) {
      current.igst = roundMoney(current.igst + line.taxAmount)
    } else {
      const cgstHalf = roundMoney(line.taxAmount / 2)
      const sgstHalf = roundMoney(line.taxAmount - cgstHalf)
      current.cgst = roundMoney(current.cgst + cgstHalf)
      current.sgst = roundMoney(current.sgst + sgstHalf)
    }
    byRate.set(line.taxRate, current)
  }

  const breakdown: TaxBreakupRow[] = [...byRate.entries()]
    .sort(([left], [right]) => left - right)
    .map(([rate, value]) => ({
      rate,
      taxableValue: value.taxableValue,
      taxAmount: value.taxAmount,
      cgst: value.cgst,
      sgst: value.sgst,
      igst: value.igst,
    }))

  return { lines, taxableSubtotal, discountTotal, taxTotal, total, breakdown }
}
