/**
 * E07A Invoice / Tax — exact integer-paise decimal GST calculation engine.
 *
 * All monetary arithmetic uses scaled BigInt (paise = 10^-2, qty = 10^-4) so
 * IEEE 754 floating-point drift (e.g. 1.005 * 100 === 100.49999999999999)
 * cannot occur. PostgreSQL NUMERIC inside trusted RPCs remains authoritative.
 */

export type TaxCategory = 'taxable' | 'zero_rated' | 'exempt' | 'non_taxable'
export type PriceTaxMode = 'inclusive' | 'exclusive'

export interface TaxLineInput {
  productId?: string
  hsn?: string
  taxCategory?: TaxCategory
  isTaxable?: boolean
  taxRate: number // GST rate percent (0..100), e.g. 18 for 18%
  quantity: number // supports up to 4 decimal places (e.g. 1.25 kg)
  unitPrice: number // rupees (up to 2 decimal places)
  discountAmount?: number // absolute line discount in rupees
}

export interface TaxLineResult {
  quantity: number
  unitPrice: number
  discountAmount: number
  taxableValue: number
  taxAmount: number
  cgstAmount: number
  sgstAmount: number
  igstAmount: number
  totalAmount: number
  taxRate: number
  taxCategory: TaxCategory
}

export interface TaxBreakdownRow {
  rate: number
  taxableValue: number
  taxAmount: number
  cgst: number
  sgst: number
  igst: number
}

export interface TaxInvoiceOptions {
  /** False for non-GST / composition bills: zero tax applied. */
  taxEnabled: boolean
  /** True for inter-state (IGST), false for intra-state (CGST + SGST). */
  interState: boolean
  priceTaxMode?: PriceTaxMode
}

export interface TaxInvoiceResult {
  taxableSubtotal: number
  discountTotal: number
  taxTotal: number
  total: number
  breakdown: TaxBreakdownRow[]
  taxSnapshot: Record<string, unknown>
  lines: TaxLineResult[]
}

const PAISE_SCALE = 100n
const QTY_SCALE = 10000n
const RATE_SCALE = 100n // basis points: 18.00% -> 1800

/** Half-up integer division for non-negative BigInts (a / b). */
function divRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) throw new Error('Denominator must be positive')
  const neg = numerator < 0n
  const abs = neg ? -numerator : numerator
  const q = (abs + denominator / 2n) / denominator
  return neg ? -q : q
}

/** Parse a finite number/string to scaled BigInt without binary float drift. */
function toScaledBigInt(value: number | string, scaleDigits: number): bigint {
  const num = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(num)) return 0n
  const str = typeof value === 'string' ? value.trim() : num.toFixed(scaleDigits + 4)
  const neg = str.startsWith('-')
  const unsigned = neg || str.startsWith('+') ? str.slice(1) : str
  const [intPart = '0', fracPart = ''] = unsigned.split('.')
  const cleanInt = intPart.replace(/[^0-9]/g, '') || '0'
  const cleanFrac = fracPart.replace(/[^0-9]/g, '')
  const padded = (cleanFrac + '0'.repeat(scaleDigits + 1)).slice(0, scaleDigits + 1)
  const mainFrac = padded.slice(0, scaleDigits)
  const roundDigit = Number(padded[scaleDigits] ?? '0')
  let result = BigInt(cleanInt + mainFrac)
  if (roundDigit >= 5) result += 1n
  return neg ? -result : result
}

function fromPaise(paise: bigint): number {
  const neg = paise < 0n
  const abs = neg ? -paise : paise
  const whole = abs / PAISE_SCALE
  const frac = (abs % PAISE_SCALE).toString().padStart(2, '0')
  return Number(`${neg ? '-' : ''}${whole}.${frac}`)
}

/** Round a monetary value half-up to 2 decimal places (INR paise). */
export function roundMoney(value: number): number {
  return fromPaise(toScaledBigInt(value, 2))
}

