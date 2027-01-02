import { useNavigate } from '../../app/router'
import { BrandMark } from '../../shared/ui'

export interface AuthShellProps {
  title: string
  subtitle: string
  children: React.ReactNode
  footer?: React.ReactNode
}

export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  const navigate = useNavigate()
  return (
    <div className="min-h-dvh bg-[var(--udbhav-ds-canvas)] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-[440px]">
        <div className="flex justify-center mb-6">
          <button type="button" onClick={() => navigate('/')} className="cursor-pointer">
            <BrandMark showByline size="lg" />
          </button>
        </div>
        <div className="rounded-[var(--udbhav-ds-radius-xl)] border border-[var(--udbhav-ds-border)] bg-[var(--udbhav-ds-surface)] p-6 sm:p-8 shadow-[var(--udbhav-ds-shadow-sm)]">
          <h1 className="text-[22px] font-bold tracking-tight text-[var(--udbhav-ds-text)]">{title}</h1>
          <p className="text-[13.5px] text-[var(--udbhav-ds-text-muted)] mt-1 mb-6 leading-snug">{subtitle}</p>
          {children}
        </div>
        {footer && (
          <div className="mt-5 text-center text-[13.5px] text-[var(--udbhav-ds-text-muted)]">{footer}</div>
        )}
      </div>
    </div>
  )
}
