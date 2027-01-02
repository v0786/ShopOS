// Reset password route — complete password recovery after email link confirmation.
import { useState } from 'react'
import { useNavigate } from '../router'
import { Button } from '../../shared/ui'
import { TextField } from '../../shared/ui/Field'
import { NotificationBanner } from '../../shared/ui/Feedback'
import { t } from '../../shared/i18n/translations'
import { type Locale } from '../../shared/tokens'
import { authService } from '../../features/auth/authService'

export interface ResetPasswordRouteProps {
  locale: Locale
}

export function ResetPasswordRoute({ locale }: ResetPasswordRouteProps) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setLoading(true)
    try {
      await authService.updatePassword(password.trim())
      setNotice(t(locale, 'auth.resetDone'))
    } catch (err: any) {
      setError(err?.message ?? t(locale, 'state.error'))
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
          <NotificationBanner tone="error" title={t(locale, 'auth.resetFailed')} message={error} className="mb-4" />
        )}
        {notice && (
          <NotificationBanner tone="info" title={t(locale, 'auth.resetDone')} message={notice} className="mb-4" />
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <TextField
            label={t(locale, 'auth.newPassword')}
            type="password"
            autoComplete="new-password"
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
            disabled={loading || !password.trim()}
            className="py-3 rounded-md font-medium"
          >
            {loading ? t(locale, 'auth.savingPassword') : t(locale, 'auth.setPassword')}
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
