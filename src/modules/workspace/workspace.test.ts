import { afterAll, beforeAll, expect, it } from 'vitest'
import { createTestDb, queryAsUser } from '../../data/testDb'
import { INDUSTRIES, resolveModules, type Dashboard, type Workspace } from './index'

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => { db = await createTestDb() }, 60_000)
afterAll(async () => { await db?.close() })

const owner = '00000000-0000-0000-0000-000000000001'
const staff = '00000000-0000-0000-0000-000000000003'
const inactive = '00000000-0000-0000-0000-000000000005'
const stranger = '00000000-0000-0000-0000-000000000006'
const apex = '10000000-0000-0000-0000-000000000001'
const downtown = '12000000-0000-0000-0000-000000000001'
const west = '12000000-0000-0000-0000-000000000002'
const prefs = {
  businessName: 'New business', storeName: 'Central', industry: 'grocery',
  modules: ['purchases'], taxEnabled: true, gstin: '29ABCDE1234F1Z5',
  priceTaxMode: 'inclusive', invoicePrefix: 'AB', paymentMethods: ['upi', 'cash'],
}
const provision = (input: object) =>
  queryAsUser<{ org: string }>(db, owner, 'select public.provision_workspace($1) org', [input])
const list = async (user: string) => (await queryAsUser<{ data: Workspace[] }>(
  db, user, 'select public.list_workspaces() data'))[0].data
const dashboard = async (user: string | null, org: string, store: string | null, days = 7, query = '') =>
  (await queryAsUser<{ data: Dashboard }>(db, user,
    'select public.workspace_dashboard($1,$2,$3,$4) data', [org, store, days, query]))[0].data

it.each(INDUSTRIES)('persists $id defaults and verifies trial and GST at creation', async ({ id, modules }) => {
  const input = { ...prefs, industry: id, modules, businessSlug: 'new-' + id }
  const [{ org }] = await provision(input)
  const workspace = (await list(owner)).find(w => w.organization.id === org)!
  expect(workspace.industry).toBe(id)
  expect(workspace.modules).toEqual(resolveModules(modules, id).sort())
  expect(workspace.access).toMatchObject({ status: 'trialing', has_access: true })
  const data = await dashboard(owner, org, workspace.stores[0].id)
  expect(data.widgets.map(w => w.id).sort()).toEqual(workspace.modules)
  expect(data.actions).toEqual(workspace.modules)
  expect((await db.query(`select trial_ends_at=trial_started_at+interval '3 months' as trial,
    tax_enabled, price_tax_mode, gstin, invoice_prefix from public.organization_business_settings
    join public.organization_subscriptions using (organization_id) where organization_id=$1`, [org])).rows)
    .toEqual([{ trial: true, tax_enabled: true, price_tax_mode: 'inclusive', gstin: prefs.gstin, invoice_prefix: 'AB' }])
})

it('rolls back owner, trial and branch on failed GST and enforces dependencies and unique slug', async () => {
  const input = { ...prefs, businessSlug: 'atomic' }
  await expect(provision({ ...input, priceTaxMode: null })).rejects.toMatchObject({ code: '22023' })
  await expect(provision({ ...input, modules: ['platform'] })).rejects.toMatchObject({ code: '22023' })
  expect((await db.query<{ n: number }>("select count(*)::int as n from public.organizations where slug='atomic'")).rows[0].n).toBe(0)
  const [{ org }] = await provision(input)
  expect((await list(owner)).find(w => w.organization.id === org)?.modules).toEqual(['catalogue','purchases','stock'])
  await expect(provision(input)).rejects.toMatchObject({ code: '23505' })
})

it('provisions with taxEnabled false and empty gstin when priceTaxMode is omitted or inclusive', async () => {
  const [{ org: omittedOrg }] = await provision({
    businessName: 'No Tax Omitted', businessSlug: 'no-tax-omitted', storeName: 'Main',
    industry: 'mobile', modules: ['sales'], taxEnabled: false, gstin: '', paymentMethods: ['cash'],
  })
  const [{ org: inclusiveOrg }] = await provision({
    businessName: 'No Tax Inclusive', businessSlug: 'no-tax-inclusive', storeName: 'Main',
    industry: 'restaurant', modules: ['sales'], taxEnabled: false, gstin: '', priceTaxMode: 'inclusive',
    paymentMethods: ['cash', 'credit'],
  })
  await expect(provision({
    businessName: 'Bad Non-Tax GST', businessSlug: 'bad-nontax-gst', storeName: 'Main',
    industry: 'grocery', modules: ['catalogue'], taxEnabled: false, gstin: 'BADGSTIN',
  })).rejects.toMatchObject({ code: '22023' })
  expect((await db.query<{ n: number }>("select count(*)::int as n from public.organizations where slug='bad-nontax-gst'")).rows[0].n).toBe(0)

  const omittedSettings = await db.query(`select tax_enabled, price_tax_mode, gstin, state_code, credit_policy_enabled
    from public.organization_business_settings where organization_id=$1`, [omittedOrg])
  expect(omittedSettings.rows).toEqual([{
    tax_enabled: false, price_tax_mode: null, gstin: '', state_code: '', credit_policy_enabled: false,
  }])
  const inclusiveSettings = await db.query(`select tax_enabled, price_tax_mode, gstin, credit_policy_enabled
    from public.organization_business_settings where organization_id=$1`, [inclusiveOrg])
  expect(inclusiveSettings.rows).toEqual([{
    tax_enabled: false, price_tax_mode: 'inclusive', gstin: '', credit_policy_enabled: true,
  }])
  const restaurantStore = (await list(owner)).find(w => w.organization.id === inclusiveOrg)!.stores[0].id
  const restaurantDash = await dashboard(owner, inclusiveOrg, restaurantStore)
  expect(restaurantDash.widgets.find(w => w.id === 'catalogue')?.label).toBe('Active products')
  expect(restaurantDash.widgets.find(w => w.id === 'sales')?.label).toBe('Bills')
})

