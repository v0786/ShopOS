// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, fireEvent, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest'
import { createTestDb, queryAsUser } from '../data/testDb'
import { App } from './App'

// PGlite RPC latency under parallel workers can exceed findBy*'s 1s default.
const UI_WAIT = { timeout: 10_000 }

const admin = '00000000-0000-0000-0000-000000000009'
const owner = '00000000-0000-0000-0000-000000000001'
let userId = owner
let db: Awaited<ReturnType<typeof createTestDb>>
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
  window.history.replaceState({}, '', '/platform')
  rpc.mockImplementation(async (name: string, args: Record<string, unknown> = {}) => {
    const keys = Object.keys(args)
    if (!['is_platform_admin', 'platform_overview', 'platform_action'].includes(name)
      || keys.some(key => !/^p_[a-z_]+$/.test(key))) throw new Error('Unexpected RPC')
    const params = keys.map((key, i) => key + ' => $' + (i + 1)).join(', ')
    const [row] = await queryAsUser(db, userId, 'select public.' + name + '(' + params + ') as data', Object.values(args))
    return row
  })
}, 60_000)
afterEach(() => { cleanup(); rpc.mockClear() })
afterAll(async () => { await db?.close() })

it('denies a tenant owner even with platform flags in client storage', async () => {
  userId = owner
  sessionStorage.setItem('shopos.entitlements', '{"platform":true}')
  render(<App />)
  expect(await screen.findByText(/do not have permission/, {}, UI_WAIT)).toBeVisible()
  expect(screen.queryByText('Platform administration')).toBeNull()
  expect(rpc).toHaveBeenCalledTimes(1)
})

it('allows an admin without membership to retry, filter and confirm a reasoned change', async () => {
  userId = admin
  rpc.mockRejectedValueOnce(new Error('network unavailable'))
  render(<App />)
  fireEvent.click(await screen.findByText('Retry', {}, UI_WAIT))
  expect(await screen.findByText('Star Cellular', {}, UI_WAIT)).toBeVisible()
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'apex' } })
  fireEvent.click(screen.getByRole('button', { name: 'Search' }))
  expect(await screen.findByText('Apex Mobiles', {}, UI_WAIT)).toBeVisible()
  expect(screen.queryByText('Star Cellular')).toBeNull()
  fireEvent.click(screen.getByText('Disable workspace'))
  const dialog = within(screen.getByRole('dialog'))
  expect(dialog.getByRole('button', { name: 'Confirm' })).toBeDisabled()
  fireEvent.change(dialog.getByRole('textbox'), { target: { value: 'Approved pause' } })
  fireEvent.click(dialog.getByRole('button', { name: 'Confirm' }))
  expect(await screen.findByText('Enable workspace', {}, UI_WAIT)).toBeVisible()
  expect(screen.getByText(/Change confirmed/)).toBeVisible()
  expect(rpc).toHaveBeenCalledWith('platform_action', {
    p_organization_id: '10000000-0000-0000-0000-000000000001',
    p_action: 'disable', p_reason: 'Approved pause', p_feature: null,
  })
}, 30_000)
