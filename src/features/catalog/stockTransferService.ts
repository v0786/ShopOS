import { supabase } from '../../lib/supabase'

export type StockTransferLineInput = {
  productId: string
  quantity: number
}

export type CreateStockTransferInput = {
  organizationId: string
  sourceStoreId: string
  destinationStoreId: string
  idempotencyKey: string
  reason: string
  lines: StockTransferLineInput[]
}

export type StockTransferRecord = {
  id: string
  organization_id: string
  source_store_id: string
  destination_store_id: string
  reason: string
  transferred_by: string
  transferred_at: string
}

export type CreateStockTransferResult = {
  transfer_id: string
  duplicate: boolean
  line_count?: number
}

async function hashRequest(payload: unknown): Promise<string> {
  const serialized = JSON.stringify(payload)
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Secure request hashing is unavailable in this environment.')
  }
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(serialized),
  )
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

function validateInput(input: CreateStockTransferInput): void {
  if (!input.organizationId || !input.sourceStoreId || !input.destinationStoreId) {
    throw new Error('Organization and both branches are required.')
  }
  if (input.sourceStoreId === input.destinationStoreId) {
    throw new Error('Source and destination branches must be different.')
  }
  if (!input.idempotencyKey) throw new Error('An idempotency key is required.')
  if (!input.reason.trim()) throw new Error('A transfer reason is required.')
  if (!input.lines.length) throw new Error('Add at least one product to transfer.')

  for (const line of input.lines) {
    if (!line.productId || !Number.isSafeInteger(line.quantity) || line.quantity <= 0) {
      throw new Error('Every transfer line needs a product and a positive whole-number quantity.')
    }
  }
}

export const stockTransferService = {
  async create(input: CreateStockTransferInput): Promise<CreateStockTransferResult> {
    validateInput(input)

    // Stable sorting keeps equivalent product selections hash-identical.
    // Aggregate duplicate product rows so the payload hash is stable even if
    // the UI submits the same product on multiple cart rows.
    const quantitiesByProduct = new Map<string, number>()
    for (const line of input.lines) {
      const total = (quantitiesByProduct.get(line.productId) ?? 0) + line.quantity
      if (!Number.isSafeInteger(total)) {
        throw new Error('Combined quantity for a product exceeds the safe whole-number limit.')
      }
      quantitiesByProduct.set(line.productId, total)
    }
    const lines = [...quantitiesByProduct.entries()]
      .map(([product_id, quantity]) => ({ product_id, quantity }))
      .sort((a, b) => a.product_id.localeCompare(b.product_id))

    const requestHash = await hashRequest({
      sourceStoreId: input.sourceStoreId,
      destinationStoreId: input.destinationStoreId,
      reason: input.reason.trim(),
      lines,
    })

    const { data, error } = await supabase.rpc('transfer_stock_between_stores', {
      p_organization_id: input.organizationId,
      p_source_store_id: input.sourceStoreId,
      p_destination_store_id: input.destinationStoreId,
      p_idempotency_key: input.idempotencyKey,
      p_request_hash: requestHash,
      p_reason: input.reason.trim(),
      p_lines: lines,
    })

    if (error) throw error
    return data as CreateStockTransferResult
  },

  async listForStore(organizationId: string, storeId: string, limit = 50): Promise<StockTransferRecord[]> {
    const { data, error } = await supabase
      .from('stock_transfers')
      .select('id, organization_id, source_store_id, destination_store_id, reason, transferred_by, transferred_at')
      .eq('organization_id', organizationId)
      .or(`source_store_id.eq.${storeId},destination_store_id.eq.${storeId}`)
      .order('transferred_at', { ascending: false })
      .limit(limit)
    if (error) throw error
    return (data ?? []) as StockTransferRecord[]
  },
}
