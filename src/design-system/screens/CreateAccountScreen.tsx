import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useNavigate } from '../../app/router'
import { authService } from '../../features/auth/authService'
import { t } from '../../shared/i18n/translations'
import { type Locale } from '../../shared/tokens'
import { Button, NotificationBanner, TextField } from '../../shared/ui'
import { AuthShell } from './AuthShell'

export function CreateAccountScreen({ locale }: { locale: Locale }) {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [summaryError, setSummaryError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (name.trim().length < 2) next.name = 'Enter your full name.'
    if (!email.trim().includes('@')) next.email = 'Enter a valid email address.'
    if (password.length < 8) next.password = 'Use at least 8 characters.'
    if (confirmPw !== password) next.confirmPw = t(locale, 'auth.passwordMismatch')
    setErrors(next)
    if (Object.keys(next).length > 0) return
    setSummaryError(null)
    setLoading(true)
    try {
      await authService.signUp({ fullName: name.trim(), email: email.trim(), password })
      navigate('/verify-email', { replace: true })
    } catch (err: any) {
      setSummaryError(err?.message ?? t(locale, 'state.error'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title={t(locale, 'auth.signUp')}
      subtitle="Password managers and paste are fully supported. Next step sets up your first store."
      footer={
        <>
          {t(locale, 'auth.alreadyHaveAccount')}{' '}
          <button type="button" onClick={() => navigate('/login')} className="font-semibold text-[var(--udbhav-ds-primary-text)] underline underline-offset-4 cursor-pointer">
            {t(locale, 'auth.signIn')}
          </button>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {(Object.keys(errors).length > 0 || summaryError) && (
          <NotificationBanner
            tone="error"
            title="Fix validation errors"
            description={summaryError ?? 'Review the fields highlighted below before continuing.'}
          />
        )}

        <TextField
          label={t(locale, 'auth.fullName')}
          name="name"
          autoComplete="name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
          placeholder="e.g. Priya Kulkarni"
          disabled={loading}
        />
        <TextField
          label={t(locale, 'auth.email')}
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          placeholder="priya@example.in"
          disabled={loading}
        />
        <TextField
          label={t(locale, 'auth.password')}
          name="new-password"
          type={showPw ? 'text' : 'password'}
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          helperText="Minimum 8 characters. Paste is allowed."
          disabled={loading}
          rightAdornment={
            <button
              type="button"
              onClick={() => setShowPw((p) => !p)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-[var(--udbhav-ds-radius-sm)] text-[var(--udbhav-ds-text-muted)] cursor-pointer"
            >
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
        />
        <TextField
          label={t(locale, 'auth.confirmPassword')}
          name="confirm-password"
          type={showPw ? 'text' : 'password'}
          autoComplete="new-password"
          required
          value={confirmPw}
          onChange={(e) => setConfirmPw(e.target.value)}
          error={errors.confirmPw}
          disabled={loading}
        />

        <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
          {loading ? t(locale, 'auth.creatingAccount') : t(locale, 'auth.signUp')}
        </Button>
      </form>
    </AuthShell>
  )
}
