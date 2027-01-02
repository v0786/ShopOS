// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, fireEvent, within, waitFor } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest'
import { createTestDb, queryAsUser } from '../data/testDb'
import { formatDateTimeIST } from '../shared/i18n/format'
import { App } from './App'

const newOwner = '00000000-0000-0000-0000-000000000010'
const validationOwner = '00000000-0000-0000-0000-000000000011'
const multiOwner = '00000000-0000-0000-0000-000000000012'
const expiredOwner = '00000000-0000-0000-0000-000000000013'
const apexOwner = '00000000-0000-0000-0000-000000000001'
const apex = '10000000-0000-0000-0000-000000000001'
const west = '12000000-0000-0000-0000-000000000002'
let userId: string
let db: Awaited<ReturnType<typeof createTestDb>>

// Replace only the session and network boundary. Use the real service and migration chain.
const rpc = vi.hoisted(() => vi.fn())
vi.mock('../lib/supabase', () => ({ supabase: { rpc } }))
vi.mock('../features/auth/authService', () => ({
  authService: {
    getSession: async () => ({ user: { id: userId } }),
    onAuthStateChange: () => ({ unsubscribe: () => {} }),
  },
}))

beforeAll(async () => {
  db = await createTestDb()
  await db.query(
    `insert into auth.users(id,email) values ($1,$2),($3,$4),($5,$6),($7,$8)`,
    [
      newOwner, 'qa@example.test',
      validationOwner, 'qa-validation@example.test',
      multiOwner, 'qa-multi@example.test',
      expiredOwner, 'qa-expired@example.test',
    ],
  )
  rpc.mockImplementation(async (name: string, args: Record<string, unknown> = {}) => {
    const keys = Object.keys(args)
    if (!['is_platform_admin', 'list_workspaces', 'provision_workspace', 'workspace_dashboard', 'get_published_subscription_plans', 'get_current_merchant_disclosure', 'record_merchant_consent', 'create_subscription_checkout_order'].includes(name)
      || keys.some(key => !/^p_[a-z_]+$/.test(key))) throw new Error('Unexpected RPC')
    const params = keys.map((key, i) => key + ' => $' + (i + 1)).join(', ')
    const [row] = await queryAsUser(db, userId, 'select public.' + name + '(' + params + ') as data', Object.values(args))
    return row
  })
})

afterEach(() => {
  cleanup()
  rpc.mockClear()
  localStorage.clear()
  sessionStorage.clear()
})
afterAll(async () => { await db?.close() })

function start(id: string, path = '/dashboard') {
  userId = id
  window.history.replaceState({}, '', path)
  render(<App />)
}

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }))
}

function fill(name: RegExp, value: string) {
  fireEvent.change(screen.getByRole('textbox', { name }), { target: { value } })
}

it('provisions one grocery business with module dependencies and shows its server trial and scoped search', async () => {
  start(newOwner)
  fireEvent.click(await screen.findByRole('button', { name: /Grocery/ }))
  click('Continue')
  expect(screen.getByRole('checkbox', { name: /purchas/i })).toBeChecked()
  expect(screen.getByRole('checkbox', { name: /stock/i })).toBeChecked()
  expect(screen.getByRole('checkbox', { name: /catalogue/i })).toBeChecked()
  click('Continue')
  fill(/Business name/, 'River Foods')
  fill(/Business slug/, 'river-foods')
  fill(/Branch name/, 'Riverside')
  click('Continue')
  click('Provision workspace')
  expect(screen.getByRole('alert')).toHaveTextContent(/accept the terms/i)
  expect(rpc).not.toHaveBeenCalledWith('provision_workspace', expect.anything())
  expect(rpc).not.toHaveBeenCalledWith('create_subscription_checkout_order', expect.anything())
  fireEvent.click(screen.getByRole('checkbox', { name: /I have read and accept/i }))
  click('Provision workspace')
  expect(await screen.findByRole('heading', { name: 'Dashboard' }, { timeout: 8000 })).toBeVisible()

  const { rows } = await db.query<{id: string, ends: string, duration: boolean}>(`
    select o.id, s.trial_ends_at::text as ends,
      s.trial_ends_at = s.trial_started_at + interval '3 months' as duration
    from public.organizations o join public.organization_subscriptions s on s.organization_id = o.id
    where o.created_by = $1 and s.status = 'trialing'`, [newOwner])
  expect(rows).toHaveLength(1)
  expect(rows[0].duration).toBe(true)
  const orders = await db.query(
    'SELECT plan_id, status FROM public.subscription_checkout_orders WHERE organization_id = $1',
    [rows[0].id],
  )
  expect(orders.rows).toEqual([{ plan_id: 'essential', status: 'pending' }])
  expect(screen.getByText(/Trial ends/)).toHaveTextContent(formatDateTimeIST(rows[0].ends))
  expect(await screen.findByText('Active products')).toBeVisible()
  expect(screen.getByText('River Foods · Grocery & Kirana')).toBeVisible()
  const menu = within(screen.getByRole('navigation'))
  expect(menu.getByRole('button', { name: /catalogue/i })).toBeVisible()
  expect(menu.getByRole('button', { name: /stock/i })).toBeVisible()
  expect(menu.queryByRole('button', { name: /appointments/i })).toBeNull()
  await db.query(`insert into public.products(organization_id,name,is_taxable,default_selling_price)
    values ($1,'Orchard rice',false,70), ($2,'Orchard private',false,80)`, [rows[0].id, apex])
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Orchard' } })
  click('Search')
  expect(await screen.findByText(/Orchard rice/)).toBeVisible()
  expect(screen.queryByText(/Orchard private/)).toBeNull()
  click('Quick actions')
  click('View Catalogue & inventory')
  expect(await screen.findByRole('heading', { name: 'Catalogue & inventory' })).toBeVisible()
  expect(window.location.pathname).toBe('/dashboard/catalogue')
  expect(screen.getByRole('searchbox', { name: 'Search Catalogue & inventory' })).toBeVisible()
  expect(screen.getAllByRole('heading', { name: 'Dashboard' })).toHaveLength(1)
}, 30_000)

