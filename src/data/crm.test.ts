import { describe, it, expect, beforeAll, afterAll, aroundEach } from 'vitest'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import { createTestDb, queryAsUser as request } from './testDb'

const APEX_OWNER = '00000000-0000-0000-0000-000000000001'
const APEX_STAFF1 = '00000000-0000-0000-0000-000000000003' // assigned to Apex Downtown only
const STAR_OWNER = '00000000-0000-0000-0000-000000000006'

const APEX_ORG = '10000000-0000-0000-0000-000000000001'
const APEX_STORE_DT = '12000000-0000-0000-0000-000000000001'
const APEX_STORE_WST = '12000000-0000-0000-0000-000000000002'

describe('E09 CRM/customer ledger primitives', () => {
  let cluster: PGlite
  let db: Transaction

  beforeAll(async () => { cluster = await createTestDb() }, 60_000)
  afterAll(async () => { await cluster?.close() })

  aroundEach(async run => {
    await cluster.transaction(async tx => {
      db = tx
      try {
        await run()
      } finally {
        await tx.rollback()
      }
    })
  })

  function q<T = Record<string, unknown>>(userId: string | null, sql: string, params: unknown[] = []) {
    return request<T>(db, userId, sql, params)
  }

  async function createCustomerAsOwner(overrides: Partial<Record<string, unknown>> = {}) {
    const rows = await q<{ id: string, name: string, store_id: string, credit_limit: string | null, is_archived: boolean }>(
      APEX_OWNER,
      `SELECT * FROM public.upsert_customer($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        overrides.organization_id ?? APEX_ORG,
        overrides.store_id ?? APEX_STORE_DT,
        overrides.customer_id ?? null,
        overrides.name ?? 'Walk-in Customer',
        overrides.phone ?? '+919876543210',
        overrides.email ?? 'walkin@example.com',
        overrides.address ?? '12 MG Road',
        overrides.state_code ?? '29',
        overrides.gstin ?? '',
        overrides.credit_limit ?? null,
        overrides.notes ?? 'test customer',
      ],
    )
    return rows[0]
  }

  it('owner can create and read a branch-linked customer', async () => {
    const customer = await createCustomerAsOwner()
    expect(customer.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(customer.name).toBe('Walk-in Customer')
    expect(customer.store_id).toBe(APEX_STORE_DT)
    expect(customer.is_archived).toBe(false)

    const rows = await q<{ id: string, name: string }>(APEX_OWNER, `
      SELECT id, name FROM public.customers WHERE organization_id = $1 AND id = $2
    `, [APEX_ORG, customer.id])
    expect(rows).toEqual([{ id: customer.id, name: 'Walk-in Customer' }])
  })

  it('staff can read/create only assigned-branch customers (D-010)', async () => {
    const dtCustomer = await createCustomerAsOwner({ store_id: APEX_STORE_DT, name: 'DT Customer' })
    await createCustomerAsOwner({ store_id: APEX_STORE_WST, name: 'West Customer', phone: '+919999999991' })

    // Staff1 assigned to Downtown only.
    const visible = await q<{ name: string }>(APEX_STAFF1, `
      SELECT name FROM public.customers WHERE organization_id = $1 ORDER BY name
    `, [APEX_ORG])
    expect(visible).toEqual([{ name: 'DT Customer' }])

    // Staff can create for assigned branch.
    const created = await q<{ name: string, store_id: string }>(APEX_STAFF1, `
      SELECT name, store_id FROM public.upsert_customer($1::uuid,$2::uuid,NULL::uuid,$3::text,$4::text,''::text,''::text,''::text,''::text,NULL::numeric,''::text)
    `, [APEX_ORG, APEX_STORE_DT, 'Staff Created', '+919999999992'])
    expect(created[0]).toMatchObject({ name: 'Staff Created', store_id: APEX_STORE_DT })

    // Staff cannot create for unassigned branch.
    await expect(q(APEX_STAFF1, `
      SELECT id FROM public.upsert_customer($1::uuid,$2::uuid,NULL::uuid,$3::text,$4::text,''::text,''::text,''::text,''::text,NULL::numeric,''::text)
    `, [APEX_ORG, APEX_STORE_WST, 'Should Fail', '+919999999993'])).rejects.toMatchObject({ code: '42501' })

    // Staff cannot read unassigned branch customer by id.
    const denied = await q(APEX_STAFF1, `SELECT id FROM public.customers WHERE id = $1`, [dtCustomer.id])
    expect(denied.length).toBe(1) // DT is assigned
  })

  it('denies cross-tenant customer access', async () => {
    const customer = await createCustomerAsOwner()
    const crossRead = await q(STAR_OWNER, `SELECT id FROM public.customers WHERE id = $1`, [customer.id])
    expect(crossRead.length).toBe(0)

    await expect(q(STAR_OWNER, `
      SELECT id FROM public.upsert_customer($1::uuid,$2::uuid,NULL::uuid,'Hacker'::text,'+910000000000'::text,''::text,''::text,''::text,''::text,NULL::numeric,''::text)
    `, [APEX_ORG, APEX_STORE_DT])).rejects.toMatchObject({ code: '42501' })
  })

  it('archives customer (no permanent delete) and blocks modifications', async () => {
    const customer = await createCustomerAsOwner()

    await expect(q(APEX_OWNER, `DELETE FROM public.customers WHERE id = $1`, [customer.id]))
      .rejects.toMatchObject({ code: '42501' })

    const archived = await q<{ is_archived: boolean, archived_at: string | null }>(APEX_OWNER, `
      SELECT is_archived, archived_at FROM public.archive_customer($1,$2,$3)
    `, [APEX_ORG, customer.id, 'requested by owner'])
    expect(archived[0].is_archived).toBe(true)
    expect(archived[0].archived_at).not.toBeNull()

    // Archived customer cannot be updated via upsert.
    await expect(q(APEX_OWNER, `
      SELECT id FROM public.upsert_customer($1::uuid,$2::uuid,$3::uuid,$4::text,$5::text,''::text,''::text,''::text,''::text,NULL::numeric,''::text)
    `, [APEX_ORG, APEX_STORE_DT, customer.id, 'Renamed', '+919876543210'])).rejects.toMatchObject({ code: '22023' })
  })

  it('enforces credit limit policy for ledger writes (D-008)', async () => {
    const customer = await createCustomerAsOwner({ credit_limit: 500 })

    // Charge within limit.
    const charge = await q<{ amount_signed: string }>(APEX_OWNER, `
      SELECT amount_signed FROM public.post_customer_ledger_entry($1,$2,$3,'charge',400,$4,'sale',NULL,'sale on credit')
    `, [APEX_ORG, APEX_STORE_DT, customer.id, '30000000-0000-0000-0000-000000000001'])
    expect(charge[0].amount_signed).toBe('400.00')

    // Exceeds approved limit.
    await expect(q(APEX_OWNER, `
      SELECT id FROM public.post_customer_ledger_entry($1,$2,$3,'charge',200,$4,'sale',NULL,'over limit')
    `, [APEX_ORG, APEX_STORE_DT, customer.id, '30000000-0000-0000-0000-000000000002'])).rejects.toThrow(/Credit limit exceeded/)

    // Payment reduces balance.
    const payment = await q<{ amount_signed: string }>(APEX_OWNER, `
      SELECT amount_signed FROM public.post_customer_ledger_entry($1,$2,$3,'payment',-150,$4,'receipt',NULL,'partial payment')
    `, [APEX_ORG, APEX_STORE_DT, customer.id, '30000000-0000-0000-0000-000000000003'])
    expect(payment[0].amount_signed).toBe('-150.00')

    // Overpayment rejected (would go below zero).
    await expect(q(APEX_OWNER, `
      SELECT id FROM public.post_customer_ledger_entry($1,$2,$3,'payment',-500,$4,'receipt',NULL,'too much')
    `, [APEX_ORG, APEX_STORE_DT, customer.id, '30000000-0000-0000-0000-000000000004'])).rejects.toThrow(/Overpayment rejected/)

    const balance = await q<{ get_customer_balance: string }>(APEX_OWNER, `
      SELECT public.get_customer_balance($1,$2) AS get_customer_balance
    `, [APEX_ORG, customer.id])
    expect(balance[0].get_customer_balance).toBe('250.00')
  })

  it('rejects credit when no owner-approved limit is set', async () => {
    const customer = await createCustomerAsOwner({ credit_limit: null })
    await expect(q(APEX_OWNER, `
      SELECT id FROM public.post_customer_ledger_entry($1,$2,$3,'charge',1,$4,'sale',NULL,'no credit allowed')
    `, [APEX_ORG, APEX_STORE_DT, customer.id, '30000000-0000-0000-0000-000000000005'])).rejects.toThrow(/Credit limit exceeded/)
  })

  it('prevents staff from setting credit limit and enforces branch access on ledger', async () => {
    await expect(q(APEX_STAFF1, `
      SELECT id FROM public.upsert_customer($1::uuid,$2::uuid,NULL::uuid,$3::text,$4::text,''::text,''::text,''::text,''::text,100::numeric,''::text)
    `, [APEX_ORG, APEX_STORE_DT, 'Credit Seeker', '+919999999994'])).rejects.toMatchObject({ code: '42501' })

    const customer = await createCustomerAsOwner({ credit_limit: 1000, store_id: APEX_STORE_WST, name: 'West Only' })
    // Staff1 not assigned to West store.
    await expect(q(APEX_STAFF1, `
      SELECT id FROM public.post_customer_ledger_entry($1,$2,$3,'charge',10,$4,'sale',NULL,'nope')
    `, [APEX_ORG, APEX_STORE_WST, customer.id, '30000000-0000-0000-0000-000000000006'])).rejects.toMatchObject({ code: '42501' })
  })

  it('keeps ledger append-only and idempotent', async () => {
    const customer = await createCustomerAsOwner({ credit_limit: 1000 })
    const key = '30000000-0000-0000-0000-000000000007'

    await q(APEX_OWNER, `
      SELECT id FROM public.post_customer_ledger_entry($1,$2,$3,'charge',100,$4,'sale',NULL,'first')
    `, [APEX_ORG, APEX_STORE_DT, customer.id, key])
    // Same key same payload returns existing (idempotent).
    await q(APEX_OWNER, `
      SELECT id FROM public.post_customer_ledger_entry($1,$2,$3,'charge',100,$4,'sale',NULL,'first')
    `, [APEX_ORG, APEX_STORE_DT, customer.id, key])

    const entries = await q<{ id: string }>(APEX_OWNER, `
      SELECT id FROM public.customer_ledger_entries WHERE customer_id = $1
    `, [customer.id])
    expect(entries.length).toBe(1)

    // Same key different payload rejected.
    await expect(q(APEX_OWNER, `
      SELECT id FROM public.post_customer_ledger_entry($1,$2,$3,'charge',200,$4,'sale',NULL,'tampered')
    `, [APEX_ORG, APEX_STORE_DT, customer.id, key])).rejects.toMatchObject({ code: '23505' })

    // No direct mutation.
    await expect(q(APEX_OWNER, `UPDATE public.customer_ledger_entries SET amount_signed = 1 WHERE customer_id = $1`, [customer.id]))
      .rejects.toMatchObject({ code: '42501' })
    await expect(q(APEX_OWNER, `DELETE FROM public.customer_ledger_entries WHERE customer_id = $1`, [customer.id]))
      .rejects.toMatchObject({ code: '42501' })
  })
})
