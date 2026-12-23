// Login route — email/password sign in via Supabase Auth.
import { useState } from 'react'
import { useNavigate, usePathname } from '../router'
import { Button } from '../../shared/ui'
import { TextField } from '../../shared/ui/Field'
import { NotificationBanner } from '../../shared/ui/Feedback'
import { t } from '../../shared/i18n/translations'
import { type Locale } from '../../shared/tokens'
import { authService } from '../../features/auth/authService'

export interface LoginRouteProps {
  locale: Locale
}

export function LoginRoute({ locale }: LoginRouteProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const pathname = usePathname()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await authService.signIn(email.trim(), password)
      navigate(pathname === '/platform' ? '/platform' : '/dashboard', { replace: true })
    } catch (err: any) {
      setError(err?.message ?? t(locale, 'state.error'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex items-center justify-center min-h-full bg-[var(--udbhav-backgroundSecondary,#fafafa)] p-4 sm:p-8">
      <div className="w-full max-w-md rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-6 shadow-md">
        <h1 className="mb-4 text-center text-base font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
          Sign in
        </h1>
        {error && (
          <NotificationBanner tone="error" title={t(locale, 'state.error')} message={error} />
        )}
        <form onSubmit={handleSubmit} className="space-y-3 mt-4">
          <TextField
            label="Email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
          />
          <TextField
            label="Password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.currentTarget.value)}
          />
          <Button type="submit" variant="primary" fullWidth loading={loading} disabled={loading}>
            Sign in
          </Button>
        </form>
      </div>
    </div>
  )
}
