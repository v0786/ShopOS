import { mobileRpc } from './service'
import type { MobileScope } from './types'

// P08 M03 · Amounts and quantities stay decimal strings across the RPC boundary.
export type RepairStatus =
  | 'received' | 'estimated' | 'approved' | 'in_progress' | 'ready' | 'delivered' | 'cancelled'

export type RepairCommand =
  | {
      action: 'create'
      customerId: string
      device: string
      condition: string
      issue: string
      accessories?: string
      saleLineId?: string | null
      fileId?: string | null
    }
  | { action: 'estimate'; jobId: string; technicianId: string; amount: string }
  | { action: 'assign'; jobId: string; technicianId: string }
  | { action: 'approve' | 'cancel'; jobId: string; note: string }
  | { action: 'part'; jobId: string; productId: string; quantity: string }
  | { action: 'start' | 'ready' | 'deliver'; jobId: string }

export interface RepairEvent {
  action: RepairCommand['action']
  at: string
  note: string | null
  productName: string | null
  quantity: string | null
}

export interface RepairJob {
  id: string
  customerId: string
  customerName: string
  device: string
  condition: string
  issue: string
  accessories: string
  saleLineId: string | null
  imei: string | null
  serialNumber: string | null
  fileId: string | null
  fileName: string | null
  technicianId: string | null
  technicianName: string | null
  amount: string | null
  status: RepairStatus
  createdAt: string
  history: RepairEvent[]
}

export interface RepairBoard {
  jobs: RepairJob[]
  technicians: { id: string; name: string }[]
  files: { id: string; name: string }[]
  hasMore: boolean
}

export interface RepairResult {
  jobId: string
  status: RepairStatus
  duplicate: boolean
}

export function getMobileRepairs(scope: MobileScope, search = '', offset = 0) {
  return mobileRpc<RepairBoard>('get_mobile_repairs', {
    p_organization_id: scope.organizationId,
    p_store_id: scope.storeId,
    p_search: search.trim(),
    p_offset: offset,
  })
}

export function postMobileRepair(scope: MobileScope, idempotencyKey: string, command: RepairCommand) {
  return mobileRpc<RepairResult>('post_mobile_repair', {
    p_organization_id: scope.organizationId,
    p_store_id: scope.storeId,
    p_idempotency_key: idempotencyKey,
    p_command: command,
  })
}