it('ignores forged module rights and blocks a staff deep link before requesting report data', async () => {
  sessionStorage.setItem('shopos.entitlements', '{"purchases":true,"inventory":true}')
  start('00000000-0000-0000-0000-000000000003', '/dashboard/purchases')
  expect(await screen.findByText(/do not have permission/)).toBeVisible()
  expect(screen.queryByRole('button', { name: /Supplier purchasing/ })).toBeNull()
  const branch = screen.getByRole('combobox', { name: 'Branch' })
  expect(within(branch).getByRole('option', { name: 'Apex Downtown' })).toBeVisible()
  expect(within(branch).queryByRole('option', { name: 'Apex West' })).toBeNull()
  expect(rpc.mock.calls.some(([name]) => name === 'workspace_dashboard')).toBe(false)

  fireEvent.click(within(screen.getByRole('navigation')).getByRole('button', { name: 'Dashboard' }))
  expect(await screen.findByText('Active products')).toBeVisible()
  click('Quick actions')
  expect(await screen.findByRole('button', { name: 'View Catalogue & inventory' })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'View Supplier purchasing' })).toBeNull()
}, 30_000)

it('rejects stale tenant hints and requests reports only for the selected authorized branch and period', async () => {
  await db.query(`insert into public.customers(organization_id,store_id,name,created_at)
    values ($1,$2,'West Today',now()), ($1,$2,'West Month',now()-interval '15 days')`, [apex, west])
  localStorage.setItem('shopos.workspace.' + apexOwner, JSON.stringify({
    organizationId: '20000000-0000-0000-0000-000000000001',
    storeId: '22000000-0000-0000-0000-000000000001',
  }))
  start(apexOwner)
  const branch = await screen.findByRole('combobox', { name: 'Branch' })
  expect(screen.queryByText(/Star Cellular|Star Central/)).toBeNull()
  expect(within(branch).getByRole('option', { name: 'Apex West' })).toHaveValue(west)
  fireEvent.change(branch, { target: { value: west } })
  const period = await screen.findByRole('combobox', { name: 'Report period' })
  fireEvent.change(period, { target: { value: '1' } })
  await waitFor(() => expect(rpc).toHaveBeenCalledWith('workspace_dashboard', expect.objectContaining({
    p_organization_id: apex, p_store_id: west, p_days: 1,
  })))
  expect(await screen.findByText('Active products')).toBeVisible()
  const newCustomersTerm = screen.getByText('New customers')
  expect(newCustomersTerm.nextElementSibling).toHaveTextContent('1')

  fireEvent.change(period, { target: { value: '30' } })
  await waitFor(() => expect(rpc).toHaveBeenCalledWith('workspace_dashboard', expect.objectContaining({
    p_organization_id: apex, p_store_id: west, p_days: 30,
  })))
  await waitFor(() => expect(screen.getByText('New customers').nextElementSibling).toHaveTextContent('2'))
  expect(JSON.parse(localStorage.getItem('shopos.workspace.' + apexOwner)!)).toEqual({
    organizationId: apex, storeId: west,
  })
  for (const [name, args] of rpc.mock.calls) {
    if (name === 'workspace_dashboard') expect(args.p_organization_id).toBe(apex)
  }
}, 30_000)

