import { MailCheck } from 'lucide-react'
import { useNavigate } from '../../app/router'
import { Button } from '../ui'
import { AuthShell } from './AuthShell'

export function EmailVerifiedScreen() {
  const navigate = useNavigate()

  return (
    <AuthShell title="Email verified" subtitle="Your email address has been confirmed.">
      <div className="text-center">
        <div className="h-12 w-12 rounded-[var(--udbhav-ds-radius-lg)] bg-[var(--udbhav-ds-primary-soft)] text-[var(--udbhav-ds-primary-text)] flex items-center justify-center mx-auto mb-8">
          <MailCheck className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="text-[16px] text-[var(--udbhav-ds-text)] leading-relaxed mb-6">
          Thank you for verifying your email address! Your account is now active.
        </p>
        <p className="text-[14px] text-[var(--udbhav-ds-text-muted)] leading-relaxed mb-8">
          You can now sign in to access your workspace and set up your organization.
        </p>
        <div className="mt-8 space-y-3">
          <Button variant="primary" size="lg" fullWidth onClick={() => navigate('/login', { replace: true})}>
            Sign in
          </Button>
          <Button variant="outline" size="md" fullWidth onClick={() => navigate('/')}>
            Return to home
          </Button>
        </div>
      </div>
    </AuthShell>
  )
}