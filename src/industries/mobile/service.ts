import { supabase } from '../../lib/supabase'
import type { MobileBoard, MobileCommand, MobileInvoice, MobileResult, MobileScope, MobileStockReceipt } from './types'

export class MobileError extends Error {
  readonly code: string

  constructor(code: string) {
    super('Mobile workspace request failed')
    this.code = code
  }
}

export async function mobileRpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args)
  if (error || data == null) throw new MobileError(error?.code || 'NETWORK')
  return data as T
}

function scopeArgs(scope: MobileScope) {
  return { p_organization_id: scope.organizationId, p_store_id: scope.storeId }
}

export function getMobileWorkspace(scope: MobileScope, search = '', offset = 0) {
  return mobileRpc<MobileBoard>('get_mobile_workspace', {
    ...scopeArgs(scope), p_search: search.trim(), p_offset: offset,
  })
}

export function getMobileInvoice(scope: MobileScope, saleId: string) {
  return mobileRpc<MobileInvoice>('get_mobile_invoice', { ...scopeArgs(scope), p_sale_id: saleId })
}

export function postMobileCommand(scope: MobileScope, idempotencyKey: string, command: MobileCommand) {
  return mobileRpc<MobileResult>('post_mobile_command', {
    ...scopeArgs(scope), p_idempotency_key: idempotencyKey, p_command: command,
  })
}

export function receiveMobileStock(scope: MobileScope, receipt: MobileStockReceipt) {
  return mobileRpc<{ receiptId: string; purchaseOrderId: string; total: string }>('post_mobile_command', {
    ...scopeArgs(scope), p_idempotency_key: crypto.randomUUID(), p_command: {
      action: 'purchase',
      supplierId: receipt.supplierId,
      invoiceNumber: receipt.invoiceNumber,
      invoiceDate: receipt.invoiceDate,
      lines: receipt.lines,
    },
  })
}

export function getMobileSerialStock(scope: MobileScope) {
  return mobileRpc<MobileBoard>('get_mobile_workspace', {
    ...scopeArgs(scope), p_search: '', p_offset: 0,
  }).then(board => board.units)
}