it('validates onboarding dependencies, GST/phone/payment rules, and duplicate slug errors', async () => {
  start(validationOwner)
  expect(await screen.findByRole('heading', { name: 'Select your industry' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
  click(/Clinic/)
  click('Continue')

  const appointments = screen.getByRole('checkbox', { name: /Appointments/ })
  const crm = screen.getByRole('checkbox', { name: /Customer CRM/ })
  const sales = screen.getByRole('checkbox', { name: /POS & billing/ })
  const stock = screen.getByRole('checkbox', { name: /Stock & batches/ })
  expect(appointments).toBeChecked()
  expect(crm).toBeChecked()
  expect(crm).toBeDisabled()
  expect(stock).not.toBeChecked()
  fireEvent.click(appointments)
  expect(crm).toBeEnabled()
  fireEvent.click(crm)
  fireEvent.click(sales)
  expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
  fireEvent.click(appointments)
  expect(crm).toBeChecked()
  expect(crm).toBeDisabled()
  click('Continue')

  fill(/Business name/, 'Care Validation Clinic')
  fill(/Business slug/, 'apex-mobiles')
  fill(/Branch name/, 'OPD Main')
  fill(/Business phone/, '12345')
  fireEvent.click(screen.getByRole('checkbox', { name: /Enable GST/ }))
  fill(/GSTIN/, 'BADGST')
  click('Continue')
  expect(screen.getByText(/Check business and branch names/)).toBeVisible()
  expect(screen.getByText(/valid 10-digit Indian mobile number/i)).toBeVisible()
  expect(screen.getByText(/valid 15-character GSTIN/i)).toBeVisible()
  expect(screen.getByRole('heading', { name: 'Business details' })).toBeVisible()

  fill(/Business phone/, '+919876543210')
  fireEvent.click(screen.getByRole('checkbox', { name: /Enable GST/ }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Cash' }))
  click('Continue')
  expect(screen.getByRole('alert')).toHaveTextContent(/select a payment method/i)
  expect(screen.getByRole('heading', { name: 'Business details' })).toBeVisible()

  fireEvent.click(screen.getByRole('checkbox', { name: 'Cash' }))
  click('Continue')
  expect(screen.getByRole('heading', { name: 'Review & provision' })).toBeVisible()
  fireEvent.click(screen.getByRole('checkbox', { name: /I have read and accept/i }))
  click('Provision workspace')
  expect(await screen.findByRole('alert')).toHaveTextContent(/Unable to provision this workspace/)
  expect(screen.getByRole('heading', { name: 'Review & provision' })).toBeVisible()
}, 30_000)

it('switches across two workspaces, emits workspace change events, and preserves clinic privacy', async () => {
  const [{ org: clinicOrg }] = await queryAsUser<{ org: string }>(
    db, multiOwner, 'select public.provision_workspace($1) org', [{
      industry: 'clinic', modules: ['appointments', 'crm', 'sales'],
      businessName: 'Alpha Care Clinic', businessSlug: 'alpha-care-clinic',
      storeName: 'Clinic OPD', gstin: '', taxEnabled: false,
    }],
  )
  const [{ org: salonOrg }] = await queryAsUser<{ org: string }>(
    db, multiOwner, 'select public.provision_workspace($1) org', [{
      industry: 'salon', modules: ['appointments', 'crm', 'sales'],
      businessName: 'Beta Glow Salon', businessSlug: 'beta-glow-salon',
      storeName: 'Main Studio', gstin: '', taxEnabled: false,
    }],
  )
  const { rows: [clinicStoreRow] } = await db.query<{ id: string }>(
    'select id from public.stores where organization_id = $1', [clinicOrg])
  const { rows: [salonStoreRow] } = await db.query<{ id: string }>(
    'select id from public.stores where organization_id = $1', [salonOrg])
  await db.query(`insert into public.customers(organization_id,store_id,name,created_at)
    values ($1,$2,'Patient Secret',now()), ($3,$4,'Salon Guest',now())`,
  [clinicOrg, clinicStoreRow.id, salonOrg, salonStoreRow.id])
  const { rows: [doctor] } = await db.query<{ id: string }>(
    `insert into public.service_resources(organization_id,store_id,name,resource_type)
     values ($1,$2,'Dr. Rao','doctor') returning id`, [clinicOrg, clinicStoreRow.id])
  await db.query(`insert into public.appointments(organization_id,store_id,resource_id,starts_at,ends_at,status,notes,created_by)
    values ($1,$2,$3,now(),now()+interval '30 minutes','booked','Private diagnosis',$4)`,
  [clinicOrg, clinicStoreRow.id, doctor.id, multiOwner])

  const events: Array<{ organizationId: string; storeId: string }> = []
  const listener = (e: Event) => events.push((e as CustomEvent<{ organizationId: string; storeId: string }>).detail)
  window.addEventListener('shopos.workspace-changed', listener)
  try {
    start(multiOwner)
    expect(await screen.findByText('Alpha Care Clinic · Clinic')).toBeVisible()
    expect(await screen.findByText('Scheduled visits')).toBeVisible()
    expect(screen.getAllByRole('heading', { name: 'Dashboard' })).toHaveLength(1)

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Patient' } })
    click('Search')
    expect(await screen.findByText('No records found.')).toBeVisible()
    expect(screen.queryByText(/Patient Secret/)).toBeNull()

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Private' } })
    click('Search')
    expect(await screen.findByText('No records found.')).toBeVisible()
    expect(screen.queryByText(/Private diagnosis/)).toBeNull()

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'booked' } })
    click('Search')
    expect(await screen.findByText(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2} · booked$/)).toBeVisible()

    const workspaceSelect = screen.getByRole('combobox', { name: 'Workspace' })
    fireEvent.change(workspaceSelect, { target: { value: salonOrg } })
    expect(await screen.findByText('Beta Glow Salon · Salon & Spa')).toBeVisible()
    expect(await screen.findByText('Bookings')).toBeVisible()
    expect(screen.queryByText('Scheduled visits')).toBeNull()
    expect(screen.queryByText(/booked$/)).toBeNull()
    expect(screen.getAllByRole('heading', { name: 'Dashboard' })).toHaveLength(1)

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Salon' } })
    click('Search')
    expect(await screen.findByText('Salon Guest')).toBeVisible()
    expect(events.at(-1)).toEqual({ organizationId: salonOrg, storeId: salonStoreRow.id })
    expect(JSON.parse(localStorage.getItem('shopos.workspace.' + multiOwner)!)).toEqual({
      organizationId: salonOrg, storeId: salonStoreRow.id,
    })
  } finally {
    window.removeEventListener('shopos.workspace-changed', listener)
  }
}, 30_000)

it('blocks expired trial workspace in UI while preserving workspace switcher recovery', async () => {
  const [{ org: expiredOrg }] = await queryAsUser<{ org: string }>(
    db, expiredOwner, 'select public.provision_workspace($1) org', [{
      industry: 'grocery', modules: ['catalogue', 'stock'],
      businessName: 'AAA Expired Store', businessSlug: 'aaa-expired-store',
      storeName: 'Expired Main', gstin: '', taxEnabled: false,
    }],
  )
  const [{ org: activeOrg }] = await queryAsUser<{ org: string }>(
    db, expiredOwner, 'select public.provision_workspace($1) org', [{
      industry: 'mobile', modules: ['catalogue', 'stock'],
      businessName: 'ZZZ Active Store', businessSlug: 'zzz-active-store',
      storeName: 'Active Main', gstin: '', taxEnabled: false,
    }],
  )
  await db.query(
    `update public.organization_subscriptions set trial_ends_at = now() - interval '1 minute' where organization_id = $1`,
    [expiredOrg],
  )

  start(expiredOwner)
  expect(await screen.findByText('AAA Expired Store · Grocery & Kirana')).toBeVisible()
  expect(screen.getByText('expired')).toBeVisible()
  expect(screen.getByText(/Trial ends/)).toBeVisible()
  expect(screen.getByText(/do not have permission/i)).toBeVisible()
  expect(rpc.mock.calls.some(([name]) => name === 'workspace_dashboard')).toBe(false)

  const menuBefore = within(screen.getByRole('navigation'))
  expect(menuBefore.getByRole('button', { name: 'Dashboard' })).toBeVisible()
  expect(menuBefore.getByRole('button', { name: 'Add business' })).toBeVisible()
  expect(menuBefore.queryByRole('button', { name: /Catalogue/i })).toBeNull()

  fireEvent.change(screen.getByRole('combobox', { name: 'Workspace' }), { target: { value: activeOrg } })
  expect(await screen.findByText('ZZZ Active Store · Mobile & Electronics')).toBeVisible()
  expect(await screen.findByText('Active products')).toBeVisible()
  const menuAfter = within(screen.getByRole('navigation'))
  expect(menuAfter.getByRole('button', { name: /Catalogue & inventory/i })).toBeVisible()
}, 30_000)
