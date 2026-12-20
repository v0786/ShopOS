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

export type CreateStockTransferResult = {
  transfer_id: string
  duplicate: boolean
  line_count?: number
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

export type StockTransferLineRecord = {
  id: string
  product_id: string
  quantity: number
  unit_cost_snapshot: number
  product: {
    name: string
    brand: string
    model: string
    variant: string
    sku: string | null
  }
}

export type StockTransferDetails = {
  transfer: StockTransferRecord
  lines: StockTransferLineRecord[]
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

function normalizeLimit(limit: number): number {
  if (!Number.isFinite(limit)) return 50
  return Math.min(200, Math.max(1, Math.trunc(limit)))
}

export const stockTransferService = {
  async create(input: CreateStockTransferInput): Promise<CreateStockTransferResult> {
    validateInput(input)

    // Stable sorting keeps equivalent product selections hash-identical.
    // Aggregate duplicate product rows so the payload hash is stable even if
    // the UI submits the same product on multiple cart rows.
    const quantitiesByProduct = new Map<string, number>()
    for (const line of input.lines) {
      quantitiesByProduct.set(
        line.productId,
        (quantitiesByProduct.get(line.productId) ?? 0) + line.quantity,
      )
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
    if (!organizationId || !storeId) {
      throw new Error('Organization and branch are required to list stock transfers.')
    }

    const { data, error } = await supabase
      .from('stock_transfers')
      .select('id, organization_id, source_store_id, destination_store_id, reason, transferred_by, transferred_at')
      .eq('organization_id', organizationId)
      .or(`source_store_id.eq.${storeId},destination_store_id.eq.${storeId}`)
      .order('transferred_at', { ascending: false })
      .limit(normalizeLimit(limit))

    if (error) throw error
    return (data ?? []) as StockTransferRecord[]
  },

  async getById(organizationId: string, transferId: string): Promise<StockTransferDetails | null> {
    if (!organizationId || !transferId) {
      throw new Error('Organization and transfer ID are required.')
    }

    // RLS remains the authority for access; the organization filter also prevents
    // accidental cross-tenant lookups from callers using stale route state.
    const { data: transfer, error: transferError } = await supabase
      .from('stock_transfers')
      .select('id, organization_id, source_store_id, destination_store_id, reason, transferred_by, transferred_at')
      .eq('organization_id', organizationId)
      .eq('id', transferId)
      .maybeSingle()

    if (transferError) throw transferError
    if (!transfer) return null

    const { data: lines, error: linesError } = await supabase
      .from('stock_transfer_lines')
      .select('id, product_id, quantity, unit_cost_snapshot')
      .eq('organization_id', organizationId)
      .eq('transfer_id', transferId)
      .order('created_at', { ascending: true })

    if (linesError) throw linesError
    const transferLines = lines ?? []
    if (!transferLines.length) {
      return { transfer: transfer as StockTransferRecord, lines: [] }
    }

    const productIds = [...new Set(transferLines.map(line => line.product_id))]
    const { data: products, error: productsError } = await supabase
      .from('products')
      .select('id, name, brand, model, variant, sku')
      .eq('organization_id', organizationId)
      .in('id', productIds)

    if (productsError) throw productsError

    const productsById = new Map((products ?? []).map(product => [product.id, product]))
    const detailedLines = transferLines.map(line => {
      const product = productsById.get(line.product_id)
      // Never hide a transfer quantity when its product lookup is inconsistent.
      if (!product) {
        throw new Error(`Product ${line.product_id} is unavailable while loading transfer details.`)
      }
      return {
        ...line,
        unit_cost_snapshot: Number(line.unit_cost_snapshot),
        product: {
          name: product.name,
          brand: product.brand,
          model: product.model,
          variant: product.variant,
          sku: product.sku,
        },
      }
    })

    return {
      transfer: transfer as StockTransferRecord,
      lines: detailedLines as StockTransferLineRecord[],
    }
  },
}
