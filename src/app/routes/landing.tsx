// Landing route — public marketing page shown before sign in / sign up.
import { useNavigate } from '../router'
import { Button } from '../../shared/ui'
import { t, type TranslationKey } from '../../shared/i18n/translations'
import { type Locale } from '../../shared/tokens'

export interface LandingRouteProps {
  locale: Locale
}

type Feature = { key: TranslationKey; desc: TranslationKey }

const features: Feature[] = [
  { key: 'landing.featureBilling', desc: 'landing.featureBillingDesc' },
  { key: 'landing.featureStock', desc: 'landing.featureStockDesc' },
  { key: 'landing.featureAppointments', desc: 'landing.featureAppointmentsDesc' },
]

type Industry = { key: TranslationKey; label: string }

const industries: Industry[] = [
  { key: 'landing.pharmacy', label: 'Pharmacy & chemists' },
  { key: 'landing.clinic', label: 'Clinics & doctors' },
  { key: 'landing.salon', label: 'Salons & spas' },
  { key: 'landing.grocery', label: 'Grocery & general stores' },
  { key: 'landing.restaurant', label: 'Restaurants & cafes' },
  { key: 'landing.mobile', label: 'Mobile & device repairs' },
]

export function LandingRoute({ locale }: LandingRouteProps) {
  const navigate = useNavigate()

  return (
    <div className="flex min-h-screen flex-col bg-[var(--udbhav-background,#ffffff)] text-[var(--udbhav-foreground,#1c1917)]">
      <nav className="flex-0 px-4 sm:px-6 lg:px-8 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="text-xl font-bold" style={{ color: 'var(--udbhav-primary,#15803d)' }}>
            ShopOS
          </div>
          <div className="hidden sm:flex gap-6 text-sm">
            <a
              href="javascript:void(0)"
              onClick={() => navigate('/login', { replace: true })}
              className="text-[var(--udbhav-foregroundSecondary,#57534e)] hover:text-[var(--udbhav-primary,#15803d)] transition-colors"
            >
              {t(locale, 'landing.ctaSignIn')}
            </a>
            <Button
              onClick={() => navigate('/register', { replace: true })}
              variant="primary"
              size="sm"
              className="px-4 py-2"
            >
              {t(locale, 'landing.ctaStart')}
            </Button>
          </div>
        </div>
      </nav>

      <section className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-12">
        <div className="max-w-3xl text-center space-y-6">
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            {t(locale, 'landing.headline')}
          </h1>
          <p className="text-lg sm:text-xl text-[var(--udbhav-foregroundSecondary,#57534e)] leading-relaxed">
            {t(locale, 'landing.subhead')}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button
              onClick={() => navigate('/register', { replace: true })}
              variant="primary"
              fullWidth
              className="px-8 py-3 text-lg sm:px-10 sm:py-3"
            >
              {t(locale, 'landing.ctaStart')}
            </Button>
            <Button
              onClick={() => navigate('/login', { replace: true })}
              variant="ghost"
              fullWidth
              className="px-8 py-3 text-lg sm:px-10 sm:py-3"
            >
              {t(locale, 'landing.ctaSignIn')}
            </Button>
          </div>
        </div>
      </section>

      <section className="px-4 sm:px-6 lg:px-8 py-16 border-t border-[var(--udbhav-border,#e7e5e4)]">
        <div className="max-w-7xl mx-auto">
          <div className="grid sm:grid-cols-3 gap-6">
            {features.map((feature) => (
              <div
                key={feature.key}
                className="rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-6"
              >
                <h3 className="text-base font-semibold mb-2" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
                  {t(locale, feature.key)}
                </h3>
                <p className="text-sm text-[var(--udbhav-foregroundSecondary,#57534e)] leading-relaxed">
                  {t(locale, feature.desc)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-xl font-semibold mb-8 text-center" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            {t(locale, 'landing.industries')}
          </h2>
          <div className="grid sm:grid-cols-3 lg:grid-cols-6 gap-4 justify-items-center">
            {industries.map((ind) => (
              <button
                key={ind.key}
                type="button"
                className="flex flex-col items-center gap-2 px-4 py-3 rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] transition-colors hover:border-[var(--udbhav-primary,#15803d)] hover:text-[var(--udbhav-primary,#15803d)]"
                style={{ color: 'var(--udbhav-foreground,#1c1917)' }}
              >
                <span className="text-sm font-medium">{t(locale, ind.key)}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surfaceMuted,#f9fafb)] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <span className="text-[var(--udbhav-foregroundSecondary,#57534e)]">ShopOS — India-first multi-tenant business OS</span>
          <div className="flex gap-4">
            <a
              href="javascript:void(0)"
              onClick={() => navigate('/login', { replace: true })}
              className="text-[var(--udbhav-foregroundSecondary,#57534e)] hover:text-[var(--udbhav-primary,#15803d)] transition-colors"
            >
              {t(locale, 'landing.ctaSignIn')}
            </a>
            <a
              href="javascript:void(0)"
              onClick={() => navigate('/register', { replace: true })}
              className="text-[var(--udbhav-foregroundSecondary,#57534e)] hover:text-[var(--udbhav-primary,#15803d)] transition-colors"
            >
              {t(locale, 'auth.signUp')}
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}
