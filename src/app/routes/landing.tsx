import { useRouter } from '../router'
import { Button } from '../../shared/ui/Button'
import { t } from '../../shared/i18n/translations'
import type { Locale } from '../../shared/i18n/translations'

interface LandingRouteProps {
  locale: Locale
}

const features = [
  { titleKey: 'landing.featureBilling' as const, descKey: 'landing.featureBillingDesc' as const, icon: '₹' },
  { titleKey: 'landing.featureStock' as const, descKey: 'landing.featureStockDesc' as const, icon: '▣' },
  { titleKey: 'landing.featureAppointments' as const, descKey: 'landing.featureAppointmentsDesc' as const, icon: '◷' },
]

const industries = [
  'landing.pharmacy',
  'landing.clinic',
  'landing.salon',
  'landing.grocery',
  'landing.restaurant',
  'landing.mobile',
] as const
const trust = ['GST compliant', 'UPI & cash', 'Hindi / Marathi / English', 'Offline-friendly drafts', 'Your data stays yours']

export function LandingRoute({ locale }: LandingRouteProps) {
  const { navigate } = useRouter()

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--udbhav-canvas)', color: 'var(--udbhav-text)', fontFamily: 'var(--udbhav-font-body, Inter, system-ui, sans-serif)' }}>
      <header style={{ position: 'sticky', top: 0, zIndex: 20, backdropFilter: 'blur(10px)', background: 'color-mix(in srgb, var(--udbhav-canvas) 90%, transparent)', borderBottom: '1px solid var(--udbhav-border)' }}>
        <div style={{ maxWidth: 1120, margin: '0 auto', padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div aria-hidden="true" style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg, #059669 0%, #10b981 100%)', display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 800, fontSize: 16, boxShadow: '0 6px 16px rgba(5,150,105,0.25)' }}>उ</div>
            <span style={{ fontWeight: 800, fontSize: 20, letterSpacing: '-0.02em' }}>ShopOS</span>
            <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 999, background: 'var(--udbhav-surface, #f4f6f4)', border: '1px solid var(--udbhav-border)', color: 'var(--udbhav-text-muted)', letterSpacing: '0.04em', textTransform: 'uppercase' }}>by Udbhav</span>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <button onClick={() => navigate('/login')} style={{ background: 'transparent', border: 'none', color: 'var(--udbhav-text)', fontSize: 14, fontWeight: 600, padding: '10px 8px', cursor: 'pointer', fontFamily: 'inherit' }}>{t(locale, 'landing.signIn')}</button>
            <Button variant="primary" size="sm" onClick={() => navigate('/register')}>{t(locale, 'landing.startFree')}</Button>
          </div>
        </div>
      </header>

      <section style={{ padding: '56px 20px 24px', position: 'relative', overflow: 'hidden' }}>
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 70% 60% at 70% 20%, rgba(16,185,129,0.14), transparent 60%), radial-gradient(ellipse 50% 50% at 20% 80%, rgba(234,88,12,0.08), transparent 60%)', pointerEvents: 'none' }} />
        <div style={{ maxWidth: 1120, margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 40, alignItems: 'center', position: 'relative' }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 12px', borderRadius: 999, background: 'rgba(5,150,105,0.08)', border: '1px solid rgba(5,150,105,0.18)', color: '#047857', fontSize: 13, fontWeight: 700, marginBottom: 20 }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#10b981' }} />
              {t(locale, 'landing.badge')}
            </div>
            <h1 style={{ fontSize: 'clamp(32px, 5vw, 56px)', lineHeight: 1.08, letterSpacing: '-0.035em', margin: '0 0 18px', fontWeight: 800, maxWidth: 680 }}>{t(locale, 'landing.headline')}</h1>
            <p style={{ fontSize: 18, lineHeight: 1.7, color: 'var(--udbhav-text-muted)', margin: '0 0 28px', maxWidth: 560 }}>{t(locale, 'landing.subhead')}</p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
              <Button variant="primary" size="lg" onClick={() => navigate('/register')}>{t(locale, 'landing.startFree')}</Button>
              <Button variant="secondary" size="lg" onClick={() => navigate('/login')}>{t(locale, 'landing.signIn')}</Button>
            </div>
            <p style={{ marginTop: 16, fontSize: 13, color: 'var(--udbhav-text-muted)' }}>{t(locale, 'landing.trustNote')}</p>
          </div>

          <div aria-hidden="true" style={{ background: 'var(--udbhav-surface-raised, #fff)', border: '1px solid var(--udbhav-border)', borderRadius: 20, padding: 20, boxShadow: '0 20px 60px rgba(0,0,0,0.08), 0 2px 8px rgba(0,0,0,0.04)' }}>
            <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>{['#f87171', '#fbbf24', '#34d399'].map((c) => <span key={c} style={{ width: 10, height: 10, borderRadius: '50%', background: c }} />)}</div>
            <div style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--udbhav-text-muted)', fontWeight: 600 }}>Today&apos;s sales</div>
                  <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--udbhav-text)', letterSpacing: '-0.02em' }}>₹24,850</div>
                </div>
                <div style={{ padding: '6px 10px', borderRadius: 999, background: 'rgba(5,150,105,0.1)', color: '#047857', fontSize: 12, fontWeight: 700 }}>+12%</div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {[{ label: 'Bills', value: '38' }, { label: 'Low stock', value: '4' }, { label: 'Appointments', value: '12' }, { label: 'Pending', value: '₹3,200' }].map((s) => (
                  <div key={s.label} style={{ padding: 14, borderRadius: 12, background: 'var(--udbhav-surface, #f7f8f7)', border: '1px solid var(--udbhav-border)' }}>
                    <div style={{ fontSize: 11, color: 'var(--udbhav-text-muted)', fontWeight: 600, marginBottom: 4 }}>{s.label}</div>
                    <div style={{ fontSize: 20, fontWeight: 800 }}>{s.value}</div>
                  </div>
                ))}
              </div>
              <div style={{ padding: 14, borderRadius: 12, background: '#ecfdf5', border: '1px solid #bbf7d0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#065f46' }}>GST-ready invoice</div>
                  <div style={{ fontSize: 11, color: '#047857' }}>UPI / Cash / Card • WhatsApp share</div>
                </div>
                <div style={{ fontSize: 18, color: '#059669' }}>✓</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section style={{ padding: '10px 20px 0' }}>
        <div style={{ maxWidth: 1120, margin: '0 auto', display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
          {trust.map((item) => (
            <span key={item} style={{ fontSize: 12, fontWeight: 600, color: 'var(--udbhav-text-muted)', padding: '8px 12px', borderRadius: 999, background: 'var(--udbhav-surface, #f7f8f7)', border: '1px solid var(--udbhav-border)' }}>{item}</span>
          ))}
        </div>
      </section>

      <section style={{ padding: '56px 20px' }}>
        <div style={{ maxWidth: 1120, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 36 }}>
            <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#059669', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{t(locale, 'landing.featuresLabel')}</p>
            <h2 style={{ margin: '10px 0 0', fontSize: 'clamp(24px, 3.5vw, 36px)', letterSpacing: '-0.02em', fontWeight: 800 }}>{t(locale, 'landing.featuresTitle')}</h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 20 }}>
            {features.map((f) => (
              <div key={f.titleKey} style={{ background: 'var(--udbhav-surface-raised, #fff)', border: '1px solid var(--udbhav-border)', borderRadius: 16, padding: 24, boxShadow: '0 1px 2px rgba(0,0,0,0.04)' }}>
                <div style={{ width: 44, height: 44, borderRadius: 12, background: 'rgba(5,150,105,0.1)', color: '#059669', display: 'grid', placeItems: 'center', marginBottom: 16, fontSize: 20, fontWeight: 800 }}>{f.icon}</div>
                <h3 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 750, letterSpacing: '-0.01em' }}>{t(locale, f.titleKey)}</h3>
                <p style={{ margin: 0, color: 'var(--udbhav-text-muted)', lineHeight: 1.7, fontSize: 15 }}>{t(locale, f.descKey)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section style={{ padding: '0 20px 56px' }}>
        <div style={{ maxWidth: 1120, margin: '0 auto', padding: '28px 24px', borderRadius: 20, background: 'var(--udbhav-surface, #f7f8f7)', border: '1px solid var(--udbhav-border)' }}>
          <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: 'var(--udbhav-text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{t(locale, 'landing.forIndustries')}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 16 }}>
            {industries.map((key) => (
              <span key={key} style={{ padding: '10px 16px', borderRadius: 999, background: 'var(--udbhav-surface-raised, #fff)', border: '1px solid var(--udbhav-border)', fontSize: 14, fontWeight: 600, color: 'var(--udbhav-text)' }}>{t(locale, key)}</span>
            ))}
          </div>
        </div>
      </section>

      <section style={{ padding: '0 20px 64px' }}>
        <div style={{ maxWidth: 1120, margin: '0 auto', padding: '40px 28px', borderRadius: 24, background: 'linear-gradient(135deg, #064e3b 0%, #059669 55%, #10b981 100%)', color: '#fff', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 24, boxShadow: '0 20px 50px rgba(5,150,105,0.25)' }}>
          <div style={{ maxWidth: 620 }}>
            <h2 style={{ margin: 0, fontSize: 'clamp(24px, 3.5vw, 36px)', fontWeight: 800, letterSpacing: '-0.02em' }}>{t(locale, 'landing.ctaTitle')}</h2>
            <p style={{ margin: '10px 0 0', fontSize: 16, lineHeight: 1.7, color: 'rgba(255,255,255,0.88)' }}>{t(locale, 'landing.ctaSub')}</p>
          </div>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button onClick={() => navigate('/register')} style={{ padding: '14px 22px', borderRadius: 12, border: 'none', background: '#fff', color: '#065f46', fontSize: 15, fontWeight: 750, cursor: 'pointer', fontFamily: 'inherit', minHeight: 48 }}>{t(locale, 'landing.startFree')}</button>
            <button onClick={() => navigate('/login')} style={{ padding: '14px 22px', borderRadius: 12, border: '1px solid rgba(255,255,255,0.35)', background: 'transparent', color: '#fff', fontSize: 15, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', minHeight: 48 }}>{t(locale, 'landing.signIn')}</button>
          </div>
        </div>
      </section>

      <footer style={{ borderTop: '1px solid var(--udbhav-border)', padding: '24px 20px 40px' }}>
        <div style={{ maxWidth: 1120, margin: '0 auto', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16, alignItems: 'center', color: 'var(--udbhav-text-muted)', fontSize: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ fontWeight: 800, color: 'var(--udbhav-text)' }}>ShopOS</span><span>·</span><span>{t(locale, 'landing.footerTagline')}</span></div>
          <div style={{ display: 'flex', gap: 16 }}>
            <button onClick={() => navigate('/login')} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', font: 'inherit', padding: 4 }}>{t(locale, 'landing.signIn')}</button>
            <button onClick={() => navigate('/register')} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', font: 'inherit', padding: 4 }}>{t(locale, 'landing.startFree')}</button>
          </div>
        </div>
      </footer>
    </div>
  )
}
