import { describe, it, expect } from 'vitest'
import { computeTaxInvoice, computeTaxLine, roundMoney } from './calculation'
import { validateSaleLines } from '../sale/calculation'
import { verifyWebhookHmacSha256 } from '../integrations/service'
import { formatThermalReceipt } from '../sale/service'
import { validateUploadMetadata } from '../files/service'
import { sandboxNotificationAdapter } from '../notifications/service'

describe('E07A / Q03 — exact BigInt paise tax & rounding math', () => {
  it('avoids IEEE 754 float drift on half-up rounding', () => {
    expect(roundMoney(1.005)).toBe(1.01)
    expect(roundMoney(2.675)).toBe(2.68)
    expect(roundMoney(0.1 + 0.2)).toBe(0.3)
  })

  it('computes exclusive intra-state GST with odd-paise CGST+SGST exact sum', () => {
    const line = computeTaxLine(
      { quantity: 1, unitPrice: 10.05, taxRate: 18, isTaxable: true },
      { taxEnabled: true, interState: false, priceTaxMode: 'exclusive' },
    )
    expect(line.taxableValue).toBe(10.05)
    expect(line.taxAmount).toBe(1.81) // 10.05 * 0.18 = 1.809 -> 1.81
    expect(line.cgstAmount + line.sgstAmount).toBeCloseTo(line.taxAmount, 2)
    expect(line.igstAmount).toBe(0)
    expect(line.totalAmount).toBe(11.86)
  })

  it('computes inclusive GST so taxable + tax equals net price exactly', () => {
    const line = computeTaxLine(
      { quantity: 1, unitPrice: 118, taxRate: 18, isTaxable: true },
      { taxEnabled: true, interState: true, priceTaxMode: 'inclusive' },
    )
    expect(line.taxableValue).toBe(100)
    expect(line.taxAmount).toBe(18)
    expect(line.igstAmount).toBe(18)
    expect(line.cgstAmount).toBe(0)
    expect(line.sgstAmount).toBe(0)
    expect(line.totalAmount).toBe(118)
  })

  it('supports fractional quantities (kg/litre) with exact totals', () => {
    const inv = computeTaxInvoice(
      [
        { productId: 'p1', quantity: 1.375, unitPrice: 80, taxRate: 5, isTaxable: true },
        { productId: 'p2', quantity: 0.5, unitPrice: 120, discountAmount: 10, taxRate: 12, isTaxable: true },
      ],
      { taxEnabled: true, interState: false, priceTaxMode: 'exclusive' },
    )
    // Line 1: 1.375 * 80 = 110.00, tax 5% = 5.50
    // Line 2: 0.5 * 120 = 60.00 - 10 = 50.00, tax 12% = 6.00
    expect(inv.taxableSubtotal).toBe(160)
    expect(inv.discountTotal).toBe(10)
    expect(inv.taxTotal).toBe(11.5)
    expect(inv.total).toBe(171.5)
    expect(inv.breakdown).toHaveLength(2)
  })

  it('applies zero tax when taxEnabled is false (non-GST bill)', () => {
    const inv = validateSaleLines(
      [{ productId: 'p1', quantity: 2, unitPrice: 500, taxRate: 18, isTaxable: true }],
      { taxEnabled: false, interState: false },
    )
    expect(inv.taxTotal).toBe(0)
    expect(inv.total).toBe(1000)
    expect(inv.lines[0].taxCategory).toBe('non_taxable')
  })

  it('clamps discount to gross line value', () => {
    const line = computeTaxLine({ quantity: 1, unitPrice: 50, discountAmount: 999, taxRate: 18, isTaxable: true })
    expect(line.discountAmount).toBe(50)
    expect(line.taxableValue).toBe(0)
    expect(line.totalAmount).toBe(0)
  })

  it('formats 58mm and 80mm thermal receipts from snapshot', () => {
    const text58 = formatThermalReceipt(
      {
        sale: {
          invoice_number: 'INV-DT-2026-27-000001',
          customer_name_snapshot: 'Walk-in',
          tax_enabled_snapshot: true,
          taxable_subtotal: 100,
          discount_total: 0,
          tax_total: 18,
          total: 118,
          balance_due: 0,
        },
        lines: [{ product_name_snapshot: 'Charger', quantity: 1, unit_price: 100, total_amount: 118 }],
        payments: [{ payment_method: 'upi', amount: 118 }],
      },
      'Apex Mobiles',
      '58mm',
    )
    expect(text58).toContain('TAX INVOICE')
    expect(text58).toContain('INV-DT-2026-27-000001')
    expect(text58).toContain('INR 118.00')
    for (const line of text58.split('\n')) {
      expect(line.length).toBeLessThanOrEqual(32)
    }
  })

  it('verifies HMAC-SHA256 webhook signatures cleanly and rejects tampering', async () => {
    const body = JSON.stringify({ event: 'test', id: 'evt_1' })
    const secret = 'sandbox-secret-key'
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    )
    const sigBuf = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body))
    const sigHex = Array.from(new Uint8Array(sigBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')

    expect(await verifyWebhookHmacSha256(body, secret, sigHex)).toBe(true)
    expect(await verifyWebhookHmacSha256(body + ' ', secret, sigHex)).toBe(false)
    expect(await verifyWebhookHmacSha256(body, 'wrong', sigHex)).toBe(false)
    expect(await verifyWebhookHmacSha256(body, secret, 'not-hex')).toBe(false)
  })

  it('validates file upload metadata & sandbox notification adapter makes no live calls', async () => {
    expect(() =>
      validateUploadMetadata('org-1', 'org-2/file.pdf', 'application/pdf', 100),
    ).toThrow(/organization prefix/)
    expect(() =>
      validateUploadMetadata('org-1', 'org-1/evil.exe', 'application/x-msdownload', 100),
    ).toThrow(/MIME type/)
    expect(() =>
      validateUploadMetadata('org-1', 'org-1/big.pdf', 'application/pdf', 20 * 1024 * 1024),
    ).toThrow(/10 MB/)

    const sent = await sandboxNotificationAdapter.send({
      notificationId: 'n1',
      channel: 'whatsapp',
      recipient: '+910000000000',
      templateKey: 'receipt',
      payload: {},
    })
    expect(sent.status).toBe('sent_sandbox')
    expect(sandboxNotificationAdapter.mode).toBe('sandbox')
  })
})
