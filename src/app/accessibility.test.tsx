// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, fireEvent, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { WorkspaceProvider } from './providers/workspace-provider'
import { RouterProvider } from './router'
import { Shell } from './shell/Shell'
import { DashboardRoute } from './routes/dashboard'
import { LoginRoute } from './routes/login'
import { OnboardingRoute } from './routes/onboarding'

const rpc = vi.hoisted(() => vi.fn())
vi.mock('../lib/supabase', () => ({ supabase: { rpc } }))
vi.mock('../features/auth/authService', () => ({ authService: {} }))

afterEach(() => {
  cleanup()
  rpc.mockReset()
  localStorage.clear()
  sessionStorage.removeItem('shopos.entitlements')
})

async function renderDashboard() {
  rpc.mockImplementation(async (name: string) => {
    if (name === 'list_workspaces') {
      return {
        data: [
          {
            organization: { id: 'org-1', slug: 'apex-general-store', name: 'Apex General Store' },
            stores: [
              { id: 'store-1', name: 'Main Branch', code: 'MAIN' },
              { id: 'store-2', name: 'West Branch', code: 'WEST' },
            ],
            role: 'owner',
            industry: 'grocery',
            modules: ['catalogue', 'stock', 'sales', 'purchases', 'crm'],
            access: { status: 'trialing', has_access: true, trial_ends_at: '2027-03-23T18:30:00Z' },
          },
        ],
        error: null,
      }
    }
    if (name === 'workspace_dashboard') {
      return {
        data: {
          widgets: [
            { id: 'catalogue', label: 'Products', value: '24' },
            { id: 'sales', label: 'Sales', value: 'INR 12,450.00' },
          ],
          actions: ['catalogue', 'stock', 'sales', 'purchases', 'crm'],
          results: [],
        },
        error: null,
      }
    }
    return { data: null, error: null }
  })
  const session = { user: { id: '00000000-0000-0000-0000-000000000001', email: 'owner@example.test' }, token: '' }
  sessionStorage.setItem('shopos.entitlements', '{"reports":true}')
  render(
    <RouterProvider>
      <WorkspaceProvider userId={session.user.id} locale="en">
        <Shell theme="light" locale="en" setLocale={vi.fn()} session={session} toggleTheme={vi.fn()} onSignOut={vi.fn()}>
          <DashboardRoute locale="en" />
        </Shell>
      </WorkspaceProvider>
    </RouterProvider>,
  )
  await screen.findByRole('button', { name: 'Quick actions' })
  await screen.findByText('Products')
}

it('contains focus in the mobile drawer and restores it on Escape', async () => {
  await renderDashboard()
  const toggle = screen.getByRole('button', { name: 'Toggle navigation', expanded: false })
  fireEvent.click(toggle)
  const drawer = within(screen.getByRole('dialog', { name: 'Main navigation' }))
  expect(screen.getByRole('main').parentElement).toHaveAttribute('inert')
  expect(toggle).toHaveAttribute('aria-expanded', 'true')
  const close = drawer.getByRole('button', { name: 'Close' })
  expect(close).toHaveFocus()
  expect(drawer.getByRole('button', { name: 'Dashboard' })).toBeVisible()
  fireEvent.keyDown(close, { key: 'Tab', shiftKey: true })
  const signOut = drawer.getByRole('button', { name: 'Sign out' })
  expect(signOut).toHaveFocus()
  fireEvent.keyDown(signOut, { key: 'Tab' })
  expect(close).toHaveFocus()
  fireEvent.keyDown(close, { key: 'Escape' })
  expect(toggle).toHaveFocus()
  expect(toggle).toHaveAttribute('aria-expanded', 'false')
})

it('exposes the selected dashboard view and dismisses the account menu by keyboard', async () => {
  await renderDashboard()
  expect(screen.getByRole('combobox', { name: 'Branch' })).toBeVisible()
  expect(screen.getByRole('searchbox', { name: 'Global search' })).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Quick actions', pressed: false }))
  expect(screen.getByRole('button', { name: 'Overview', pressed: false })).toBeVisible()
  const header = within(screen.getByRole('banner'))
  const user = header.getByRole('button', { name: 'Online owner@example.test User menu', expanded: false })
  fireEvent.click(user)
  const signOut = header.getByRole('button', { name: 'Sign out' })
  signOut.focus()
  fireEvent.keyDown(signOut, { key: 'Escape' })
  expect(user).toHaveFocus()
  expect(user).toHaveAttribute('aria-expanded', 'false')
})

it('exposes required sign-in credentials and their autocomplete purposes', () => {
  render(<RouterProvider><LoginRoute locale="en" /></RouterProvider>)
  expect(screen.getByRole('textbox', { name: 'Email' })).toHaveAttribute('autocomplete', 'username')
  expect(screen.getByLabelText(/Password/)).toHaveAttribute('autocomplete', 'current-password')
  expect(screen.getByLabelText(/Password/)).toBeRequired()
})

it('announces selected industry and focuses each new form heading', () => {
  render(<RouterProvider><OnboardingRoute locale="en" /></RouterProvider>)
  const industry = screen.getByRole('button', { name: 'Clinic', pressed: false })
  fireEvent.click(industry)
  expect(industry).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
  expect(screen.getByRole('heading', { name: 'Enable modules' })).toHaveFocus()
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
  expect(screen.getByRole('heading', { name: 'Business details' })).toHaveFocus()
  expect(screen.getByRole('textbox', { name: /Business slug/ })).toHaveAccessibleDescription('e.g. apex-general-store')
})
