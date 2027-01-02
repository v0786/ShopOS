import { describe, it, expect, beforeAll, afterAll, aroundEach, beforeEach } from 'vitest'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import { createTestDb, queryAsUser as request } from './testDb'

const APEX_OWNER = '00000000-0000-0000-0000-000000000001'
const APEX_STAFF1 = '00000000-0000-0000-0000-000000000003'
const APEX_WEST_STAFF = '00000000-0000-0000-0000-000000000004'
const STAR_STAFF = '00000000-0000-0000-0000-000000000008'

const APEX_ORG = '10000000-0000-0000-0000-000000000001'
const STAR_ORG = '20000000-0000-0000-0000-000000000001'
const APEX_STORE_DT = '12000000-0000-0000-0000-000000000001'
const STAR_STORE_CTR = '22000000-0000-0000-0000-000000000001'

describe('QR Customer Ordering — schema, RLS and tenant isolation', () => {
  let cluster: PGlite
  let db: Transaction

  beforeAll(async () => { cluster = await createTestDb() }, 180_000)
  afterAll(async () => { await cluster?.close() }, 60_000)

  aroundEach(async run => {
    await cluster.transaction(async tx => {
      db = tx
      try { await run() } finally { await tx.rollback() }
    })
  })

  describe('Schema installation', () => {
    it('creates all QR customer ordering tables', async () => {
      const tables = await db.query(`
        SELECT
          to_regclass('public.restaurant_floors') IS NOT NULL AS restaurant_floors,
          to_regclass('public.restaurant_tables') IS NOT NULL AS restaurant_tables,
          to_regclass('public.qr_tokens') IS NOT NULL AS qr_tokens,
          to_regclass('public.dining_sessions') IS NOT NULL AS dining_sessions,
          to_regclass('public.guest_sessions') IS NOT NULL AS guest_sessions,
          to_regclass('public.service_request_types') IS NOT NULL AS service_request_types,
          to_regclass('public.service_requests') IS NOT NULL AS service_requests,
          to_regclass('public.restaurant_customer_orders') IS NOT NULL AS restaurant_customer_orders,
          to_regclass('public.restaurant_customer_order_items') IS NOT NULL AS restaurant_customer_order_items
      `)
      expect(tables.rows[0]).toEqual({
        restaurant_floors: true, restaurant_tables: true, qr_tokens: true,
        dining_sessions: true, guest_sessions: true, service_request_types: true,
        service_requests: true, restaurant_customer_orders: true,
        restaurant_customer_order_items: true,
      })
    })

    it('installs RLS on all new tables', async () => {
      const rls = await db.query<{ relname: string; relrowsecurity: boolean }>(`
        SELECT relname, relrowsecurity
        FROM pg_class
        WHERE relname IN (
          'restaurant_floors','restaurant_tables','qr_tokens','dining_sessions',
          'guest_sessions','service_request_types','service_requests',
          'restaurant_customer_orders','restaurant_customer_order_items'
        )
        ORDER BY relname
      `)
      for (const row of rls.rows) {
        expect(row.relrowsecurity).toBe(true)
      }
    })
  })

  describe('CRUD and tenant isolation', () => {
    let floorId: string
    let tableId: string
    let tokenId: string

    beforeEach(async () => {
      const f = await request<{ id: string }>(db, APEX_OWNER, `
        INSERT INTO public.restaurant_floors (organization_id, store_id, name)
        VALUES ($1, $2, 'Ground Floor') RETURNING id
      `, [APEX_ORG, APEX_STORE_DT])
      floorId = f[0].id

      const t = await request<{ id: string }>(db, APEX_OWNER, `
        INSERT INTO public.restaurant_tables (organization_id, store_id, floor_id, table_number, name, capacity)
        VALUES ($1, $2, $3, 'T1', 'Table 1', 4) RETURNING id
      `, [APEX_ORG, APEX_STORE_DT, floorId])
      tableId = t[0].id

      const q = await request<{ id: string, token: string }>(db, APEX_OWNER, `
        INSERT INTO public.qr_tokens (organization_id, store_id, restaurant_table_id, token)
        VALUES ($1, $2, $3, 'qr_' || md5(random()::text || clock_timestamp()::text))
        RETURNING id, token
      `, [APEX_ORG, APEX_STORE_DT, tableId])
      tokenId = q[0].id
    })

    it('owner can create and read own org floor, table, token', async () => {
      const rows = await request<{ id: string, name: string }>(db, APEX_OWNER, `
        SELECT id, name FROM public.restaurant_floors WHERE organization_id = $1
      `, [APEX_ORG])
      expect(rows.length).toBeGreaterThanOrEqual(1)
    })

    it('staff can read own org tables', async () => {
      const rows = await request<{ id: string, table_number: string }>(db, APEX_STAFF1, `
        SELECT id, table_number FROM public.restaurant_tables WHERE organization_id = $1
      `, [APEX_ORG])
      expect(rows.length).toBeGreaterThanOrEqual(1)
    })

    it('cross-tenant staff cannot read another org tables', async () => {
      const rows = await request<{ id: string }>(db, STAR_STAFF, `
        SELECT id FROM public.restaurant_tables WHERE organization_id = $1
      `, [APEX_ORG])
      expect(rows).toEqual([])
    })

    it('staff at a different branch cannot read tables or tokens', async () => {
      for (const table of ['restaurant_floors', 'restaurant_tables', 'qr_tokens']) {
        expect(await request(db, APEX_WEST_STAFF,
          `SELECT id FROM public.${table} WHERE store_id = $1`, [APEX_STORE_DT])).toEqual([])
      }
    })

    it('anon cannot read restaurant tables directly (RPC-only public access)', async () => {
      await expect(request(db, null, `
        SELECT id, table_number FROM public.restaurant_tables WHERE organization_id = $1
      `, [APEX_ORG])).rejects.toMatchObject({ code: '42501' })
    })

    it('staff cannot create tables in another org', async () => {
      let error: any = null
      try {
        await request(db, STAR_STAFF, `
          INSERT INTO public.restaurant_floors (organization_id, store_id, name)
          VALUES ($1, $2, 'X') RETURNING id
        `, [STAR_ORG, STAR_STORE_CTR])
      } catch (e) { error = e }
      expect(error).toBeTruthy()
    })

    it('anon cannot insert a qr token', async () => {
      let error: any = null
      try {
        await request(db, null, `
          INSERT INTO public.qr_tokens (organization_id, store_id, restaurant_table_id, token)
          VALUES ($1, $2, $3, 'anon-token') RETURNING id
        `, [APEX_ORG, APEX_STORE_DT, tableId])
      } catch (e) { error = e }
      expect(error).toBeTruthy()
    })

    it('qr token values are non-guessable (not raw ids)', async () => {
      const rows = await request<{ token: string }>(db, APEX_OWNER, `
        SELECT token FROM public.qr_tokens WHERE id = $1
      `, [tokenId])
      const token = rows[0].token
      expect(token).not.toEqual(tokenId)
      expect(token.length).toBeGreaterThan(8)
    })
  })

  describe('Public RPCs (anon access)', () => {
    let floorId: string
    let tableId: string
    let tokenId: string
    let token: string
    let sessionCode: string
    let productId: string

    beforeEach(async () => {
      const f = await request<{ id: string }>(db, APEX_OWNER, `
        INSERT INTO public.restaurant_floors (organization_id, store_id, name)
        VALUES ($1, $2, 'Ground Floor') RETURNING id
      `, [APEX_ORG, APEX_STORE_DT])
      floorId = f[0].id

      const t = await request<{ id: string }>(db, APEX_OWNER, `
        INSERT INTO public.restaurant_tables (organization_id, store_id, floor_id, table_number, name, capacity)
        VALUES ($1, $2, $3, 'T1', 'Table 1', 4) RETURNING id
      `, [APEX_ORG, APEX_STORE_DT, floorId])
      tableId = t[0].id

      const q = await request<{ id: string, token: string }>(db, APEX_OWNER, `
        INSERT INTO public.qr_tokens (organization_id, store_id, restaurant_table_id, token)
        VALUES ($1, $2, $3, 'qr_' || md5(random()::text || clock_timestamp()::text))
        RETURNING id, token
      `, [APEX_ORG, APEX_STORE_DT, tableId])
      tokenId = q[0].id
      token = q[0].token

      const p = await request<{ id: string }>(db, APEX_OWNER, `
        INSERT INTO public.products (organization_id, store_id, name, sku, default_selling_price, gst_rate, is_taxable, is_active, available, unit)
        VALUES ($1, $2, 'Paneer Pizza', 'PPZ-001', 299.75, 5, true, true, true, 'piece')
        RETURNING id
      `, [APEX_ORG, APEX_STORE_DT])
      productId = p[0].id

      await request(db, APEX_OWNER, `
        INSERT INTO public.modifier_groups (organization_id, menu_item_id, name, required, min_selection, max_selection, options)
        VALUES ($1, $2, 'Size', true, 1, 1, $3)
      `, [APEX_ORG, productId, JSON.stringify([
        { id: 'small', name: 'Small', price_delta: 0, is_default: true, available: true },
        { id: 'large', name: 'Large', price_delta: 5000, is_default: false, available: true },
      ])])

      const s = await request<{ session_code: string }>(db, APEX_OWNER, `
        INSERT INTO public.dining_sessions (organization_id, store_id, restaurant_table_id, qr_token_id, opened_by, session_code)
        VALUES ($1, $2, $3, $4, $5, 'sess_' || md5(random()::text))
        RETURNING session_code
      `, [APEX_ORG, APEX_STORE_DT, tableId, tokenId, APEX_OWNER])
      sessionCode = s[0].session_code
    })

    async function join(guestToken: string | null = null) {
      const [guest] = await request<{ ok: boolean; guest_token: string | null }>(db, null,
        "SELECT * FROM public.join_dining_session($1,'Guest',$2)", [sessionCode, guestToken])
      return guest
    }

    async function expectSessionDenied() {
      expect(await request(db, null, 'SELECT * FROM public.get_public_menu($1)', [sessionCode])).toEqual([])
      expect(await join()).toMatchObject({ ok: false, guest_token: null })
    }

    it('anon can validate a valid QR token', async () => {
      const rows = await request<{ ok: boolean, table_number: string, error: string }>(db, null, `
        SELECT * FROM public.validate_qr_token($1)
      `, [token])
      expect(rows[0].ok).toBe(true)
      expect(rows[0].table_number).toEqual('T1')
      expect(rows[0].error).toBeNull()
      expect(rows[0]).toMatchObject({ session_code: sessionCode })
    })

    it.each(['is_active = false', 'disabled_at = now()', 'expires_at = now()'])(
      'rejects an invalidated QR token and previously issued session code when %s', async change => {
        await request(db, APEX_OWNER, `UPDATE public.qr_tokens SET ${change} WHERE id = $1`, [tokenId])
        expect(await request(db, null, 'SELECT * FROM public.validate_qr_token($1)', [token])).toEqual([])
        await expectSessionDenied()
      })

    it('does not expose a previous token’s session through a replacement code', async () => {
      const [replacement] = await request<{token: string}>(db, APEX_OWNER, `
        INSERT INTO public.qr_tokens (organization_id, store_id, restaurant_table_id, token, rotated_from)
        VALUES ($1, $2, $3, gen_random_uuid()::text, $4) RETURNING token
      `, [APEX_ORG, APEX_STORE_DT, tableId, tokenId])
      const rows = await request(db, null, 'SELECT * FROM public.validate_qr_token($1)', [replacement.token])
      expect(rows).toEqual([expect.objectContaining({ ok: true, session_code: null })])
      expect(await request(db, null, 'SELECT * FROM public.validate_qr_token($1)', [token])).toEqual([])
      await expectSessionDenied()
    })

    it('denies a session after its expiry timestamp even when status is open', async () => {
      await request(db, APEX_OWNER, 'UPDATE public.dining_sessions SET expires_at = now() WHERE session_code = $1', [sessionCode])
      expect(await request(db, null, 'SELECT session_code FROM public.validate_qr_token($1)', [token]))
        .toEqual([{ session_code: null }])
      await expectSessionDenied()
    })

    it('rejects a session whose branch does not match its token', async () => {
      await db.query('UPDATE public.dining_sessions SET store_id = $1 WHERE session_code = $2',
        ['12000000-0000-0000-0000-000000000002', sessionCode])
      await expectSessionDenied()
    })

    it('blocks menu access and joins when the workspace no longer has access', async () => {
      await db.query("UPDATE public.organization_subscriptions SET status = 'expired' WHERE organization_id = $1", [APEX_ORG])
      expect(await request(db, null, 'SELECT * FROM public.validate_qr_token($1)', [token])).toEqual([])
      await expectSessionDenied()
    })

    it('applies explicit QR entitlements for versioned plans', async () => {
      const setPlan = "UPDATE public.organization_subscriptions SET plan_id = $1, plan_version = 1 WHERE organization_id = $2"
      await db.query(setPlan, ['essential', APEX_ORG])
      await expectSessionDenied()
      await db.query(setPlan, ['advance', APEX_ORG])
      expect((await join()).ok).toBe(true)
    })

    it('rejects invented guest tokens and never creates a guest with caller-chosen credentials', async () => {
      expect(await join('unknown')).toMatchObject({ ok: false, guest_token: null })
      for (const actor of [null, APEX_STAFF1]) {
        await expect(request(db, actor, 'INSERT INTO public.guest_sessions DEFAULT VALUES'))
          .rejects.toMatchObject({ code: '42501' })
        await expect(request(db, actor, 'SELECT guest_token FROM public.guest_sessions'))
          .rejects.toMatchObject({ code: '42501' })
      }
    })

    it('allows resuming an active guest but rejects a full session and expired guest', async () => {
      await request(db, APEX_OWNER, 'UPDATE public.dining_sessions SET max_guests = 1 WHERE session_code = $1', [sessionCode])
      const guest = await join()
      expect(guest.ok).toBe(true)
      expect(await join(guest.guest_token)).toEqual(guest)
      expect(await join()).toMatchObject({ ok: false, guest_token: null })
      await db.query('UPDATE public.guest_sessions SET expires_at = now() WHERE guest_token = $1', [guest.guest_token])
      expect(await join(guest.guest_token)).toMatchObject({ ok: false, guest_token: null })
      expect((await join()).ok).toBe(true)
    })

    it('anon validation rejects invalid token without disclosing token existence', async () => {
      const rows = await request<{ ok: boolean, error: string }>(db, null, `
        SELECT * FROM public.validate_qr_token($1)
      `, ['invalid-token-xyz'])
      expect(rows).toEqual([])
    })

    it('anon has no direct table grants on QR or tenant tables', async () => {
      for (const table of [
        'products', 'menu_categories', 'modifier_groups', 'qr_tokens',
        'restaurant_tables', 'stores', 'organizations', 'dining_sessions',
        'guest_sessions', 'sales', 'restaurant_floors', 'service_requests',
        'service_request_types', 'restaurant_customer_orders', 'restaurant_customer_order_items',
      ]) {
        await expect(request(db, null, `SELECT * FROM public.${table} LIMIT 1`))
          .rejects.toMatchObject({ code: '42501' })
      }
      await expect(request(db, null, `SELECT * FROM public.qr_token_lookup($1)`, [token]))
        .rejects.toMatchObject({ code: '42501' })
    })

    it('public menu RPC returns only active, available items for the session', async () => {
      const rows = await request<{ product_id: string, name: string, available: boolean }>(db, null, `
        SELECT * FROM public.get_public_menu($1)
      `, [sessionCode])
      expect(rows.length).toBeGreaterThanOrEqual(1)
      expect(rows.some((r) => r.product_id === productId && r.available)).toBe(true)
    })

    it('public menu RPC excludes unavailable products', async () => {
      await request(db, APEX_OWNER, `
        UPDATE public.products SET available = false WHERE id = $1
      `, [productId])
      const rows = await request<{ product_id: string }>(db, null, `
        SELECT * FROM public.get_public_menu($1)
      `, [sessionCode])
      expect(rows.some((r) => r.product_id === productId)).toBe(false)
    })

    it('anon can fetch the public menu for an open session', async () => {
      const rows = await request<{ product_id: string, name: string, price_paise: string, available: boolean }>(db, null, `
        SELECT * FROM public.get_public_menu($1)
      `, [sessionCode])
      expect(rows.length).toBeGreaterThanOrEqual(1)
      expect(rows.some((r) => r.product_id === productId && r.available)).toBe(true)
      expect(Number(rows.find(r => r.product_id === productId)?.price_paise)).toBe(29975)
    })

    it('get_public_menu returns empty for a closed session', async () => {
      await request(db, APEX_OWNER, `
        UPDATE public.dining_sessions SET status = 'closed' WHERE session_code = $1
      `, [sessionCode])
      const rows = await request<{ product_id: string }>(db, null, `
        SELECT * FROM public.get_public_menu($1)
      `, [sessionCode])
      expect(rows).toEqual([])
    })

    it('get_public_menu returns modifier groups for customization', async () => {
      const rows = await request<{ product_id: string, modifier_groups: any }>(db, null, `
        SELECT * FROM public.get_public_menu($1)
      `, [sessionCode])
      const pizza = rows.find((r) => r.product_id === productId)
      expect(pizza).toBeTruthy()
      if (!pizza) throw new Error('Expected configured menu item in public menu')
      expect(Array.isArray(pizza.modifier_groups)).toBe(true)
      expect(pizza.modifier_groups.length).toBeGreaterThanOrEqual(1)
      expect(pizza.modifier_groups[0].name).toEqual('Size')
      expect(pizza.modifier_groups[0].required).toBe(true)
    })

    it('anon can join an open dining session', async () => {
      const rows = await request<{ ok: boolean, guest_token: string, table_number: string, error: string }>(db, null, `
        SELECT * FROM public.join_dining_session($1, $2)
      `, [sessionCode, 'Rahul'])
      expect(rows[0].ok).toBe(true)
      expect(rows[0].guest_token).toBeTruthy()
      expect(rows[0].table_number).toEqual('T1')
      expect(rows[0].error).toBeNull()
    })

    it('joining a closed session is rejected', async () => {
      await request(db, APEX_OWNER, `
        UPDATE public.dining_sessions SET status = 'closed' WHERE session_code = $1
      `, [sessionCode])
      const rows = await request<{ ok: boolean, error: string }>(db, null, `
        SELECT * FROM public.join_dining_session($1, $2)
      `, [sessionCode, 'Rahul'])
      expect(rows[0].ok).toBe(false)
      expect(rows[0].error).toBeTruthy()
    })
  })
})
