import { supabase } from '../../lib/supabase'

export type FractionalReceiptLine = {
  productId: string
  quantity: number
  unitCost: number
  units?: Array<{ imei?: string; serialNumber?: string }>
}

export type PostFractionalReceiptInput = {
  organizationId: string
  storeId: string
  supplierName: string
  supplierId?: string | null
  invoiceNumber: string
  invoiceDate: string
  intakeMethod: 'manual' | 'tally' | 'scan'
  idempotencyKey: string
  lines: FractionalReceiptLine[]
  originalSourceRows?: unknown[]
}

export type FractionalStockLine = {
  productId: string
  quantity: number
}

export type FractionalTransferInput = {
  organizationId: string
  sourceStoreId: string
  destinationStoreId: string
  idempotencyKey: string
  reason: string
  lines: FractionalStockLine[]
}

export type FractionalTransferResult = {
  transfer_id: string
  duplicate: boolean
  line_count: number
}

function requirePositiveFinite(value: number, label: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(label + ' must be a positive number.')
  }
}

function requireThreeDecimalPlaces(value: number, label: string): void {
  // The database stores up to three decimal places. Reject rather than silently round.
  if (Math.abs(value * 1000 - Math.round(value * 1000)) > 1e-8) {
    throw new Error(label + ' can have at most three decimal places.')
  }
}

async function hashPayload(payload: unknown): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Secure request hashing is unavailable in this environment.')
  }
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify(payload)),
  )
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

function normalizeLines<T extends { productId: string; quantity: number }>(lines: T[]): T[] {
  return [...lines]
    .map(line => ({ ...line }))
    .sort((a, b) => a.productId.localeCompare(b.productId))
}

export const fractionalInventoryService = {
  async postReceipt(input: PostFractionalReceiptInput): Promise<{ receipt_id: string; duplicate: boolean; line_count: number }> {
    if (!input.organizationId || !input.storeId || !input.idempotencyKey) {
      throw new Error('Business, branch and idempotency key are required.')
    }
    if (!input.supplierName.trim() || !input.invoiceNumber.trim() || !input.invoiceDate) {
      throw new Error('Supplier and supplier invoice details are required.')
    }
    if (!input.lines.length) throw new Error('Add at least one receipt line.')

    const lines = normalizeLines(input.lines)
    for (const line of lines) {
      if (!line.productId) throw new Error('Every receipt line needs a product.')
      requirePositiveFinite(line.quantity, 'Receipt quantity')
      requireThreeDecimalPlaces(line.quantity, 'Receipt quantity')
      requirePositiveFinite(line.unitCost, 'Unit cost')
      if (line.units?.length && line.quantity % 1 !== 0) {
        throw new Error('IMEI/serial-tracked products must be received in whole units.')
      }
    }

    const rpcLines = lines.map(line => ({
      product_id: line.productId,
      quantity: line.quantity,
      unit_cost: line.unitCost,
      ...(line.units ? {
        units: line.units.map(unit => ({
          imei: unit.imei?.trim() || null,
          serial_number: unit.serialNumber?.trim() || null,
        })),
      } : {}),
    }))
    const payload = {
      organizationId: input.organizationId,
      storeId: input.storeId,
      supplierId: input.supplierId ?? null,
      supplierName: input.supplierName.trim(),
      invoiceNumber: input.invoiceNumber.trim(),
      invoiceDate: input.invoiceDate,
      intakeMethod: input.intakeMethod,
      lines: rpcLines,
    }
    const requestHash = await hashPayload(payload)

    const { data, error } = await supabase.rpc('post_stock_receipt_quantity', {
      p_organization_id: input.organizationId,
      p_store_id: input.storeId,
      p_supplier_name: input.supplierName.trim(),
      p_supplier_id: input.supplierId ?? null,
      p_invoice_number: input.invoiceNumber.trim(),
      p_invoice_date: input.invoiceDate,
      p_intake_method: input.intakeMethod,
      p_idempotency_key: input.idempotencyKey,
      p_request_hash: requestHash,
      p_lines: rpcLines,
      p_original_source_rows: input.originalSourceRows ?? [],
    })
    if (error) throw error
    return data as { receipt_id: string; duplicate: boolean; line_count: number }
  },

  async adjust(input: {
    organizationId: string
    storeId: string
    productId: string
    quantityDelta: number
    reason: string
  }): Promise<void> {
    if (!input.organizationId || !input.storeId || !input.productId) {
      throw new Error('Business, branch and product are required.')
    }
    if (!Number.isFinite(input.quantityDelta) || input.quantityDelta === 0) {
      throw new Error('Adjustment quantity must be a non-zero number.')
    }
    requireThreeDecimalPlaces(input.quantityDelta, 'Adjustment quantity')
    if (input.reason.trim().length < 3) {
      throw new Error('Enter an adjustment reason of at least three characters.')
    }

    const { error } = await supabase.rpc('adjust_store_inventory_quantity', {
      p_organization_id: input.organizationId,
      p_store_id: input.storeId,
      p_product_id: input.productId,
      p_quantity_delta: input.quantityDelta,
      p_reason: input.reason.trim(),
    })
    if (error) throw error
  },

  async transfer(input: FractionalTransferInput): Promise<FractionalTransferResult> {
    if (!input.organizationId || !input.sourceStoreId || !input.destinationStoreId) {
      throw new Error('Business and both branches are required.')
    }
    if (input.sourceStoreId === input.destinationStoreId) {
      throw new Error('Source and destination branches must be different.')
    }
    if (!input.idempotencyKey) throw new Error('An idempotency key is required.')
    if (input.reason.trim().length < 3) throw new Error('Enter a transfer reason of at least three characters.')
    if (!input.lines.length) throw new Error('Add at least one product to transfer.')

    const totals = new Map<string, number>()
    for (const line of input.lines) {
      if (!line.productId) throw new Error('Every transfer line needs a product.')
      requirePositiveFinite(line.quantity, 'Transfer quantity')
      requireThreeDecimalPlaces(line.quantity, 'Transfer quantity')
      totals.set(line.productId, Number(((totals.get(line.productId) ?? 0) + line.quantity).toFixed(3)))
    }
    const lines = [...totals.entries()]
      .map(([product_id, quantity]) => ({ product_id, quantity }))
      .sort((a, b) => a.product_id.localeCompare(b.product_id))

    const { data, error } = await supabase.rpc('transfer_store_stock_quantity', {
      p_organization_id: input.organizationId,
      p_source_store_id: input.sourceStoreId,
      p_destination_store_id: input.destinationStoreId,
      p_idempotency_key: input.idempotencyKey,
      p_reason: input.reason.trim(),
      p_lines: lines,
    })
    if (error) throw error
    return data as FractionalTransferResult
  },
}
