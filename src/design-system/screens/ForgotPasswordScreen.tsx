import { useState } from 'react'
import { useNavigate } from '../../app/router'
import { authService } from '../../features/auth/authService'
import { t } from '../../shared/i18n/translations'
import { type Locale } from '../../shared/tokens'
import { Button, NotificationBanner, TextField } from '../../shared/ui'
import { AuthShell } from './AuthShell'

export function ForgotPasswordScreen({ locale }: { locale: Locale }) {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | undefined>()
  const [notice, setNotice] = useState<string | undefined>()
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim().includes('@')) {
      setError('Enter the registered email address for your account.')
      return
    }
    setError(undefined)
    setNotice(undefined)
    setLoading(true)
    try {
      await authService.resetPassword(email.trim())
      setNotice(t(locale, 'auth.resetSentMessage'))
      setSent(true)
    } catch (err: any) {
      setError(err?.message ?? t(locale, 'state.error'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title={t(locale, 'auth.resetPassword')}
      subtitle="Enter your account email and we will send a one-time reset link."
    >
      {sent ? (
        <div className="space-y-5">
          <NotificationBanner tone="success" title={t(locale, 'auth.resetSent')} description={notice} />
          <Button variant="primary" size="lg" fullWidth onClick={() => navigate('/login')}>
            {t(locale, 'auth.backToLogin')}
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {error && <NotificationBanner tone="error" title={t(locale, 'auth.resetFailed')} description={error} />}
          <TextField
            label={t(locale, 'auth.email')}
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={error}
            placeholder="you@yourshop.in"
            disabled={loading}
          />
          <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
            {loading ? t(locale, 'auth.sendingReset') : t(locale, 'auth.sendReset')}
          </Button>
          <Button variant="ghost" fullWidth onClick={() => navigate('/login')}>
            {t(locale, 'auth.backToLogin')}
          </Button>
        </form>
      )}
    </AuthShell>
  )
}
