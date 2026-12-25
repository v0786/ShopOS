// Register route — new user sign up via Supabase Auth.
import { useState } from 'react'
import { useNavigate, usePathname } from '../router'
import { Button } from '../../shared/ui'
import { TextField } from '../../shared/ui/Field'
import { StatusBadge } from '../../shared/ui/Feedback'
import { t } from '../../shared/i18n/translations'
import { type Locale } from '../../shared/tokens'
import { authService } from '../../features/auth/authService'

export interface RegisterRouteProps {
  locale: Locale
}

export function RegisterRoute({ locale }: RegisterRouteProps) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const pathname = usePathname()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    if (password !== confirmPassword) {
      setError(t(locale, 'auth.passwordMismatch'))
      setLoading(false)
      return
    }

    try {
      await authService.signUp(name.trim(), email.trim(), password)
      navigate('/verify-email', { replace: true })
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
          {t(locale, 'auth.signUp')}
        </h1>

        {error && (
          <StatusBadge
            tone="error"
            label={error}
            className="mb-4 rounded-md p-3"
          />
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <TextField
            label={t(locale, 'auth.fullName')}
            required
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
            disabled={loading}
          />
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
          <TextField
            label={t(locale, 'auth.confirmPassword')}
            type="password"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.currentTarget.value)}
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
            {loading ? t(locale, 'auth.creatingAccount') : t(locale, 'auth.signUp')}
          </Button>

          <div className="text-center mt-4 text-sm">
            <a
              href="javascript:void(0)"
              onClick={() => navigate('/login', { replace: true })}
              className="text-[var(--udbhav-foregroundSecondary,#57534e)] hover:text-[var(--udbhav-primary,#15803d)] transition-colors"
            >
              {t(locale, 'auth.alreadyHaveAccount')}
            </a>
          </div>
        </form>
      </div>
    </div>
  )
}