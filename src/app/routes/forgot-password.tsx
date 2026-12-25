// Forgot password route — password reset request.
import { useState } from 'react'
import { useNavigate, usePathname } from '../router'
import { Button } from '../../shared/ui'
import { TextField } from '../../shared/ui/Field'
import { NotificationBanner } from '../../shared/ui/Feedback'
import { t } from '../../shared/i18n/translations'
import { type Locale } from '../../shared/tokens'
import { authService } from '../../features/auth/authService'

export interface ForgotPasswordRouteProps {
  locale: Locale
}

export function ForgotPasswordRoute({ locale }: ForgotPasswordRouteProps) {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      await authService.resetPassword(email.trim())
      NotificationBanner.show(t(locale, 'auth.resetSent'), t(locale, 'auth.resetSentMessage'), 'info')
      setTimeout(() => navigate('/login', { replace: true }), 3000)
    } catch (err: any) {
      setError(err?.message ?? t(locale, 'state.error'))
      NotificationBanner.show(t(locale, 'auth.resetFailed'), err?.message ?? 'Unknown error', 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center py-12 bg-[var(--udbhav-background,#ffffff)]">
      <div className="w-full max-w-md rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-6 shadow-sm max-w-xl">
        <h1 className="text-2xl font-bold text-center mb-6" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
          {t(locale, 'auth.resetPassword')}
        </h1>

        {error && (
          <NotificationBanner tone="error" title={t(locale, 'state.error')} message={error} className="mb-4" />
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

          <Button
            type="submit"
            variant="primary"
            fullWidth
            loading={loading}
            disabled={loading}
            className="py-3 rounded-md font-medium"
          >
            {loading ? t(locale, 'auth.sendingReset') : t(locale, 'auth.sendReset')}
          </Button>

          <div className="text-center mt-4 text-sm">
            <a
              href="javascript:void(0)"
              onClick={() => navigate('/login', { replace: true })}
              className="text-[var(--udbhav-foregroundSecondary,#57534e)] hover:text-[var(--udbhav-primary,#15803d)] transition-colors"
            >
              {t(locale, 'auth.backToLogin')}
            </a>
          </div>
        </form>
      </div>
    </div>
  )
}