import { useState } from 'react'
import { MailCheck, RefreshCw } from 'lucide-react'
import { useNavigate } from '../../app/router'
import { authService } from '../../features/auth/authService'
import { Button, NotificationBanner, TextField } from '../../shared/ui'
import { AuthShell } from './AuthShell'

export function VerifyEmailScreen() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const resendVerification = async (event: React.FormEvent) => {
    event.preventDefault()
    const normalizedEmail = email.trim()
    if (!normalizedEmail.includes('@')) {
      setError('Enter the email address you used for sign-up so we can resend the verification link.')
      setNotice(null)
      return
    }

    setLoading(true)
    setError(null)
    setNotice(null)
    try {
      await authService.resendEmailVerification(normalizedEmail)
      setNotice(`Verification email sent to ${normalizedEmail}. Open the link in that inbox to continue.`)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not resend the verification email.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell title="Verify your email address" subtitle="One last step before your workspace opens.">
      <div className="space-y-5">
        <div className="text-center">
          <div className="h-12 w-12 rounded-[var(--udbhav-ds-radius-lg)] bg-[var(--udbhav-ds-primary-soft)] text-[var(--udbhav-ds-primary-text)] flex items-center justify-center mx-auto mb-4">
            <MailCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="text-[14px] text-[var(--udbhav-ds-text-muted)] leading-relaxed">
            We sent a verification link to your inbox. Open it to activate GST invoicing, team invites, and cloud backups.
          </p>
        </div>

        {notice && <NotificationBanner tone="success" title="Verification email sent" description={notice} />}
        {error && <NotificationBanner tone="error" title="Could not resend email" description={error} />}

        <form onSubmit={resendVerification} noValidate className="space-y-3">
          <TextField
            label="Email address"
            name="verification-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@yourshop.in"
            disabled={loading}
            helperText="Use the same email you registered with."
          />
          <Button variant="primary" size="lg" fullWidth type="submit" loading={loading} disabled={loading}>
            <RefreshCw className={`inline-block mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            {loading ? 'Sending verification email…' : 'Resend verification email'}
          </Button>
        </form>

        <div className="space-y-2.5">
          <Button variant="outline" size="md" fullWidth onClick={() => navigate('/login')} disabled={loading}>
            Back to sign in
          </Button>
          <Button variant="ghost" size="md" fullWidth onClick={() => navigate('/')} disabled={loading}>
            Return to home
          </Button>
        </div>
      </div>
    </AuthShell>
  )
}
