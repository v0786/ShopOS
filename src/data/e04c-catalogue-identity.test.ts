// E04C (P05): Catalogue, units and barcode identity.
//
// Verifies the additive migration 20270110000006 adds product barcode alias
// and pack conversion tables with tenant-scoped RLS, and that
// resolve_product_by_barcode resolves aliases/SKUs/barcodes to a canonical
// product within the tenant while denying cross-tenant access.
// Runs against the real migration chain (PGlite, no mocks).
import { describe, it, expect, beforeAll, afterAll, aroundEach, beforeEach } from 'vitest'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import { createTestDb, queryAsUser } from './testDb'

const APEX_OWNER = '00000000-0000-0000-0000-000000000001'
const APEX_STAFF = '00000000-0000-0000-0000-000000000003'
const APEX_DEACTIVATED = '00000000-0000-0000-0000-000000000005'
const STAR_OWNER = '00000000-0000-0000-0000-000000000006'

const APEX_ORG = '10000000-0000-0000-0000-000000000001'
const STAR_ORG = '20000000-0000-0000-0000-000000000001'

describe('E04C catalogue, units and barcode identity', () => {
  let cluster: PGlite
  let db: Transaction

  beforeAll(async () => { cluster = await createTestDb() })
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

  async function createProduct(
    actor: string,
    org: string,
    { sku, barcode, name = 'Test Product' }: { sku?: string; barcode?: string; name?: string }
  ) {
    const rows = await queryAsUser<{ id: string }>(db, actor,
      `SELECT (public.create_product($1,$2,$3,$4,'Brand','Model','','desc','pcs','1006',true,18,false,false,120,80)).id AS id`,
      [org, name, sku ?? null, barcode ?? null])
    return rows[0].id
  }

  describe('migration applies cleanly', () => {
    it('creates product_barcode_aliases and product_pack_conversions tables', async () => {
      const rows = await queryAsUser<{ tablename: string }>(db, APEX_OWNER, `
        SELECT tablename FROM pg_tables
        WHERE schemaname='public'
          AND tablename IN ('product_barcode_aliases','product_pack_conversions')
        ORDER BY tablename
      `)
      expect(rows.map(r => r.tablename)).toEqual([
        'product_barcode_aliases',
        'product_pack_conversions',
      ])
    })

    it('has RLS enabled on both tables', async () => {
      const rows = await queryAsUser<{ relname: string; relrowsecurity: boolean }>(db, APEX_OWNER, `
        SELECT relname, relrowsecurity FROM pg_class
        WHERE relname IN ('product_barcode_aliases','product_pack_conversions')
        ORDER BY relname
      `)
      expect(rows.length).toBe(2)
      expect(rows.every(r => r.relrowsecurity)).toBe(true)
    })
  })

  describe('alias resolution', () => {
    let productId: string

    beforeEach(async () => {
      productId = await createProduct(APEX_OWNER, APEX_ORG, { sku: 'SKU-001', barcode: 'BC-001', name: 'Apple Juice' })
    })

    it('resolves a product by barcode', async () => {
      await queryAsUser(db, APEX_OWNER, `
        SELECT public.add_product_barcode_alias($1,$2,$3,'barcode')`,
        [APEX_ORG, productId, 'BC-001-ALIAS'])
      const rows = await queryAsUser<{ product_id: string }>(db, APEX_OWNER, `
        SELECT * FROM public.resolve_product_by_barcode($1,$2)`,
        [APEX_ORG, 'BC-001-ALIAS'])
      expect(rows.length).toBe(1)
      expect(rows[0].product_id).toBe(productId)
    })

    it('resolves by direct product barcode (no alias needed)', async () => {
      const rows = await queryAsUser<{ product_id: string }>(db, APEX_OWNER, `
        SELECT * FROM public.resolve_product_by_barcode($1,$2)`,
        [APEX_ORG, 'BC-001'])
      expect(rows.length).toBe(1)
      expect(rows[0].product_id).toBe(productId)
    })

    it('resolves by SKU', async () => {
      const rows = await queryAsUser<{ product_id: string }>(db, APEX_OWNER, `
        SELECT * FROM public.resolve_product_by_barcode($1,$2)`,
        [APEX_ORG, 'SKU-001'])
      expect(rows.length).toBe(1)
      expect(rows[0].product_id).toBe(productId)
    })

    it('tenant B cannot resolve tenant A alias', async () => {
      await queryAsUser(db, APEX_OWNER, `
        SELECT public.add_product_barcode_alias($1,$2,$3,'barcode')`,
        [APEX_ORG, productId, 'BC-ALIAS-APEX'])
      const rows = await queryAsUser<{ product_id: string }>(db, STAR_OWNER, `
        SELECT * FROM public.resolve_product_by_barcode($1,$2)`,
        [STAR_ORG, 'BC-ALIAS-APEX'])
      expect(rows.length).toBe(0)
    })

    it('only active tenant members can resolve direct and alias codes for the supplied organization', async () => {
      await queryAsUser(db, APEX_OWNER, `
        SELECT public.add_product_barcode_alias($1,$2,'LOCAL','internal')`,
        [APEX_ORG, productId])
      const lookup = 'SELECT product_id FROM public.resolve_product_by_barcode($1,$2)'
      for (const code of [' local ', 'BC-001', 'SKU-001']) {
        const args = [APEX_ORG, code]
        expect(await queryAsUser(db, APEX_STAFF, lookup, args)).toEqual([{ product_id: productId }])
        expect(await queryAsUser(db, STAR_OWNER, lookup, args)).toEqual([])
        expect(await queryAsUser(db, APEX_DEACTIVATED, lookup, args)).toEqual([])
      }
      await expect(queryAsUser(db, null, lookup, [APEX_ORG, 'LOCAL']))
        .rejects.toMatchObject({ code: '42501' })
    })

    it('returns only the direct match when an alias overlaps a product barcode or SKU', async () => {
      const other = await createProduct(APEX_OWNER, APEX_ORG, { sku: 'SKU-002' })
      for (const code of ['BC-001', 'SKU-001']) {
        await queryAsUser(db, APEX_OWNER,
          "SELECT public.add_product_barcode_alias($1,$2,$3,'internal')", [APEX_ORG, other, code])
        expect(await queryAsUser(db, APEX_OWNER,
          'SELECT product_id FROM public.resolve_product_by_barcode($1,$2)', [APEX_ORG, code]))
          .toEqual([{ product_id: productId }])
      }
    })

    it('shares the normalized alias namespace across code types only within one organization', async () => {
      const other = await createProduct(STAR_OWNER, STAR_ORG, { sku: 'SKU-002' })
      const add = 'SELECT public.add_product_barcode_alias($1,$2,$3,$4)'
      await queryAsUser(db, APEX_OWNER, add, [APEX_ORG, productId, 'LOCAL', 'barcode'])
      for (const kind of ['barcode', 'internal']) {
        await expect(queryAsUser(db, APEX_OWNER, add, [APEX_ORG, productId, ' Local ', kind]))
          .rejects.toMatchObject({ code: '23505' })
      }
      await queryAsUser(db, STAR_OWNER, add, [STAR_ORG, other, ' local ', 'barcode'])
      expect(await queryAsUser(db, STAR_OWNER,
        'SELECT product_id FROM public.resolve_product_by_barcode($1,$2)', [STAR_ORG, 'LOCAL']))
        .toEqual([{ product_id: other }])
    })

    it('unknown code returns empty', async () => {
      const rows = await queryAsUser<{ product_id: string }>(db, APEX_OWNER, `
        SELECT * FROM public.resolve_product_by_barcode($1,$2)`,
        [APEX_ORG, 'NO-SUCH-CODE'])
      expect(rows.length).toBe(0)
    })
  })

  describe('write authorization', () => {
    let productId: string

    beforeEach(async () => {
      productId = await createProduct(APEX_OWNER, APEX_ORG, { sku: 'SKU-AUTH', barcode: 'BC-AUTH' })
    })

    it('owner can add an alias', async () => {
      const rows = await queryAsUser<{ add_product_barcode_alias: string }>(db, APEX_OWNER, `
        SELECT public.add_product_barcode_alias($1,$2,$3,'barcode')`,
        [APEX_ORG, productId, 'BC-OWNER-ALIAS'])
      expect(rows[0].add_product_barcode_alias).toBeTruthy()
    })

    it('non-owner cannot add an alias', async () => {
      for (const actor of [APEX_STAFF, APEX_DEACTIVATED, STAR_OWNER]) {
        await expect(queryAsUser(db, actor, `
          SELECT public.add_product_barcode_alias($1,$2,$3,'barcode')`,
          [APEX_ORG, productId, 'BC-STAR-ALIAS'])).rejects.toMatchObject({ code: '42501' })
      }
    })

    it('direct INSERT on alias table is rejected', async () => {
      await expect(queryAsUser(db, APEX_OWNER, `
        INSERT INTO public.product_barcode_aliases(organization_id, product_id, code, code_type)
        VALUES ($1,$2,'BC-DIRECT','barcode')`,
        [APEX_ORG, productId])).rejects.toMatchObject({ code: '42501' })
    })
  })
})
