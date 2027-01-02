import { CheckCircle2 } from 'lucide-react'
import { useNavigate } from '../../app/router'
import { Button } from '../../shared/ui'
import { AuthShell } from './AuthShell'

/**
 * Informational post-verification screen.
 *
 * This is shown only after Supabase email-link redirect lands back on the app
 * with an `email_verified=1` marker. The marker is NOT treated as a session,
 * entitlement, or workspace-access grant; users must still sign in.
 */
export function EmailVerifiedScreen() {
  const navigate = useNavigate()

  return (
    <AuthShell
      title="Email verified"
      subtitle="Your email address has been confirmed."
      footer={
        <>
          Need an account?{' '}
          <button
            type="button"
            onClick={() => navigate('/register')}
            className="font-semibold text-[var(--udbhav-ds-primary-text)] underline underline-offset-4 cursor-pointer"
          >
            Create workspace
          </button>
        </>
      }
    >
      <div className="space-y-5 text-center">
        <div className="h-12 w-12 rounded-[var(--udbhav-ds-radius-lg)] bg-[var(--udbhav-ds-positive-soft,#ecfdf5)] text-[var(--udbhav-ds-positive,#16a34a)] flex items-center justify-center mx-auto">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <p className="text-[14px] text-[var(--udbhav-ds-text-muted)] leading-relaxed">
            Verification is complete. Sign in with your email and password to continue to your workspace.
          </p>
          <p className="text-[12px] text-[var(--udbhav-ds-text-muted)] leading-relaxed">
            For security, this page does not sign you in or grant access on its own.
          </p>
        </div>
        <div className="space-y-2.5 pt-1">
          <Button variant="primary" size="lg" fullWidth onClick={() => navigate('/login')}>
            Continue to sign in
          </Button>
          <Button variant="outline" size="md" fullWidth onClick={() => navigate('/')}>
            Return to home
          </Button>
        </div>
      </div>
    </AuthShell>
  )
}
