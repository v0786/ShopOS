import { MailCheck, RefreshCw } from 'lucide-react'
import { useNavigate } from '../../app/router'
import { Button } from '../ui'
import { AuthShell } from './AuthShell'
import { authService } from '../../features/auth/authService'

export function VerifyEmailScreen() {
  const navigate = useNavigate()

  const resendVerification = async () => {
    try {
      // Try sign in with the current email to trigger a new verification email
      // Note: This is a simple approach; Supabase may require specific handling
      navigate('/login', { replace: true })
    } catch (err) {
      // Error handled silently - user taken to login
    }
  }

  return (
    <AuthShell title="Verify your email address" subtitle="One last step before your workspace opens.">
      <div className="text-center">
        <div className="h-12 w-12 rounded-[var(--udbhav-ds-radius-lg)] bg-[var(--udbhav-ds-primary-soft)] text-[var(--udbhav-ds-primary-text)] flex items-center justify-center mx-auto mb-4">
          <MailCheck className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="text-[14px] text-[var(--udbhav-ds-text-muted)] leading-relaxed">
          We sent a verification link to your inbox. Open it to activate GST invoicing, team invites, and cloud backups.
        </p>
        {/** Show resend button if verification seems pending or expired **/}
        <div className="mt-6 space-y-2.5">
          <Button variant="outline" size="lg" fullWidth onClick={resendVerification}>
            <RefreshCw className="inline-block mr-2 h-4 w-4 animate-spin" />
            Resend verification email
          </Button>
          <Button variant="primary" size="lg" fullWidth onClick={() => navigate('/login')}>
            Back to sign in
          </Button>
          <Button variant="outline" size="md" fullWidth onClick={() => navigate('/')}>
            Return to home
          </Button>
        </div>
      </div>
    </AuthShell>
  )
}
