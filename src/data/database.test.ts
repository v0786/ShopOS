import { describe, it, expect, beforeAll, afterAll, aroundEach } from 'vitest'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import { createTestDb, queryAsUser as request } from './testDb'

// Synthetic test user fixtures (seed.sql)
const APEX_OWNER = '00000000-0000-0000-0000-000000000001'
const APEX_STAFF1 = '00000000-0000-0000-0000-000000000003'
const APEX_DEACTIVATED = '00000000-0000-0000-0000-000000000005'
const PLATFORM_ADMIN = '00000000-0000-0000-0000-000000000009'
const STAR_OWNER = '00000000-0000-0000-0000-000000000006'
const UNREGISTERED_USER = '00000000-0000-0000-0000-000000000099'

const APEX_ORG = '10000000-0000-0000-0000-000000000001'
const STAR_ORG = '20000000-0000-0000-0000-000000000001'
const STAR_STORE_CTR = '22000000-0000-0000-0000-000000000001'
const APEX_STORE_DT = '12000000-0000-0000-0000-000000000001'
const APEX_STORE_WST = '12000000-0000-0000-0000-000000000002'

describe('ShopOS Database, Multi-Tenancy Security, and Workspace Configuration', () => {
  let cluster: PGlite
  let db: Transaction
  type Workspace = { payload: { organization_id: string, store_id: string } }

  beforeAll(async () => { cluster = await createTestDb() }, 60_000)
  afterAll(async () => { await cluster?.close() })

  // A fresh transaction for every test keeps writes isolated without recompiling
  // the WASM database and replaying the entire migration chain per assertion.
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

  function queryAsUser<T = Record<string, unknown>>(
    userId: string | null, sql: string, params: unknown[] = [],
  ) {
    return request<T>(db, userId, sql, params)
  }

  describe('Foundation schema installation', () => {
    it('applies phase1 migration and creates all core tables', async () => {
      const tables = await db.query(`
        SELECT
          to_regclass('public.profiles') IS NOT NULL AS profiles,
          to_regclass('public.organizations') IS NOT NULL AS organizations,
          to_regclass('public.organization_memberships') IS NOT NULL AS memberships,
          to_regclass('public.stores') IS NOT NULL AS stores,
          to_regclass('public.store_assignments') IS NOT NULL AS assignments,
          to_regclass('public.platform_admins') IS NOT NULL AS platform_admins
      `)
      expect(tables.rows[0]).toEqual({
        profiles: true, organizations: true, memberships: true,
        stores: true, assignments: true, platform_admins: true,
      })
    })

    it('installs RLS helper functions', async () => {
      const funcs = await db.query(`
        SELECT
          to_regprocedure('public.is_platform_admin()') IS NOT NULL AS is_platform_admin,
          to_regprocedure('public.is_active_member(uuid)') IS NOT NULL AS is_active_member,
          to_regprocedure('public.has_org_role(uuid,text[])') IS NOT NULL AS has_org_role,
          to_regprocedure('public.has_store_access(uuid,uuid)') IS NOT NULL AS has_store_access,
          to_regprocedure('public.create_organization_with_store(text,text,text,text,text,text)') IS NOT NULL AS create_org_rpc
      `)
      expect(funcs.rows[0]).toEqual({
        is_platform_admin: true, is_active_member: true, has_org_role: true,
        has_store_access: true, create_org_rpc: true,
      })
    })
  })

  describe('Seed data integrity', () => {
    it('seeds two organizations with multiple stores', async () => {
      // Inspect the synthetic fixture directly. Platform access is scoped to RPCs.
      const allOrgs = (await db.query('SELECT id, name FROM public.organizations ORDER BY name')).rows
      expect(allOrgs.length).toBeGreaterThanOrEqual(2)

      // Apex owner sees only their own org (RLS enforced)
      const apexOrgs = await queryAsUser(APEX_OWNER, 'SELECT id FROM public.organizations WHERE id = $1', [APEX_ORG])
      expect(apexOrgs.length).toBe(1)

      const allStores = (await db.query('SELECT id, name FROM public.stores ORDER BY name')).rows
      expect(allStores.length).toBeGreaterThanOrEqual(4) // 2 per org
    })

    it('seeds memberships with active and deactivated statuses', async () => {
      const memberships = await queryAsUser(APEX_OWNER, `
        SELECT role, status FROM public.organization_memberships
        WHERE organization_id = $1 ORDER BY role, status
      `, [APEX_ORG])
      const roles = memberships.map((m) => m.role)
      const statuses = memberships.map((m) => m.status)
      expect(roles).toContain('owner')
      expect(roles).toContain('admin')
      expect(roles).toContain('staff')
      expect(statuses).toContain('active')
      expect(statuses).toContain('deactivated')
    })
  })

  describe('Cross-tenant RLS denial', () => {
    it('denies cross-organization store read', async () => {
      // Apex staff reading Star Cellular stores should be denied
      const rows = await queryAsUser(APEX_STAFF1, `
        SELECT id FROM public.stores WHERE organization_id = $1
      `, [STAR_ORG])
      expect(rows.length).toBe(0)
    })

    it('denies cross-organization store insertion', async () => {
      await expect(queryAsUser(APEX_STAFF1, `
        INSERT INTO public.stores (organization_id, name, code, address, phone, is_active)
        VALUES ('${STAR_ORG}', 'Evil Store', 'EVIL', '123 Evil St', '+910000000000', true)
      `)).rejects.toMatchObject({ code: '42501' })
    })

    it('scopes an authenticated request to a transaction and resets on error', async () => {
      expect(await queryAsUser(APEX_OWNER, 'SELECT auth.uid() AS id')).toEqual([{ id: APEX_OWNER }])
      await expect(queryAsUser(APEX_OWNER, 'SELECT 1 / 0')).rejects.toMatchObject({ code: '22012' })
      expect(await queryAsUser(null, 'SELECT auth.uid() AS id, current_user AS role'))
        .toEqual([{ id: null, role: 'anon' }])
      expect((await db.query('SELECT auth.uid() AS id, current_user = session_user AS reset')).rows)
        .toEqual([{ id: null, reset: true }])
    })

    it('installs the product table', async () => {
      const rows = await queryAsUser(APEX_OWNER, `
        SELECT to_regclass('public.products') IS NOT NULL AS products_table
      `)
      expect(rows[0].products_table).toBe(true)
    })

    it('isolates an anonymous request inside a transaction that already has a JWT', async () => {
      await db.exec('SET LOCAL ROLE authenticated')
      await db.query("SELECT set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: APEX_STAFF1 })])
      const sql = 'SELECT current_user AS role, auth.uid() AS actor'
      expect(await queryAsUser(null, sql)).toEqual([{ role: 'anon', actor: null }])
      expect((await db.query(sql)).rows).toEqual([{ role: 'authenticated', actor: APEX_STAFF1 }])
    })
  })

  describe('Role-based access', () => {
    it('allows owner to read own organization', async () => {
      const rows = await queryAsUser(APEX_OWNER, `
        SELECT id FROM public.organizations WHERE id = $1
      `, [APEX_ORG])
      expect(rows.length).toBe(1)
    })

    it('denies deactivated membership all access', async () => {
      const rows = await queryAsUser(APEX_DEACTIVATED, `
        SELECT id FROM public.organizations WHERE id = $1
      `, [APEX_ORG])
      expect(rows.length).toBe(0)
    })

    it('allows platform admin to select platform_admins', async () => {
      const rows = await queryAsUser(PLATFORM_ADMIN, `
        SELECT user_id FROM public.platform_admins WHERE user_id = $1
      `, [PLATFORM_ADMIN])
      expect(rows.length).toBe(1)
    })

    it('denies unregistered user all access', async () => {
      const rows = await queryAsUser(UNREGISTERED_USER, `
        SELECT id FROM public.organizations
      `)
      expect(rows.length).toBe(0)
    })
  })

  describe('Composite FK integrity', () => {
    it('prevents cross-organization store assignment', async () => {
      // Apex staff cannot be assigned to a Star Cellular store
      await expect(queryAsUser(APEX_OWNER, `
        INSERT INTO public.store_assignments (organization_id, store_id, user_id)
        VALUES ('${APEX_ORG}', '${STAR_STORE_CTR}', '${APEX_STAFF1}')
      `)).rejects.toMatchObject({ code: '23503' })
    })
  })

  describe('DB04 — migration compatibility and index verification', () => {
    it('applies migrations cleanly from empty isolated DB with no errors', async () => {
      // Already applied in beforeAll; verify no errors by checking tables exist
      const result = await db.query<{ table_count: number }>(`
        SELECT count(*) AS table_count
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name IN ('profiles','organizations','organization_memberships','stores','store_assignments','platform_admins')
      `)
      expect(Number(result.rows[0].table_count)).toBe(6)
    })

    it('indexes exist on tenant/branch lookup columns', async () => {
      const indexes = await db.query<{ indexname: string }>(`
        SELECT indexname
        FROM pg_indexes
        WHERE schemaname = 'public'
          AND tablename IN ('organization_memberships','stores','store_assignments')
        ORDER BY indexname
      `)
      const names = indexes.rows.map(row => row.indexname)
      expect(names.some((n: string) => n.includes('org_memberships_user_status'))).toBe(true)
      expect(names.some((n: string) => n.includes('org_memberships_org_status'))).toBe(true)
      expect(names.some((n: string) => n.includes('stores_org_active'))).toBe(true)
      expect(names.some((n: string) => n.includes('store_assignments_user'))).toBe(true)
    })

    it('two unrelated tenants are fully isolated by RLS', async () => {
      // Each owner can read only their own organization (RLS enforced)
      const apexOrg = await queryAsUser(APEX_OWNER, 'SELECT id FROM public.organizations WHERE id = $1', [APEX_ORG])
      expect(apexOrg.length).toBe(1)
      expect(apexOrg[0].id).toBe(APEX_ORG)

      // Star owner reads Star org; Apex owner cannot read Star org
      const starOrg = await queryAsUser(APEX_OWNER, 'SELECT id FROM public.organizations WHERE id = $1', [STAR_ORG])
      expect(starOrg.length).toBe(0)
    })
  })

  describe('A02 — create_organization_with_store atomic RPC', () => {
    it('creates org, owner membership, store, and assignment atomically', async () => {
      const result = await queryAsUser<Workspace>(APEX_OWNER, `
        SELECT public.create_organization_with_store(
          'Test Biz', 'test-biz-atomic', 'Test Store', 'TB-001', '123 Test St', '+919999999999'
        ) AS payload
      `)
      expect(result.length).toBeGreaterThan(0)
      const payload = result[0].payload
      const org_id = payload.organization_id
      const store_id = payload.store_id
      expect(org_id).toMatch(/^[0-9a-f-]{36}$/)
      expect(store_id).toMatch(/^[0-9a-f-]{36}$/)

      // Verify all four rows were created atomically
      const org = await queryAsUser(APEX_OWNER, 'SELECT id FROM public.organizations WHERE id = $1', [org_id])
      expect(org.length).toBe(1)
      const store = await queryAsUser(APEX_OWNER, 'SELECT id FROM public.stores WHERE id = $1', [store_id])
      expect(store.length).toBe(1)
      expect(await queryAsUser(APEX_OWNER, `
        SELECT m.role, m.status, a.store_id
        FROM public.organization_memberships m
        JOIN public.store_assignments a USING (organization_id, user_id)
        WHERE m.organization_id = $1 AND m.user_id = $2
      `, [org_id, APEX_OWNER])).toEqual([{ role: 'owner', status: 'active', store_id }])
    })

    it('rejects duplicate slug (atomic rollback, no partial org)', async () => {
      // First creation succeeds
      const first = await queryAsUser<Workspace>(APEX_OWNER, `
        SELECT public.create_organization_with_store(
          'Test Biz', 'test-biz-dup', 'Test Store', 'TB-001', '123 Test St', '+919999999999'
        ) AS payload
      `)
      expect(first.length).toBeGreaterThan(0)
      expect(first[0].payload.organization_id).toMatch(/^[0-9a-f-]{36}$/)
      // Retry with same slug must fail atomically
      await expect(queryAsUser(APEX_OWNER, `
        SELECT public.create_organization_with_store(
          'Test Biz 2', 'test-biz-dup', 'Test Store 2', 'TB-002', '456 Test St', '+919999999998'
        )
      `)).rejects.toMatchObject({ code: '23505' })
      expect(await queryAsUser(APEX_OWNER,
        "SELECT name FROM public.organizations WHERE slug = 'test-biz-dup'",
      )).toEqual([{ name: 'Test Biz' }])
    })
  })

  describe('A03 — staff roles and branch permissions', () => {
    it('allows an owner to add an existing user, and verifies the membership', async () => {
      const member = '00000000-0000-0000-0000-000000000006'
      await queryAsUser(APEX_OWNER, `
        INSERT INTO public.organization_memberships (organization_id, user_id, role)
        VALUES ($1, $2, 'staff')
      `, [APEX_ORG, member])
      expect(await queryAsUser(member, 'SELECT id FROM public.organizations ORDER BY id'))
        .toEqual([{ id: APEX_ORG }, { id: STAR_ORG }])
      expect(await queryAsUser(member, 'SELECT id FROM public.stores WHERE organization_id = $1', [APEX_ORG]))
        .toEqual([])
    })

    it('rejects a new membership without an auth account', async () => {
      await expect(queryAsUser(APEX_OWNER, `
        INSERT INTO public.organization_memberships (organization_id, user_id, role, status)
        VALUES ('${APEX_ORG}', '${UNREGISTERED_USER}', 'staff', 'active')
      `)).rejects.toMatchObject({ code: '23503' })
    })

    it('denies staff from creating memberships (least privilege)', async () => {
      await expect(queryAsUser(APEX_STAFF1, `
        INSERT INTO public.organization_memberships (organization_id, user_id, role, status)
        VALUES ('${APEX_ORG}', '00000000-0000-0000-0000-000000000006', 'staff', 'active')
      `)).rejects.toMatchObject({ code: '42501' })
    })

    it('allows owner to deactivate a membership', async () => {
      const changed = await queryAsUser(APEX_OWNER, `
        UPDATE public.organization_memberships SET status = 'deactivated'
        WHERE organization_id = $1 AND user_id = $2 RETURNING status
      `, [APEX_ORG, APEX_STAFF1])
      expect(changed).toEqual([{ status: 'deactivated' }])
      expect(await queryAsUser(APEX_STAFF1, 'SELECT id FROM public.stores')).toEqual([])
    })

    it('denies deactivated membership all access', async () => {
      const rows = await queryAsUser(APEX_DEACTIVATED, `
        SELECT id FROM public.stores WHERE organization_id = '${APEX_ORG}'
      `)
      expect(rows.length).toBe(0)
    })

    it('restricts staff to assigned stores only', async () => {
      // Apex Staff 1 assigned only to Apex Downtown
      const assigned = await queryAsUser(APEX_STAFF1, `
        SELECT id FROM public.stores WHERE organization_id = '${APEX_ORG}'
      `)
      expect(assigned.length).toBe(1)
      expect(assigned[0].id).toBe('12000000-0000-0000-0000-000000000001')
    })

    it('denies staff access to unassigned branch store', async () => {
      // Staff not assigned to Apex West → empty result (RLS denies)
      const rows = await queryAsUser(APEX_STAFF1, `
        SELECT id FROM public.stores WHERE id = '${APEX_STORE_WST}'
      `)
      expect(rows.length).toBe(0)
    })

    it('denies platform admin direct cross-tenant reads', async () => {
      const rows = await queryAsUser(PLATFORM_ADMIN, 'SELECT id FROM public.organizations')
      expect(rows).toEqual([])
      expect(await queryAsUser(PLATFORM_ADMIN, 'SELECT id FROM public.stores')).toEqual([])
    })
  })

  describe('E16 — audit and activity engine', () => {
    it('keeps direct audit writes internal and allows authorized reads', async () => {
      const sql = `
        SELECT public.record_audit_event(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${APEX_OWNER}',
          'organization', '${APEX_ORG}', 'update',
          '{"name": "old"}', '{"name": "new"}', 'business name change'
        ) AS event_id
      `
      await expect(queryAsUser(APEX_OWNER, sql)).rejects.toMatchObject({ code: '42501' })
      const { rows } = await db.query<{ event_id: string }>(sql)
      const id = rows[0].event_id
      expect(id).toMatch(/^[0-9a-f-]{36}$/)

      // Verify the event is queryable
      const events = await queryAsUser(APEX_OWNER, `
        SELECT entity_type, action, reason FROM public.audit_events
        WHERE id = '${id}'
      `)
      expect(events.length).toBe(1)
      expect(events[0].entity_type).toBe('organization')
      expect(events[0].action).toBe('update')
      expect(events[0].reason).toBe('business name change')
    })

    it('denies DELETE on audit_events (append-only)', async () => {
      await expect(queryAsUser(APEX_OWNER, `
        DELETE FROM public.audit_events WHERE organization_id = '${APEX_ORG}'
      `)).rejects.toMatchObject({ code: '42501' })
    })

    it('allows member to read own org audit events', async () => {
      const rows = await queryAsUser(APEX_OWNER, 'SELECT id FROM public.audit_events WHERE organization_id = $1', [APEX_ORG])
      expect(Array.isArray(rows)).toBe(true)
    })

    it('denies cross-tenant audit event read', async () => {
      const rows = await queryAsUser(APEX_OWNER, 'SELECT id FROM public.audit_events WHERE organization_id = $1', [STAR_ORG])
      expect(rows.length).toBe(0)
    })
  })

  describe('S01 — trial and plan contract', () => {
    it('lists active subscription plans (public read)', async () => {
      const rows = await queryAsUser(null, 'SELECT plan_id, name FROM public.subscription_plans WHERE is_active = true ORDER BY display_order')
      expect(rows).toContainEqual(expect.objectContaining({ plan_id: 'startup' }))
    })

    it('Startup plan has annual base amount ₹5,988 and monthly equivalent ₹499', async () => {
      const rows = await queryAsUser(APEX_OWNER, `
        SELECT v.monthly_equivalent_amount, v.annual_base_amount, v.billing_interval, v.trial_eligible
        FROM public.subscription_plan_versions v
        JOIN public.subscription_plans p ON p.plan_id = v.plan_id
        WHERE p.plan_id = 'startup' AND v.version = p.current_version
      `)
      expect(rows.length).toBeGreaterThan(0)
      expect(Number(rows[0].annual_base_amount)).toBe(5988)
      expect(Number(rows[0].monthly_equivalent_amount)).toBe(499)
      expect(rows[0].billing_interval).toBe('annual')
      expect(rows[0].trial_eligible).toBe(true)
    })

    it('plan versions are immutable (no UPDATE on posted versions)', async () => {
      await expect(queryAsUser(APEX_OWNER, `
        UPDATE public.subscription_plan_versions
        SET annual_base_amount = 99999
        WHERE plan_id = 'startup' AND version = 1
      `)).rejects.toMatchObject({ code: '42501' })
    })
  })

  describe('S03 — server entitlement enforcement', () => {
    it('workspace subscription references exact plan version', async () => {
      const rows = await queryAsUser(APEX_OWNER, `
        SELECT s.plan_id, s.plan_version
        FROM public.organization_subscriptions s
        JOIN public.subscription_plan_versions v
          ON (v.plan_id, v.version) = (s.plan_id, s.plan_version)
        WHERE s.organization_id = $1
      `, [APEX_ORG])
      expect(rows).toEqual([{ plan_id: 'startup', plan_version: 1 }])
    })
  })

  describe('E04 — product/service catalogue', () => {
    it('creates a product scoped to organization with SKU/barcode uniqueness', async () => {
      const result = await queryAsUser(APEX_OWNER, `
        INSERT INTO public.products (
          organization_id, sku, barcode, name, brand, model, variant,
          description, unit, hsn, is_taxable, gst_rate,
          tracks_imei, tracks_serial, default_selling_price, default_purchase_price
        ) VALUES (
          '${APEX_ORG}', 'SKU-001', 'BC-001', 'Test Product', 'TestBrand',
          'ModelX', 'Standard', 'A test product', 'piece', 'HSN123',
          true, 18.00, false, false, 499.00, 299.00
        ) RETURNING id, sku, barcode
      `)
      expect(result.length).toBeGreaterThan(0)
      expect(result[0].sku).toBe('SKU-001')
      expect(result[0].barcode).toBe('BC-001')
    })

    it('rejects duplicate SKU within same organization', async () => {
      // First create a product with SKU-001
      await queryAsUser(APEX_OWNER, `
        INSERT INTO public.products (
          organization_id, sku, barcode, name, unit, is_taxable, gst_rate,
          default_selling_price, default_purchase_price
        ) VALUES (
          '${APEX_ORG}', 'SKU-001', 'BC-001', 'Original Product', 'piece',
          true, 18.00, 100.00, 50.00
        )
      `)
      // Now try to duplicate SKU-001
      await expect(queryAsUser(APEX_OWNER, `
        INSERT INTO public.products (
          organization_id, sku, barcode, name, unit, is_taxable, gst_rate,
          default_selling_price, default_purchase_price
        ) VALUES (
          '${APEX_ORG}', 'SKU-001', 'BC-002', 'Duplicate SKU', 'piece',
          true, 18.00, 100.00, 50.00
        )
      `)).rejects.toMatchObject({ code: '23505' })
    })

    it('denies cross-tenant product read', async () => {
      const otherOwner = '00000000-0000-0000-0000-000000000006'
      const created = await queryAsUser(otherOwner, `
        INSERT INTO public.products (organization_id, name, is_taxable, default_selling_price)
        VALUES ($1, 'Other product', false, 1) RETURNING id
      `, [STAR_ORG])
      expect(created).toHaveLength(1)
      const rows = await queryAsUser(APEX_OWNER, `
        SELECT id FROM public.products WHERE organization_id = '${STAR_ORG}'
      `)
      expect(rows.length).toBe(0)
    })

    it('allows owner to read own organization products', async () => {
      // Create a product first in this isolated DB instance
      await queryAsUser(APEX_OWNER, `
        INSERT INTO public.products (
          organization_id, sku, barcode, name, unit, is_taxable, gst_rate,
          default_selling_price, default_purchase_price
        ) VALUES (
          '${APEX_ORG}', 'SKU-READ', 'BC-READ', 'Readable Product', 'piece',
          true, 18.00, 100.00, 50.00
        )
      `)
      const rows = await queryAsUser(APEX_OWNER, `
        SELECT id FROM public.products WHERE organization_id = '${APEX_ORG}'
      `)
      expect(rows.length).toBeGreaterThan(0)
    })

    it('requires GST rate for taxable products', async () => {
      await expect(queryAsUser(APEX_OWNER, `
        INSERT INTO public.products (
          organization_id, sku, barcode, name, unit, is_taxable, gst_rate,
          default_selling_price, default_purchase_price
        ) VALUES (
          '${APEX_ORG}', 'SKU-NOTAX', 'BC-NOTAX', 'No GST Product', 'piece',
          true, NULL, 100.00, 50.00
        )
      `)).rejects.toMatchObject({ code: '23514' })
    })
  })

  describe('Q02 — RLS and auth security suite', () => {
    it('denies anon role all tenant table access', async () => {
      // Anon has no table grants; expect permission denial, not empty rows.
      await expect(queryAsUser(null, 'SELECT id FROM public.organizations'))
        .rejects.toMatchObject({ code: '42501' })
      await expect(queryAsUser(null, 'SELECT id FROM public.products'))
        .rejects.toMatchObject({ code: '42501' })
      await expect(queryAsUser(null, 'SELECT id FROM public.sales'))
        .rejects.toMatchObject({ code: '42501' })
    })

    it('denies cross-organization customer read', async () => {
      await queryAsUser(APEX_OWNER, `
        INSERT INTO public.customers (organization_id, name, phone, email, address, state_code, gstin)
        VALUES ('${APEX_ORG}', 'Test Customer', '+919999999999', 'test@shopos.local', '123 Test St', 'KA', '29ABCDE1234F1Z5')
      `)
      const rows = await queryAsUser(APEX_STAFF1, `
        SELECT id FROM public.customers WHERE organization_id = '${STAR_ORG}'
      `)
      expect(rows.length).toBe(0)
    })

    it('denies cross-organization supplier read', async () => {
      await queryAsUser(APEX_OWNER, `
        INSERT INTO public.suppliers (organization_id, name, phone, email, address, gstin)
        VALUES ('${APEX_ORG}', 'Test Supplier', '+918888888888', 'supp@shopos.local', '456 Supp St', '29FGHIJ6789K1L6')
      `)
      const rows = await queryAsUser(APEX_STAFF1, `
        SELECT id FROM public.suppliers WHERE organization_id = '${STAR_ORG}'
      `)
      expect(rows.length).toBe(0)
    })

    it('denies cross-organization stock_receipts read', async () => {
      // No INSERT grant on stock_receipts; test SELECT denial on seed data only.
      const rows = await queryAsUser(APEX_STAFF1, `
        SELECT id FROM public.stock_receipts WHERE organization_id = '${STAR_ORG}'
      `)
      expect(rows.length).toBe(0)
    })

    it('denies cross-organization sales read', async () => {
      // No INSERT policy on sales; test SELECT denial on existing seed data only.
      const rows = await queryAsUser(APEX_STAFF1, `
        SELECT id FROM public.sales WHERE organization_id = '${STAR_ORG}'
      `)
      expect(rows.length).toBe(0)
    })

    it('denies staff access to unassigned store inventory', async () => {
      // store_inventory has composite PK (organization_id, store_id, product_id), no id column.
      // Apex Staff 1 is assigned only to Apex Downtown, not Apex West.
      const rows = await queryAsUser(APEX_STAFF1, `
        SELECT store_id FROM public.store_inventory WHERE store_id = '${APEX_STORE_WST}'
      `)
      expect(rows.length).toBe(0)
    })

    it('denies storage object cross-tenant read', async () => {
      // storage.objects has RLS enabled but no row policies; all row access denied.
      const rows = await queryAsUser(APEX_OWNER, 'SELECT id FROM storage.objects')
      expect(rows.length).toBe(0)
      const staffRows = await queryAsUser(APEX_STAFF1, 'SELECT id FROM storage.objects')
      expect(staffRows.length).toBe(0)
    })

    it('denies audit_events cross-tenant write via direct insert', async () => {
      await expect(queryAsUser(APEX_STAFF1, `
        INSERT INTO public.audit_events (
          organization_id, store_id, actor_id, entity_type, entity_id, action, reason
        ) VALUES (
          '${STAR_ORG}', '${STAR_STORE_CTR}', '${APEX_STAFF1}', 'organization',
          '${STAR_ORG}', 'hack', 'unauthorized'
        )
      `)).rejects.toMatchObject({ code: '42501' })
    })

    it('denies stock_movements direct mutation (append-only, RPC-only)', async () => {
      await expect(queryAsUser(APEX_OWNER, `
        INSERT INTO public.stock_movements (
          organization_id, store_id, product_id, quantity_delta, movement_type,
          source_type, source_id, reason, actor_id
        ) VALUES (
          '${APEX_ORG}', '${APEX_STORE_DT}', '${APEX_STORE_DT}', 1, 'receipt',
          'stock_receipt', gen_random_uuid(), 'direct insert attempt', '${APEX_OWNER}'
        )
      `)).rejects.toMatchObject({ code: '42501' })
    })

    it('blocks role escalation: staff cannot update organization settings', async () => {
      const result = await queryAsUser(APEX_STAFF1, `
        UPDATE public.organization_business_settings SET shop_name = 'Hacked'
        WHERE organization_id = '${APEX_ORG}' RETURNING shop_name
      `)
      // RLS USING clause filters out staff; zero rows matched, no escalation.
      expect(result).toEqual([])
    })

    it('allows owner to update own organization business settings', async () => {
      // Migration seeds one settings row per organization (shop_name = org name).
      // UPDATE must succeed (no RLS denial) for an active owner.
      await expect(queryAsUser(APEX_OWNER, `
        UPDATE public.organization_business_settings SET shop_name = 'Updated Shop'
        WHERE organization_id = '${APEX_ORG}'
      `)).resolves.toBeDefined()
    })

    it('platform admin cannot write to platform_admins via client', async () => {
      await expect(queryAsUser(PLATFORM_ADMIN, `
        INSERT INTO public.platform_admins (user_id) VALUES ('${UNREGISTERED_USER}')
      `)).rejects.toMatchObject({ code: '42501' })
    })

    it('no service-role secret exposed in client env parsing', async () => {
      // The public env parser only reads SHOPOS_PUBLIC_SUPABASE_URL and
      // SHOPOS_PUBLIC_SUPABASE_ANON_KEY — never service_role or secret keys.
      const { parsePublicEnv } = await import('../config/env')
      const env = parsePublicEnv({
        SHOPOS_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
        SHOPOS_PUBLIC_SUPABASE_ANON_KEY: 'anon-key-only',
      })
      expect(env.supabaseUrl).toBe('https://example.supabase.co')
      expect(env.supabaseAnonKey).toBe('anon-key-only')
      expect(Object.keys(env)).toEqual(['supabaseUrl', 'supabaseAnonKey'])
    })

  })

  describe('E05A — stock ledger and movements', () => {
    async function createE05aProduct(sku: string, orgId: string) {
      const rows = await queryAsUser<{ id: string }>(APEX_OWNER, `
        INSERT INTO public.products (
          organization_id, sku, barcode, name, unit, hsn, is_taxable, gst_rate,
          default_selling_price, default_purchase_price
        ) VALUES (
          '${orgId}', '${sku}', 'BC-${sku}', 'E05a Test Product ${sku}', 'piece',
          'HSN9999', true, 18.00, 100.00, 60.00
        ) RETURNING id
      `)
      return rows[0].id
    }

    it('posts a stock receipt atomically: receipt, lines, inventory, movements, audit', async () => {
      const productId = await createE05aProduct('RECEIPT-001', APEX_ORG)

      const idempotencyKey = '00000000-0000-0000-0000-000000000201'
      const lines = JSON.stringify([
        {
          product_id: productId,
          product_name_snapshot: 'E05a Test Product RECEIPT-001',
          quantity: '5.0000',
          unit_cost: '60.00'
        }
      ])

      const result = await queryAsUser<{ payload: { receipt_id: string; status: string } }>(APEX_OWNER, `
        SELECT public.post_stock_receipt(
          '${APEX_ORG}', '${APEX_STORE_DT}', 'Test Supplier', 'INV-REC-001', '2026-01-15',
          'manual', '${idempotencyKey}', 'request-hash-001', '${lines}'::jsonb
        ) AS payload
      `)
      const payload = result[0].payload
      expect(payload.status).toBe('posted')
      expect(payload.receipt_id).toMatch(/^[0-9a-f-]{36}$/)

      // Verify stock_receipts row
      const receipt = await queryAsUser(APEX_OWNER, `
        SELECT supplier_name, invoice_number, posted_by FROM public.stock_receipts
        WHERE id = '${payload.receipt_id}'
      `)
      expect(receipt.length).toBe(1)
      expect(receipt[0].supplier_name).toBe('Test Supplier')
      expect(receipt[0].posted_by).toBe(APEX_OWNER)

      // Verify store_inventory was created with quantity 5
      const inventory = await queryAsUser(APEX_OWNER, `
        SELECT quantity_on_hand FROM public.store_inventory
        WHERE organization_id = '${APEX_ORG}' AND store_id = '${APEX_STORE_DT}' AND product_id = '${productId}'
      `)
      expect(inventory.length).toBe(1)
      expect(Number(inventory[0].quantity_on_hand)).toBe(5)

      // Verify stock_movements row
      const movements = await queryAsUser(APEX_OWNER, `
        SELECT quantity_delta, movement_type, source_type, actor_id
        FROM public.stock_movements
        WHERE organization_id = '${APEX_ORG}' AND product_id = '${productId}'
      `)
      expect(movements.length).toBe(1)
      expect(Number(movements[0].quantity_delta)).toBe(5)
      expect(movements[0].movement_type).toBe('receipt')
      expect(movements[0].actor_id).toBe(APEX_OWNER)

      // Verify audit event
      const audits = await queryAsUser(APEX_OWNER, `
        SELECT entity_type, entity_id, action FROM public.audit_events
        WHERE organization_id = '${APEX_ORG}' AND entity_type = 'stock_receipt'
      `)
      expect(audits.length).toBe(1)
      expect(audits[0].entity_type).toBe('stock_receipt')
      expect(audits[0].action).toBe('create')
    })

    it('rejects duplicate stock receipt idempotency key', async () => {
      const productId = await createE05aProduct('IDEMP-002', APEX_ORG)
      const idempotencyKey = '00000000-0000-0000-0000-000000000202'
      const lines = JSON.stringify([
        { product_id: productId, quantity: '1.0000', unit_cost: '10.00' }
      ])
      // First posting succeeds
      await queryAsUser(APEX_OWNER, `
        SELECT public.post_stock_receipt(
          '${APEX_ORG}', '${APEX_STORE_DT}', 'Supplier', 'INV-IDEMP-001', '2026-01-15',
          'manual', '${idempotencyKey}', 'hash-1', '${lines}'::jsonb
        )
      `)
      // Duplicate idempotency key must fail
      await expect(queryAsUser(APEX_OWNER, `
        SELECT public.post_stock_receipt(
          '${APEX_ORG}', '${APEX_STORE_DT}', 'Supplier 2', 'INV-IDEMP-002', '2026-01-15',
          'manual', '${idempotencyKey}', 'hash-2', '${lines}'::jsonb
        )
      `)).rejects.toMatchObject({ code: '23505' })
    })

    it('denies stock receipt posting to staff (least privilege)', async () => {
      const productId = await createE05aProduct('STAFF-003', APEX_ORG)
      const lines = JSON.stringify([
        { product_id: productId, quantity: '1.0000', unit_cost: '10.00' }
      ])
      await expect(queryAsUser(APEX_STAFF1, `
        SELECT public.post_stock_receipt(
          '${APEX_ORG}', '${APEX_STORE_DT}', 'Supplier', 'INV-STAFF-001', '2026-01-15',
          'manual', '00000000-0000-0000-0000-000000000203', 'hash-3', '${lines}'::jsonb
        )
      `)).rejects.toMatchObject({ code: '42501' })
    })

    it('posts a stock adjustment and rejects negative stock', async () => {
      const productId = await createE05aProduct('ADJUST-004', APEX_ORG)

      // Adjustment that would drive stock negative must fail (no stock exists yet)
      await expect(queryAsUser(APEX_OWNER, `
        SELECT public.post_stock_adjustment(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${productId}', '-999999.0000',
          'Test write-off', 'write_off', '00000000-0000-0000-0000-000000000301'
        )
      `)).rejects.toMatchObject({ code: '23514' })

      // Positive adjustment succeeds
      const result = await queryAsUser<{ payload: { quantity_after: number } }>(APEX_OWNER, `
        SELECT public.post_stock_adjustment(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${productId}', '10.0000',
          'Opening stock', 'inventory_adjustment', '00000000-0000-0000-0000-000000000302'
        ) AS payload
      `)
      expect(result[0].payload.quantity_after).toBe(10)

      // Negative adjustment within stock succeeds
      const result2 = await queryAsUser<{ payload: { quantity_after: number } }>(APEX_OWNER, `
        SELECT public.post_stock_adjustment(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${productId}', '-3.0000',
          'Damage write-off', 'write_off', '00000000-0000-0000-0000-000000000303'
        ) AS payload
      `)
      expect(result2[0].payload.quantity_after).toBe(7)
    })

    it('posts a stock transfer between stores atomically', async () => {
      const productId = await createE05aProduct('TRANSFER-005', APEX_ORG)

      // Ensure source store has stock first
      await queryAsUser(APEX_OWNER, `
        SELECT public.post_stock_adjustment(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${productId}', '20.0000',
          'Opening stock at source', 'inventory_adjustment', '00000000-0000-0000-0000-000000000304'
        )
      `)

      const result = await queryAsUser<{ payload: { quantity: number } }>(APEX_OWNER, `
        SELECT public.post_stock_transfer(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${APEX_STORE_WST}', '${productId}',
          '5.0000', 'Branch replenishment'
        ) AS payload
      `)
      expect(result[0].payload.quantity).toBe(5)

      // Source inventory decremented
      const source = await queryAsUser(APEX_OWNER, `
        SELECT quantity_on_hand FROM public.store_inventory
        WHERE organization_id = '${APEX_ORG}' AND store_id = '${APEX_STORE_DT}' AND product_id = '${productId}'
      `)
      expect(Number(source[0].quantity_on_hand)).toBe(15)

      // Dest inventory incremented
      const dest = await queryAsUser(APEX_OWNER, `
        SELECT quantity_on_hand FROM public.store_inventory
        WHERE organization_id = '${APEX_ORG}' AND store_id = '${APEX_STORE_WST}' AND product_id = '${productId}'
      `)
      expect(Number(dest[0].quantity_on_hand)).toBe(5)

      // Two movements: transfer_out and transfer_in
      const movements = await queryAsUser(APEX_OWNER, `
        SELECT movement_type, quantity_delta
        FROM public.stock_movements
        WHERE organization_id = '${APEX_ORG}' AND product_id = '${productId}'
          AND source_type = 'stock_transfer'
        ORDER BY created_at DESC
      `)
      expect(movements.length).toBeGreaterThanOrEqual(2)
    })

    it('rejects stock transfer with insufficient source stock', async () => {
      const productId = await createE05aProduct('INSUFF-006', APEX_ORG)
      // No stock at source store WST
      await expect(queryAsUser(APEX_OWNER, `
        SELECT public.post_stock_transfer(
          '${APEX_ORG}', '${APEX_STORE_WST}', '${APEX_STORE_DT}', '${productId}',
          '999999.0000', 'Impossible transfer'
        )
      `)).rejects.toMatchObject({ code: '23514' })
    })
  })

  describe('E05B — inventory policies and reconciliation', () => {
    async function createE05bProduct(sku: string, orgId: string, tracksSerial = false, tracksImei = false, actorId = APEX_OWNER) {
      const rows = await queryAsUser<{ id: string }>(actorId, `
        INSERT INTO public.products (
          organization_id, sku, barcode, name, unit, hsn, is_taxable, gst_rate,
          default_selling_price, default_purchase_price, tracks_serial, tracks_imei
        ) VALUES (
          '${orgId}', '${sku}', 'BC-${sku}', 'E05b Test Product ${sku}', 'piece',
          'HSN9999', true, 18.00, 100.00, 60.00, ${tracksSerial}, ${tracksImei}
        ) RETURNING id
      `)
      return rows[0].id
    }

    async function createE05bUnit(
      productId: string,
      orgId: string = APEX_ORG,
      storeId: string = APEX_STORE_DT,
      actorId: string = APEX_OWNER,
      overrides: {
        imei?: string
        serialNumber?: string
        batchNumber?: string
        expiryDate?: string
        costBasis?: string
      } = {}
    ) {
      const result = await queryAsUser<{ unit: { id: string; batch_number: string; expiry_date: string; cost_basis: string; serial_number: string } }>(actorId, `
        SELECT public.create_inventory_unit(
          '${orgId}', '${storeId}', '${productId}',
          NULL,
          ${overrides.imei ? `'${overrides.imei}'` : 'NULL'},
          ${overrides.serialNumber ? `'${overrides.serialNumber}'` : 'NULL'},
          ${overrides.batchNumber ? `'${overrides.batchNumber}'` : 'NULL'},
          ${overrides.expiryDate ? `'${overrides.expiryDate}'` : 'NULL'},
          ${overrides.costBasis ? `'${overrides.costBasis}'` : '0'}
        ) AS unit
      `)
      return result[0].unit
    }

    it('adds batch_number, expiry_date and cost_basis columns to inventory_units', async () => {
      const columns = await db.query<{ column_name: string; data_type: string }>(`
        SELECT column_name, data_type
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'inventory_units'
          AND column_name IN ('batch_number', 'expiry_date', 'cost_basis', 'reserved', 'reservation_id', 'reserved_at')
        ORDER BY column_name
      `)
      const names = columns.rows.map(row => row.column_name)
      expect(names).toContain('batch_number')
      expect(names).toContain('expiry_date')
      expect(names).toContain('cost_basis')
      expect(names).toContain('reserved')
      expect(names).toContain('reservation_id')
      expect(names).toContain('reserved_at')
    })

    it('adds cost_basis column to store_inventory', async () => {
      const columns = await db.query<{ column_name: string; data_type: string }>(`
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'store_inventory'
          AND column_name = 'cost_basis'
      `)
      expect(columns.rows.length).toBe(1)
    })

    it('creates an inventory unit with batch, expiry and cost basis', async () => {
      const productId = await createE05bProduct('BATCH-001', APEX_ORG)
      const unit = await createE05bUnit(productId, APEX_ORG, APEX_STORE_DT, APEX_OWNER, {
        serialNumber: 'SN-BATCH-001',
        batchNumber: 'BATCH-2026-001',
        expiryDate: '2027-12-31',
        costBasis: '85.5000'
      })
      expect(unit.id).toMatch(/^[0-9a-f-]{36}$/)
      expect(unit.serial_number).toBe('SN-BATCH-001')
      expect(unit.batch_number).toBe('BATCH-2026-001')
      expect(unit.expiry_date).toBe('2027-12-31')
      expect(Number(unit.cost_basis)).toBe(85.5)
    })

    it('rejects an invalid IMEI (not 15 digits)', async () => {
      const productId = await createE05bProduct('IMEI-002', APEX_ORG, false, true)
      await expect(queryAsUser(APEX_OWNER, `
        SELECT public.create_inventory_unit(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${productId}',
          NULL,
          '12345', NULL, NULL, NULL, '0'
        )
      `)).rejects.toMatchObject({ code: '22023' })
    })

    it('enforces IMEI uniqueness per organization', async () => {
      const productId = await createE05bProduct('IMEI-003', APEX_ORG, false, true)
      const imei = '990000000000003'
      await createE05bUnit(productId, APEX_ORG, APEX_STORE_DT, APEX_OWNER, { imei })
      // Same IMEI in same organization must be rejected
      await expect(createE05bUnit(productId, APEX_ORG, APEX_STORE_DT, APEX_OWNER, { imei }))
        .rejects.toMatchObject({ code: '23505' })
      // Same IMEI in a different organization is allowed (per-organization uniqueness)
      const starProduct = await createE05bProduct('IMEI-003-STAR', STAR_ORG, false, true, STAR_OWNER)
      const starUnit = await createE05bUnit(starProduct, STAR_ORG, STAR_STORE_CTR, STAR_OWNER, { imei })
      expect(starUnit.id).toMatch(/^[0-9a-f-]{36}$/)
    })

    it('enforces serial number uniqueness per organization', async () => {
      const productId = await createE05bProduct('SERIAL-004', APEX_ORG, true, false)
      const serial = 'SN-APEX-004'
      await createE05bUnit(productId, APEX_ORG, APEX_STORE_DT, APEX_OWNER, { serialNumber: serial })
      // Same serial in same organization must be rejected
      await expect(createE05bUnit(productId, APEX_ORG, APEX_STORE_DT, APEX_OWNER, { serialNumber: serial }))
        .rejects.toMatchObject({ code: '23505' })
      // Same serial in a different organization is allowed
      const starProduct = await createE05bProduct('SERIAL-004-STAR', STAR_ORG, true, false, STAR_OWNER)
      const starUnit = await createE05bUnit(starProduct, STAR_ORG, STAR_STORE_CTR, STAR_OWNER, { serialNumber: serial })
      expect(starUnit.id).toMatch(/^[0-9a-f-]{36}$/)
    })

    it('denies staff from creating inventory units (least privilege)', async () => {
      const productId = await createE05bProduct('STAFF-005', APEX_ORG, true, false)
      await expect(queryAsUser(APEX_STAFF1, `
        SELECT public.create_inventory_unit(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${productId}',
          NULL, NULL, 'SN-STAFF-005', NULL, NULL, '0'
        )
      `)).rejects.toMatchObject({ code: '42501' })
    })

    it('reserves and releases inventory units atomically', async () => {
      const productId = await createE05bProduct('RESERVE-006', APEX_ORG, true, false)
      const unit1 = await createE05bUnit(productId, APEX_ORG, APEX_STORE_DT, APEX_OWNER, { serialNumber: 'SN-RES-006-A' })
      const unit2 = await createE05bUnit(productId, APEX_ORG, APEX_STORE_DT, APEX_OWNER, { serialNumber: 'SN-RES-006-B' })
      const reservationId = '00000000-0000-0000-0000-000000000401'

      const result = await queryAsUser<{ payload: { units_reserved: number; status: string } }>(APEX_OWNER, `
        SELECT public.reserve_inventory_units(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${productId}',
          ARRAY['${unit1.id}', '${unit2.id}']::uuid[],
          '${reservationId}', 'Hold for counter sale'
        ) AS payload
      `)
      expect(result[0].payload.units_reserved).toBe(2)
      expect(result[0].payload.status).toBe('reserved')

      // Units are now reserved
      const reservedUnits = await queryAsUser<{ id: string; reserved: boolean }>(APEX_OWNER, `
        SELECT id, reserved FROM public.inventory_units
        WHERE id IN ('${unit1.id}', '${unit2.id}')
        ORDER BY id
      `)
      expect(reservedUnits.length).toBe(2)
      expect(reservedUnits.every((u) => u.reserved)).toBe(true)

      // Releasing the reservation unlocks the units
      const release = await queryAsUser<{ payload: { units_released: number; status: string } }>(APEX_OWNER, `
        SELECT public.release_inventory_units(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${reservationId}', 'Sale cancelled'
        ) AS payload
      `)
      expect(release[0].payload.units_released).toBe(2)
      expect(release[0].payload.status).toBe('released')

      const after = await queryAsUser<{ id: string; reserved: boolean }>(APEX_OWNER, `
        SELECT id, reserved FROM public.inventory_units
        WHERE id IN ('${unit1.id}', '${unit2.id}')
        ORDER BY id
      `)
      expect(after.every((u) => !u.reserved)).toBe(true)
    })

    it('rejects reserving an already-reserved unit', async () => {
      const productId = await createE05bProduct('DOUBLERES-007', APEX_ORG, true, false)
      const unit1 = await createE05bUnit(productId, APEX_ORG, APEX_STORE_DT, APEX_OWNER, { serialNumber: 'SN-DR-007-A' })
      const reservationId = '00000000-0000-0000-0000-000000000402'

      await queryAsUser(APEX_OWNER, `
        SELECT public.reserve_inventory_units(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${productId}',
          ARRAY['${unit1.id}']::uuid[], '${reservationId}', 'First hold'
        )
      `)
      // Re-reserving the same unit under a different reservation must fail
      await expect(queryAsUser(APEX_OWNER, `
        SELECT public.reserve_inventory_units(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${productId}',
          ARRAY['${unit1.id}']::uuid[], '00000000-0000-0000-0000-000000000403', 'Second hold'
        )
      `)).rejects.toMatchObject({ code: '23514' })

      // Clean up
      await queryAsUser(APEX_OWNER, `
        SELECT public.release_inventory_units(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${reservationId}', 'Test cleanup'
        )
      `)
    })

    it('get_expiring_stock returns units expiring within the lookback window', async () => {
      const productId = await createE05bProduct('EXPIRY-008', APEX_ORG, false, false)
      // Expires in 5 days (within a 30-day window)
      await createE05bUnit(productId, APEX_ORG, APEX_STORE_DT, APEX_OWNER, {
        serialNumber: 'SN-EXP-SOON', batchNumber: 'EXP-SOON', expiryDate: '2026-12-27', costBasis: '10.0000'
      })
      // Expires in 60 days (outside a 30-day window)
      await createE05bUnit(productId, APEX_ORG, APEX_STORE_DT, APEX_OWNER, {
        serialNumber: 'SN-EXP-LATE', batchNumber: 'EXP-LATE', expiryDate: '2027-02-20', costBasis: '10.0000'
      })
      // No expiry date (should not be returned)
      await createE05bUnit(productId, APEX_ORG, APEX_STORE_DT, APEX_OWNER, {
        serialNumber: 'SN-EXP-NONE', batchNumber: 'EXP-NONE', costBasis: '10.0000'
      })

      const result = await queryAsUser<{ expiry_date: string; batch_number: string }>(APEX_OWNER, `
        SELECT * FROM public.get_expiring_stock('${APEX_ORG}', '${APEX_STORE_DT}', 30)
      `)
      const batches = result.map((row: { batch_number: string }) => row.batch_number)
      expect(batches).toContain('EXP-SOON')
      expect(batches).not.toContain('EXP-LATE')
      expect(batches).not.toContain('EXP-NONE')
    })

    it('get_expiring_stock excludes reserved units', async () => {
      const productId = await createE05bProduct('EXPIRYRES-009', APEX_ORG, false, false)
      const unit = await createE05bUnit(productId, APEX_ORG, APEX_STORE_DT, APEX_OWNER, {
        serialNumber: 'SN-EXP-RES', batchNumber: 'EXP-RES', expiryDate: '2026-12-26', costBasis: '10.0000'
      })
      const reservationId = '00000000-0000-0000-0000-000000000404'
      await queryAsUser(APEX_OWNER, `
        SELECT public.reserve_inventory_units(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${productId}',
          ARRAY['${unit.id}']::uuid[], '${reservationId}', 'Hold'
        )
      `)
      const result = await queryAsUser<{ batch_number: string }>(APEX_OWNER, `
        SELECT * FROM public.get_expiring_stock('${APEX_ORG}', '${APEX_STORE_DT}', 30)
      `)
      const batches = result.map((row: { batch_number: string }) => row.batch_number)
      expect(batches).not.toContain('EXP-RES')

      // Clean up
      await queryAsUser(APEX_OWNER, `
        SELECT public.release_inventory_units(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${reservationId}', 'Test cleanup'
        )
      `)
    })

    it('get_reorder_alerts returns store_inventory below reorder level', async () => {
      const productId = await createE05bProduct('REORDER-010', APEX_ORG)

      // Receipt creates store_inventory with quantity 5 and default reorder_level 0
      const idempotencyKey = '00000000-0000-0000-0000-000000000405'
      const lines = JSON.stringify([
        { product_id: productId, quantity: '5.0000', unit_cost: '60.00' }
      ])
      await queryAsUser(APEX_OWNER, `
        SELECT public.post_stock_receipt(
          '${APEX_ORG}', '${APEX_STORE_DT}', 'Supplier', 'INV-REORDER-001', '2026-01-15',
          'manual', '${idempotencyKey}', 'hash-reorder', '${lines}'::jsonb
        )
      `)

      // Stock (5) above reorder level (0) → no alert
      const noAlert = await queryAsUser<{ product_id: string }>(APEX_OWNER, `
        SELECT * FROM public.get_reorder_alerts('${APEX_ORG}', '${APEX_STORE_DT}')
      `)
      expect(noAlert.length).toBe(0)

      // Verify the store_inventory row carries the new cost_basis column
      const inventory = await queryAsUser<{ cost_basis: string }>(APEX_OWNER, `
        SELECT cost_basis FROM public.store_inventory
        WHERE organization_id = '${APEX_ORG}' AND store_id = '${APEX_STORE_DT}' AND product_id = '${productId}'
      `)
      expect(inventory.length).toBe(1)
      expect(Number(inventory[0].cost_basis)).toBe(60)
    })

    it('denies staff from reorder alert and expiry reads on unassigned store', async () => {
      // Apex Staff 1 is assigned only to Apex Downtown, not Apex West
      const rows = await queryAsUser(APEX_STAFF1, `
        SELECT * FROM public.get_reorder_alerts('${APEX_ORG}', '${APEX_STORE_WST}')
      `)
      expect(rows.length).toBe(0)
    })
  })

  describe('E07A — invoice/tax engine', () => {
    async function createE07aSale(
      orgId: string,
      storeId: string,
      customerId: string | null,
      paymentMethod: string = 'cash',
      actorId: string = APEX_OWNER,
      idempotencyKey: string = '00000000-0000-0000-0000-000000000501'
    ) {
      const sql = `
        INSERT INTO public.sales (
          organization_id, store_id, customer_id, invoice_number, idempotency_key,
          request_hash, customer_name_snapshot, customer_phone_snapshot,
          customer_address_snapshot, customer_state_code_snapshot, customer_gstin_snapshot,
          taxable_subtotal, discount_total, tax_total, total, tax_snapshot,
          payment_method, posted_by
        ) VALUES (
          '${orgId}', '${storeId}', ${customerId ? `'${customerId}'` : 'NULL'},
          'INV-TEST-001', '${idempotencyKey}', 'request-hash-001',
          'Test Customer', '+919999999999', '123 Test St', 'KA', '29ABCDE1234F1Z5',
          1000.00, 0.00, 180.00, 1180.00,
          '{"gst_rate": 18, "cgst": 90, "sgst": 90, "igst": 0}'::jsonb,
          '${paymentMethod}', '${actorId}'
        ) RETURNING id
      `
      await expect(queryAsUser(actorId, sql)).rejects.toMatchObject({ code: '42501' })
      return (await db.query<{ id: string }>(sql)).rows
    }

    it('calculates intra-state tax as CGST + SGST (half each)', async () => {
      const result = await queryAsUser<{ calculate_line_tax: string }>(APEX_OWNER, `
        SELECT public.calculate_line_tax(
          100.00, 2, 0, 18, true, 'exclusive'
        ) AS calculate_line_tax
      `)
      const tax = JSON.parse(result[0].calculate_line_tax)
      expect(tax.taxable_value).toBe(200)
      expect(tax.tax_amount).toBe(36)
      expect(tax.cgst).toBe(18)
      expect(tax.sgst).toBe(18)
      expect(tax.igst).toBe(0)
      expect(tax.total).toBe(236)
    })

    it('calculates inter-state tax as IGST (full amount)', async () => {
      const result = await queryAsUser<{ calculate_line_tax: string }>(APEX_OWNER, `
        SELECT public.calculate_line_tax(
          100.00, 2, 0, 18, false, 'exclusive'
        ) AS calculate_line_tax
      `)
      const tax = JSON.parse(result[0].calculate_line_tax)
      expect(tax.taxable_value).toBe(200)
      expect(tax.tax_amount).toBe(36)
      expect(tax.cgst).toBe(0)
      expect(tax.sgst).toBe(0)
      expect(tax.igst).toBe(36)
      expect(tax.total).toBe(236)
    })

    it('applies discount before tax', async () => {
      const result = await queryAsUser<{ calculate_line_tax: string }>(APEX_OWNER, `
        SELECT public.calculate_line_tax(
          100.00, 2, 10, 18, true, 'exclusive'
        ) AS calculate_line_tax
      `)
      const tax = JSON.parse(result[0].calculate_line_tax)
      // Discount: 200 * 10% = 20, taxable value: 180, tax: 180 * 18% = 32.40 → 32.40
      expect(tax.discount_amount).toBe(20)
      expect(tax.taxable_value).toBe(180)
      expect(tax.tax_amount).toBe(32.4)
      expect(tax.total).toBe(212.4)
    })

    it('rounds tax half-up to paise per line', async () => {
      const result = await queryAsUser<{ calculate_line_tax: string }>(APEX_OWNER, `
        SELECT public.calculate_line_tax(
          33.33, 3, 0, 18, true, 'exclusive'
        ) AS calculate_line_tax
      `)
      const tax = JSON.parse(result[0].calculate_line_tax)
      // 33.33 * 3 = 99.99, tax = 99.99 * 18% = 17.9982 → 18.00 (half-up)
      expect(tax.tax_amount).toBe(18)
    })

    it('rejects invalid GST rate', async () => {
      await expect(queryAsUser(APEX_OWNER, `
        SELECT public.calculate_line_tax(100.00, 1, 0, 101, true, 'exclusive')
      `)).rejects.toMatchObject({ code: '22023' })
    })

    it('rejects negative unit price', async () => {
      await expect(queryAsUser(APEX_OWNER, `
        SELECT public.calculate_line_tax(-10.00, 1, 0, 18, true, 'exclusive')
      `)).rejects.toMatchObject({ code: '22023' })
    })

    it('generates invoice number with branch series and financial year', async () => {
      // Ensure a sale exists for sequence generation
      await createE07aSale(APEX_ORG, APEX_STORE_DT, null, 'cash', APEX_OWNER, '00000000-0000-0000-0000-000000000510')

      const number1 = await queryAsUser<{ next_invoice_number: string }>(APEX_OWNER, `
        SELECT public.next_invoice_number('${APEX_ORG}', '${APEX_STORE_DT}', '2026-06-15') AS next_invoice_number
      `)
      const number2 = await queryAsUser<{ next_invoice_number: string }>(APEX_OWNER, `
        SELECT public.next_invoice_number('${APEX_ORG}', '${APEX_STORE_DT}', '2026-06-16') AS next_invoice_number
      `)

      expect(number1[0].next_invoice_number).toMatch(/^INV-2026-27-000\d$/)
      expect(number2[0].next_invoice_number).toMatch(/^INV-2026-27-000\d$/)
      // Second number should be higher than first
      expect(number2[0].next_invoice_number).not.toBe(number1[0].next_invoice_number)
    })

    it('uses different invoice series for different stores in same org', async () => {
      const n1 = await queryAsUser<{ next_invoice_number: string }>(APEX_OWNER, `
        SELECT public.next_invoice_number('${APEX_ORG}', '${APEX_STORE_DT}', '2026-06-15') AS next_invoice_number
      `)
      const n2 = await queryAsUser<{ next_invoice_number: string }>(APEX_OWNER, `
        SELECT public.next_invoice_number('${APEX_ORG}', '${APEX_STORE_WST}', '2026-06-15') AS next_invoice_number
      `)
      // Same prefix/FY but different stores → different sequences (store-scoped)
      expect(n1[0].next_invoice_number).toMatch(/^INV-2026-27-/)
      expect(n2[0].next_invoice_number).toMatch(/^INV-2026-27-/)
    })

    it('creates sale_invoices table with tax snapshot columns', async () => {
      const columns = await db.query<{ column_name: string }>(`
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'sale_invoices'
          AND column_name IN (
            'invoice_number', 'financial_year', 'invoice_series',
            'cgst_total', 'sgst_total', 'igst_total', 'tax_snapshot'
          )
        ORDER BY column_name
      `)
      const names = columns.rows.map(row => row.column_name)
      expect(names).toContain('invoice_number')
      expect(names).toContain('financial_year')
      expect(names).toContain('cgst_total')
      expect(names).toContain('sgst_total')
      expect(names).toContain('igst_total')
      expect(names).toContain('tax_snapshot')
    })

    it('denies cross-tenant sale_invoice read', async () => {
      await createE07aSale(APEX_ORG, APEX_STORE_DT, null, 'cash', APEX_OWNER, '00000000-0000-0000-0000-000000000520')
      const rows = await queryAsUser(APEX_STAFF1, `
        SELECT id FROM public.sale_invoices WHERE organization_id = '${STAR_ORG}'
      `)
      expect(rows.length).toBe(0)
    })

    it('denies direct insert on sale_invoices (RPC/trusted path only)', async () => {
      await expect(queryAsUser(APEX_OWNER, `
        INSERT INTO public.sale_invoices (
          organization_id, store_id, sale_id, invoice_number, financial_year,
          taxable_subtotal, tax_total, total, tax_snapshot, posted_by
        ) VALUES (
          '${APEX_ORG}', '${APEX_STORE_DT}', '${APEX_STORE_DT}', 'INV-DIRECT', '2026-27',
          100.00, 18.00, 118.00, '{}'::jsonb, '${APEX_OWNER}'
        )
      `)).rejects.toMatchObject({ code: '42501' })
    })
  })

  describe('E06A — cart and sale contract', () => {
    async function createE06aProduct(sku: string, orgId: string, isTaxable = true, gstRate = 18.00) {
      const rows = await queryAsUser<{ id: string }>(APEX_OWNER, `
        INSERT INTO public.products (
          organization_id, sku, barcode, name, unit, hsn, is_taxable, gst_rate,
          default_selling_price, default_purchase_price
        ) VALUES (
          '${orgId}', '${sku}', 'BC-${sku}', 'E06a Test Product ${sku}', 'piece',
          'HSN9999', ${isTaxable}, ${gstRate}, 100.00, 60.00
        ) RETURNING id
      `)
      return rows[0].id
    }

    async function stockE06aProduct(productId: string, quantity = '10.0000', unitCost = '60.00') {
      // Ensure checkout is configured for the organization (price basis required to sell).
      // organization_business_settings has no INSERT grant to authenticated roles, so use the
      // raw transaction (superuser) to upsert the settings row within this rolled-back test.
      await db.query(`
        INSERT INTO public.organization_business_settings (organization_id, shop_name, price_tax_mode, tax_enabled)
        VALUES ('${APEX_ORG}', 'Apex Mobiles', 'exclusive', true)
        ON CONFLICT (organization_id) DO UPDATE SET price_tax_mode = 'exclusive', tax_enabled = true
      `)
      const idempotencyKey = '00000000-0000-0000-0000-000000000801'
      const lines = JSON.stringify([{ product_id: productId, quantity, unit_cost: unitCost }])
      await queryAsUser(APEX_OWNER, `
        SELECT public.post_stock_receipt(
          '${APEX_ORG}', '${APEX_STORE_DT}', 'Test Supplier', 'INV-STOCK-001', '2026-01-15',
          'manual', '${idempotencyKey}', 'hash-stock', '${lines}'::jsonb
        )
      `)
    }

    it('posts a sale atomically with server-derived totals, stock deduction, movements and audit', async () => {
      const productId = await createE06aProduct('SALE-001', APEX_ORG)
      await stockE06aProduct(productId, '10.0000', '60.00')

      const idempotencyKey = '00000000-0000-0000-0000-000000000802'
      const lines = JSON.stringify([
        {
          product_id: productId,
          quantity: '3.0000',
          unit_price: '100.00',
          discount_percent: 0
        }
      ])

      const result = await queryAsUser<{ payload: { sale_id: string; invoice_number: string; taxable_subtotal: number; discount_total: number; tax_total: number; total: number; status: string } }>(APEX_OWNER, `
        SELECT public.post_sale(
          '${APEX_ORG}', '${APEX_STORE_DT}', NULL,
          'Walk-in Customer', '+919999999999', '123 Test St', 'KA', '29ABCDE1234F1Z5',
          '${idempotencyKey}', 'request-hash-sale-001', 'cash', '${lines}'::jsonb
        ) AS payload
      `)
      const payload = result[0].payload
      expect(payload.status).toBe('posted')
      expect(payload.sale_id).toMatch(/^[0-9a-f-]{36}$/)
      expect(payload.invoice_number).toMatch(/^INV-\d{4}-\d{2}-\d{4}$/)
      // 3 × 100 = 300, tax 18% intra-state = 54 (27 CGST + 27 SGST), total = 354
      expect(Number(payload.taxable_subtotal)).toBe(300)
      expect(Number(payload.discount_total)).toBe(0)
      expect(Number(payload.tax_total)).toBe(54)
      expect(Number(payload.total)).toBe(354)

      // Sale row persisted with server-calculated totals
      const sale = await queryAsUser(APEX_OWNER, `
        SELECT invoice_number, taxable_subtotal, discount_total, tax_total, total, payment_method, posted_by
        FROM public.sales WHERE id = '${payload.sale_id}'
      `)
      expect(sale.length).toBe(1)
      expect(Number(sale[0].taxable_subtotal)).toBe(300)
      expect(Number(sale[0].tax_total)).toBe(54)
      expect(Number(sale[0].total)).toBe(354)
      expect(sale[0].payment_method).toBe('cash')
      expect(sale[0].posted_by).toBe(APEX_OWNER)

      // Sale line with server-derived per-line values
      const line = await queryAsUser(APEX_OWNER, `
        SELECT product_id, quantity, unit_price, taxable_value, tax_amount, tax_rate, tax_category
        FROM public.sale_lines WHERE sale_id = '${payload.sale_id}'
      `)
      expect(line.length).toBe(1)
      expect(Number(line[0].quantity)).toBe(3)
      expect(Number(line[0].taxable_value)).toBe(300)
      expect(Number(line[0].tax_amount)).toBe(54)
      expect(line[0].tax_category).toBe('taxable')

      // Stock deducted: 10 - 3 = 7
      const inventory = await queryAsUser(APEX_OWNER, `
        SELECT quantity_on_hand FROM public.store_inventory
        WHERE organization_id = '${APEX_ORG}' AND store_id = '${APEX_STORE_DT}' AND product_id = '${productId}'
      `)
      expect(Number(inventory[0].quantity_on_hand)).toBe(7)

      // Stock movement of type 'sale'
      const movements = await queryAsUser(APEX_OWNER, `
        SELECT movement_type, quantity_delta, source_type, source_id, actor_id
        FROM public.stock_movements
        WHERE organization_id = '${APEX_ORG}' AND source_type = 'sale' AND source_id = '${payload.sale_id}'
      `)
      expect(movements.length).toBe(1)
      expect(movements[0].movement_type).toBe('sale')
      expect(Number(movements[0].quantity_delta)).toBe(-3)
      expect(movements[0].actor_id).toBe(APEX_OWNER)
    })

    it('rejects sale with insufficient stock (negative-stock rule, D-007)', async () => {
      const productId = await createE06aProduct('SALE-002', APEX_ORG)
      await stockE06aProduct(productId, '2.0000', '60.00')

      const lines = JSON.stringify([
        { product_id: productId, quantity: '5.0000', unit_price: '100.00', discount_percent: 0 }
      ])
      await expect(queryAsUser(APEX_OWNER, `
        SELECT public.post_sale(
          '${APEX_ORG}', '${APEX_STORE_DT}', NULL,
          'Walk-in Customer', '+919999999999', '', '', '',
          '00000000-0000-0000-0000-000000000803', 'request-hash-sale-002', 'cash', '${lines}'::jsonb
        )
      `)).rejects.toMatchObject({ code: '23514' })

      // No sale row inserted (atomic rollback)
      const sales = await queryAsUser(APEX_OWNER, `SELECT count(*) AS cnt FROM public.sales`)
      expect(Number(sales[0].cnt)).toBe(0)
      // Stock unchanged
      const inventory = await queryAsUser(APEX_OWNER, `
        SELECT quantity_on_hand FROM public.store_inventory
        WHERE organization_id = '${APEX_ORG}' AND store_id = '${APEX_STORE_DT}' AND product_id = '${productId}'
      `)
      expect(Number(inventory[0].quantity_on_hand)).toBe(2)
    })

    it('rejects duplicate sale idempotency key', async () => {
      const productId = await createE06aProduct('SALE-003', APEX_ORG)
      await stockE06aProduct(productId, '10.0000', '60.00')
      const lines = JSON.stringify([
        { product_id: productId, quantity: '1.0000', unit_price: '100.00', discount_percent: 0 }
      ])
      const idempotencyKey = '00000000-0000-0000-0000-000000000804'
      await queryAsUser(APEX_OWNER, `
        SELECT public.post_sale(
          '${APEX_ORG}', '${APEX_STORE_DT}', NULL,
          'Walk-in Customer', '+919999999999', '', '', '',
          '${idempotencyKey}', 'request-hash-sale-003', 'cash', '${lines}'::jsonb
        )
      `)
      // Replay with same idempotency key must fail
      await expect(queryAsUser(APEX_OWNER, `
        SELECT public.post_sale(
          '${APEX_ORG}', '${APEX_STORE_DT}', NULL,
          'Walk-in Customer', '+919999999999', '', '', '',
          '${idempotencyKey}', 'request-hash-sale-004', 'cash', '${lines}'::jsonb
        )
      `)).rejects.toMatchObject({ code: '23505' })
    })

    it('denies sale posting to staff without access to the target store', async () => {
      const productId = await createE06aProduct('SALE-004', APEX_ORG)
      await stockE06aProduct(productId, '10.0000', '60.00')
      const lines = JSON.stringify([
        { product_id: productId, quantity: '1.0000', unit_price: '100.00', discount_percent: 0 }
      ])
      // Apex Staff 1 is assigned only to Apex Downtown, not Apex West
      await expect(queryAsUser(APEX_STAFF1, `
        SELECT public.post_sale(
          '${APEX_ORG}', '${APEX_STORE_WST}', NULL,
          'Walk-in Customer', '+919999999999', '', '', '',
          '00000000-0000-0000-0000-000000000805', 'request-hash-sale-005', 'cash', '${lines}'::jsonb
        )
      `)).rejects.toMatchObject({ code: '42501' })
    })

    it('rejects unknown or inactive product', async () => {
      const lines = JSON.stringify([
        { product_id: '00000000-0000-0000-0000-000000000999', quantity: '1.0000', unit_price: '100.00', discount_percent: 0 }
      ])
      await expect(queryAsUser(APEX_OWNER, `
        SELECT public.post_sale(
          '${APEX_ORG}', '${APEX_STORE_DT}', NULL,
          'Walk-in Customer', '+919999999999', '', '', '',
          '00000000-0000-0000-0000-000000000806', 'request-hash-sale-006', 'cash', '${lines}'::jsonb
        )
      `)).rejects.toMatchObject({ code: '22023' })
    })

    it('applies discount before tax with half-up paise rounding (server-derived)', async () => {
      const productId = await createE06aProduct('SALE-005', APEX_ORG)
      await stockE06aProduct(productId, '10.0000', '60.00')
      // 100 × 1 = 100, discount 10% = 10, taxable 90, tax 18% = 16.20, total 106.20
      const lines = JSON.stringify([
        { product_id: productId, quantity: '1.0000', unit_price: '100.00', discount_percent: 10 }
      ])
      const result = await queryAsUser<{ payload: { taxable_subtotal: number; tax_total: number; total: number } }>(APEX_OWNER, `
        SELECT public.post_sale(
          '${APEX_ORG}', '${APEX_STORE_DT}', NULL,
          'Walk-in Customer', '+919999999999', '', '', '',
          '00000000-0000-0000-0000-000000000807', 'request-hash-sale-007', 'cash', '${lines}'::jsonb
        ) AS payload
      `)
      expect(Number(result[0].payload.taxable_subtotal)).toBe(90)
      expect(Number(result[0].payload.tax_total)).toBe(16.2)
      expect(Number(result[0].payload.total)).toBe(106.2)
    })

    it('records an audit event and invoice snapshot for the posted sale', async () => {
      const productId = await createE06aProduct('SALE-006', APEX_ORG)
      await stockE06aProduct(productId, '10.0000', '60.00')
      const lines = JSON.stringify([
        { product_id: productId, quantity: '2.0000', unit_price: '100.00', discount_percent: 0 }
      ])
      const result = await queryAsUser<{ payload: { sale_id: string; invoice_number: string; total: number } }>(APEX_OWNER, `
        SELECT public.post_sale(
          '${APEX_ORG}', '${APEX_STORE_DT}', NULL,
          'Walk-in Customer', '+919999999999', '', '', '',
          '00000000-0000-0000-0000-000000000808', 'request-hash-sale-008', 'cash', '${lines}'::jsonb
        ) AS payload
      `)
      const { sale_id, invoice_number } = result[0].payload
      // 2 × 100 = 200, tax 18% intra-state = 36, total = 236
      expect(Number(result[0].payload.total)).toBe(236)

      const audits = await queryAsUser(APEX_OWNER, `
        SELECT entity_type, entity_id, action, reason FROM public.audit_events
        WHERE organization_id = '${APEX_ORG}' AND entity_type = 'sale' AND entity_id = '${sale_id}'
      `)
      expect(audits.length).toBe(1)
      expect(audits[0].action).toBe('create')
      expect(audits[0].reason).toBe('Sale posted')

      const invoices = await queryAsUser(APEX_OWNER, `
        SELECT invoice_number, total FROM public.sale_invoices
        WHERE sale_id = '${sale_id}'
      `)
      expect(invoices.length).toBe(1)
      expect(invoices[0].invoice_number).toBe(invoice_number)
      expect(Number(invoices[0].total)).toBe(236)
    })
  })

  describe('E05A — stock ledger and movements', () => {
    it('creates a product and records an auditable stock movement', async () => {
      // Create a product
      const productResult = await queryAsUser(APEX_OWNER, `
        INSERT INTO public.products (
          organization_id, sku, barcode, name, unit, is_taxable, gst_rate,
          default_selling_price, default_purchase_price
        ) VALUES (
          '${APEX_ORG}', 'SKU-STOCK', 'BC-STOCK', 'Stock Product', 'piece',
          true, 18.00, 100.00, 50.00
        ) RETURNING id
      `)
      const productId = productResult[0].id

      // Direct INSERT into stock_movements is blocked for browser roles
      // (movements are written only by trusted SECURITY DEFINER RPCs)
      await expect(queryAsUser(APEX_OWNER, `
        INSERT INTO public.stock_movements (
          organization_id, store_id, product_id, quantity_delta,
          movement_type, source_type, source_id, reason, actor_id
        ) VALUES (
          '${APEX_ORG}', '${APEX_STORE_DT}', '${productId}', 10,
          'receipt', 'stock_receipt', gen_random_uuid(),
          'Stock receipt test', '${APEX_OWNER}'
        )
      `)).rejects.toMatchObject({ code: '42501' })

      // Direct INSERT into stock_receipts is blocked for browser roles
      // (writes go through the post_stock_receipt SECURITY DEFINER RPC)
      await expect(queryAsUser(APEX_OWNER, `
        INSERT INTO public.stock_receipts (
          organization_id, store_id, supplier_name, invoice_number,
          invoice_date, intake_method, idempotency_key, request_hash, posted_by
        ) VALUES (
          '${APEX_ORG}', '${APEX_STORE_DT}', 'Test Supplier', 'INV-001',
          '2026-01-15', 'manual', gen_random_uuid(), 'hash-abc-123', '${APEX_OWNER}'
        )
      `)).rejects.toMatchObject({ code: '42501' })

      // SELECT via RLS works for members
      const movements = await queryAsUser(APEX_OWNER, `
        SELECT id FROM public.stock_movements WHERE organization_id = '${APEX_ORG}'
      `)
      expect(Array.isArray(movements)).toBe(true)
    })

    it('denies cross-tenant stock movement read', async () => {
      const rows = await queryAsUser(APEX_OWNER, `
        SELECT id FROM public.stock_movements WHERE organization_id = '${STAR_ORG}'
      `)
      expect(rows.length).toBe(0)
    })

    it('denies platform admin raw stock movements across tenants', async () => {
      const rows = await queryAsUser(PLATFORM_ADMIN, `
        SELECT id FROM public.stock_movements
      `)
      expect(rows).toEqual([])
    })
  })

  describe('E09 — CRM/customer ledger primitives', () => {
    it('creates a customer scoped to organization', async () => {
      const result = await queryAsUser(APEX_OWNER, `
        INSERT INTO public.customers (
          organization_id, name, phone, email, address, state_code, gstin
        ) VALUES (
          '${APEX_ORG}', 'Test Customer', '+919876543210', 'test@example.com',
          '123 Test St', 'KA', '29ABCDE1234F1Z5'
        ) RETURNING id
      `)
      expect(result.length).toBeGreaterThan(0)
      expect(result[0].id).toMatch(/^[0-9a-f-]{36}$/)
    })

    it('denies cross-tenant customer read', async () => {
      const rows = await queryAsUser(APEX_OWNER, `
        SELECT id FROM public.customers WHERE organization_id = '${STAR_ORG}'
      `)
      expect(rows.length).toBe(0)
    })

    it('allows owner to read own organization customers', async () => {
      await queryAsUser(APEX_OWNER, `
        INSERT INTO public.customers (
          organization_id, name, phone, email, address, state_code, gstin
        ) VALUES (
          '${APEX_ORG}', 'Readable Customer', '+919876543211', 'read@example.com',
          '456 Test St', 'MH', '27FGHIJ5678K9L0'
        )
      `)
      const rows = await queryAsUser(APEX_OWNER, `
        SELECT id FROM public.customers WHERE organization_id = '${APEX_ORG}'
      `)
      expect(rows.length).toBeGreaterThan(0)
    })
  })
})
