/**
 * E09 CRM / customer ledger primitives — typed contracts.
 *
 * Customers are tenant-scoped to `organization_id`. Reads are permitted for
 * any active organization member; writes require active membership. Credit
 * policy decisions (credit limits, credit writes) are deferred until approved
 * by the owner — this engine stores customer profile/contact/ledger data but
 * performs no credit writes.
 */

export type CustomerId = string
export type OrganizationId = string
export type UserId = string

export interface CreateCustomerRequest {
  organizationId: OrganizationId
  name: string
  phone: string
  email?: string | null
  address?: string | null
  stateCode?: string | null
  gstin?: string | null
}

export interface UpdateCustomerRequest {
  customerId: CustomerId
  organizationId: OrganizationId
  name?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
  stateCode?: string | null
  gstin?: string | null
}

export interface CustomerResponse {
  id: CustomerId
  organizationId: OrganizationId
  name: string
  phone: string
  email: string | null
  address: string
  stateCode: string
  gstin: string | null
  createdBy: UserId | null
  createdAt: string
  updatedAt: string
}

export interface CustomerListResponse {
  customers: CustomerResponse[]
  count: number
}

/**
 * Minimal database client used by CRM services. Satisfied by PGlite in tests
 * and by a thin Supabase adapter in production.
 */
export interface DbClient {
  query<T = any>(sql: string, params?: any[]): Promise<{ rows: T[] }>
}

export function mapCustomerRow(row: any): CustomerResponse {
  return {
    id: row.id,
    organizationId: row.organization_id,
    name: row.name,
    phone: row.phone,
    email: row.email ?? null,
    address: row.address ?? '',
    stateCode: row.state_code ?? '',
    gstin: row.gstin ?? null,
    createdBy: row.created_by ?? null,
    createdAt: row.created_at,
    updatedAt: row.updatedAt,
  }
}
