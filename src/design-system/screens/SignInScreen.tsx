import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useNavigate, usePathname } from '../../app/router'
import { authService } from '../../features/auth/authService'
import { t } from '../../shared/i18n/translations'
import { type Locale } from '../../shared/tokens'
import { Button, NotificationBanner, TextField } from '../../shared/ui'
import { AuthShell } from './AuthShell'

export function SignInScreen({ locale }: { locale: Locale }) {
  const navigate = useNavigate()
  const pathname = usePathname()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const [summaryError, setSummaryError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({})

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const errs: { email?: string; password?: string } = {}
    if (!email.trim().includes('@')) errs.email = 'Enter a valid work email address.'
    if (!password) errs.password = 'Enter your password.'
    setFieldErrors(errs)
    if (Object.keys(errs).length > 0) {
      setSummaryError('Please correct the highlighted fields to continue.')
      return
    }
    setSummaryError(null)
    setLoading(true)
    try {
      await authService.signIn(email.trim(), password)
      navigate(pathname === '/platform' ? '/platform' : '/dashboard', { replace: true })
    } catch (err: any) {
      setSummaryError(err?.message ?? t(locale, 'state.error'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title={t(locale, 'auth.signIn')}
      subtitle="Sign in to your ShopOS workspace."
      footer={
        <>
          {t(locale, 'auth.noAccount')}{' '}
          <button type="button" onClick={() => navigate('/register')} className="font-semibold text-[var(--udbhav-ds-primary-text)] underline underline-offset-4 cursor-pointer">
            {t(locale, 'auth.signUp')}
          </button>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {summaryError && (
          <NotificationBanner tone="error" title={t(locale, 'state.error')} description={summaryError} />
        )}

        <TextField
          label={t(locale, 'auth.email')}
          name="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
          placeholder="you@yourshop.in"
          disabled={loading}
        />

        <TextField
          label={t(locale, 'auth.password')}
          name="password"
          type={showPw ? 'text' : 'password'}
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
          placeholder="Enter password"
          disabled={loading}
          rightAdornment={
            <button
              type="button"
              onClick={() => setShowPw((p) => !p)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-[var(--udbhav-ds-radius-sm)] text-[var(--udbhav-ds-text-muted)] hover:text-[var(--udbhav-ds-text)] cursor-pointer"
            >
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
        />

        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => navigate('/forgot-password')}
            className="text-[13px] font-medium text-[var(--udbhav-ds-primary-text)] hover:underline cursor-pointer"
          >
            {t(locale, 'auth.forgotPassword')}
          </button>
        </div>

        <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
          {loading ? t(locale, 'auth.signingIn') : t(locale, 'auth.signIn')}
        </Button>
      </form>
    </AuthShell>
  )
}
