// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, fireEvent, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { RouterProvider } from './router'
import { Shell } from './shell/Shell'
import { DashboardRoute } from './routes/dashboard'
import { LoginRoute } from './routes/login'
import { OnboardingRoute } from './routes/onboarding'

vi.mock('../lib/supabase', () => ({ supabase: { rpc: vi.fn() } }))
vi.mock('../features/auth/authService', () => ({ authService: {} }))

afterEach(() => {
  cleanup()
  sessionStorage.removeItem('shopos.entitlements')
})

function renderDashboard() {
  const session = { user: { email: 'owner@example.test' }, token: '' }
  sessionStorage.setItem('shopos.entitlements', '{"reports":true}')
  render(
    <RouterProvider>
      <Shell theme="light" locale="en" session={session} toggleTheme={vi.fn()} onSignOut={vi.fn()}>
        <DashboardRoute session={session} locale="en" />
      </Shell>
    </RouterProvider>,
  )
}

it('contains focus in the mobile drawer and restores it on Escape', () => {
  renderDashboard()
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

it('exposes the selected dashboard view and dismisses the account menu by keyboard', () => {
  renderDashboard()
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
