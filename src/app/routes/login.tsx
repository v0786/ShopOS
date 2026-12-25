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
    <div className="flex min-h-screen flex-col items-center justify-center py-12 bg-[var(--udbhav-background,#ffffff)]">
      <div className="w-full max-w-md rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-6 shadow-sm max-w-xl">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            {t(locale, 'auth.signIn')}
          </h1>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/onboarding', { replace: true })}
            className="hidden sm:block"
          >
            {t(locale, 'auth.skip')}
          </Button>
        </div>

        {error && (
          <NotificationBanner
            tone="error"
            title={t(locale, 'state.error')}
            message={error}
            className="mb-4"
          />
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <TextField
            label={t(locale, 'auth.email')}
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
            disabled={loading}
          />
          <TextField
            label={t(locale, 'auth.password')}
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.currentTarget.value)}
            disabled={loading}
          />

          <Button
            type="submit"
            variant="primary"
            fullWidth
            loading={loading}
            disabled={loading}
            className="py-3 rounded-md font-medium"
          >
            {loading ? t(locale, 'auth.signingIn') : t(locale, 'auth.signIn')}
          </Button>

          <div className="text-center mt-4 text-sm">
            <a
              href="javascript:void(0)"
              onClick={() => navigate('/forgot-password', { replace: true })}
              className="text-[var(--udbhav-foregroundSecondary,#57534e)] hover:text-[var(--udbhav-primary,#15803d)] transition-colors"
            >
              {t(locale, 'auth.forgotPassword')}
            </a>
          </div>
        </form>

        <div className="mt-6 text-center text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">
          {t(locale, 'auth.noAccount')} <a
            href="javascript:void(0)"
            onClick={() => navigate('/register', { replace: true })}
            className="text-[var(--udbhav-primary,#15803d)] font-medium hover:underline"
          >
            {t(locale, 'auth.signUp')}
          </a>
        </div>
      </div>
    </div>
  )
}