import { describe, it, expect, beforeEach } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import * as fs from 'node:fs'
import * as path from 'node:path'

// Test user fixtures from seed.sql
const APEX_OWNER = '00000000-0000-0000-0000-000000000001'
const APEX_ADMIN = '00000000-0000-0000-0000-000000000002'
const APEX_STAFF1 = '00000000-0000-0000-0000-000000000003'
const APEX_STAFF2 = '00000000-0000-0000-0000-000000000004'
const APEX_DEACTIVATED = '00000000-0000-0000-0000-000000000005'
const STAR_OWNER = '00000000-0000-0000-0000-000000000006'
const PLATFORM_ADMIN = '00000000-0000-0000-0000-000000000009'
const UNREGISTERED_USER = '00000000-0000-0000-0000-000000000099'

const APEX_ORG = '10000000-0000-0000-0000-000000000001'
const STAR_ORG = '20000000-0000-0000-0000-000000000001'
const APEX_STORE_DT = '12000000-0000-0000-0000-000000000001'
const APEX_STORE_WST = '12000000-0000-0000-0000-000000000002'
const STAR_STORE_CTR = '22000000-0000-0000-0000-000000000001'

describe('ShopOS Database, Multi-Tenancy Security, and Workspace Configuration', () => {
  let db: PGlite

  // Helper to run queries as a specific authenticated user
  async function queryAsUser<T = any>(userId: string, sql: string, params: any[] = []): Promise<T[]> {
    // Set authenticated role and user claim
    await db.exec(`
      SET ROLE authenticated;
      SET request.jwt.claim.sub = '${userId}';
    `)
    try {
      const res = await db.query<T>(sql, params)
      return res.rows
    } finally {
      // Reset role back to postgres superuser
      await db.exec(`
        RESET ROLE;
        RESET request.jwt.claim.sub;
      `)
    }
  }

  // Helper to execute commands as a specific user expecting an error
  async function execAsUser(userId: string, sql: string): Promise<void> {
    await db.exec(`
      SET ROLE authenticated;
      SET request.jwt.claim.sub = '${userId}';
    `)
    try {
      await db.exec(sql)
    } finally {
      await db.exec(`
        RESET ROLE;
        RESET request.jwt.claim.sub;
      `)
    }
  }

  beforeEach(async () => {
    db = new PGlite()

    // 1. Create standard Supabase roles if not present in PGlite
    await db.exec(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
          CREATE ROLE anon;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
          CREATE ROLE authenticated;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
          CREATE ROLE service_role;
        END IF;
      END
      $$;
    `)

    // Minimal Supabase Storage schema for exercising tenant logo RLS policies.
    await db.exec(`
      CREATE SCHEMA storage;
      GRANT USAGE ON SCHEMA storage TO authenticated;
      CREATE TABLE storage.buckets (
        id text PRIMARY KEY, name text NOT NULL, public boolean NOT NULL DEFAULT false,
        file_size_limit bigint, allowed_mime_types text[]
      );
      CREATE TABLE storage.objects (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text NOT NULL, name text NOT NULL
      );
      ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
      GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO authenticated;
      CREATE FUNCTION storage.foldername(p_name text) RETURNS text[] LANGUAGE plpgsql IMMUTABLE AS $$
      DECLARE v_parts text[] := string_to_array(p_name, '/');
      BEGIN
        IF cardinality(v_parts) < 2 THEN RETURN ARRAY[]::text[]; END IF;
        RETURN v_parts[1:cardinality(v_parts)-1];
      END;
      $$;
    `)

    // 2. Apply the repository migrations in dependency order.
    const migrationPath = path.resolve(
      process.cwd(),
      'supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql'
    )
    const migrationSql = fs.readFileSync(migrationPath, 'utf8')
    await db.exec(migrationSql)

    const trialMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261209000001_business_trials.sql'
    ), 'utf8')
    await db.exec(trialMigration)

    // 3. Read and apply the seed file
    const seedPath = path.resolve(process.cwd(), 'supabase/seed.sql')
    const seedSql = fs.readFileSync(seedPath, 'utf8')
    await db.exec(seedSql)

    const configurationMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261210000001_universal_core_configuration.sql'
    ), 'utf8')
    await db.exec(configurationMigration)

    const businessRecordsMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261210000002_business_records_and_inventory.sql'
    ), 'utf8')
    await db.exec(businessRecordsMigration)

    const subscriptionPlansMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261211000001_saas_plan_catalog.sql'
    ), 'utf8')
    await db.exec(subscriptionPlansMigration)

    const workspaceBillingMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261212000001_workspace_accounts_and_billing.sql'
    ), 'utf8')
    await db.exec(workspaceBillingMigration)

    const subscriptionLifecycleMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261212000002_subscription_lifecycle_and_checkout.sql'
    ), 'utf8')
    await db.exec(subscriptionLifecycleMigration)

    const refundMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261212000003_refund_and_order_recovery.sql'
    ), 'utf8')
    await db.exec(refundMigration)
    const billingHardeningMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261212000004_billing_lifecycle_hardening.sql'
    ), 'utf8')
    await db.exec(billingHardeningMigration)
    const promotionMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261212000005_subscription_promotions.sql'
    ), 'utf8')
    await db.exec(promotionMigration)
    const onboardingMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261213000001_business_onboarding_profile.sql'
    ), 'utf8')
    await db.exec(onboardingMigration)
    const discoverySourceMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261215000001_google_signup_discovery_source.sql'
    ), 'utf8')
    await db.exec(discoverySourceMigration)
    const threeMonthTrialsMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261215000002_three_month_business_trials.sql'
    ), 'utf8')
    await db.exec(threeMonthTrialsMigration)
    const phase4RpcsMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261215000003_phase4_inventory_and_sales_rpcs.sql'
    ), 'utf8')
    await db.exec(phase4RpcsMigration)

    const phase4RecordsMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261215000004_phase4_customers_expenses_and_settings.sql'
    ), 'utf8')
    await db.exec(phase4RecordsMigration)

    const expenseAuditMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261220000001_auditable_expense_voids.sql'
    ), 'utf8')
    await db.exec(expenseAuditMigration)

    const saleReturnIdempotencyMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261220000002_sale_return_idempotency.sql'
    ), 'utf8')
    await db.exec(saleReturnIdempotencyMigration)

    const paymentReconciliationMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261220000003_payment_reconciliation.sql'
    ), 'utf8')
    await db.exec(paymentReconciliationMigration)

    const weightedAverageCostMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261220000004_weighted_average_inventory_costing.sql'
    ), 'utf8')
    await db.exec(weightedAverageCostMigration)

    const branchTransfersMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261221000001_branch_stock_transfers.sql'
    ), 'utf8')
    await db.exec(branchTransfersMigration)

    const fractionalInventoryMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261221000002_fractional_inventory_and_transfers.sql'
    ), 'utf8')
    await db.exec(fractionalInventoryMigration)

    const industryWorkspacesMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261221000003_industry_workspaces.sql'
    ), 'utf8')
    await db.exec(industryWorkspacesMigration)

    const fractionalSalesMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261221000004_fractional_sales.sql'
    ), 'utf8')
    await db.exec(fractionalSalesMigration)

    const fractionalReturnsPaymentsMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261221000005_fractional_returns_payments_prescriptions.sql'
    ), 'utf8')
    await db.exec(fractionalReturnsPaymentsMigration)

    const verticalSharedEngineMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261221000006_vertical_shared_engine_wiring.sql'
    ), 'utf8')
    await db.exec(verticalSharedEngineMigration)

    const groceryBatchesMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261221000007_grocery_batches_fefo.sql'
    ), 'utf8')
    await db.exec(groceryBatchesMigration)

    const supplierPurchasingPricingMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261221000008_supplier_purchase_orders_price_tiers.sql'
    ), 'utf8')
    await db.exec(supplierPurchasingPricingMigration)

    const restaurantReservationsMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261221000009_restaurant_reservations.sql'
    ), 'utf8')
    await db.exec(restaurantReservationsMigration)

    const restaurantKitchenTicketsMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261221000010_restaurant_kitchen_stations_tickets.sql'
    ), 'utf8')
    await db.exec(restaurantKitchenTicketsMigration)

    const sharedRefundLedgerMigration = fs.readFileSync(path.resolve(
      process.cwd(),
      'supabase/migrations/20261221000011_shared_sale_refund_ledger.sql'
    ), 'utf8')
    await db.exec(sharedRefundLedgerMigration)
  }, 30_000)

  describe('Universal industry and fractional transaction foundations', () => {
    it('installs fractional return, payment allocation, restaurant and clinic records', async () => {
      const schema = await db.query(`
        SELECT
          to_regclass('public.restaurant_menu_items') IS NOT NULL AS restaurant_menu,
          to_regclass('public.restaurant_orders') IS NOT NULL AS restaurant_orders,
          to_regclass('public.clinic_patients') IS NOT NULL AS clinic_patients,
          to_regclass('public.clinic_appointments') IS NOT NULL AS clinic_appointments,
          to_regclass('public.clinic_prescriptions') IS NOT NULL AS clinic_prescriptions,
          to_regclass('public.restaurant_order_lines') IS NOT NULL AS restaurant_lines,
          to_regprocedure('public.create_sale_return_quantity(uuid,uuid,uuid,text,uuid,text,jsonb)') IS NOT NULL AS fractional_returns,
          to_regprocedure('public.allocate_sale_payment(uuid,uuid,uuid,uuid,text,text,numeric,text)') IS NOT NULL AS payment_allocation,
          to_regprocedure('public.create_sale_quantity(uuid,uuid,uuid,text,text,text,text,text,text,uuid,text,jsonb,jsonb)') IS NOT NULL AS fractional_sales,
          to_regprocedure('public.create_clinic_patient(uuid,uuid,text,text,text,date)') IS NOT NULL AS clinic_crm_link
      `)
      expect(schema.rows[0]).toEqual({
        restaurant_menu: true, restaurant_orders: true,
        clinic_patients: true, clinic_appointments: true, clinic_prescriptions: true, restaurant_lines: true,
        fractional_returns: true, payment_allocation: true, fractional_sales: true, clinic_crm_link: true,
      })
      const quantityType = await db.query(`
        SELECT data_type FROM information_schema.columns
        WHERE table_schema='public' AND table_name='sale_lines' AND column_name='quantity'
      `)
      expect(quantityType.rows[0]?.data_type).toBe('numeric')
    })
  })

  describe('Restaurant independent kitchen station tickets', () => {
    it('creates one ticket per prep station and advances the order only when every station is ready', async () => {
      const grillItem='78000000-0000-0000-0000-000000000101'
      const drinksItem='78000000-0000-0000-0000-000000000102'
      await queryAsUser(APEX_OWNER,
        "INSERT INTO public.restaurant_menu_items(id,organization_id,name,category,price,prep_station) VALUES ('"+grillItem+"','"+APEX_ORG+"','Paneer Tikka','Starter',180,'Grill'),('"+drinksItem+"','"+APEX_ORG+"','Lime Soda','Drinks',60,'Bar')"
      )
      const created=await queryAsUser(APEX_OWNER,
        "SELECT public.create_restaurant_order('"+APEX_ORG+"','"+APEX_STORE_DT+"','78000000-0000-0000-0000-000000000103',NULL,'takeaway','Guest','',$1::jsonb) AS result",
        [JSON.stringify([{menu_item_id:grillItem,quantity:1},{menu_item_id:drinksItem,quantity:2}])])
      const orderId=(created[0] as any).result.order_id
      const tickets=await queryAsUser(APEX_OWNER,
        "SELECT id,station_name,status FROM public.restaurant_kitchen_tickets WHERE order_id='"+orderId+"' ORDER BY station_name")
      expect(tickets).toEqual([
        {id:expect.any(String),station_name:'Bar',status:'queued'},
        {id:expect.any(String),station_name:'Grill',status:'queued'},
      ])
      await queryAsUser(APEX_OWNER,
        "SELECT public.update_restaurant_kitchen_ticket_status('"+APEX_ORG+"','"+APEX_STORE_DT+"','"+tickets[0].id+"','preparing')")
      await queryAsUser(APEX_OWNER,
        "SELECT public.update_restaurant_kitchen_ticket_status('"+APEX_ORG+"','"+APEX_STORE_DT+"','"+tickets[0].id+"','ready')")
      let order=await queryAsUser(APEX_OWNER,"SELECT status FROM public.restaurant_orders WHERE id='"+orderId+"'")
      expect(order[0].status).toBe('preparing')
      await queryAsUser(APEX_OWNER,
        "SELECT public.update_restaurant_kitchen_ticket_status('"+APEX_ORG+"','"+APEX_STORE_DT+"','"+tickets[1].id+"','preparing')")
      await queryAsUser(APEX_OWNER,
        "SELECT public.update_restaurant_kitchen_ticket_status('"+APEX_ORG+"','"+APEX_STORE_DT+"','"+tickets[1].id+"','ready')")
      order=await queryAsUser(APEX_OWNER,"SELECT status FROM public.restaurant_orders WHERE id='"+orderId+"'")
      expect(order[0].status).toBe('ready')
      const finalTickets=await queryAsUser(APEX_OWNER,
        "SELECT status FROM public.restaurant_kitchen_tickets WHERE order_id='"+orderId+"' ORDER BY station_name")
      expect(finalTickets.map(row=>row.status)).toEqual(['ready','ready'])
      await expect(queryAsUser(APEX_OWNER,
        "SELECT public.update_restaurant_kitchen_ticket_status('"+APEX_ORG+"','"+APEX_STORE_DT+"','"+tickets[0].id+"','preparing')"
      )).rejects.toThrow(/Invalid kitchen ticket state transition/)
    })
  })

  describe('Self-service Onboarding (create_organization_with_store)', () => {
    it('allows an authenticated user to create an organization and first store atomically', async () => {
      // Create user in auth.users first
      await db.exec(`
        INSERT INTO auth.users (id, email) VALUES ('${UNREGISTERED_USER}', 'new_owner@shopos.local');
        INSERT INTO public.profiles (id, full_name) VALUES ('${UNREGISTERED_USER}', 'New Business Owner');
      `)

      const result = await queryAsUser(
        UNREGISTERED_USER,
        `SELECT public.create_organization_with_store(
          'Mobile Junction',
          'mobile-junction',
          'Main Branch',
          'MJ-MAIN',
          '100 Market St',
          '+919988776655'
        ) AS created;`
      )

      expect(result).toHaveLength(1)
      const data = (result[0] as any).created
      expect(data.organization_name).toBe('Mobile Junction')
      expect(data.organization_slug).toBe('mobile-junction')
      expect(data.store_name).toBe('Main Branch')
      expect(data.store_code).toBe('MJ-MAIN')

      // Verify the new owner can read their organization
      const orgs = await queryAsUser(
        UNREGISTERED_USER,
        `SELECT id, name, slug FROM public.organizations WHERE id = '${data.organization_id}';`
      )
      expect(orgs).toHaveLength(1)
      expect(orgs[0].name).toBe('Mobile Junction')

      // Verify owner can read their store
      const stores = await queryAsUser(
        UNREGISTERED_USER,
        `SELECT id, name, code FROM public.stores WHERE id = '${data.store_id}';`
      )
      expect(stores).toHaveLength(1)
      expect(stores[0].name).toBe('Main Branch')
    })

    it('rejects organization creation when not authenticated', async () => {
      await expect(
        db.query(`SELECT public.create_organization_with_store('Fail Org', 'fail-org', 'Store', 'STR');`)
      ).rejects.toThrow(/Not authenticated/)
    })

    it('rejects organization creation with invalid inputs', async () => {
      await expect(
        queryAsUser(
          UNREGISTERED_USER,
          `SELECT public.create_organization_with_store('', 'slug', 'Store', 'STR');`
        )
      ).rejects.toThrow(/Organization name cannot be empty/)

      await expect(
        queryAsUser(
          UNREGISTERED_USER,
          `SELECT public.create_organization_with_store('Valid Org', 'slug', ' ', 'STR');`
        )
      ).rejects.toThrow(/Store name cannot be empty/)
    })
  })

  describe('Phase 3 Business Onboarding', () => {
    it('persists GST status, payment preferences, business details, and branch details for the owner', async () => {
      await queryAsUser(APEX_OWNER, `SELECT public.complete_business_onboarding(
        '${APEX_ORG}', '${APEX_STORE_DT}', 'Apex Mobiles', 'Apex Retail Pvt Ltd', 'accounts@apex.example',
        '+919876543210', '27ABCDE1234F1Z5', '12 Market Road', 'Mumbai', '400001',
        'Maharashtra', '27', 'AP', true, ARRAY['cash','upi','card']::text[]
      )`)

      const profile = await queryAsUser(APEX_OWNER, `SELECT shop_name,legal_name,gstin,gst_registered,
        accepted_payment_methods,state_name,pincode,onboarding_completed_at IS NOT NULL AS completed
        FROM public.organization_business_settings WHERE organization_id='${APEX_ORG}'`)
      expect(profile[0]).toMatchObject({
        shop_name: 'Apex Mobiles', legal_name: 'Apex Retail Pvt Ltd', gstin: '27ABCDE1234F1Z5',
        gst_registered: true, accepted_payment_methods: ['cash','upi','card'], state_name: 'Maharashtra',
        pincode: '400001', completed: true,
      })
      const branch = await queryAsUser(APEX_OWNER, `SELECT address,phone FROM public.stores WHERE id='${APEX_STORE_DT}'`)
      expect(branch[0]).toEqual({ address: '12 Market Road, Mumbai, 400001', phone: '+919876543210' })
    })

    it('rejects non-owners, invalid GST details, empty payment preferences, and cross-tenant branches', async () => {
      const onboarding = (organizationId: string, storeId: string, gstin: string, registered: boolean, methods: string[]) =>
        `SELECT public.complete_business_onboarding('${organizationId}','${storeId}','Shop','','','', '${gstin}','','','','','','AP',${registered},ARRAY[${methods.map(method => `'${method}'`).join(',')}]::text[])`

      await expect(queryAsUser(APEX_ADMIN, onboarding(APEX_ORG, APEX_STORE_DT, '', false, ['cash']))).rejects.toThrow(/active workspace owner/)
      await expect(queryAsUser(APEX_OWNER, onboarding(APEX_ORG, APEX_STORE_DT, 'wrong', true, ['cash']))).rejects.toThrow(/GSTIN/)
      await expect(queryAsUser(APEX_OWNER, onboarding(APEX_ORG, APEX_STORE_DT, '', false, []))).rejects.toThrow(/payment methods/)
      await expect(queryAsUser(APEX_OWNER, onboarding(APEX_ORG, STAR_STORE_CTR, '', false, ['cash']))).rejects.toThrow(/branch/)
    })
  })

  describe('Tenant-scoped workspace logo storage', () => {
    it('permits managers to upload after paid activation and denies staff or cross-tenant paths', async () => {
      await db.exec(`UPDATE public.workspace_subscriptions SET status='active',billing_interval='annual',
        current_period_start=now(),current_period_end=now()+interval '1 year'
        WHERE organization_id='${APEX_ORG}'`)
      await execAsUser(APEX_OWNER, `INSERT INTO storage.objects(bucket_id,name) VALUES
        ('workspace-logos','${APEX_ORG}/logo.png')`)

      await expect(execAsUser(APEX_STAFF1, `INSERT INTO storage.objects(bucket_id,name)
        VALUES('workspace-logos','${APEX_ORG}/staff.png')`)).rejects.toThrow()
      await expect(execAsUser(STAR_OWNER, `INSERT INTO storage.objects(bucket_id,name)
        VALUES('workspace-logos','${APEX_ORG}/other-tenant.png')`)).rejects.toThrow()
      const visible = await queryAsUser(APEX_STAFF1, `SELECT name FROM storage.objects WHERE bucket_id='workspace-logos'`)
      expect(visible).toEqual([{ name: `${APEX_ORG}/logo.png` }])
      await queryAsUser(APEX_OWNER, `SELECT public.complete_workspace_logo_prompt('${APEX_ORG}','${APEX_ORG}/logo.png')`)
      const profile = await queryAsUser(APEX_OWNER, `SELECT logo_path,logo_prompt_completed_at IS NOT NULL AS completed
        FROM public.organization_business_settings WHERE organization_id='${APEX_ORG}'`)
      expect(profile[0]).toEqual({ logo_path: `${APEX_ORG}/logo.png`, completed: true })

      await db.exec(`UPDATE public.workspace_subscriptions SET status='past_due' WHERE organization_id='${APEX_ORG}'`)
      await expect(queryAsUser(APEX_OWNER, `SELECT public.complete_workspace_logo_prompt('${APEX_ORG}',NULL)`)).rejects.toThrow(/paid workspace plan is active/)
    })
  })

  describe('Tenant Isolation & Cross-Organization Protection', () => {
    it('restricts organization visibility strictly to active members of that organization', async () => {
      // Apex owner sees Apex Mobiles only
      const apexOrgs = await queryAsUser(APEX_OWNER, 'SELECT id, name FROM public.organizations;')
      expect(apexOrgs).toHaveLength(1)
      expect(apexOrgs[0].name).toBe('Apex Mobiles')

      // Star owner sees Star Cellular only
      const starOrgs = await queryAsUser(STAR_OWNER, 'SELECT id, name FROM public.organizations;')
      expect(starOrgs).toHaveLength(1)
      expect(starOrgs[0].name).toBe('Star Cellular')
    })

    it('prevents users from querying stores belonging to another organization', async () => {
      // Apex owner queries all stores accessible to them
      const apexStores = await queryAsUser(APEX_OWNER, 'SELECT id, organization_id, name FROM public.stores;')
      expect(apexStores).toHaveLength(2)
      expect(apexStores.every((s: any) => s.organization_id === APEX_ORG)).toBe(true)
      expect(apexStores.map((s: any) => s.name)).toEqual(['Apex Downtown', 'Apex West'])

      // Explicitly trying to query Star store by ID yields 0 rows for Apex Owner
      const starStoreQuery = await queryAsUser(
        APEX_OWNER,
        `SELECT id FROM public.stores WHERE id = '${STAR_STORE_CTR}';`
      )
      expect(starStoreQuery).toHaveLength(0)
    })

    it('denies cross-organization store insertion attempts', async () => {
      // Apex Admin attempts to insert a store into Star Cellular
      await expect(
        execAsUser(
          APEX_ADMIN,
          `INSERT INTO public.stores (organization_id, name, code)
           VALUES ('${STAR_ORG}', 'Malicious Store', 'MAL-01');`
        )
      ).rejects.toThrow()
    })

    it('denies cross-organization update attempts', async () => {
      // Apex Owner attempts to rename Star Cellular
      await execAsUser(
        APEX_OWNER,
        `UPDATE public.organizations SET name = 'Hacked Name' WHERE id = '${STAR_ORG}';`
      )

      // Verify name was not changed in database
      const res = await db.query(`SELECT name FROM public.organizations WHERE id = '${STAR_ORG}';`)
      expect((res.rows[0] as any).name).toBe('Star Cellular')
    })
  })

  describe('Store-Level Scoping & Unassigned Store Denial', () => {
    it('restricts staff to assigned stores only', async () => {
      // Staff 1 is assigned only to Apex Downtown
      const staff1Stores = await queryAsUser(
        APEX_STAFF1,
        'SELECT id, name FROM public.stores;'
      )
      expect(staff1Stores).toHaveLength(1)
      expect(staff1Stores[0].id).toBe(APEX_STORE_DT)
      expect(staff1Stores[0].name).toBe('Apex Downtown')

      // Staff 2 is assigned only to Apex West
      const staff2Stores = await queryAsUser(
        APEX_STAFF2,
        'SELECT id, name FROM public.stores;'
      )
      expect(staff2Stores).toHaveLength(1)
      expect(staff2Stores[0].id).toBe(APEX_STORE_WST)
      expect(staff2Stores[0].name).toBe('Apex West')
    })

    it('allows owners and admins to access all stores in their organization', async () => {
      const adminStores = await queryAsUser(
        APEX_ADMIN,
        'SELECT id, name FROM public.stores;'
      )
      expect(adminStores).toHaveLength(2)
      expect(adminStores.map((s: any) => s.name).sort()).toEqual(['Apex Downtown', 'Apex West'])
    })

    it('denies staff from creating new stores or modifying store assignments', async () => {
      await expect(
        execAsUser(
          APEX_STAFF1,
          `INSERT INTO public.stores (organization_id, name, code)
           VALUES ('${APEX_ORG}', 'Unauthorized Store', 'UNAUTH-01');`
        )
      ).rejects.toThrow()

      await expect(
        execAsUser(
          APEX_STAFF1,
          `INSERT INTO public.store_assignments (organization_id, store_id, user_id)
           VALUES ('${APEX_ORG}', '${APEX_STORE_WST}', '${APEX_STAFF1}');`
        )
      ).rejects.toThrow()
    })
  })

  describe('Deactivated Membership Access Denial', () => {
    it('completely denies data access to users with deactivated memberships', async () => {
      // Deactivated user cannot see organization
      const orgs = await queryAsUser(
        APEX_DEACTIVATED,
        'SELECT id, name FROM public.organizations;'
      )
      expect(orgs).toHaveLength(0)

      // Deactivated user cannot see stores
      const stores = await queryAsUser(
        APEX_DEACTIVATED,
        'SELECT id, name FROM public.stores;'
      )
      expect(stores).toHaveLength(0)

      // Deactivated user cannot see memberships
      const memberships = await queryAsUser(
        APEX_DEACTIVATED,
        'SELECT id FROM public.organization_memberships;'
      )
      expect(memberships).toHaveLength(0)
    })
  })

  describe('Database Constraints & Integrity Enforcement', () => {
    it('enforces composite foreign key integrity preventing cross-organization assignments', async () => {
      // Attempting to create a store assignment linking Star store with Apex user
      // violates composite foreign key constraint fk_store_assignment_store or fk_store_assignment_membership
      await expect(
        db.exec(`
          INSERT INTO public.store_assignments (organization_id, store_id, user_id)
          VALUES ('${STAR_ORG}', '${STAR_STORE_CTR}', '${APEX_STAFF1}');
        `)
      ).rejects.toThrow(/violates foreign key constraint/)
    })

    it('enforces unique store codes per organization', async () => {
      // Inserting duplicate store code in Apex Mobiles fails
      await expect(
        db.exec(`
          INSERT INTO public.stores (organization_id, name, code)
          VALUES ('${APEX_ORG}', 'Another Downtown', 'APEX-DT');
        `)
      ).rejects.toThrow(/duplicate key value violates unique constraint/)
    })
  })

  describe('Platform Administrator Boundary Separation', () => {
    it('allows platform administrators to view cross-organization data through platform admin policies', async () => {
      const allOrgs = await queryAsUser(
        PLATFORM_ADMIN,
        'SELECT id, name FROM public.organizations ORDER BY name;'
      )
      expect(allOrgs).toHaveLength(2)
      expect(allOrgs.map((o: any) => o.name)).toEqual(['Apex Mobiles', 'Star Cellular'])

      const allStores = await queryAsUser(
        PLATFORM_ADMIN,
        'SELECT id, name FROM public.stores ORDER BY name;'
      )
      expect(allStores).toHaveLength(4)
    })

    it('keeps platform administration strictly separated from normal organization users', async () => {
      // Regular Apex Owner cannot read platform admin records
      const adminRows = await queryAsUser(
        APEX_OWNER,
        'SELECT id, user_id FROM public.platform_admins;'
      )
      expect(adminRows).toHaveLength(0)

      // Regular Apex Owner cannot insert themselves into platform_admins
      await expect(
        execAsUser(
          APEX_OWNER,
          `INSERT INTO public.platform_admins (user_id) VALUES ('${APEX_OWNER}');`
        )
      ).rejects.toThrow()
    })
  })

  describe('Phase 2 Workspace Configuration', () => {
    it('exposes declarative module metadata to members and keeps the application registry read-only', async () => {
      const modules = await queryAsUser(APEX_OWNER, `
        SELECT capabilities, configuration_needs
        FROM public.ubos_modules WHERE module_id = 'mobile_shop.billing_demo';
      `)
      expect(modules).toEqual([{
        capabilities: ['mobile_shop.billing.demo'],
        configuration_needs: ['branch.context', 'business.tax_profile'],
      }])
      await expect(execAsUser(APEX_OWNER, `
        UPDATE public.ubos_modules SET name = 'Changed' WHERE module_id = 'core.dashboard';
      `)).rejects.toThrow()
      await expect(execAsUser(APEX_OWNER, `
        UPDATE public.organization_configurations SET industry_id = 'clinic' WHERE organization_id = '${APEX_ORG}';
      `)).rejects.toThrow()
    })

    it('does not grant anonymous users access to configuration RPCs', async () => {
      await db.exec('SET ROLE anon;')
      try {
        await expect(db.query(`
          SELECT public.configure_organization_workspace(
            '${APEX_ORG}', 'mobile_shop',
            ARRAY['core.dashboard','core.workspace_settings','core.workspace_configuration'],
            ARRAY['core.organization_summary'], 1
          );
        `)).rejects.toThrow(/permission denied/)
      } finally {
        await db.exec('RESET ROLE;')
      }
    })

    it('backfills existing organizations with the mobile-shop defaults and available widgets', async () => {
      const rows = await queryAsUser(
        APEX_OWNER,
        `SELECT c.industry_id, c.schema_version, c.revision,
                array_agg(DISTINCT m.module_id) AS modules,
                array_agg(DISTINCT w.widget_id) FILTER (WHERE w.widget_id IS NOT NULL) AS widgets
         FROM public.organization_configurations c
         JOIN public.organization_enabled_modules m USING (organization_id)
         LEFT JOIN public.organization_dashboard_widgets w USING (organization_id)
         WHERE c.organization_id = '${APEX_ORG}'
         GROUP BY c.organization_id;`
      )
      expect(rows).toHaveLength(1)
      expect(rows[0].industry_id).toBe('mobile_shop')
      expect(rows[0].schema_version).toBe(1)
      expect(rows[0].revision).toBe(1)
      expect(rows[0].modules).toContain('mobile_shop.billing_demo')
      expect(rows[0].widgets).toContain('mobile_shop.sales_summary')
    })

    it('limits configuration reads to active organization members', async () => {
      const apexRows = await queryAsUser(APEX_OWNER, 'SELECT organization_id FROM public.organization_configurations;')
      expect(apexRows.map(row => row.organization_id)).toEqual([APEX_ORG])
      const starRows = await queryAsUser(STAR_OWNER, 'SELECT organization_id FROM public.organization_configurations;')
      expect(starRows.map(row => row.organization_id)).toEqual([STAR_ORG])
      const deactivatedRows = await queryAsUser(APEX_DEACTIVATED, 'SELECT organization_id FROM public.organization_configurations;')
      expect(deactivatedRows).toHaveLength(0)
    })

    it('allows an owner to save a valid configuration and increments its revision', async () => {
      await queryAsUser(APEX_OWNER, `
        SELECT public.configure_organization_workspace(
          '${APEX_ORG}', 'mobile_shop',
          ARRAY['core.dashboard','core.workspace_settings','core.workspace_configuration','core.help','mobile_shop.inventory_demo','mobile_shop.customers_demo','mobile_shop.billing_demo','mobile_shop.invoices_demo'],
          ARRAY['core.organization_summary','mobile_shop.recent_invoices'], 1
        );
      `)
      const config = await queryAsUser(APEX_OWNER,
        `SELECT revision FROM public.organization_configurations WHERE organization_id = '${APEX_ORG}';`)
      const modules = await queryAsUser(APEX_OWNER,
        `SELECT module_id FROM public.organization_enabled_modules WHERE organization_id = '${APEX_ORG}' ORDER BY module_id;`)
      expect(config[0].revision).toBe(2)
      expect(modules.map(row => row.module_id)).toContain('mobile_shop.invoices_demo')
      expect(modules.map(row => row.module_id)).not.toContain('mobile_shop.stock_receiving_demo')
    })

    it('allows an active organization admin to configure the workspace', async () => {
      await queryAsUser(APEX_ADMIN, `
        SELECT public.configure_organization_workspace(
          '${APEX_ORG}', 'mobile_shop',
          ARRAY['core.dashboard','core.workspace_settings','core.workspace_configuration'],
          ARRAY['core.organization_summary'], 1
        );
      `)
      const config = await queryAsUser(APEX_ADMIN,
        `SELECT revision FROM public.organization_configurations WHERE organization_id = '${APEX_ORG}';`)
      expect(config[0].revision).toBe(2)
    })

    it('rejects staff, unavailable modules, missing dependencies, and stale revisions', async () => {
      await expect(queryAsUser(APEX_STAFF1, `
        SELECT public.configure_organization_workspace('${APEX_ORG}', 'mobile_shop',
          ARRAY['core.dashboard','core.workspace_settings','core.workspace_configuration','core.help'],
          ARRAY['core.organization_summary'], 1);
      `)).rejects.toThrow(/Only active organization owners or admins/)

      await expect(queryAsUser(APEX_OWNER, `
        SELECT public.configure_organization_workspace('${APEX_ORG}', 'mobile_shop',
          ARRAY['core.dashboard','core.workspace_settings','core.workspace_configuration','core.help','mobile_shop.billing_demo'],
          ARRAY['core.organization_summary'], 1);
      `)).rejects.toThrow(/Missing module dependency/)

      await expect(queryAsUser(APEX_OWNER, `
        SELECT public.configure_organization_workspace('${APEX_ORG}', 'mobile_shop',
          ARRAY['core.dashboard','core.workspace_settings','core.workspace_configuration','core.help','core.inventory'],
          ARRAY['core.organization_summary'], 1);
      `)).rejects.toThrow(/unavailable for this industry/)

      await expect(queryAsUser(APEX_OWNER, `
        SELECT public.configure_organization_workspace('${APEX_ORG}', 'mobile_shop',
          ARRAY['core.dashboard','core.workspace_settings','core.workspace_configuration','core.help'],
          ARRAY['core.organization_summary'], 0);
      `)).rejects.toThrow(/changed; reload before saving/)

      await expect(queryAsUser(APEX_DEACTIVATED, `
        SELECT public.configure_organization_workspace('${APEX_ORG}', 'mobile_shop',
          ARRAY['core.dashboard','core.workspace_settings','core.workspace_configuration'],
          ARRAY['core.organization_summary'], 1);
      `)).rejects.toThrow(/Only active organization owners or admins/)

      await expect(queryAsUser(APEX_OWNER, `
        SELECT public.configure_organization_workspace('${APEX_ORG}', 'mobile_shop',
          ARRAY['core.dashboard','core.workspace_settings','core.workspace_configuration','core.dashboard'],
          ARRAY['core.organization_summary'], 1);
      `)).rejects.toThrow(/Duplicate module or dashboard widget selections/)

      await expect(queryAsUser(APEX_OWNER, `
        SELECT public.configure_organization_workspace('${APEX_ORG}', 'mobile_shop',
          ARRAY['core.dashboard','core.workspace_settings'],
          ARRAY['core.organization_summary'], 1);
      `)).rejects.toThrow(/Required modules cannot be disabled/)

      await expect(queryAsUser(APEX_OWNER, `
        SELECT public.configure_organization_workspace('${STAR_ORG}', 'mobile_shop',
          ARRAY['core.dashboard','core.workspace_settings','core.workspace_configuration'],
          ARRAY['core.organization_summary'], 1);
      `)).rejects.toThrow(/Only active organization owners or admins/)

      await expect(queryAsUser(APEX_OWNER, `
        SELECT public.configure_organization_workspace('${APEX_ORG}', 'clinic',
          ARRAY['core.dashboard','core.workspace_settings','core.workspace_configuration'],
          ARRAY['core.organization_summary'], 1);
      `)).rejects.toThrow(/Industry is not available for activation/)

      await expect(queryAsUser(APEX_OWNER, `
        SELECT public.configure_organization_workspace('${APEX_ORG}', 'mobile_shop',
          ARRAY['core.dashboard','core.workspace_settings','core.workspace_configuration'],
          ARRAY['mobile_shop.recent_invoices'], 1);
      `)).rejects.toThrow(/unavailable for this configuration/)
    })
  })

  describe('SaaS Plan Catalog and Administration', () => {
    it('seeds five centralized plans with the fixed Startup annual pricing', async () => {
      const rows = await queryAsUser(APEX_OWNER, `
        SELECT plan.plan_id, plan.name, version.monthly_equivalent_amount,
               version.annual_base_amount, version.gst_rate, version.billing_interval,
               version.minimum_commitment_months, version.monthly_checkout_enabled,
               version.custom_pricing
        FROM public.subscription_plans plan
        JOIN public.subscription_plan_versions version
          ON version.plan_id = plan.plan_id AND version.version = plan.current_version
        ORDER BY plan.display_order;
      `)
      expect(rows.map(row => row.plan_id)).toEqual(['free', 'startup', 'professional', 'business', 'enterprise'])
      expect(rows[0]).toMatchObject({ monthly_equivalent_amount: '0.00', annual_base_amount: '0.00', billing_interval: 'none' })
      expect(rows[1]).toMatchObject({
        monthly_equivalent_amount: '499.00', annual_base_amount: '5988.00', gst_rate: '18.00',
        billing_interval: 'annual', minimum_commitment_months: 12, monthly_checkout_enabled: false,
      })
      expect(rows[2].annual_base_amount).toBeNull()
      expect(rows[3].annual_base_amount).toBeNull()
      expect(rows[4]).toMatchObject({ billing_interval: 'contract', custom_pricing: true })
    })

    it('allows authorized platform admins to publish price versions and records immutable history', async () => {
      await queryAsUser(PLATFORM_ADMIN, `
        SELECT public.publish_subscription_plan(jsonb_build_object(
          'plan_id', 'professional', 'name', 'Professional',
          'description', 'Annual professional plan', 'is_active', true, 'display_order', 30,
          'monthly_equivalent_amount', 2000, 'annual_base_amount', 24000,
          'gst_rate', 18, 'gst_treatment', 'exclusive', 'billing_interval', 'annual',
          'minimum_commitment_months', 12, 'monthly_checkout_enabled', false,
          'included_applications', jsonb_build_array('core.dashboard'),
          'feature_entitlements', jsonb_build_object('reports', 'advanced'),
          'usage_limits', jsonb_build_object('users', 25, 'workspaces', 4, 'storage_bytes', 1024, 'api_calls', 5000),
          'storage_limit_bytes', 1024, 'user_limit', 25, 'workspace_limit', 4, 'api_limit', 5000,
          'support_level', 'standard', 'trial_eligible', true, 'custom_pricing', false
        ));
      `)
      const versions = await queryAsUser(PLATFORM_ADMIN, `
        SELECT version, annual_base_amount FROM public.subscription_plan_versions
        WHERE plan_id = 'professional' ORDER BY version;
      `)
      expect(versions).toEqual([
        { version: 1, annual_base_amount: null },
        { version: 2, annual_base_amount: '24000.00' },
      ])
      const audit = await queryAsUser(PLATFORM_ADMIN,
        `SELECT action, previous_version, new_version FROM public.subscription_admin_audit WHERE plan_id = 'professional';`)
      expect(audit).toEqual([{ action: 'plan_version_published', previous_version: 1, new_version: 2 }])
      await expect(db.exec(`UPDATE public.subscription_plan_versions SET annual_base_amount = 1 WHERE plan_id = 'professional' AND version = 1;`))
        .rejects.toThrow(/immutable/)
    })

    it('denies plan administration to tenant owners and prevents changing official Startup terms', async () => {
      const draft = `jsonb_build_object(
        'plan_id', 'professional', 'name', 'Professional', 'description', '', 'is_active', true,
        'display_order', 30, 'monthly_equivalent_amount', 100, 'annual_base_amount', 1200,
        'gst_rate', 18, 'billing_interval', 'annual', 'minimum_commitment_months', 12,
        'included_applications', jsonb_build_array(), 'feature_entitlements', '{}'::jsonb,
        'usage_limits', '{}'::jsonb, 'monthly_checkout_enabled', false,
        'storage_limit_bytes', null, 'user_limit', null, 'workspace_limit', null, 'api_limit', null,
        'trial_eligible', true, 'custom_pricing', false)`
      await expect(queryAsUser(APEX_OWNER, `SELECT public.publish_subscription_plan(${draft});`))
        .rejects.toThrow(/Platform administrator authorization required/)

      await expect(queryAsUser(PLATFORM_ADMIN, `
        SELECT public.publish_subscription_plan(jsonb_build_object(
          'plan_id', 'startup', 'name', 'Startup', 'description', '', 'is_active', true,
          'display_order', 20, 'monthly_equivalent_amount', 599, 'annual_base_amount', 7188,
          'gst_rate', 18, 'billing_interval', 'annual', 'minimum_commitment_months', 12,
          'included_applications', jsonb_build_array(), 'feature_entitlements', '{}'::jsonb,
          'usage_limits', '{}'::jsonb, 'monthly_checkout_enabled', false, 'trial_eligible', true,
          'custom_pricing', false
        ));
      `)).rejects.toThrow(/Startup terms are fixed/)
    })

    it('keeps the plan catalog public but restricts administration audit rows to platform admins', async () => {
      const ownerPlans = await queryAsUser(APEX_OWNER, 'SELECT plan_id FROM public.subscription_plans ORDER BY display_order;')
      expect(ownerPlans).toHaveLength(5)
      const ownerAudit = await queryAsUser(APEX_OWNER, 'SELECT id FROM public.subscription_admin_audit;')
      expect(ownerAudit).toHaveLength(0)
      await db.exec('SET ROLE anon;')
      try {
        const publicPlans = await db.query('SELECT plan_id FROM public.subscription_plans ORDER BY display_order;')
        expect(publicPlans.rows).toHaveLength(5)
      } finally {
        await db.exec('RESET ROLE;')
      }
    })
  })

  describe('Phase 4 Business Records and Inventory Foundation', () => {
    const APEX_PRODUCT = '30000000-0000-0000-0000-000000000001'
    const STAR_PRODUCT = '30000000-0000-0000-0000-000000000002'

    async function seedCatalog() {
      await db.exec(`
        INSERT INTO public.products (id, organization_id, name, model, variant, gst_rate, default_selling_price)
        VALUES
          ('${APEX_PRODUCT}', '${APEX_ORG}', 'Apex Phone', 'Apex One', '128GB', 18, 1000),
          ('${STAR_PRODUCT}', '${STAR_ORG}', 'Star Phone', 'Star One', '128GB', 12, 2000);
      `)
    }

    it('seeds one business settings row per existing tenant', async () => {
      const rows = await queryAsUser(
        APEX_OWNER,
        `SELECT organization_id, shop_name, price_tax_mode FROM public.organization_business_settings;`
      )
      expect(rows).toEqual([{ organization_id: APEX_ORG, shop_name: 'Apex Mobiles', price_tax_mode: null }])

      const starRows = await queryAsUser(STAR_OWNER, 'SELECT organization_id, shop_name FROM public.organization_business_settings;')
      expect(starRows).toEqual([{ organization_id: STAR_ORG, shop_name: 'Star Cellular' }])
    })

    it('restricts product reads to the active organization', async () => {
      await seedCatalog()

      const apexProducts = await queryAsUser(APEX_OWNER, 'SELECT id, organization_id FROM public.products;')
      expect(apexProducts).toHaveLength(1)
      expect(apexProducts[0].id).toBe(APEX_PRODUCT)

      const starProducts = await queryAsUser(STAR_OWNER, 'SELECT id, organization_id FROM public.products;')
      expect(starProducts).toHaveLength(1)
      expect(starProducts[0].id).toBe(STAR_PRODUCT)

      const deactivated = await queryAsUser(APEX_DEACTIVATED, 'SELECT id FROM public.products;')
      expect(deactivated).toHaveLength(0)
    })

    it('allows owners and admins to create products but rejects staff and cross-tenant writes', async () => {
      const created = await queryAsUser(APEX_ADMIN, `
        SELECT * FROM public.create_product(
          '${APEX_ORG}', 'RPC Phone', 'SKU-1', NULL, 'Brand', 'Model X', '256GB', '',
          'piece', '8517', true, 18, false, false, 1500, 1200
        );
      `)
      expect(created).toHaveLength(1)
      expect(created[0].name).toBe('RPC Phone')
      expect(created[0].created_by).toBe(APEX_ADMIN)

      await expect(queryAsUser(APEX_STAFF1, `
        SELECT * FROM public.create_product(
          '${APEX_ORG}', 'Staff Phone', NULL, NULL, '', '', '', '', 'piece', '',
          false, NULL, false, false, 100, 0
        );
      `)).rejects.toThrow(/Only active organization owners or admins/)

      await expect(queryAsUser(STAR_OWNER, `
        SELECT * FROM public.create_product(
          '${APEX_ORG}', 'Cross Tenant Phone', NULL, NULL, '', '', '', '', 'piece', '',
          false, NULL, false, false, 100, 0
        );
      `)).rejects.toThrow(/Only active organization owners or admins/)

      await expect(queryAsUser(APEX_OWNER, `
        SELECT * FROM public.create_product(
          '${APEX_ORG}', 'Taxed Without Rate', NULL, NULL, '', '', '', '', 'piece', '',
          true, NULL, false, false, 100, 0
        );
      `)).rejects.toThrow(/explicitly configured GST rate/)
    })

    it('restricts branch inventory reads to assigned stores and owners/admins', async () => {
      await seedCatalog()
      await db.exec(`
        INSERT INTO public.store_inventory
          (organization_id, store_id, product_id, quantity_on_hand, selling_price)
        VALUES ('${APEX_ORG}', '${APEX_STORE_WST}', '${APEX_PRODUCT}', 4, 1000);
      `)

      const unassigned = await queryAsUser(APEX_STAFF1, 'SELECT store_id FROM public.store_inventory;')
      expect(unassigned).toHaveLength(0)

      const assigned = await queryAsUser(APEX_STAFF2, 'SELECT store_id FROM public.store_inventory;')
      expect(assigned).toEqual([{ store_id: APEX_STORE_WST }])

      const owner = await queryAsUser(APEX_OWNER, 'SELECT store_id FROM public.store_inventory;')
      expect(owner).toEqual([{ store_id: APEX_STORE_WST }])
    })

    it('keeps stock movements append-only for trusted roles too', async () => {
      await seedCatalog()
      await db.exec(`
        INSERT INTO public.stock_movements
          (organization_id, store_id, product_id, quantity_delta, movement_type, source_type, source_id, actor_id)
        VALUES (
          '${APEX_ORG}', '${APEX_STORE_DT}', '${APEX_PRODUCT}', 1, 'receipt', 'stock_receipt',
          '40000000-0000-0000-0000-000000000001', '${APEX_OWNER}'
        );
      `)

      await expect(db.exec(`
        UPDATE public.stock_movements SET reason = 'rewritten history';
      `)).rejects.toThrow(/Stock movements are immutable/)
      await expect(db.exec(`DELETE FROM public.stock_movements;`)).rejects.toThrow(/Stock movements are immutable/)
    })

    it('requires validated RPCs for business settings writes', async () => {
      await expect(queryAsUser(APEX_STAFF1, `
        UPDATE public.organization_business_settings
        SET shop_name = 'Staff Renamed'
        WHERE organization_id = '${APEX_ORG}'
        RETURNING shop_name;
      `)).rejects.toThrow(/permission denied/)

      await expect(queryAsUser(APEX_OWNER, `
        UPDATE public.organization_business_settings
        SET shop_name = 'Apex Mobiles Renamed', gstin = '29ABCDE1234F1Z5'
        WHERE organization_id = '${APEX_ORG}'
        RETURNING shop_name;
      `)).rejects.toThrow(/permission denied/)

      await expect(queryAsUser(APEX_OWNER, `
        SELECT public.update_workspace_billing_profile('${APEX_ORG}', 'Apex Retail', 'invalid', 'Mumbai', '27')
      `)).rejects.toThrow(/GSTIN/)
      await queryAsUser(APEX_OWNER, `
        SELECT public.update_workspace_billing_profile('${APEX_ORG}', 'Apex Retail', '29ABCDE1234F1Z5', 'Mumbai', '27')
      `)
      const saved = await queryAsUser(APEX_OWNER, `SELECT legal_name,gstin,address,state_code
        FROM public.organization_business_settings WHERE organization_id='${APEX_ORG}'`)
      expect(saved).toEqual([{ legal_name: 'Apex Retail', gstin: '29ABCDE1234F1Z5', address: 'Mumbai', state_code: '27' }])
    })
  })

  describe('Business accounts, workspace subscriptions, and entitlements', () => {
    it('backfills one account per existing workspace and preserves trial dates', async () => {
      const result = await db.query(`
        SELECT (SELECT count(*) FROM public.business_account_workspaces) AS workspace_count,
          (SELECT count(*) FROM public.workspace_subscriptions) AS subscription_count,
          (SELECT status FROM public.workspace_subscriptions WHERE organization_id='${APEX_ORG}') AS apex_status,
          (SELECT trial_ends_at FROM public.organization_subscriptions WHERE organization_id='${APEX_ORG}') AS legacy_trial,
          (SELECT trial_ends_at FROM public.workspace_subscriptions WHERE organization_id='${APEX_ORG}') AS workspace_trial;
      `)
      const row = result.rows[0] as Record<string, unknown>
      expect(row.workspace_count).toBe(2)
      expect(row.subscription_count).toBe(2)
      expect(row.apex_status).toBe('trialing')
      expect(row.workspace_trial).toEqual(row.legacy_trial)
    })

    it('lets an account owner create an isolated workspace with its own trial subscription', async () => {
      const account = await db.query(`SELECT account_id FROM public.business_account_workspaces WHERE organization_id='${APEX_ORG}'`)
      const accountId = String((account.rows[0] as Record<string, unknown>).account_id)
      const result = await queryAsUser(APEX_OWNER, `SELECT public.create_workspace_under_account(
        '${accountId}', 'Apex Repair', 'apex-repair', 'Repair Desk', 'REPAIR'
      ) AS created`)
      const created = (result[0] as any).created
      const subscription = await db.query(`SELECT plan_id,status FROM public.workspace_subscriptions WHERE organization_id='${created.organization_id}'`)
      expect(subscription.rows[0]).toEqual({ plan_id: 'free', status: 'trialing' })
      const mapping = await db.query(`SELECT count(*) AS count FROM public.business_account_workspaces WHERE account_id='${accountId}'`)
      expect((mapping.rows[0] as Record<string, unknown>).count).toBe(2)
    })

    it('does not grant workspace data access from account discovery membership alone', async () => {
      const account = await db.query(`SELECT account_id FROM public.business_account_workspaces WHERE organization_id='${APEX_ORG}'`)
      const accountId = String((account.rows[0] as Record<string, unknown>).account_id)
      const newOrg = '30000000-0000-0000-0000-000000000001'
      await db.exec(`INSERT INTO auth.users(id,email) VALUES('${UNREGISTERED_USER}','unlinked@shopos.local');
        INSERT INTO organizations(id,name,slug) VALUES('${newOrg}','Apex Other Workspace','apex-other');
        DELETE FROM business_account_workspaces WHERE organization_id='${newOrg}';
        INSERT INTO business_account_workspaces(account_id,organization_id) VALUES('${accountId}','${newOrg}');
        INSERT INTO business_account_memberships(account_id,user_id,role,status) VALUES('${accountId}','${UNREGISTERED_USER}','admin','active');`)
      const discovered = await queryAsUser(UNREGISTERED_USER, 'SELECT organization_id FROM public.get_my_business_workspaces()')
      const businessData = await queryAsUser(UNREGISTERED_USER, `SELECT id FROM public.organizations WHERE id='${newOrg}'`)
      expect(discovered.map(row => row.organization_id)).toContain(newOrg)
      expect(businessData).toHaveLength(0)
    })

    it('applies the workspace plan entitlement in addition to organization role', async () => {
      await db.exec(`INSERT INTO public.products(organization_id,name,is_taxable,default_selling_price) VALUES('${APEX_ORG}','Entitlement Test',false,10)`)
      const allowed = await queryAsUser(APEX_OWNER, `SELECT id FROM public.products WHERE organization_id='${APEX_ORG}'`)
      expect(allowed).toHaveLength(1)
      await db.exec(`INSERT INTO public.subscription_plan_versions(
        plan_id,version,monthly_equivalent_amount,annual_base_amount,gst_rate,billing_interval,minimum_commitment_months,
        feature_entitlements,custom_pricing
      ) VALUES('free',2,0,0,0,'none',0,'{"core.dashboard":"yes"}',false);
      UPDATE public.subscription_plans SET current_version=2 WHERE plan_id='free';
      UPDATE public.workspace_subscriptions SET plan_version=2 WHERE organization_id='${APEX_ORG}';`)
      const denied = await queryAsUser(APEX_OWNER, `SELECT id FROM public.products WHERE organization_id='${APEX_ORG}'`)
      expect(denied).toHaveLength(0)
    })

    it('keeps core billing recovery reachable but blocks included applications after expiry', async () => {
      await db.exec(`UPDATE public.workspace_subscriptions SET plan_id='startup',plan_version=1,status='active',billing_interval='annual',
        current_period_start=now()-interval '1 day',current_period_end=now()+interval '1 day' WHERE organization_id='${APEX_ORG}'`)
      const current = await queryAsUser(APEX_OWNER, `SELECT public.can_access_workspace_application('${APEX_ORG}','mobile_shop.inventory_demo') AS allowed`)
      expect(current[0].allowed).toBe(true)
      await db.exec(`UPDATE public.workspace_subscriptions SET current_period_end=now()-interval '1 minute' WHERE organization_id='${APEX_ORG}'`)
      const expiredModule = await queryAsUser(APEX_OWNER, `SELECT public.can_access_workspace_application('${APEX_ORG}','mobile_shop.inventory_demo') AS allowed`)
      const recovery = await queryAsUser(APEX_OWNER, `SELECT public.can_access_workspace_application('${APEX_ORG}','core.workspace_settings') AS allowed`)
      expect(expiredModule[0].allowed).toBe(false)
      expect(recovery[0].allowed).toBe(true)
    })

    it('keeps workspace subscriptions and invoices hidden from another tenant', async () => {
      const own = await queryAsUser(APEX_OWNER, `SELECT organization_id FROM public.workspace_subscriptions`)
      const staff = await queryAsUser(APEX_STAFF1, `SELECT organization_id FROM public.workspace_subscriptions`)
      const other = await queryAsUser(STAR_OWNER, `SELECT organization_id FROM public.workspace_subscriptions`)
      const invoices = await queryAsUser(STAR_OWNER, `SELECT organization_id FROM public.subscription_invoices`)
      expect(own.map(row => row.organization_id)).toEqual([APEX_ORG])
      expect(staff).toHaveLength(0)
      expect(other.map(row => row.organization_id)).toEqual([STAR_ORG])
      expect(invoices).toHaveLength(0)
    })

    it('creates an annual Startup invoice with exact GST snapshot and denies cross-workspace checkout', async () => {
      await queryAsUser(PLATFORM_ADMIN, `SELECT public.configure_platform_billing_settings(
        '{"legal_name":"Universal OS Technologies Pvt Ltd","gstin":"27ABCDE1234F1Z5","state_code":"27","billing_address":"Mumbai, Maharashtra","grace_period_days":7,"data_access_grace_days":365}'::jsonb
      )`)
      await db.exec(`UPDATE public.organization_business_settings SET legal_name='Apex Mobiles Pvt Ltd',gstin='29ABCDE1234F1Z5',
        state_code='29',address='Bengaluru, Karnataka' WHERE organization_id='${APEX_ORG}'`)
      await expect(queryAsUser(STAR_OWNER, `SELECT public.start_subscription_checkout(
        '${APEX_ORG}','startup','annual','unauthorized-checkout-01'
      )`)).rejects.toThrow(/Active workspace owner or admin permission required/)
      await expect(queryAsUser(APEX_OWNER, `SELECT public.start_subscription_checkout(
        '${APEX_ORG}','startup','monthly','startup-monthly-001'
      )`)).rejects.toThrow(/Monthly checkout is not enabled/)

      const checkout = await queryAsUser(APEX_OWNER, `SELECT public.start_subscription_checkout(
        '${APEX_ORG}','startup','annual','startup-checkout-0001'
      ) AS data`)
      const attempt = (checkout[0] as any).data
      const invoice = await db.query(`SELECT taxable_amount,cgst_amount,sgst_amount,igst_amount,total_amount,amount_paise,
        tax_snapshot->>'place_of_supply' AS place_of_supply FROM public.subscription_invoices WHERE id='${attempt.invoice_id}'`)
      expect(invoice.rows[0]).toMatchObject({
        taxable_amount: '5988.00', cgst_amount: '0.00', sgst_amount: '0.00',
        igst_amount: '1077.84', total_amount: '7065.84', amount_paise: 706584, place_of_supply: '29',
      })
    })

    it('applies a captured Razorpay payment once and deduplicates repeated webhook delivery', async () => {
      await queryAsUser(PLATFORM_ADMIN, `SELECT public.configure_platform_billing_settings(
        '{"legal_name":"Universal OS Technologies Pvt Ltd","gstin":"27ABCDE1234F1Z5","state_code":"27","billing_address":"Mumbai, Maharashtra"}'::jsonb
      )`)
      await db.exec(`UPDATE public.organization_business_settings SET legal_name='Apex Mobiles Pvt Ltd',gstin='29ABCDE1234F1Z5',
        state_code='29',address='Bengaluru, Karnataka' WHERE organization_id='${APEX_ORG}'`)
      const checkout = await queryAsUser(APEX_OWNER, `SELECT public.start_subscription_checkout(
        '${APEX_ORG}','startup','annual','startup-pay-000001'
      ) AS data`)
      const attempt = (checkout[0] as any).data
      await db.exec(`SET ROLE service_role; SELECT public.mark_razorpay_order_created('${attempt.attempt_id}','order_test_Apex001'); RESET ROLE;`)
      const webhook = `SELECT public.process_razorpay_webhook(
        'evt_test_001','payment.captured','order_test_Apex001','pay_test_Apex001',706584,'INR','captured','upi',now(),
        '{"id":"pay_test_Apex001","status":"captured","method":"upi"}'::jsonb
      ) AS result`
      const first = await db.exec(`SET ROLE service_role; ${webhook}; RESET ROLE;`)
      const duplicate = await db.exec(`SET ROLE service_role; ${webhook}; RESET ROLE;`)
      const status = await db.query(`SELECT status,plan_id,billing_interval,current_period_end>now() AS active_period
        FROM public.workspace_subscriptions WHERE organization_id='${APEX_ORG}'`)
      const paymentCount = await db.query(`SELECT count(*) AS count FROM public.subscription_payments WHERE organization_id='${APEX_ORG}'`)
      expect(first.flatMap(statement => statement.rows || []).find(row => row.result)?.result.status).toBe('paid')
      expect(duplicate.flatMap(statement => statement.rows || []).find(row => row.result)?.result.status).toBe('duplicate')
      expect(status.rows[0]).toMatchObject({ status: 'active', plan_id: 'startup', billing_interval: 'annual', active_period: true })
      expect((paymentCount.rows[0] as Record<string, unknown>).count).toBe(1)
      const payment = await db.query(`SELECT id FROM public.subscription_payments WHERE organization_id='${APEX_ORG}'`)
      const paymentId = String((payment.rows[0] as Record<string, unknown>).id)
      await expect(queryAsUser(PLATFORM_ADMIN, `SELECT public.request_subscription_refund('${paymentId}',706585,'Over-refund check','refund-over-0001')`))
        .rejects.toThrow(/Refund exceeds the remaining captured amount/)
      const refundRequest = await queryAsUser(PLATFORM_ADMIN, `SELECT public.request_subscription_refund('${paymentId}',20000,'Partial refund test','refund-partial-0001') AS data`)
      const refund = (refundRequest[0] as any).data
      await db.exec(`SET ROLE service_role; SELECT public.record_razorpay_refund_created('${refund.refund_id}','rfnd_test_123456','processed'); RESET ROLE;`)
      await db.exec(`SET ROLE service_role; SELECT public.apply_razorpay_refund('${refund.refund_id}'); RESET ROLE;`)
      const refundState = await db.query(`SELECT p.amount_refunded_paise,p.status AS payment_status,i.status AS invoice_status,
        (SELECT count(*) FROM public.subscription_credit_notes c WHERE c.refund_id='${refund.refund_id}') AS credit_notes
        FROM public.subscription_payments p JOIN public.subscription_invoices i ON i.id=p.invoice_id WHERE p.id='${paymentId}'`)
      expect(refundState.rows[0]).toMatchObject({ amount_refunded_paise: 20000, payment_status: 'partially_refunded', invoice_status: 'partially_refunded', credit_notes: 1 })
    })

    it('claims provider order creation once and allows safe retry after a stale claim', async () => {
      await queryAsUser(PLATFORM_ADMIN, `SELECT public.configure_platform_billing_settings(
        '{"legal_name":"Universal OS Technologies Pvt Ltd","gstin":"27ABCDE1234F1Z5","state_code":"27","billing_address":"Mumbai, Maharashtra"}'::jsonb
      )`)
      await db.exec(`UPDATE public.organization_business_settings SET legal_name='Apex Mobiles Pvt Ltd',gstin='29ABCDE1234F1Z5',state_code='29',address='Bengaluru, Karnataka' WHERE organization_id='${APEX_ORG}'`)
      const checkout = await queryAsUser(APEX_OWNER, `SELECT public.start_subscription_checkout(
        '${APEX_ORG}','startup','annual','claim-test-000001'
      ) AS data`)
      const attempt = (checkout[0] as any).data
      const first = await db.exec(`SET ROLE service_role; SELECT public.claim_razorpay_order_creation('${attempt.attempt_id}') AS claimed; RESET ROLE;`)
      const second = await db.exec(`SET ROLE service_role; SELECT public.claim_razorpay_order_creation('${attempt.attempt_id}') AS claimed; RESET ROLE;`)
      await db.exec(`UPDATE public.subscription_payment_attempts SET updated_at=now()-interval '2 minutes' WHERE id='${attempt.attempt_id}'`)
      const recovered = await db.exec(`SET ROLE service_role; SELECT public.claim_razorpay_order_creation('${attempt.attempt_id}') AS claimed; RESET ROLE;`)
      expect(first.flatMap(result => result.rows || []).find(row => 'claimed' in row)?.claimed).toBe(true)
      expect(second.flatMap(result => result.rows || []).find(row => 'claimed' in row)?.claimed).toBe(false)
      expect(recovered.flatMap(result => result.rows || []).find(row => 'claimed' in row)?.claimed).toBe(true)
    })

    it('applies a plan-scoped promotion to the taxable amount and reserves its redemption', async () => {
      await queryAsUser(PLATFORM_ADMIN, `SELECT public.configure_platform_billing_settings(
        '{"legal_name":"Universal OS Technologies Pvt Ltd","gstin":"27ABCDE1234F1Z5","state_code":"27","billing_address":"Mumbai, Maharashtra"}'::jsonb
      )`)
      await db.exec(`UPDATE public.organization_business_settings SET legal_name='Apex Mobiles Pvt Ltd',gstin='29ABCDE1234F1Z5',state_code='29',address='Bengaluru, Karnataka' WHERE organization_id='${APEX_ORG}'`)
      const promoStarts = new Date(Date.now() - 86400000).toISOString()
      const promoEnds = new Date(Date.now() + 86400000 * 30).toISOString()
      await queryAsUser(PLATFORM_ADMIN, `SELECT public.publish_subscription_promotion(
        '{"code":"START10","name":"Startup launch","description":"Ten percent launch discount","discount_type":"percent","discount_value":10,"plan_ids":["startup"],"starts_at":"${promoStarts}","ends_at":"${promoEnds}","max_redemptions":25}'::jsonb
      )`)
      const checkout = await queryAsUser(APEX_OWNER, `SELECT public.start_subscription_checkout('${APEX_ORG}','startup','annual','promotion-check-001') AS data`)
      const attempt = (checkout[0] as any).data
      const applied = await queryAsUser(APEX_OWNER, `SELECT public.apply_subscription_promotion('${attempt.attempt_id}','start10') AS result`)
      expect((applied[0] as any).result).toMatchObject({ code: 'START10', amount_paise: 635926 })
      const invoice = await db.query(`SELECT taxable_amount,igst_amount,total_amount,amount_paise FROM public.subscription_invoices WHERE id='${attempt.invoice_id}'`)
      expect(invoice.rows[0]).toMatchObject({ taxable_amount: '5389.20', igst_amount: '970.06', total_amount: '6359.26', amount_paise: 635926 })
      const redeemed = await db.query(`SELECT code,status,discount_amount FROM public.subscription_promotion_redemptions WHERE attempt_id='${attempt.attempt_id}'`)
      expect(redeemed.rows[0]).toEqual({ code: 'START10', status: 'reserved', discount_amount: '598.80' })
    })
  })

  describe('Google Signup Discovery Source & Three-Month Business Trials', () => {
    it('persists valid discovery_source, rejects invalid source, and denies non-owners', async () => {
      await queryAsUser(APEX_OWNER, `SELECT public.complete_business_onboarding_with_discovery_source(
        '${APEX_ORG}', '${APEX_STORE_DT}', 'Apex Mobiles', 'Apex Retail Pvt Ltd', 'accounts@apex.example',
        '+919876543210', '27ABCDE1234F1Z5', '12 Market Road', 'Mumbai', '400001',
        'Maharashtra', '27', 'AP', true, ARRAY['cash','upi','card']::text[], 'Search'
      )`)

      const settings = await queryAsUser(
        APEX_OWNER,
        `SELECT discovery_source, onboarding_completed_at IS NOT NULL AS completed
         FROM public.organization_business_settings WHERE organization_id='${APEX_ORG}'`
      )
      expect(settings[0]).toEqual({ discovery_source: 'search', completed: true })

      await expect(queryAsUser(APEX_OWNER, `SELECT public.complete_business_onboarding_with_discovery_source(
        '${APEX_ORG}', '${APEX_STORE_DT}', 'Apex Mobiles', 'Apex Retail Pvt Ltd', 'accounts@apex.example',
        '+919876543210', '27ABCDE1234F1Z5', '12 Market Road', 'Mumbai', '400001',
        'Maharashtra', '27', 'AP', true, ARRAY['cash']::text[], 'billboard'
      )`)).rejects.toThrow(/valid signup source/)

      await expect(queryAsUser(APEX_ADMIN, `SELECT public.complete_business_onboarding_with_discovery_source(
        '${APEX_ORG}', '${APEX_STORE_DT}', 'Apex Mobiles', 'Apex Retail Pvt Ltd', 'accounts@apex.example',
        '+919876543210', '27ABCDE1234F1Z5', '12 Market Road', 'Mumbai', '400001',
        'Maharashtra', '27', 'AP', true, ARRAY['cash']::text[], 'friend'
      )`)).rejects.toThrow(/active workspace owner/)
    })

    it('grants a three-month default trial on new organization creation', async () => {
      await db.exec(`
        INSERT INTO auth.users (id, email) VALUES ('${UNREGISTERED_USER}', 'trial_owner@shopos.local');
        INSERT INTO public.profiles (id, full_name) VALUES ('${UNREGISTERED_USER}', 'Trial Owner');
      `)

      const created = await queryAsUser(
        UNREGISTERED_USER,
        `SELECT public.create_organization_with_store('Trial Mart', 'trial-mart', 'Main', 'TM-01') AS data`
      )
      const orgId = (created[0] as any).data.organization_id

      const sub = await db.query(
        `SELECT status,
                trial_ends_at >= now() + interval '88 days' AS at_least_three_months,
                trial_ends_at <= now() + interval '94 days' AS at_most_three_months
         FROM public.organization_subscriptions WHERE organization_id = $1`,
        [orgId]
      )
      expect(sub.rows[0]).toEqual({
        status: 'trialing',
        at_least_three_months: true,
        at_most_three_months: true,
      })
    })
  })

  describe('Phase 4 Transactional Inventory and Sales RPCs', () => {
    const APEX_TRACKED_PRODUCT = '30000000-0000-0000-0000-000000000011'
    const APEX_SIMPLE_PRODUCT = '30000000-0000-0000-0000-000000000012'
    const STAR_TRACKED_PRODUCT = '30000000-0000-0000-0000-000000000021'

    async function seedPhase4Catalog() {
      await db.exec(`
        UPDATE public.organization_business_settings
        SET gstin = '29ABCDE1234F1Z5', state_code = '29', invoice_prefix = 'APX', price_tax_mode = 'exclusive'
        WHERE organization_id = '${APEX_ORG}';

        INSERT INTO public.products (
          id, organization_id, name, model, variant, hsn, is_taxable, gst_rate,
          tracks_imei, tracks_serial, default_selling_price, default_purchase_price, is_active
        ) VALUES
          ('${APEX_TRACKED_PRODUCT}', '${APEX_ORG}', 'Apex Pro Phone', 'Pro 1', '256GB', '8517', true, 18, true, false, 1000, 800, true),
          ('${APEX_SIMPLE_PRODUCT}', '${APEX_ORG}', 'Apex USB Cable', 'USB-C', '1m', '8544', true, 18, false, false, 500, 250, true),
          ('${STAR_TRACKED_PRODUCT}', '${STAR_ORG}', 'Star Pro Phone', 'Star X', '128GB', '8517', true, 18, true, false, 1500, 1200, true);
      `)
    }

    it('post_stock_receipt atomically increments inventory, creates units and movement, handles idempotency, and enforces security', async () => {
      await seedPhase4Catalog()
      const idemKey = '40000000-0000-0000-0000-000000000001'
      const linesJson = JSON.stringify([
        {
          product_id: APEX_TRACKED_PRODUCT,
          quantity: 2,
          unit_cost: 800,
          units: [
            { imei: '111111111111111' },
            { imei: '222222222222222' },
          ],
        },
      ])

      const first = await queryAsUser(
        APEX_ADMIN,
        `SELECT public.post_stock_receipt(
          '${APEX_ORG}', '${APEX_STORE_DT}', 'Metro Distributors', NULL,
          'SUP-INV-001', '2026-12-15', 'manual', '${idemKey}', 'hash-receipt-1', $1::jsonb
        ) AS res`,
        [linesJson]
      )
      const firstRes = (first[0] as any).res
      expect(firstRes.duplicate).toBe(false)
      expect(firstRes.line_count).toBe(1)

      const inv = await queryAsUser(
        APEX_ADMIN,
        `SELECT quantity_on_hand, purchase_price FROM public.store_inventory
         WHERE organization_id='${APEX_ORG}' AND store_id='${APEX_STORE_DT}' AND product_id='${APEX_TRACKED_PRODUCT}'`
      )
      expect(inv[0]).toEqual({ quantity_on_hand: '2.000', purchase_price: '800.00' })

      const units = await queryAsUser(
        APEX_ADMIN,
        `SELECT imei, status FROM public.inventory_units
         WHERE organization_id='${APEX_ORG}' AND store_id='${APEX_STORE_DT}' AND product_id='${APEX_TRACKED_PRODUCT}'
         ORDER BY imei`
      )
      expect(units).toEqual([
        { imei: '111111111111111', status: 'in_stock' },
        { imei: '222222222222222', status: 'in_stock' },
      ])

      const movements = await queryAsUser(
        APEX_ADMIN,
        `SELECT quantity_delta, movement_type, source_type, source_id
         FROM public.stock_movements
         WHERE organization_id='${APEX_ORG}' AND store_id='${APEX_STORE_DT}' AND product_id='${APEX_TRACKED_PRODUCT}'`
      )
      expect(movements).toEqual([
        { quantity_delta: '2.000', movement_type: 'receipt', source_type: 'stock_receipt', source_id: firstRes.receipt_id },
      ])

      // Idempotent replay
      const replay = await queryAsUser(
        APEX_ADMIN,
        `SELECT public.post_stock_receipt(
          '${APEX_ORG}', '${APEX_STORE_DT}', 'Metro Distributors', NULL,
          'SUP-INV-001', '2026-12-15', 'manual', '${idemKey}', 'hash-receipt-1', $1::jsonb
        ) AS res`,
        [linesJson]
      )
      expect((replay[0] as any).res).toEqual({ receipt_id: firstRes.receipt_id, duplicate: true })
      const invAfterReplay = await queryAsUser(
        APEX_ADMIN,
        `SELECT quantity_on_hand FROM public.store_inventory
         WHERE organization_id='${APEX_ORG}' AND store_id='${APEX_STORE_DT}' AND product_id='${APEX_TRACKED_PRODUCT}'`
      )
      expect(invAfterReplay[0].quantity_on_hand).toBe('2.000')

      // Request hash mismatch rejection
      await expect(queryAsUser(
        APEX_ADMIN,
        `SELECT public.post_stock_receipt(
          '${APEX_ORG}', '${APEX_STORE_DT}', 'Metro Distributors', NULL,
          'SUP-INV-001', '2026-12-15', 'manual', '${idemKey}', 'hash-mismatch', $1::jsonb
        )`,
        [linesJson]
      )).rejects.toThrow(/Idempotency key reused with a different payload/)

      // Duplicate supplier/invoice rejection with a new idempotency key
      await expect(queryAsUser(
        APEX_ADMIN,
        `SELECT public.post_stock_receipt(
          '${APEX_ORG}', '${APEX_STORE_DT}', '  metro distributors ', NULL,
          'sup-inv-001', '2026-12-15', 'manual', '40000000-0000-0000-0000-000000000002', 'hash-receipt-2', $1::jsonb
        )`,
        [linesJson]
      )).rejects.toThrow(/Supplier invoice has already been posted/)

      // Staff denial, unassigned/cross-tenant branch denial
      await expect(queryAsUser(
        APEX_STAFF1,
        `SELECT public.post_stock_receipt(
          '${APEX_ORG}', '${APEX_STORE_DT}', 'Other', NULL,
          'SUP-INV-002', '2026-12-15', 'manual', '40000000-0000-0000-0000-000000000003', 'hash-3', $1::jsonb
        )`,
        [linesJson]
      )).rejects.toThrow(/Only active organization owners or admins/)

      await expect(queryAsUser(
        APEX_OWNER,
        `SELECT public.post_stock_receipt(
          '${APEX_ORG}', '${STAR_STORE_CTR}', 'Other', NULL,
          'SUP-INV-003', '2026-12-15', 'manual', '40000000-0000-0000-0000-000000000004', 'hash-4', $1::jsonb
        )`,
        [linesJson]
      )).rejects.toThrow(/Store access required/)

      await expect(queryAsUser(
        STAR_OWNER,
        `SELECT public.post_stock_receipt(
          '${APEX_ORG}', '${APEX_STORE_DT}', 'Other', NULL,
          'SUP-INV-004', '2026-12-15', 'manual', '40000000-0000-0000-0000-000000000005', 'hash-5', $1::jsonb
        )`,
        [linesJson]
      )).rejects.toThrow(/Only active organization owners or admins/)
    })

    it('adjust_store_inventory allows owner/admin adjustments, rejects negative stock, and denies staff', async () => {
      await seedPhase4Catalog()

      const added = await queryAsUser(
        APEX_OWNER,
        `SELECT quantity_on_hand FROM public.adjust_store_inventory(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${APEX_SIMPLE_PRODUCT}', 5, 'Opening stock count'
        )`
      )
      expect(added[0].quantity_on_hand).toBe('5.000')

      const reduced = await queryAsUser(
        APEX_ADMIN,
        `SELECT quantity_on_hand FROM public.adjust_store_inventory(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${APEX_SIMPLE_PRODUCT}', -2, 'Damaged in transit'
        )`
      )
      expect(reduced[0].quantity_on_hand).toBe('3.000')

      const movements = await queryAsUser(
        APEX_OWNER,
        `SELECT quantity_delta, movement_type, reason FROM public.stock_movements
         WHERE organization_id='${APEX_ORG}' AND store_id='${APEX_STORE_DT}' AND product_id='${APEX_SIMPLE_PRODUCT}'
         ORDER BY created_at, quantity_delta DESC`
      )
      expect(movements).toHaveLength(2)
      expect(movements.map(m => ({ delta: m.quantity_delta, type: m.movement_type }))).toEqual([
        { delta: '5.000', type: 'adjustment' },
        { delta: '-2.000', type: 'adjustment' },
      ])

      // Negative resulting stock rejection
      await expect(queryAsUser(
        APEX_OWNER,
        `SELECT public.adjust_store_inventory(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${APEX_SIMPLE_PRODUCT}', -4, 'Over-reduction'
        )`
      )).rejects.toThrow(/Insufficient stock for inventory adjustment/)

      // Staff denial & cross-tenant denial
      await expect(queryAsUser(
        APEX_STAFF1,
        `SELECT public.adjust_store_inventory(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${APEX_SIMPLE_PRODUCT}', 1, 'Staff attempt'
        )`
      )).rejects.toThrow(/Only active organization owners or admins/)

      await expect(queryAsUser(
        STAR_OWNER,
        `SELECT public.adjust_store_inventory(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${APEX_SIMPLE_PRODUCT}', 1, 'Cross-tenant attempt'
        )`
      )).rejects.toThrow(/Only active organization owners or admins/)
    })

    it('create_sale and create_sale_return handle stock, CGST/SGST vs IGST, idempotency, unit lifecycle, rollbacks, and denials', async () => {
      await seedPhase4Catalog()

      // Receipt 2 tracked phones + 5 cables into APEX_STORE_DT
      await queryAsUser(
        APEX_OWNER,
        `SELECT public.post_stock_receipt(
          '${APEX_ORG}', '${APEX_STORE_DT}', 'Metro Distributors', NULL,
          'SUP-SALE-001', '2026-12-15', 'manual', '41000000-0000-0000-0000-000000000001', 'hash-seed-1', $1::jsonb
        )`,
        [JSON.stringify([
          {
            product_id: APEX_TRACKED_PRODUCT,
            quantity: 2,
            unit_cost: 800,
            units: [{ imei: '333333333333333' }, { imei: '444444444444444' }],
          },
          {
            product_id: APEX_SIMPLE_PRODUCT,
            quantity: 5,
            unit_cost: 250,
          },
        ])]
      )

      const unitRows = await queryAsUser(
        APEX_OWNER,
        `SELECT id, imei FROM public.inventory_units
         WHERE organization_id='${APEX_ORG}' AND product_id='${APEX_TRACKED_PRODUCT}' ORDER BY imei`
      )
      const unit1Id = unitRows[0].id
      const unit2Id = unitRows[1].id

      // 1. Intra-state sale by assigned staff (CGST + SGST)
      const intraLines = JSON.stringify([
        { product_id: APEX_TRACKED_PRODUCT, quantity: 1, unit_ids: [unit1Id] },
      ])
      const intraSale = await queryAsUser(
        APEX_STAFF1,
        `SELECT public.create_sale(
          '${APEX_ORG}', '${APEX_STORE_DT}', NULL, 'Walk-in Intra', '+919900001111',
          'MG Road', '29', '', 'upi', '50000000-0000-0000-0000-000000000001', 'sale-hash-1', $1::jsonb
        ) AS res`,
        [intraLines]
      )
      const intraRes = (intraSale[0] as any).res
      expect(intraRes).toMatchObject({ total: 1180, tax_total: 180, duplicate: false })

      const intraRow = await queryAsUser(
        APEX_OWNER,
        `SELECT tax_snapshot FROM public.sales WHERE id='${intraRes.sale_id}'`
      )
      expect(intraRow[0].tax_snapshot).toMatchObject({
        tax_enabled: true,
        inter_state: false,
        cgst_total: 90,
        sgst_total: 90,
        igst_total: 0,
      })

      // Idempotent replay returns duplicate: true and does not decrement stock again
      const intraReplay = await queryAsUser(
        APEX_STAFF1,
        `SELECT public.create_sale(
          '${APEX_ORG}', '${APEX_STORE_DT}', NULL, 'Walk-in Intra', '+919900001111',
          'MG Road', '29', '', 'upi', '50000000-0000-0000-0000-000000000001', 'sale-hash-1', $1::jsonb
        ) AS res`,
        [intraLines]
      )
      expect((intraReplay[0] as any).res).toMatchObject({ sale_id: intraRes.sale_id, duplicate: true })

      // 2. Inter-state sale (IGST)
      const interLines = JSON.stringify([
        { product_id: APEX_SIMPLE_PRODUCT, quantity: 2 },
      ])
      const interSale = await queryAsUser(
        APEX_STAFF1,
        `SELECT public.create_sale(
          '${APEX_ORG}', '${APEX_STORE_DT}', NULL, 'Inter-State Buyer', '+919900002222',
          'Mumbai', '27', '27ABCDE1234F1Z5', 'card', '50000000-0000-0000-0000-000000000002', 'sale-hash-2', $1::jsonb
        ) AS res`,
        [interLines]
      )
      const interRes = (interSale[0] as any).res
      expect(interRes).toMatchObject({ total: 1180, tax_total: 180, duplicate: false })

      const interRow = await queryAsUser(
        APEX_OWNER,
        `SELECT tax_snapshot FROM public.sales WHERE id='${interRes.sale_id}'`
      )
      expect(interRow[0].tax_snapshot).toMatchObject({
        tax_enabled: true,
        inter_state: true,
        cgst_total: 0,
        sgst_total: 0,
        igst_total: 180,
      })

      // 3. Insufficient stock rollback (multi-line where second line lacks stock)
      await expect(queryAsUser(
        APEX_STAFF1,
        `SELECT public.create_sale(
          '${APEX_ORG}', '${APEX_STORE_DT}', NULL, 'Rollback Buyer', '', '', '29', '', 'cash',
          '50000000-0000-0000-0000-000000000003', 'sale-hash-3', $1::jsonb
        )`,
        [JSON.stringify([
          { product_id: APEX_SIMPLE_PRODUCT, quantity: 1 },
          { product_id: APEX_TRACKED_PRODUCT, quantity: 5, unit_ids: [unit2Id] },
        ])]
      )).rejects.toThrow(/Insufficient stock|unit_ids count/)

      // Verify stock was not decremented by the rolled-back sale
      const cableStock = await queryAsUser(
        APEX_OWNER,
        `SELECT quantity_on_hand FROM public.store_inventory
         WHERE organization_id='${APEX_ORG}' AND store_id='${APEX_STORE_DT}' AND product_id='${APEX_SIMPLE_PRODUCT}'`
      )
      expect(cableStock[0].quantity_on_hand).toBe('3.000')

      // 4. Unit status 'sold' -> 'returned' via create_sale_return + over-return rejection
      const soldUnit = await queryAsUser(
        APEX_OWNER,
        `SELECT status FROM public.inventory_units WHERE id='${unit1Id}'`
      )
      expect(soldUnit[0].status).toBe('sold')

      const returnLines = JSON.stringify([{ product_id: APEX_TRACKED_PRODUCT, quantity: 1, unit_ids: [unit1Id] }])
      const returned = await queryAsUser(
        APEX_ADMIN,
        `SELECT public.create_sale_return_idempotent(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${intraRes.sale_id}', 'Customer return',
          '51000000-0000-0000-0000-000000000001', 'return-hash-1', $1::jsonb
        ) AS res`,
        [returnLines]
      )
      expect((returned[0] as any).res).toEqual({
        sale_id: intraRes.sale_id, returned_units: 1, duplicate: false,
      })

      const returnReplay = await queryAsUser(
        APEX_ADMIN,
        `SELECT public.create_sale_return_idempotent(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${intraRes.sale_id}', 'Customer return',
          '51000000-0000-0000-0000-000000000001', 'return-hash-1', $1::jsonb
        ) AS res`,
        [returnLines]
      )
      expect((returnReplay[0] as any).res).toEqual({
        sale_id: intraRes.sale_id, returned_units: 1, duplicate: true,
      })

      await expect(queryAsUser(
        APEX_ADMIN,
        `SELECT public.create_sale_return_idempotent(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${intraRes.sale_id}', 'Customer return',
          '51000000-0000-0000-0000-000000000001', 'different-request-hash', $1::jsonb
        )`,
        [returnLines]
      )).rejects.toThrow(/Return idempotency key reused with a different payload/)

      const returnedUnit = await queryAsUser(
        APEX_OWNER,
        `SELECT status FROM public.inventory_units WHERE id='${unit1Id}'`
      )
      expect(returnedUnit[0].status).toBe('returned')

      const phoneStock = await queryAsUser(
        APEX_OWNER,
        `SELECT quantity_on_hand FROM public.store_inventory
         WHERE organization_id='${APEX_ORG}' AND store_id='${APEX_STORE_DT}' AND product_id='${APEX_TRACKED_PRODUCT}'`
      )
      expect(phoneStock[0].quantity_on_hand).toBe('2.000')

      // Over-return rejection
      await expect(queryAsUser(
        APEX_ADMIN,
        `SELECT public.create_sale_return(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${intraRes.sale_id}', 'Duplicate return', $1::jsonb
        )`,
        [JSON.stringify([{ product_id: APEX_TRACKED_PRODUCT, quantity: 1 }])]
      )).rejects.toThrow(/Return quantity exceeds sold quantity/)

      // Staff cannot process returns
      await expect(queryAsUser(
        APEX_STAFF1,
        `SELECT public.create_sale_return(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${interRes.sale_id}', 'Staff return', $1::jsonb
        )`,
        [JSON.stringify([{ product_id: APEX_SIMPLE_PRODUCT, quantity: 1 }])]
      )).rejects.toThrow(/Only active organization owners or admins/)

      // 5. Unassigned-branch denial (APEX_STAFF2 is assigned to APEX_STORE_WST, not APEX_STORE_DT)
      await expect(queryAsUser(
        APEX_STAFF2,
        `SELECT public.create_sale(
          '${APEX_ORG}', '${APEX_STORE_DT}', NULL, 'Unassigned Staff', '', '', '29', '', 'cash',
          '50000000-0000-0000-0000-000000000004', 'sale-hash-4', $1::jsonb
        )`,
        [JSON.stringify([{ product_id: APEX_SIMPLE_PRODUCT, quantity: 1 }])]
      )).rejects.toThrow(/Store access required/)

      // 6. Cross-tenant denial (STAR_OWNER on APEX_ORG / APEX_STORE_DT)
      await expect(queryAsUser(
        STAR_OWNER,
        `SELECT public.create_sale(
          '${APEX_ORG}', '${APEX_STORE_DT}', NULL, 'Cross Tenant', '', '', '29', '', 'cash',
          '50000000-0000-0000-0000-000000000005', 'sale-hash-5', $1::jsonb
        )`,
        [JSON.stringify([{ product_id: APEX_SIMPLE_PRODUCT, quantity: 1 }])]
      )).rejects.toThrow(/Active organization membership required/)
    })

    it('reconciles split payments and keeps duplicate confirmations idempotent', async () => {
      await seedPhase4Catalog()

      await queryAsUser(
        APEX_OWNER,
        `SELECT public.post_stock_receipt(
          '${APEX_ORG}', '${APEX_STORE_DT}', 'Metro Distributors', NULL,
          'PAY-RECEIPT-001', '2026-12-20', 'manual',
          '42000000-0000-0000-0000-000000000001', 'pay-receipt-hash', $1::jsonb
        )`,
        [JSON.stringify([{ product_id: APEX_SIMPLE_PRODUCT, quantity: 2, unit_cost: 250 }])]
      )

      const sale = await queryAsUser(
        APEX_STAFF1,
        `SELECT public.create_sale(
          '${APEX_ORG}', '${APEX_STORE_DT}', NULL, 'Payment Test Buyer', '', '',
          '29', '', 'cash', '52000000-0000-0000-0000-000000000001', 'payment-sale-hash',
          $1::jsonb, $2::jsonb
        ) AS res`,
        [
          JSON.stringify([{ product_id: APEX_SIMPLE_PRODUCT, quantity: 1 }]),
          JSON.stringify([
            { payment_method: 'cash', amount: 200 },
            { payment_method: 'upi', amount: 390 },
          ]),
        ]
      )
      const saleResult = (sale[0] as any).res
      expect(saleResult.total).toBe(590)

      const payments = await queryAsUser(
        APEX_OWNER,
        `SELECT id, amount FROM public.sale_payments
         WHERE sale_id = '${saleResult.sale_id}' ORDER BY amount`
      )
      expect(payments).toHaveLength(2)

      await expect(queryAsUser(
        APEX_STAFF1,
        `SELECT public.confirm_sale_payment(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${payments[0].id}', 'Cash checked'
        )`
      )).rejects.toThrow(/Only active organization owners or admins/)

      const partial = await queryAsUser(
        APEX_OWNER,
        `SELECT public.confirm_sale_payment(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${payments[0].id}', 'Cash counted at closing'
        ) AS res`
      )
      expect((partial[0] as any).res).toMatchObject({
        confirmed_amount: 200,
        remaining_amount: 390,
        sale_payment_status: 'partially_paid',
        duplicate: false,
      })

      const complete = await queryAsUser(
        APEX_ADMIN,
        `SELECT public.confirm_sale_payment(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${payments[1].id}', 'UPI settlement checked'
        ) AS res`
      )
      expect((complete[0] as any).res).toMatchObject({
        confirmed_amount: 590,
        remaining_amount: 0,
        sale_payment_status: 'confirmed',
        duplicate: false,
      })

      const replay = await queryAsUser(
        APEX_ADMIN,
        `SELECT public.confirm_sale_payment(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${payments[1].id}', 'Duplicate confirmation'
        ) AS res`
      )
      expect((replay[0] as any).res.duplicate).toBe(true)

      const saleStatus = await queryAsUser(
        APEX_OWNER,
        `SELECT payment_status FROM public.sales WHERE id = '${saleResult.sale_id}'`
      )
      expect(saleStatus[0].payment_status).toBe('confirmed')
    })

    it('uses moving weighted-average cost for inventory valuation and sale COGS snapshots', async () => {
      await seedPhase4Catalog()

      await queryAsUser(
        APEX_OWNER,
        `SELECT public.post_stock_receipt(
          '${APEX_ORG}', '${APEX_STORE_DT}', 'Metro Distributors', NULL,
          'COST-RECEIPT-001', '2026-12-20', 'manual',
          '43000000-0000-0000-0000-000000000001', 'cost-receipt-hash-1', $1::jsonb
        )`,
        [JSON.stringify([{ product_id: APEX_SIMPLE_PRODUCT, quantity: 2, unit_cost: 250 }])]
      )

      await queryAsUser(
        APEX_OWNER,
        `SELECT public.post_stock_receipt(
          '${APEX_ORG}', '${APEX_STORE_DT}', 'Metro Distributors', NULL,
          'COST-RECEIPT-002', '2026-12-20', 'manual',
          '43000000-0000-0000-0000-000000000002', 'cost-receipt-hash-2', $1::jsonb
        )`,
        [JSON.stringify([{ product_id: APEX_SIMPLE_PRODUCT, quantity: 2, unit_cost: 350 }])]
      )

      const balance = await queryAsUser(
        APEX_OWNER,
        `SELECT quantity_on_hand, average_cost, average_cost_source
         FROM public.store_inventory
         WHERE organization_id='${APEX_ORG}' AND store_id='${APEX_STORE_DT}'
           AND product_id='${APEX_SIMPLE_PRODUCT}'`
      )
      expect(balance[0]).toEqual({
        quantity_on_hand: '4.000',
        average_cost: '300.0000',
        average_cost_source: 'receipt_weighted_average',
      })

      const valuation = await queryAsUser(
        APEX_OWNER,
        `SELECT inventory_value FROM public.store_inventory_valuation
         WHERE organization_id='${APEX_ORG}' AND store_id='${APEX_STORE_DT}'
           AND product_id='${APEX_SIMPLE_PRODUCT}'`
      )
      expect(valuation[0].inventory_value).toBe('1200.00')

      const sale = await queryAsUser(
        APEX_STAFF1,
        `SELECT public.create_sale(
          '${APEX_ORG}', '${APEX_STORE_DT}', NULL, 'Costing Buyer', '', '',
          '29', '', 'cash', '53000000-0000-0000-0000-000000000001', 'cost-sale-hash',
          $1::jsonb
        ) AS res`,
        [JSON.stringify([{ product_id: APEX_SIMPLE_PRODUCT, quantity: 1 }])]
      )
      const saleId = (sale[0] as any).res.sale_id

      const costSnapshot = await queryAsUser(
        APEX_OWNER,
        `SELECT unit_cost_snapshot, cost_source_snapshot, cogs_total
         FROM public.sale_lines WHERE sale_id='${saleId}'`
      )
      expect(costSnapshot[0]).toEqual({
        unit_cost_snapshot: '300.0000',
        cost_source_snapshot: 'receipt_weighted_average',
        cogs_total: '300.00',
      })

      const saleCost = await queryAsUser(
        APEX_OWNER,
        `SELECT cogs_total, returned_cogs_total, costing_status
         FROM public.sales WHERE id='${saleId}'`
      )
      expect(saleCost[0]).toEqual({
        cogs_total: '300.00',
        returned_cogs_total: '0.00',
        costing_status: 'calculated',
      })

      await queryAsUser(
        APEX_ADMIN,
        `SELECT public.create_sale_return(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${saleId}', 'Costing test return', $1::jsonb
        )`,
        [JSON.stringify([{ product_id: APEX_SIMPLE_PRODUCT, quantity: 1 }])]
      )

      const returnedCost = await queryAsUser(
        APEX_OWNER,
        `SELECT cogs_total, returned_cogs_total
         FROM public.sales WHERE id='${saleId}'`
      )
      expect(returnedCost[0]).toEqual({
        cogs_total: '300.00',
        returned_cogs_total: '300.00',
      })
    })
  })

  describe('Auditable expense voids', () => {
    it('preserves expense history, requires a reason, and restricts voiding to owners/admins', async () => {
      const created = await queryAsUser(
        APEX_OWNER,
        `SELECT public.record_expense(
          '${APEX_ORG}', '${APEX_STORE_DT}', 'Rent', 'December shop rent',
          12500, 'bank_transfer', '2026-12-20', 'RENT-DEC-2026'
        ) AS expense`
      )
      const expense = (created[0] as any).expense
      expect(expense.status).toBe('posted')
      expect(expense.void_reason).toBeNull()

      await expect(queryAsUser(
        APEX_ADMIN,
        `SELECT public.void_expense(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${expense.id}', '  '
        )`
      )).rejects.toThrow(/void reason of at least 3 characters/)

      const voided = await queryAsUser(
        APEX_ADMIN,
        `SELECT public.void_expense(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${expense.id}', 'Duplicate entry correction'
        ) AS expense`
      )
      expect((voided[0] as any).expense).toMatchObject({
        id: expense.id,
        status: 'voided',
        void_reason: 'Duplicate entry correction',
        voided_by: APEX_ADMIN,
      })
      expect((voided[0] as any).expense.voided_at).toBeTruthy()

      const retained = await queryAsUser(
        APEX_OWNER,
        `SELECT id, amount, status, void_reason
         FROM public.expenses WHERE id = '${expense.id}'`
      )
      expect(retained).toEqual([{
        id: expense.id,
        amount: '12500.00',
        status: 'voided',
        void_reason: 'Duplicate entry correction',
      }])

      await expect(queryAsUser(
        APEX_ADMIN,
        `SELECT public.void_expense(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${expense.id}', 'Second attempt'
        )`
      )).rejects.toThrow(/already been voided/)

      const second = await queryAsUser(
        APEX_OWNER,
        `SELECT public.record_expense(
          '${APEX_ORG}', '${APEX_STORE_DT}', 'Courier', 'Parcel delivery',
          250, 'cash', '2026-12-20', ''
        ) AS expense`
      )
      const secondExpense = (second[0] as any).expense
      await expect(queryAsUser(
        APEX_STAFF1,
        `SELECT public.void_expense(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${secondExpense.id}', 'Staff attempt'
        )`
      )).rejects.toThrow(/Only active organization owners or admins/)
    })
  })
  describe('Fractional inventory and branch transfers', () => {
    const GROCERY_PRODUCT = '30000000-0000-0000-0000-000000000031'

    it('posts fractional kg receipts, preserves weighted-average cost, adjusts stock and transfers between branches', async () => {
      await db.exec("INSERT INTO public.products (id, organization_id, name, unit, is_taxable, default_selling_price, default_purchase_price) VALUES ('" + GROCERY_PRODUCT + "', '" + APEX_ORG + "', 'Basmati Rice', 'kg', false, 60, 40)")

      const unit = await queryAsUser(APEX_OWNER, "SELECT unit_code, quantity_decimal_places FROM public.products WHERE id='" + GROCERY_PRODUCT + "'")
      expect(unit[0]).toEqual({ unit_code: 'kg', quantity_decimal_places: 3 })

      const receipt = await queryAsUser(
        APEX_OWNER,
        "SELECT public.post_stock_receipt_quantity('" + APEX_ORG + "','" + APEX_STORE_DT + "','Grain Supplier',NULL,'RICE-INV-001','2026-12-21','manual','61000000-0000-0000-0000-000000000001','rice-receipt-hash-1',$1::jsonb) AS result",
        [JSON.stringify([{ product_id: GROCERY_PRODUCT, quantity: 1.25, unit_cost: 40 }])]
      )
      expect((receipt[0] as any).result).toMatchObject({ duplicate: false, line_count: 1 })

      const balanceAfterReceipt = await queryAsUser(APEX_OWNER,
        "SELECT quantity_on_hand, average_cost, average_cost_source FROM public.store_inventory WHERE organization_id='" + APEX_ORG + "' AND store_id='" + APEX_STORE_DT + "' AND product_id='" + GROCERY_PRODUCT + "'")
      expect(balanceAfterReceipt[0]).toEqual({
        quantity_on_hand: '1.250',
        average_cost: '40.0000',
        average_cost_source: 'receipt_weighted_average',
      })

      await queryAsUser(APEX_OWNER,
        "SELECT public.adjust_store_inventory_quantity('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + GROCERY_PRODUCT + "',-0.25,'Damaged packaging')")

      const transfer = await queryAsUser(
        APEX_OWNER,
        "SELECT public.transfer_store_stock_quantity('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + APEX_STORE_WST + "','62000000-0000-0000-0000-000000000001','Branch replenishment',$1::jsonb) AS transfer_id",
        [JSON.stringify([{ product_id: GROCERY_PRODUCT, quantity: 0.5 }])]
      )
      expect((transfer[0].transfer_id as any).transfer_id).toBeTruthy()

      const balances = await queryAsUser(APEX_OWNER,
        "SELECT store_id, quantity_on_hand FROM public.store_inventory WHERE organization_id='" + APEX_ORG + "' AND product_id='" + GROCERY_PRODUCT + "' ORDER BY store_id")
      expect(balances).toEqual([
        { store_id: APEX_STORE_DT, quantity_on_hand: '0.500' },
        { store_id: APEX_STORE_WST, quantity_on_hand: '0.500' },
      ])

      const movements = await queryAsUser(APEX_OWNER,
        "SELECT movement_type, quantity_delta FROM public.stock_movements WHERE organization_id='" + APEX_ORG + "' AND source_type='stock_transfer' ORDER BY movement_type")
      expect(movements).toEqual([
        { movement_type: 'transfer_in', quantity_delta: '0.500' },
        { movement_type: 'transfer_out', quantity_delta: '-0.500' },
      ])
    })

    it('rejects over-precision, negative stock and cross-tenant branch transfers', async () => {
      await db.exec("INSERT INTO public.products (id, organization_id, name, unit, is_taxable, default_selling_price, default_purchase_price) VALUES ('" + GROCERY_PRODUCT + "', '" + APEX_ORG + "', 'Wheat Flour', 'kg', false, 45, 30)")

      await expect(queryAsUser(APEX_OWNER,
        "SELECT public.adjust_store_inventory_quantity('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + GROCERY_PRODUCT + "',0.0001,'Precision test')"
      )).rejects.toThrow(/precision exceeds/)

      await expect(queryAsUser(APEX_OWNER,
        "SELECT public.adjust_store_inventory_quantity('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + GROCERY_PRODUCT + "',-1,'Negative stock test')"
      )).rejects.toThrow(/make stock negative/)

      await expect(queryAsUser(STAR_OWNER,
        "SELECT public.transfer_store_stock_quantity('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + APEX_STORE_WST + "','62000000-0000-0000-0000-000000000002','Unauthorized',$1::jsonb)",
        [JSON.stringify([{ product_id: GROCERY_PRODUCT, quantity: 0.5 }])]
      ) ).rejects.toThrow(/Access to both different branches/)
    })
    it('posts a fractional grocery sale through the shared invoice and stock ledgers', async () => {
      const productId = '74000000-0000-0000-0000-000000000001'
      await queryAsUser(APEX_OWNER,
        "INSERT INTO public.products (id,organization_id,name,unit,is_taxable,default_selling_price,default_purchase_price) VALUES ('" + productId + "','" + APEX_ORG + "','Loose Sugar','kg',false,60,40)")
      await queryAsUser(APEX_OWNER,
        "INSERT INTO public.store_inventory (organization_id,store_id,product_id,quantity_on_hand,reorder_level,selling_price,purchase_price,is_available) VALUES ('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + productId + "',3.5,0,60,40,true)")
      const result = await queryAsUser(APEX_OWNER,
        "SELECT public.create_sale_quantity('" + APEX_ORG + "','" + APEX_STORE_DT + "',NULL,'Walk-in customer','','','','','cash','75000000-0000-0000-0000-000000000001','fractional-sale-hash',$1::jsonb,NULL) AS sale",
        [JSON.stringify([{ product_id: productId, quantity: 0.75 }])]
      )
      const sale = (result[0] as any).sale
      expect(Number(sale.total)).toBe(45)
      const stock = await queryAsUser(APEX_OWNER,
        "SELECT quantity_on_hand FROM public.store_inventory WHERE organization_id='" + APEX_ORG + "' AND store_id='" + APEX_STORE_DT + "' AND product_id='" + productId + "'")
      expect(stock[0].quantity_on_hand).toBe('2.750')
      const lines = await queryAsUser(APEX_OWNER,
        "SELECT quantity FROM public.sale_lines WHERE organization_id='" + APEX_ORG + "' AND store_id='" + APEX_STORE_DT + "' AND sale_id='" + sale.sale_id + "'")
      expect(lines[0].quantity).toBe('0.750')
    })

    it('posts idempotent fractional returns and allocates deferred payments without over-collection', async () => {
      const productId = '74000000-0000-0000-0000-000000000003'
      await queryAsUser(APEX_OWNER,
        "INSERT INTO public.products (id,organization_id,name,unit,is_taxable,default_selling_price,default_purchase_price) VALUES ('" + productId + "','" + APEX_ORG + "','Loose Dal','kg',false,60,40)")
      await queryAsUser(APEX_OWNER,
        "INSERT INTO public.store_inventory (organization_id,store_id,product_id,quantity_on_hand,reorder_level,selling_price,purchase_price,is_available) VALUES ('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + productId + "',3.5,0,60,40,true)")

      const created = await queryAsUser(APEX_OWNER,
        "SELECT public.create_sale_quantity('" + APEX_ORG + "','" + APEX_STORE_DT + "',NULL,'Walk-in customer','','','','','cash','75000000-0000-0000-0000-000000000003','deferred-fractional-sale',$1::jsonb,'[]'::jsonb) AS sale",
        [JSON.stringify([{ product_id: productId, quantity: 0.75 }])])
      const sale = (created[0] as any).sale
      expect(Number(sale.total)).toBe(45)

      const allocationSql = "SELECT public.allocate_sale_payment('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + sale.sale_id + "','75000000-0000-0000-0000-000000000004','payment-hash-20','cash',20,NULL) AS result"
      const allocated = await queryAsUser(APEX_OWNER, allocationSql)
      expect((allocated[0] as any).result).toMatchObject({ amount: 20, remaining_amount: 25, duplicate: false })
      const replay = await queryAsUser(APEX_OWNER, allocationSql)
      expect((replay[0] as any).result).toMatchObject({ amount: 20, remaining_amount: 25, duplicate: true })

      const paymentId = (allocated[0] as any).result.payment_id as string
      await queryAsUser(APEX_OWNER,
        "SELECT public.confirm_sale_payment('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + paymentId + "','Cash counted and reconciled')")

      const refundSql = "SELECT public.record_sale_refund('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + sale.sale_id + "','" + paymentId + "',10,'cash','CASH-REF-01','Customer requested refund','75000000-0000-0000-0000-000000000008','refund-hash-10') AS result"
      const refunded = await queryAsUser(APEX_OWNER, refundSql)
      expect((refunded[0] as any).result).toMatchObject({ amount: 10, payment_remaining: 10, duplicate: false })
      const refundReplay = await queryAsUser(APEX_OWNER, refundSql)
      expect((refundReplay[0] as any).result).toMatchObject({ amount: 10, payment_remaining: 10, duplicate: true })

      await queryAsUser(APEX_OWNER,
        "SELECT public.record_sale_refund('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + sale.sale_id + "','" + paymentId + "',10,'upi','UPI-REF-02','Remaining confirmed amount returned','75000000-0000-0000-0000-000000000009','refund-hash-remaining')")
      await expect(queryAsUser(APEX_OWNER,
        "SELECT public.record_sale_refund('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + sale.sale_id + "','" + paymentId + "',0.01,'cash','','Over-refund attempt','75000000-0000-0000-0000-000000000010','refund-hash-over')"
      )).rejects.toThrow(/exceeds the confirmed payment remaining amount/)

      const unpaidAllocation = await queryAsUser(APEX_OWNER,
        "SELECT public.allocate_sale_payment('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + sale.sale_id + "','75000000-0000-0000-0000-000000000011','payment-hash-unverified','cash',5,NULL) AS result")
      const unverifiedPaymentId = (unpaidAllocation[0] as any).result.payment_id as string
      await expect(queryAsUser(APEX_OWNER,
        "SELECT public.record_sale_refund('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + sale.sale_id + "','" + unverifiedPaymentId + "',1,'cash','','Unverified payment must not refund','75000000-0000-0000-0000-000000000012','refund-hash-unverified')"
      )).rejects.toThrow(/Only confirmed\/settled payments can be refunded/)

      const refundSummary = await queryAsUser(APEX_OWNER,
        "SELECT count(*)::integer AS count,sum(amount)::numeric(14,2) AS total FROM public.sale_refunds WHERE organization_id='" + APEX_ORG + "' AND sale_id='" + sale.sale_id + "'")
      expect(refundSummary[0]).toEqual({ count: 2, total: '20.00' })
      const refundedPayment = await queryAsUser(APEX_OWNER,
        "SELECT status FROM public.sale_payments WHERE id='" + paymentId + "'")
      expect(refundedPayment[0].status).toBe('refunded')

      const hiddenRefunds = await queryAsUser(STAR_OWNER,
        "SELECT id FROM public.sale_refunds WHERE organization_id='" + APEX_ORG + "'")
      expect(hiddenRefunds).toEqual([])
      await expect(queryAsUser(STAR_OWNER,
        "SELECT public.record_sale_refund('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + sale.sale_id + "','" + paymentId + "',1,'cash','','Cross-tenant attempt','75000000-0000-0000-0000-000000000013','refund-hash-cross-tenant')"
      )).rejects.toThrow(/Only active organization owners or admins/)
      await expect(queryAsUser(APEX_OWNER,
        "INSERT INTO public.sale_refunds(organization_id,store_id,sale_id,payment_id,amount,refund_method,reason,idempotency_key,request_hash,recorded_by) VALUES ('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + sale.sale_id + "','" + paymentId + "',1,'cash','Direct write attempt','75000000-0000-0000-0000-000000000014','direct-write-hash','" + APEX_OWNER + "')"
      )).rejects.toThrow(/permission denied/)
      const refundedSale = await queryAsUser(APEX_OWNER,
        "SELECT payment_status FROM public.sales WHERE id='" + sale.sale_id + "'")
      expect(refundedSale[0].payment_status).toBe('partially_refunded')
      await expect(queryAsUser(APEX_OWNER,
        "SELECT public.allocate_sale_payment('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + sale.sale_id + "','75000000-0000-0000-0000-000000000005','payment-hash-over','cash',26,NULL)"
      )).rejects.toThrow(/exceeds the remaining invoice balance/)

      const returnSql = "SELECT public.create_sale_return_quantity('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + sale.sale_id + "','Customer returned loose quantity','75000000-0000-0000-0000-000000000006','return-hash-25',$1::jsonb) AS result"
      const returned = await queryAsUser(APEX_OWNER, returnSql, [JSON.stringify([{ product_id: productId, quantity: 0.25 }])])
      expect((returned[0] as any).result).toMatchObject({ returned_units: 0.25, duplicate: false })
      const returnReplay = await queryAsUser(APEX_OWNER, returnSql, [JSON.stringify([{ product_id: productId, quantity: 0.25 }])])
      expect((returnReplay[0] as any).result).toMatchObject({ returned_units: 0.25, duplicate: true })
      await expect(queryAsUser(APEX_OWNER,
        "SELECT public.create_sale_return_quantity('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + sale.sale_id + "','Excess return','75000000-0000-0000-0000-000000000007','return-hash-excess',$1::jsonb)",
        [JSON.stringify([{ product_id: productId, quantity: 0.6 }])])
      ).rejects.toThrow(/exceeds remaining sold quantity/)

      const finalStock = await queryAsUser(APEX_OWNER,
        "SELECT quantity_on_hand FROM public.store_inventory WHERE organization_id='" + APEX_ORG + "' AND store_id='" + APEX_STORE_DT + "' AND product_id='" + productId + "'")
      expect(finalStock[0].quantity_on_hand).toBe('3.000')
      const returnMovements = await queryAsUser(APEX_OWNER,
        "SELECT count(*)::integer AS count FROM public.stock_movements WHERE organization_id='" + APEX_ORG + "' AND store_id='" + APEX_STORE_DT + "' AND source_type='sale_return' AND source_id='" + sale.sale_id + "'")
      expect(returnMovements[0].count).toBe(1)
    })

    it('rejects sale quantities beyond the configured product precision', async () => {
      const productId = '74000000-0000-0000-0000-000000000002'
      await queryAsUser(APEX_OWNER,
        "INSERT INTO public.products (id,organization_id,name,unit,is_taxable,default_selling_price,default_purchase_price) VALUES ('" + productId + "','" + APEX_ORG + "','Loose Rice','kg',false,70,50)")
      await queryAsUser(APEX_OWNER,
        "INSERT INTO public.store_inventory (organization_id,store_id,product_id,quantity_on_hand,reorder_level,selling_price,purchase_price,is_available) VALUES ('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + productId + "',2,0,70,50,true)")
      await expect(queryAsUser(APEX_OWNER,
        "SELECT public.create_sale_quantity('" + APEX_ORG + "','" + APEX_STORE_DT + "',NULL,'Walk-in customer','','','','','cash','75000000-0000-0000-0000-000000000002','precision-sale-hash',$1::jsonb,NULL)",
        [JSON.stringify([{ product_id: productId, quantity: 0.0009 }])]
      )).rejects.toThrow(/precision exceeds/)
    })

  })


  describe('Grocery batch and FEFO inventory', () => {
    it('tracks receipt batches and consumes the earliest-expiring eligible batch first', async () => {
      const productId = '77000000-0000-0000-0000-000000000001'
      await queryAsUser(APEX_OWNER,
        "INSERT INTO public.products (id,organization_id,name,unit,is_taxable,default_selling_price,default_purchase_price) VALUES ('" + productId + "','" + APEX_ORG + "','Batch Rice','kg',false,50,20)")

      const receive = (key: string, invoice: string, batch: string, expiry: string, qty: number) =>
        queryAsUser(APEX_OWNER,
          "SELECT public.post_stock_receipt_with_batches('" + APEX_ORG + "','" + APEX_STORE_DT + "','Rice Supplier',NULL,'" + invoice + "','2026-12-21','manual','" + key + "','" + invoice + "-hash',$1::jsonb,'[]'::jsonb,$2::jsonb) AS result",
          [JSON.stringify([{ product_id: productId, quantity: qty, unit_cost: 20 }]),
           JSON.stringify([{ product_id: productId, batch_code: batch, supplier_lot: 'LOT-' + batch, expires_on: expiry }])])

      await receive('77000000-0000-0000-0000-000000000011','BATCH-INV-1','RICE-OLD','2027-01-15',2)
      await receive('77000000-0000-0000-0000-000000000012','BATCH-INV-2','RICE-NEW','2027-02-15',2)

      const sold = await queryAsUser(APEX_OWNER,
        "SELECT public.create_sale_quantity('" + APEX_ORG + "','" + APEX_STORE_DT + "',NULL,'Walk-in','','','','','cash','77000000-0000-0000-0000-000000000013','batch-sale-hash',$1::jsonb,NULL) AS sale",
        [JSON.stringify([{ product_id: productId, quantity: 2.5 }])])
      expect(Number((sold[0] as any).sale.total)).toBe(125)

      const batches = await queryAsUser(APEX_OWNER,
        "SELECT batch_code,remaining_quantity FROM public.stock_batches WHERE organization_id='" + APEX_ORG + "' AND store_id='" + APEX_STORE_DT + "' AND product_id='" + productId + "' ORDER BY expires_on")
      expect(batches).toEqual([
        { batch_code: 'RICE-OLD', remaining_quantity: '0.000' },
        { batch_code: 'RICE-NEW', remaining_quantity: '1.500' },
      ])
      const batchAudit = await queryAsUser(APEX_OWNER,
        "SELECT b.batch_code,bm.quantity_delta FROM public.stock_batch_movements bm JOIN public.stock_batches b ON b.id=bm.stock_batch_id JOIN public.stock_movements sm ON sm.id=bm.stock_movement_id WHERE sm.organization_id='" + APEX_ORG + "' AND sm.store_id='" + APEX_STORE_DT + "' AND sm.source_type='sale' AND sm.source_id='" + (sold[0] as any).sale.sale_id + "' ORDER BY b.expires_on")
      expect(batchAudit).toEqual([
        { batch_code: 'RICE-OLD', quantity_delta: '-2.000' },
        { batch_code: 'RICE-NEW', quantity_delta: '-0.500' },
      ])
      const aggregate = await queryAsUser(APEX_OWNER,
        "SELECT si.quantity_on_hand AS inventory_quantity, sum(b.remaining_quantity) AS batch_quantity FROM public.store_inventory si JOIN public.stock_batches b USING (organization_id,store_id,product_id) WHERE si.organization_id='" + APEX_ORG + "' AND si.store_id='" + APEX_STORE_DT + "' AND si.product_id='" + productId + "' GROUP BY si.quantity_on_hand")
      expect(aggregate[0]).toEqual({ inventory_quantity: '1.500', batch_quantity: '1.500' })
    })

    it('preserves lot expiry and sellability when stock moves between branches', async () => {
      const productId = '77000000-0000-0000-0000-000000000004'
      await queryAsUser(APEX_OWNER,
        "INSERT INTO public.products (id,organization_id,name,unit,is_taxable,default_selling_price,default_purchase_price) VALUES ('" + productId + "','" + APEX_ORG + "','Transferred Ghee','kg',false,80,55)")
      await queryAsUser(APEX_OWNER,
        "SELECT public.post_stock_receipt_with_batches('" + APEX_ORG + "','" + APEX_STORE_DT + "','Dairy Supplier',NULL,'GHEE-INV','2026-12-21','manual','77000000-0000-0000-0000-000000000041','ghee-receipt-hash',$1::jsonb,'[]'::jsonb,$2::jsonb)",
        [JSON.stringify([{ product_id: productId, quantity: 1, unit_cost: 55 }]),
         JSON.stringify([{ product_id: productId, batch_code: 'GHEE-LOT-1', expires_on: '2027-03-31' }])])

      await queryAsUser(APEX_OWNER,
        "SELECT public.transfer_store_stock_quantity('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + APEX_STORE_WST + "','77000000-0000-0000-0000-000000000042','Branch replenishment',$1::jsonb)",
        [JSON.stringify([{ product_id: productId, quantity: 0.5 }])])

      const destinationBatch = await queryAsUser(APEX_OWNER,
        "SELECT batch_code,expires_on,is_sellable,remaining_quantity FROM public.stock_batches WHERE organization_id='" + APEX_ORG + "' AND store_id='" + APEX_STORE_WST + "' AND product_id='" + productId + "'")
      expect(destinationBatch[0]).toEqual({
        batch_code: 'GHEE-LOT-1', expires_on: '2027-03-31',
        is_sellable: true, remaining_quantity: '0.500',
      })
      const sale = await queryAsUser(APEX_OWNER,
        "SELECT public.create_sale_quantity('" + APEX_ORG + "','" + APEX_STORE_WST + "',NULL,'Walk-in','','','','','cash','77000000-0000-0000-0000-000000000043','transferred-batch-sale',$1::jsonb,NULL) AS result",
        [JSON.stringify([{ product_id: productId, quantity: 0.5 }])])
      expect((sale[0] as any).result.duplicate).toBe(false)
    })

    it('quarantines returned stock until an owner/admin inspects and releases it', async () => {
      const productId = '77000000-0000-0000-0000-000000000003'
      await queryAsUser(APEX_OWNER,
        "INSERT INTO public.products (id,organization_id,name,unit,is_taxable,default_selling_price,default_purchase_price) VALUES ('" + productId + "','" + APEX_ORG + "','Returned Oil','litre',false,100,60)")
      await queryAsUser(APEX_OWNER,
        "INSERT INTO public.store_inventory (organization_id,store_id,product_id,quantity_on_hand,reorder_level,selling_price,purchase_price,is_available) VALUES ('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + productId + "',2,0,100,60,true)")
      const saleResult = await queryAsUser(APEX_OWNER,
        "SELECT public.create_sale_quantity('" + APEX_ORG + "','" + APEX_STORE_DT + "',NULL,'Walk-in','','','','','cash','77000000-0000-0000-0000-000000000031','return-quarantine-sale',$1::jsonb,NULL) AS sale",
        [JSON.stringify([{ product_id: productId, quantity: 0.5 }])])
      const saleId = (saleResult[0] as any).sale.sale_id
      await queryAsUser(APEX_OWNER,
        "SELECT public.create_sale_return_quantity('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + saleId + "','Customer return','77000000-0000-0000-0000-000000000032','return-quarantine-hash',$1::jsonb)",
        [JSON.stringify([{ product_id: productId, quantity: 0.25 }])])

      const returnedBatch = await queryAsUser(APEX_OWNER,
        "SELECT id,is_sellable,source_type,remaining_quantity FROM public.stock_batches WHERE organization_id='" + APEX_ORG + "' AND store_id='" + APEX_STORE_DT + "' AND product_id='" + productId + "' AND source_type='return'")
      expect(returnedBatch[0]).toMatchObject({ is_sellable: false, source_type: 'return', remaining_quantity: '0.250' })

      await expect(queryAsUser(APEX_OWNER,
        "SELECT public.create_sale_quantity('" + APEX_ORG + "','" + APEX_STORE_DT + "',NULL,'Walk-in','','','','','cash','77000000-0000-0000-0000-000000000033','quarantine-block-sale',$1::jsonb,NULL)",
        [JSON.stringify([{ product_id: productId, quantity: 1.6 }])])
      ).rejects.toThrow(/expired stock cannot be sold or transferred/)

      await queryAsUser(APEX_OWNER,
        "SELECT public.release_stock_batch('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + returnedBatch[0].id + "','RETURN-INSPECTED',NULL,NULL)")
      const released = await queryAsUser(APEX_OWNER,
        "SELECT is_sellable FROM public.stock_batches WHERE id='" + returnedBatch[0].id + "'")
      expect(released[0].is_sellable).toBe(true)
    })

    it('blocks sales from expired batches but permits an auditable wastage write-off', async () => {
      const productId = '77000000-0000-0000-0000-000000000002'
      await queryAsUser(APEX_OWNER,
        "INSERT INTO public.products (id,organization_id,name,unit,is_taxable,default_selling_price,default_purchase_price) VALUES ('" + productId + "','" + APEX_ORG + "','Expired Flour','kg',false,40,15)")
      await queryAsUser(APEX_OWNER,
        "SELECT public.post_stock_receipt_with_batches('" + APEX_ORG + "','" + APEX_STORE_DT + "','Flour Supplier',NULL,'EXPIRED-INV','2026-12-21','manual','77000000-0000-0000-0000-000000000021','expired-receipt-hash',$1::jsonb,'[]'::jsonb,$2::jsonb)",
        [JSON.stringify([{ product_id: productId, quantity: 1, unit_cost: 15 }]),
         JSON.stringify([{ product_id: productId, batch_code: 'EXPIRED-LOT', expires_on: '2026-01-01' }])])

      await expect(queryAsUser(APEX_OWNER,
        "SELECT public.create_sale_quantity('" + APEX_ORG + "','" + APEX_STORE_DT + "',NULL,'Walk-in','','','','','cash','77000000-0000-0000-0000-000000000022','expired-sale-hash',$1::jsonb,NULL)",
        [JSON.stringify([{ product_id: productId, quantity: 0.25 }])])
      ).rejects.toThrow(/expired stock cannot be sold or transferred/)

      const batch = await queryAsUser(APEX_OWNER,
        "SELECT id,remaining_quantity FROM public.stock_batches WHERE organization_id='" + APEX_ORG + "' AND store_id='" + APEX_STORE_DT + "' AND product_id='" + productId + "'")
      const writeOffSql = "SELECT public.write_off_stock_batch('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + batch[0].id + "',1,'Expired stock wastage write-off','77000000-0000-0000-0000-000000000023') AS result"
      const firstWriteOff = await queryAsUser(APEX_OWNER, writeOffSql)
      expect((firstWriteOff[0] as any).result.duplicate).toBe(false)
      const retryWriteOff = await queryAsUser(APEX_OWNER, writeOffSql)
      expect((retryWriteOff[0] as any).result.duplicate).toBe(true)
      const afterWriteOff = await queryAsUser(APEX_OWNER,
        "SELECT remaining_quantity FROM public.stock_batches WHERE id='" + batch[0].id + "'")
      expect(afterWriteOff[0].remaining_quantity).toBe('0.000')
    })
  })

  describe('Grocery, Restaurant and Clinic vertical foundations', () => {
    it('activates the three industries and registers their approved workspace routes', async () => {
      const industries = await db.query(
        "SELECT industry_id,lifecycle FROM public.ubos_industries WHERE industry_id IN ('grocery','restaurant','clinic') ORDER BY industry_id"
      )
      expect(industries.rows).toEqual([
        { industry_id: 'clinic', lifecycle: 'available' },
        { industry_id: 'grocery', lifecycle: 'available' },
        { industry_id: 'restaurant', lifecycle: 'available' },
      ])
      const modules = await db.query(
        "SELECT module_id,navigation_key,lifecycle FROM public.ubos_modules WHERE module_id IN ('grocery.workspace','restaurant.workspace','clinic.workspace') ORDER BY module_id"
      )
      expect(modules.rows).toEqual([
        { module_id: 'clinic.workspace', navigation_key: 'clinic', lifecycle: 'available' },
        { module_id: 'grocery.workspace', navigation_key: 'grocery', lifecycle: 'available' },
        { module_id: 'restaurant.workspace', navigation_key: 'restaurant', lifecycle: 'available' },
      ])
    })

    it('creates a restaurant order atomically and advances its kitchen status', async () => {
      const menuId = '71000000-0000-0000-0000-000000000001'
      const tableId = '72000000-0000-0000-0000-000000000001'
      await queryAsUser(APEX_OWNER,
        "INSERT INTO public.restaurant_menu_items (id,organization_id,name,category,price) VALUES ('" + menuId + "','" + APEX_ORG + "','Masala Dosa','Breakfast',90)")
      await queryAsUser(APEX_OWNER,
        "INSERT INTO public.restaurant_tables (id,organization_id,store_id,table_number,seats) VALUES ('" + tableId + "','" + APEX_ORG + "','" + APEX_STORE_DT + "','T1',4)")
      const created = await queryAsUser(APEX_OWNER,
        "SELECT public.create_restaurant_order('" + APEX_ORG + "','" + APEX_STORE_DT + "','76000000-0000-0000-0000-000000000001','" + tableId + "','dine_in','Walk-in guest','No onion',$1::jsonb) AS result",
        [JSON.stringify([{ menu_item_id: menuId, quantity: 2 }])]
      )
      const order = (created[0] as any).result
      expect(Number(order.total)).toBe(180)
      const replay = await queryAsUser(APEX_OWNER,
        "SELECT public.create_restaurant_order('" + APEX_ORG + "','" + APEX_STORE_DT + "','76000000-0000-0000-0000-000000000001','" + tableId + "','dine_in','Walk-in guest','No onion',$1::jsonb) AS result",
        [JSON.stringify([{ menu_item_id: menuId, quantity: 2 }])]
      )
      expect((replay[0] as any).result.duplicate).toBe(true)
      expect((replay[0] as any).result.order_id).toBe(order.order_id)
      const orderCount = await queryAsUser(APEX_OWNER,
        "SELECT count(*)::integer AS count FROM public.restaurant_orders WHERE organization_id='" + APEX_ORG + "' AND store_id='" + APEX_STORE_DT + "'")
      expect(orderCount[0].count).toBe(1)
      const table = await queryAsUser(APEX_OWNER,
        "SELECT status FROM public.restaurant_tables WHERE id='" + tableId + "'")
      expect(table[0].status).toBe('occupied')
      await queryAsUser(APEX_OWNER,
        "SELECT public.update_restaurant_order_status('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + order.order_id + "','preparing')")
      await queryAsUser(APEX_OWNER,
        "SELECT public.update_restaurant_order_status('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + order.order_id + "','ready')")
      await queryAsUser(APEX_OWNER,
        "SELECT public.update_restaurant_order_status('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + order.order_id + "','served')")
      const released = await queryAsUser(APEX_OWNER,
        "SELECT status FROM public.restaurant_tables WHERE id='" + tableId + "'")
      expect(released[0].status).toBe('available')
    })

    it('scopes clinic patient and appointment records to the assigned branch', async () => {
      const patientId = '73000000-0000-0000-0000-000000000001'
      await queryAsUser(APEX_OWNER,
        "INSERT INTO public.clinic_patients (id,organization_id,store_id,full_name,phone,created_by) VALUES ('" + patientId + "','" + APEX_ORG + "','" + APEX_STORE_DT + "','Test Patient','9999999999','" + APEX_OWNER + "')")
      await queryAsUser(APEX_OWNER,
        "INSERT INTO public.clinic_appointments (organization_id,store_id,patient_id,appointment_at,reason,created_by) VALUES ('" + APEX_ORG + "','" + APEX_STORE_DT + "','" + patientId + "',now()+interval '1 day','General consultation','" + APEX_OWNER + "')")
      const visible = await queryAsUser(APEX_STAFF1,
        "SELECT full_name FROM public.clinic_patients WHERE id='" + patientId + "'")
      expect(visible).toEqual([{ full_name: 'Test Patient' }])
      const crossTenant = await queryAsUser(STAR_OWNER,
        "SELECT full_name FROM public.clinic_patients WHERE id='" + patientId + "'")
      expect(crossTenant).toEqual([])
    })

  describe('Supplier purchasing, price tiers and restaurant recipes', () => {
    it('creates, approves and partially receives purchase orders without duplicate stock or payable entries', async () => {
      const supplierId='77000000-0000-0000-0000-000000000101'
      const productId='77000000-0000-0000-0000-000000000102'
      await queryAsUser(APEX_OWNER,
        "INSERT INTO public.suppliers(id,organization_id,name,phone) VALUES ('"+supplierId+"','"+APEX_ORG+"','Fresh Foods','9999999999')")
      await queryAsUser(APEX_OWNER,
        "INSERT INTO public.products(id,organization_id,name,unit,is_taxable,default_selling_price,default_purchase_price) VALUES ('"+productId+"','"+APEX_ORG+"','PO Rice','kg',false,60,30)")
      const order=await queryAsUser(APEX_OWNER,
        "SELECT public.create_purchase_order('"+APEX_ORG+"','"+APEX_STORE_DT+"','"+supplierId+"','PO-TEST-001',NULL,'Weekly replenishment',$1::jsonb) AS id",
        [JSON.stringify([{product_id:productId,quantity:10,unit_cost:30}])])
      await queryAsUser(APEX_OWNER,
        "SELECT public.approve_purchase_order('"+APEX_ORG+"','"+APEX_STORE_DT+"','"+order[0].id+"')")
      const receiveSql="SELECT public.receive_purchase_order('"+APEX_ORG+"','"+APEX_STORE_DT+"','"+order[0].id+"','SUP-INV-001','2026-12-21','77000000-0000-0000-0000-000000000111',$1::jsonb,$2::jsonb) AS result"
      const received=await queryAsUser(APEX_OWNER,receiveSql,[
        JSON.stringify([{product_id:productId,quantity:4,unit_cost:30}]),
        JSON.stringify([{product_id:productId,batch_code:'PO-RICE-LOT',expires_on:'2027-06-30'}]),
      ])
      expect((received[0] as any).result.status).toBe('partially_received')
      const retry=await queryAsUser(APEX_OWNER,receiveSql,[
        JSON.stringify([{product_id:productId,quantity:4,unit_cost:30}]),
        JSON.stringify([{product_id:productId,batch_code:'PO-RICE-LOT',expires_on:'2027-06-30'}]),
      ])
      expect((retry[0] as any).result.duplicate).toBe(true)
      const line=await queryAsUser(APEX_OWNER,
        "SELECT quantity_ordered,quantity_received FROM public.purchase_order_lines WHERE purchase_order_id='"+order[0].id+"'")
      expect(line[0]).toEqual({quantity_ordered:'10.000',quantity_received:'4.000'})
      const payable=await queryAsUser(APEX_OWNER,
        "SELECT sum(amount) AS balance FROM public.supplier_ledger_entries WHERE organization_id='"+APEX_ORG+"' AND store_id='"+APEX_STORE_DT+"' AND supplier_id='"+supplierId+"'")
      expect(payable[0].balance).toBe('120.00')
      await queryAsUser(APEX_OWNER,
        "SELECT public.record_supplier_payment('"+APEX_ORG+"','"+APEX_STORE_DT+"','"+supplierId+"',50,'UPI-REF-1','77000000-0000-0000-0000-000000000112')")
      const afterPayment=await queryAsUser(APEX_OWNER,
        "SELECT sum(amount) AS balance FROM public.supplier_ledger_entries WHERE organization_id='"+APEX_ORG+"' AND store_id='"+APEX_STORE_DT+"' AND supplier_id='"+supplierId+"'")
      expect(afterPayment[0].balance).toBe('70.00')
      await queryAsUser(APEX_OWNER,
        "SELECT public.cancel_purchase_order('"+APEX_ORG+"','"+APEX_STORE_DT+"','"+order[0].id+"','Supplier delivery discontinued')")
      const cancelled=await queryAsUser(APEX_OWNER,
        "SELECT status FROM public.purchase_orders WHERE id='"+order[0].id+"'")
      expect(cancelled[0].status).toBe('cancelled')
    })

    it('applies the configured wholesale price tier at invoice posting', async () => {
      const productId='77000000-0000-0000-0000-000000000121'
      await queryAsUser(APEX_OWNER,
        "INSERT INTO public.products(id,organization_id,name,unit,is_taxable,default_selling_price,default_purchase_price) VALUES ('"+productId+"','"+APEX_ORG+"','Wholesale Sugar','kg',false,50,20)")
      await queryAsUser(APEX_OWNER,
        "SELECT public.post_stock_receipt_with_batches('"+APEX_ORG+"','"+APEX_STORE_DT+"','Sugar Supplier',NULL,'SUGAR-INV','2026-12-21','manual','77000000-0000-0000-0000-000000000122','sugar-receipt-hash',$1::jsonb,'[]'::jsonb,'[]'::jsonb)",
        [JSON.stringify([{product_id:productId,quantity:10,unit_cost:20}])])
      await queryAsUser(APEX_OWNER,
        "INSERT INTO public.product_price_tiers(organization_id,store_id,product_id,tier_code,minimum_quantity,unit_price) VALUES ('"+APEX_ORG+"','"+APEX_STORE_DT+"','"+productId+"','wholesale',5,30)")
      const sale=await queryAsUser(APEX_OWNER,
        "SELECT public.create_sale_quantity('"+APEX_ORG+"','"+APEX_STORE_DT+"',NULL,'Wholesale Buyer','','','','','cash','77000000-0000-0000-0000-000000000123','wholesale-sale-hash',$1::jsonb,NULL,'wholesale') AS result",
        [JSON.stringify([{product_id:productId,quantity:5}])])
      expect(Number((sale[0] as any).result.total)).toBe(150)
      const line=await queryAsUser(APEX_OWNER,
        "SELECT unit_price FROM public.sale_lines WHERE sale_id='"+(sale[0] as any).result.sale_id+"'")
      expect(line[0].unit_price).toBe('30.00')
    })

    it('uses restaurant recipes to consume ingredients and snapshot recipe COGS', async () => {
      const menuProductId='77000000-0000-0000-0000-000000000131'
      const ingredientId='77000000-0000-0000-0000-000000000132'
      const menuItemId='77000000-0000-0000-0000-000000000133'
      await queryAsUser(APEX_OWNER,
        "INSERT INTO public.products(id,organization_id,name,unit,is_taxable,default_selling_price,default_purchase_price) VALUES ('"+menuProductId+"','"+APEX_ORG+"','Veg Thali','piece',false,120,0),('"+ingredientId+"','"+APEX_ORG+"','Rice Ingredient','kg',false,0,10)")
      await queryAsUser(APEX_OWNER,
        "SELECT public.post_stock_receipt_with_batches('"+APEX_ORG+"','"+APEX_STORE_DT+"','Kitchen Supplier',NULL,'RICE-ING-INV','2026-12-21','manual','77000000-0000-0000-0000-000000000134','rice-ing-hash',$1::jsonb,'[]'::jsonb,'[]'::jsonb)",
        [JSON.stringify([{product_id:ingredientId,quantity:10,unit_cost:10}])])
      await queryAsUser(APEX_OWNER,
        "INSERT INTO public.restaurant_menu_items(id,organization_id,name,category,price,inventory_product_id) VALUES ('"+menuItemId+"','"+APEX_ORG+"','Veg Thali','Meals',120,'"+menuProductId+"')")
      await queryAsUser(APEX_OWNER,
        "SELECT public.save_restaurant_recipe('"+APEX_ORG+"','"+APEX_STORE_DT+"','"+menuItemId+"','Cook rice per portion',$1::jsonb)",
        [JSON.stringify([{product_id:ingredientId,quantity_per_serving:0.25}])])
      const sale=await queryAsUser(APEX_OWNER,
        "SELECT public.create_sale_quantity('"+APEX_ORG+"','"+APEX_STORE_DT+"',NULL,'Restaurant Guest','','','','','cash','77000000-0000-0000-0000-000000000135','recipe-sale-hash',$1::jsonb,NULL,'retail') AS result",
        [JSON.stringify([{product_id:menuProductId,quantity:2}])])
      expect(Number((sale[0] as any).result.total)).toBe(240)
      const inventory=await queryAsUser(APEX_OWNER,
        "SELECT quantity_on_hand FROM public.store_inventory WHERE organization_id='"+APEX_ORG+"' AND store_id='"+APEX_STORE_DT+"' AND product_id='"+ingredientId+"'")
      expect(inventory[0].quantity_on_hand).toBe('9.500')
      const saleLine=await queryAsUser(APEX_OWNER,
        "SELECT unit_cost_snapshot,cogs_total FROM public.sale_lines WHERE sale_id='"+(sale[0] as any).result.sale_id+"'")
      expect(saleLine[0]).toEqual({unit_cost_snapshot:'2.5000',cogs_total:'5.00'})
    })
  })
  })

})