/** Exact tax computation for a single line item. */
export function computeTaxLine(
  input: TaxLineInput,
  options: TaxInvoiceOptions = { taxEnabled: true, interState: false, priceTaxMode: 'exclusive' },
): TaxLineResult {
  const mode: PriceTaxMode = options.priceTaxMode ?? 'exclusive'
  const qtyScaled = toScaledBigInt(Math.max(0, input.quantity), 4) // * 10000
  const pricePaise = toScaledBigInt(Math.max(0, input.unitPrice), 2) // * 100
  const grossPaise = divRoundHalfUp(qtyScaled * pricePaise, QTY_SCALE)

  const rawDiscountPaise = toScaledBigInt(Math.max(0, input.discountAmount ?? 0), 2)
  const discountPaise = rawDiscountPaise > grossPaise ? grossPaise : rawDiscountPaise
  const netPaise = grossPaise - discountPaise

  const isTaxableFlag =
    input.isTaxable !== undefined
      ? input.isTaxable
      : (input.taxCategory ?? 'taxable') === 'taxable'

  const effectiveRateBps =
    options.taxEnabled && isTaxableFlag && input.taxCategory !== 'exempt' && input.taxCategory !== 'non_taxable'
      ? toScaledBigInt(Math.min(100, Math.max(0, input.taxRate)), 2) // 18% -> 1800
      : 0n

  let taxCategory: TaxCategory
  let taxablePaise: bigint
  let taxPaise: bigint

  if (options.taxEnabled && isTaxableFlag && input.taxCategory !== 'exempt' && input.taxCategory !== 'non_taxable') {
    taxCategory = effectiveRateBps === 0n ? 'zero_rated' : 'taxable'
    if (mode === 'inclusive' && effectiveRateBps > 0n) {
      // taxable = net / (1 + rate/100) = net * 10000 / (10000 + rateBps)
      const denom = 100n * RATE_SCALE + effectiveRateBps
      taxablePaise = divRoundHalfUp(netPaise * 100n * RATE_SCALE, denom)
      taxPaise = netPaise - taxablePaise
    } else {
      taxablePaise = netPaise
      taxPaise = divRoundHalfUp(taxablePaise * effectiveRateBps, 100n * RATE_SCALE)
    }
  } else {
    taxCategory = !isTaxableFlag || input.taxCategory === 'exempt' ? 'exempt' : 'non_taxable'
    taxablePaise = netPaise
    taxPaise = 0n
  }

  let cgstPaise = 0n
  let sgstPaise = 0n
  let igstPaise = 0n

  if (options.interState) {
    igstPaise = taxPaise
  } else {
    cgstPaise = divRoundHalfUp(taxPaise, 2n)
    sgstPaise = taxPaise - cgstPaise
  }

  const totalPaise = taxablePaise + taxPaise

  return {
    quantity: Number(input.quantity),
    unitPrice: fromPaise(pricePaise),
    discountAmount: fromPaise(discountPaise),
    taxableValue: fromPaise(taxablePaise),
    taxAmount: fromPaise(taxPaise),
    cgstAmount: fromPaise(cgstPaise),
    sgstAmount: fromPaise(sgstPaise),
    igstAmount: fromPaise(igstPaise),
    totalAmount: fromPaise(totalPaise),
    taxRate: Number(effectiveRateBps) / 100,
    taxCategory,
  }
}

/** Aggregate tax across all invoice lines into an authoritative snapshot. */
export function computeTaxInvoice(
  lines: readonly TaxLineInput[],
  options: TaxInvoiceOptions = { taxEnabled: true, interState: false, priceTaxMode: 'exclusive' },
): TaxInvoiceResult {
  const results = lines.map((line) => computeTaxLine(line, options))

  let taxableSub = 0n
  let discountSub = 0n
  let taxSub = 0n
  const byRate = new Map<number, { taxable: bigint; tax: bigint; cgst: bigint; sgst: bigint; igst: bigint }>()

  for (const r of results) {
    const tv = toScaledBigInt(r.taxableValue, 2)
    const dv = toScaledBigInt(r.discountAmount, 2)
    const tx = toScaledBigInt(r.taxAmount, 2)
    const cg = toScaledBigInt(r.cgstAmount, 2)
    const sg = toScaledBigInt(r.sgstAmount, 2)
    const ig = toScaledBigInt(r.igstAmount, 2)

    taxableSub += tv
    discountSub += dv
    taxSub += tx

    if (r.taxRate > 0 || tx > 0n) {
      const bucket = byRate.get(r.taxRate) ?? { taxable: 0n, tax: 0n, cgst: 0n, sgst: 0n, igst: 0n }
      bucket.taxable += tv
      bucket.tax += tx
      bucket.cgst += cg
      bucket.sgst += sg
      bucket.igst += ig
      byRate.set(r.taxRate, bucket)
    }
  }

  const breakdown: TaxBreakdownRow[] = [...byRate.entries()]
    .sort(([a], [b]) => a - b)
    .map(([rate, v]) => ({
      rate,
      taxableValue: fromPaise(v.taxable),
      taxAmount: fromPaise(v.tax),
      cgst: fromPaise(v.cgst),
      sgst: fromPaise(v.sgst),
      igst: fromPaise(v.igst),
    }))

  const taxableSubtotal = fromPaise(taxableSub)
  const discountTotal = fromPaise(discountSub)
  const taxTotal = fromPaise(taxSub)
  const total = fromPaise(taxableSub + taxSub)

  return {
    taxableSubtotal,
    discountTotal,
    taxTotal,
    total,
    breakdown,
    taxSnapshot: {
      tax_enabled: options.taxEnabled,
      price_tax_mode: options.priceTaxMode ?? 'exclusive',
      inter_state: options.interState,
      taxable_subtotal: taxableSubtotal,
      discount_total: discountTotal,
      tax_total: taxTotal,
      total,
      breakdown,
    },
    lines: results,
  }
}