it('hides clinic customer identities from CRM search and excludes appointment notes', async () => {
  const [{ org }] = await provision({
    businessName: 'Care Clinic', businessSlug: 'care-clinic', storeName: 'OPD',
    industry: 'clinic', modules: ['appointments', 'crm', 'sales'], taxEnabled: false, gstin: '',
  })
  const clinicStore = (await list(owner)).find(w => w.organization.id === org)!.stores[0].id
  await db.query(`insert into public.customers(organization_id,store_id,name,created_at)
    values ($1,$2,'Patient Secret',now())`, [org, clinicStore])
  const { rows: [resource] } = await db.query<{ id: string }>(
    `insert into public.service_resources(organization_id,store_id,name,resource_type)
     values ($1,$2,'Dr. Rao','doctor') returning id`, [org, clinicStore])
  await db.query(`insert into public.appointments(organization_id,store_id,resource_id,starts_at,ends_at,status,notes,created_by)
    values ($1,$2,$3,now(),now()+interval '30 minutes','booked','Private diagnosis',$4),
           ($1,$2,$3,now()+interval '1 hour',now()+interval '90 minutes','cancelled','Cancelled note',$4)`,
    [org, clinicStore, resource.id, owner])
  const byName = await dashboard(owner, org, clinicStore, 7, 'Patient')
  expect(byName.results).toEqual([])
  expect(byName.widgets).toEqual([
    { id: 'appointments', label: 'Scheduled visits', value: '1' },
    { id: 'crm', label: 'New customers', value: '1' },
    { id: 'sales', label: 'Posted sales', value: '0' },
  ])
  const byNote = await dashboard(owner, org, clinicStore, 7, 'Private')
  expect(byNote.results).toEqual([])
  const byStatus = await dashboard(owner, org, clinicStore, 7, 'booked')
  expect(byStatus.results).toHaveLength(1)
  expect(byStatus.results[0].module).toBe('appointments')
  expect(byStatus.results[0].label).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2} · booked$/)
})

