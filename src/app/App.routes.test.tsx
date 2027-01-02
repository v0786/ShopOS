// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, cleanup, waitFor, fireEvent } from '@testing-library/react'

const authMocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  signOut: vi.fn(),
  signIn: vi.fn(),
  signUp: vi.fn(),
  resendEmailVerification: vi.fn(),
}))

const platformMocks = vi.hoisted(() => ({
  hasPlatformAccess: vi.fn(),
  PlatformDenied: class PlatformDenied extends Error {},
}))

const workspaceMocks = vi.hoisted(() => ({
  useWorkspace: vi.fn(),
}))

vi.mock('../features/auth/authService', () => ({
  authService: authMocks,
}))

vi.mock('../modules/platform/service', () => ({
  hasPlatformAccess: platformMocks.hasPlatformAccess,
  PlatformDenied: platformMocks.PlatformDenied,
}))

vi.mock('./providers/workspace-provider', () => ({
  WorkspaceProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useWorkspace: workspaceMocks.useWorkspace,
}))

vi.mock('./routes/dashboard', () => ({
  DashboardRoute: () => <div data-testid="dashboard-route">dashboard</div>,
}))

vi.mock('./routes/onboarding', () => ({
  OnboardingRoute: () => <div data-testid="onboarding-route">onboarding</div>,
}))

vi.mock('./routes/platform', () => ({
  PlatformRoute: () => <div data-testid="platform-route">platform</div>,
}))

vi.mock('./shell/Shell', () => ({
  Shell: ({ children }: { children: React.ReactNode }) => <div data-testid="shell">{children}</div>,
}))

import { App } from './App'

function setPath(path: string) {
  window.history.pushState({}, '', path)
}

function mockNoSession() {
  authMocks.getSession.mockResolvedValue(null)
  authMocks.onAuthStateChange.mockReturnValue({ unsubscribe: vi.fn() })
}

function mockSession(userId = 'user-1') {
  authMocks.getSession.mockResolvedValue({
    access_token: 'token-1',
    user: { id: userId, email: 'owner@example.com' },
  })
  authMocks.onAuthStateChange.mockReturnValue({ unsubscribe: vi.fn() })
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  mockNoSession()
  workspaceMocks.useWorkspace.mockReturnValue(null)
  platformMocks.hasPlatformAccess.mockResolvedValue(false)
})

afterEach(() => {
  cleanup()
})

describe('App route smoke/guard wiring (U01.01)', () => {
  it('renders SignInScreen at /login without missing EmailVerifiedScreen import crash', async () => {
    setPath('/login')
    render(<App />)
    await screen.findByRole('heading', { name: 'Sign in' })
    expect(screen.getByPlaceholderText('you@yourshop.in')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
  })

  it('renders CreateAccountScreen at /register', async () => {
    setPath('/register')
    render(<App />)
    await screen.findByRole('heading', { name: 'Create account' })
    expect(screen.getByPlaceholderText('e.g. Priya Kulkarni')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create account' })).toBeInTheDocument()
  })

  it('resends the verification email through the auth service without signing in', async () => {
    setPath('/verify-email')
    render(<App />)
    fireEvent.change(await screen.findByRole('textbox'), { target: { value: 'owner@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: /Resend verification email/i }))
    expect(await screen.findByText(/Verification email sent to owner@example.com/)).toBeVisible()
    expect(authMocks.resendEmailVerification).toHaveBeenCalledWith('owner@example.com')
    expect(authMocks.signIn).not.toHaveBeenCalled()
  })

  it('does not grant a session or workspace access from /login?email_verified=1 alone', async () => {
    setPath('/login?email_verified=1')
    render(<App />)
    await screen.findByRole('heading', { name: 'Sign in' })
    expect(authMocks.getSession).toHaveBeenCalled()
    expect(screen.queryByTestId('dashboard-route')).not.toBeInTheDocument()
    expect(screen.queryByTestId('shell')).not.toBeInTheDocument()
  })

  it('renders informational email-verified screen when unauthenticated with email_verified marker', async () => {
    setPath('/?email_verified=1')
    render(<App />)
    await screen.findByRole('heading', { name: 'Email verified' })
    expect(screen.getByText(/does not sign you in or grant access on its own/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue to sign in' })).toBeInTheDocument()
    expect(authMocks.signIn).not.toHaveBeenCalled()
  })

  it('keeps platform route denied for non-platform users', async () => {
    setPath('/platform')
    mockSession('user-2')
    platformMocks.hasPlatformAccess.mockResolvedValue(false)
    render(<App />)

    await waitFor(() => expect(screen.getByTestId('shell')).toBeInTheDocument())
    expect(screen.queryByTestId('platform-route')).not.toBeInTheDocument()
    expect(await screen.findByText('You do not have permission to view or perform this action.')).toBeInTheDocument()
  })

  it('gates healthcare demo route: unavailable for wrong access, DEV synthetic demo for active clinic access', async () => {
    // wrong industry / no access => denied
    setPath('/healthcare')
    mockSession('user-3')
    workspaceMocks.useWorkspace.mockReturnValue({
      workspace: {
        id: 'ws-1',
        name: 'Grocery One',
        slug: 'grocery-one',
        industry: 'grocery',
        modules: ['catalogue'],
        access: { has_access: false },
      },
      store: { id: 'st-1', name: 'Branch 1' },
      userId: 'user-3',
    })

    const { unmount } = render(<App />)
    await waitFor(() => expect(screen.getByTestId('shell')).toBeInTheDocument())
    expect(await screen.findByText('Healthcare demo unavailable')).toBeInTheDocument()
    expect(screen.queryByText(/DEV synthetic demo/i)).not.toBeInTheDocument()
    unmount()

    // active clinic access in DEV => synthetic demo route renders (no production clinical data)
    setPath('/healthcare')
    mockSession('user-3')
    workspaceMocks.useWorkspace.mockReturnValue({
      workspace: {
        id: 'ws-1',
        name: 'Clinic One',
        slug: 'clinic-one',
        organization: { id: 'org-1', name: 'Clinic One' },
        role: 'owner',
        industry: 'clinic',
        modules: ['catalogue'],
        access: { has_access: true },
      },
      store: { id: 'st-1', name: 'Branch 1' },
      userId: 'user-3',
    })

    render(<App />)
    await waitFor(() => expect(screen.getByTestId('shell')).toBeInTheDocument())
    // The authorized path loads the demo and its catalogue in a separate chunk.
    expect(await screen.findByText(/ShopOS Healthcare \(DEV synthetic demo\)/i, {}, { timeout: 12_000 })).toBeInTheDocument()
    expect(screen.getAllByText(/DEMONSTRATION — NOT VALID FOR CLINICAL USE/i).length).toBeGreaterThan(0)
  })
})