it('restricts technician role to catalogue/stock on active assigned branches and enforces live feature/clock controls', async () => {
  const [{ org: mobileOrg }] = await provision({
    businessName: 'Tech Mobile', businessSlug: 'tech-mobile', storeName: 'Branch A',
    industry: 'mobile', modules: ['purchases', 'sales', 'crm'], taxEnabled: false, gstin: '',
  })
  const [{ org: clinicOrg }] = await provision({
    businessName: 'Tech Clinic', businessSlug: 'tech-clinic', storeName: 'Main',
    industry: 'clinic', modules: ['appointments', 'sales'], taxEnabled: false, gstin: '',
  })
  const mobileStore = (await list(owner)).find(w => w.organization.id === mobileOrg)!.stores[0].id
  const clinicStore = (await list(owner)).find(w => w.organization.id === clinicOrg)!.stores[0].id

  await db.transaction(async tx => {
    try {
      await tx.query(`insert into public.organization_memberships(organization_id,user_id,role,status)
        values ($1,$2,'technician','active')`, [apex, stranger])
      await tx.query(`insert into public.store_assignments(organization_id,store_id,user_id)
        values ($1,$2,$3)`, [apex, downtown, stranger])

      const techList = await queryAsUser<{ data: Workspace[] }>(tx, stranger, 'select public.list_workspaces() data')
      const techApex = techList[0].data.find(w => w.organization.id === apex)!
      expect(techApex.role).toBe('technician')
      expect(techApex.stores.map(s => s.id)).toEqual([downtown])
      expect(techApex.modules).toEqual(['catalogue', 'stock'])
      const techDash = (await queryAsUser<{ data: Dashboard }>(tx, stranger,
        'select public.workspace_dashboard($1,$2,$3,$4) data', [apex, downtown, 7, '']))[0].data
      expect(techDash.actions).toEqual(['catalogue', 'stock'])
      await expect(queryAsUser(tx, stranger, 'select public.workspace_dashboard($1,$2,$3,$4)', [apex, west, 7, '']))
        .rejects.toMatchObject({ code: '42501' })

      await tx.query('update public.stores set is_active=false where id=$1', [downtown])
      const hiddenList = await queryAsUser<{ data: Workspace[] }>(tx, stranger, 'select public.list_workspaces() data')
      expect(hiddenList[0].data.find(w => w.organization.id === apex)).toBeUndefined()
      await expect(queryAsUser(tx, stranger, 'select public.workspace_dashboard($1,$2,$3,$4)', [apex, downtown, 7, '']))
        .rejects.toMatchObject({ code: '42501' })
      await tx.query('update public.stores set is_active=true where id=$1', [downtown])

      await tx.query(`insert into public.platform_workspace_controls(organization_id,disabled,disabled_features)
        values ($1,false,ARRAY['inventory','reports']),($2,false,ARRAY['inventory'])`, [mobileOrg, clinicOrg])
      const ownerList = (await queryAsUser<{ data: Workspace[] }>(tx, owner, 'select public.list_workspaces() data'))[0].data
      expect(ownerList.find(w => w.organization.id === mobileOrg)?.modules).toEqual(['crm'])
      expect(ownerList.find(w => w.organization.id === clinicOrg)?.modules).toEqual(['appointments', 'crm', 'sales'])
      const noReportsDash = (await queryAsUser<{ data: Dashboard }>(tx, owner,
        'select public.workspace_dashboard($1,$2,$3,$4) data', [mobileOrg, mobileStore, 7, '']))[0].data
      expect(noReportsDash.widgets).toEqual([])
      expect(noReportsDash.actions).toEqual(['crm'])
      const clinicDash = (await queryAsUser<{ data: Dashboard }>(tx, owner,
        'select public.workspace_dashboard($1,$2,$3,$4) data', [clinicOrg, clinicStore, 7, '']))[0].data
      expect(clinicDash.actions).toEqual(['appointments', 'crm', 'sales'])

      await tx.query(`update public.organization_subscriptions set trial_ends_at=now()-interval '1 minute'
        where organization_id=$1`, [clinicOrg])
      const expiredList = (await queryAsUser<{ data: Workspace[] }>(tx, owner, 'select public.list_workspaces() data'))[0].data
      expect(expiredList.find(w => w.organization.id === clinicOrg)).toMatchObject({
        modules: [],
        access: { status: 'expired', has_access: false },
      })
      await expect(queryAsUser(tx, owner, 'select public.workspace_dashboard($1,$2,$3,$4)', [clinicOrg, clinicStore, 7, '']))
        .rejects.toMatchObject({ code: '42501' })
    } finally {
      await tx.rollback()
    }
  })
})

it('rejects forged contexts and hides unavailable branches and purchasing from staff', async () => {
  expect((await list(staff)).find(w => w.organization.id === apex)?.stores.map(s => s.id)).toEqual([downtown])
  expect((await dashboard(staff, apex, downtown)).actions).not.toContain('purchases')
  for (const user of [null, inactive, stranger]) {
    await expect(dashboard(user, apex, downtown)).rejects.toMatchObject({ code: '42501' })
  }
  for (const store of [west, null]) {
    await expect(dashboard(staff, apex, store)).rejects.toMatchObject({ code: '42501' })
  }
  await expect(dashboard(owner, apex, downtown, 0)).rejects.toMatchObject({ code: '22023' })
  await expect(queryAsUser(db, owner, 'select * from public.workspace_configuration')).rejects.toMatchObject({ code: '42501' })
})

it('limits search and IST report counts by branch, date and live trial state', async () => {
  await db.query(`insert into public.customers(organization_id,store_id,name,created_at)
    values ($1,$2,'QA today',now()),($1,$2,'QA past',now()-interval '3 days'),($1,$3,'QA hidden',now())`, [apex,downtown,west])
  const today = await dashboard(staff, apex, downtown, 1, 'QA ')
  expect(today.results.filter(r => r.module === 'crm').map(r => r.label)).toEqual(['QA past','QA today'])
  const week = await dashboard(staff, apex, downtown, 7, '%')
  expect(week.results).toEqual([])
  const count = (data: Dashboard) => Number(data.widgets.find(w => w.id === 'crm')?.value)
  expect(count(week)).toBe(count(today)+1)
  await db.query("update public.organization_subscriptions set status='expired' where organization_id=$1",[apex])
  expect((await list(owner)).find(w => w.organization.id === apex)?.modules).toEqual([])
  await expect(dashboard(owner, apex, downtown)).rejects.toMatchObject({ code: '42501' })
})
