// Public landing page — design-system edition (React + TypeScript).
import { useState, type ReactElement } from 'react'
import {
  ArrowRight,
  Boxes,
  Calendar,
  FileCheck2,
  Moon,
  Receipt,
  ShoppingBasket,
  Smartphone,
  Sun,
  UtensilsCrossed,
  WifiOff,
  Stethoscope,
  Scissors,
  Pill,
} from 'lucide-react'
import { useNavigate } from '../../app/router'
import { t, type TranslationKey } from '../../shared/i18n/translations'
import { type Locale } from '../../shared/tokens'
import { type ColorTheme } from '../../shared/theme'
import { BrandMark, Button, StatusBadge, Tabs } from '../../shared/ui'
import { GroceryOrderSummary, type OrderItem } from '../../industries/grocery/GroceryOrderSummary'
import { calculateLineTotals } from '../../industries/grocery/pos.service'
import { formatINR } from '../../shared/i18n/format'
import { LazyImage } from '../../shared/ui/LazyImage'
import pharmacyImage from '../assets/images/industry_pharmacy.webp'
import clinicImage from '../assets/images/industry_clinic.webp'
import salonImage from '../assets/images/industry_salon.webp'
import groceryImage from '../assets/images/industry_grocery.webp'
import cafeImage from '../assets/images/industry_cafe_counter_1798231981795.jpg'
import repairImage from '../assets/images/industry_electronics_repair_1798231980328.jpg'

const sampleItems: OrderItem[] = [
  { id: 'rice', productName: 'Basmati rice (5 kg)', quantity: 2, unit: 'piece', unitPrice: 460, discountAmount: 0 },
  { id: 'oil', productName: 'Mustard oil (1 L)', quantity: 1, unit: 'piece', unitPrice: 180, discountAmount: 0 },
  { id: 'dal', productName: 'Toor dal (1 kg)', quantity: 1, unit: 'piece', unitPrice: 200, discountAmount: 0 },
]
const sampleTotals = calculateLineTotals(sampleItems.map(item => ({ ...item, taxRate: 5, isTaxable: true })))

export interface LandingScreenProps {
  locale: Locale
  theme: ColorTheme
  toggleTheme: () => void
}

export function LandingScreen({ locale, theme, toggleTheme }: LandingScreenProps) {
  const navigate = useNavigate()
  const [previewTab, setPreviewTab] = useState('pos')

  const industries: Array<{ key: TranslationKey; desc: string; icon: ReactElement; image: string }> = [
    { key: 'landing.pharmacy', desc: 'Schedule H/H1/X flags, prescription capture, and batch expiry alerts.', icon: <Pill className="h-5 w-5" />, image: pharmacyImage },
    { key: 'landing.clinic', desc: 'Patient profiles, doctor schedules, consultation visits, and structured prescriptions.', icon: <Stethoscope className="h-5 w-5" />, image: clinicImage },
    { key: 'landing.salon', desc: 'Stylist calendars, service duration blocks, overlap prevention, and rebooking.', icon: <Scissors className="h-5 w-5" />, image: salonImage },
    { key: 'landing.grocery', desc: 'Loose kg/litre billing, barcode POS, supplier POs, returns, and daily cash reconciliation.', icon: <ShoppingBasket className="h-5 w-5" />, image: groceryImage },
    { key: 'landing.restaurant', desc: 'Menu categories, modifiers, prep times, dine-in and takeaway KOT tickets.', icon: <UtensilsCrossed className="h-5 w-5" />, image: cafeImage },
    { key: 'landing.mobile', desc: 'IMEI tracking and full repair lifecycle from intake condition to approved delivery.', icon: <Smartphone className="h-5 w-5" />, image: repairImage },
  ]

  return (
    <div className="min-h-dvh bg-[var(--udbhav-ds-canvas)] text-[var(--udbhav-ds-text)]">
      <header className="sticky top-0 z-30 border-b border-[var(--udbhav-ds-border)] bg-[var(--udbhav-ds-surface)]/95 backdrop-blur-sm">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-[64px] flex items-center justify-between gap-1 sm:gap-8">
          <button type="button" onClick={() => navigate('/')} className="cursor-pointer shrink-0 whitespace-nowrap">
            <BrandMark showByline />
          </button>

          <nav aria-label="Marketing" className="hidden md:flex items-center gap-6 text-[14px] font-medium text-[var(--udbhav-ds-text-muted)]">
            <a href="#preview" className="hover:text-[var(--udbhav-ds-text)] transition-colors whitespace-nowrap shrink-0">Preview</a>
            <a href="#industries" className="hover:text-[var(--udbhav-ds-text)] transition-colors whitespace-nowrap shrink-0">Industries</a>
            <button type="button" onClick={() => navigate('/login')} className="hover:text-[var(--udbhav-ds-text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer">
              {t(locale, 'landing.signIn')}
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-[var(--udbhav-ds-radius-md)] text-[var(--udbhav-ds-text-muted)] hover:text-[var(--udbhav-ds-text)] hover:bg-[var(--udbhav-ds-surface-sunken)] cursor-pointer"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            <Button variant="primary" size="md" onClick={() => navigate('/register')} rightIcon={<ArrowRight className="hidden sm:block h-4 w-4" />}>
              {t(locale, 'landing.startFree')}
            </Button>
          </div>
        </div>
      </header>

      <main>
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 lg:pt-16 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-[13px] font-medium text-[var(--udbhav-ds-primary-text)] mb-3">{t(locale, 'landing.badge')}</p>
              <h1 className="text-[clamp(2rem,4vw,3.15rem)] font-bold tracking-tight leading-[1.12] text-[var(--udbhav-ds-text)] text-balance">
                {t(locale, 'landing.headline')}
              </h1>
              <p className="text-[16px] text-[var(--udbhav-ds-text-muted)] leading-relaxed mt-5 max-w-[54ch]">
                {t(locale, 'landing.subhead')}
              </p>

              <div className="flex flex-wrap items-center gap-3 mt-8">
                <Button variant="primary" size="counter" onClick={() => navigate('/register')} rightIcon={<ArrowRight className="h-4 w-4" />}>
                  {t(locale, 'landing.startFree')}
                </Button>
                <Button variant="outline" size="counter" onClick={() => navigate('/login')}>
                  {t(locale, 'landing.signIn')}
                </Button>
              </div>

              <p className="mt-7 text-[13px] text-[var(--udbhav-ds-text-muted)]">{t(locale, 'landing.trustNote')}</p>
            </div>

            <aside aria-label="ShopOS grocery POS preview" className="lg:col-span-6 min-w-0 self-center rounded-[var(--udbhav-ds-radius-xl)] border border-[var(--udbhav-ds-border)] bg-[var(--udbhav-ds-surface-sunken)] p-2 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 px-2 pb-3 pt-1">
                <span className="font-semibold">ShopOS · Grocery POS</span>
                <StatusBadge tone="info" label="Sample order" />
              </div>
              <GroceryOrderSummary items={sampleItems} cartTotals={sampleTotals} />
            </aside>
          </div>

          <div className="mt-10 pt-6 border-t border-[var(--udbhav-ds-border)] flex flex-wrap items-center gap-x-5 gap-y-2 text-[13.5px] font-medium text-[var(--udbhav-ds-text-muted)]">
            <span>GST compliant (HSN/SAC &amp; tax slabs)</span>
            <span aria-hidden="true" className="text-[var(--udbhav-ds-border-strong)]">·</span>
            <span>UPI, cash, card &amp; khata credit</span>
            <span aria-hidden="true" className="text-[var(--udbhav-ds-border-strong)]">·</span>
            <span>English, हिन्दी &amp; मराठी</span>
            <span aria-hidden="true" className="text-[var(--udbhav-ds-border-strong)]">·</span>
            <span>Offline-friendly drafts</span>
            <span aria-hidden="true" className="text-[var(--udbhav-ds-border-strong)]">·</span>
            <span>Full merchant data ownership</span>
          </div>
        </section>

        <section id="preview" className="scroll-mt-16 border-y border-[var(--udbhav-ds-border)] bg-[var(--udbhav-ds-surface)]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-[13px] font-medium text-[var(--udbhav-ds-primary-text)] mb-2">{t(locale, 'landing.featuresLabel')}</p>
                <h2 className="text-[24px] sm:text-[28px] font-bold tracking-tight text-[var(--udbhav-ds-text)]">
                  {t(locale, 'landing.featuresTitle')}
                </h2>
                <p className="text-[14.5px] text-[var(--udbhav-ds-text-muted)] mt-1">
                  Inspect how prices, GST breakdowns, offline drafts, and serial numbers stay readable under rush hours.
                </p>
              </div>
              <Tabs
                variant="segmented"
                ariaLabel="Product preview modules"
                activeId={previewTab}
                onChange={setPreviewTab}
                items={[
                  { id: 'pos', label: 'Counter POS' },
                  { id: 'batches', label: 'Stock & Batches' },
                  { id: 'repair', label: 'Repair Ticket' },
                ]}
              />
            </div>

            <div className="rounded-[var(--udbhav-ds-radius-xl)] border border-[var(--udbhav-ds-border)] bg-[var(--udbhav-ds-canvas)] p-5 sm:p-6">
              {previewTab === 'pos' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 space-y-3">
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--udbhav-ds-border)]">
                      <div>
                        <p className="text-[15px] font-semibold">Invoice Preview · DMK/26-27/1084</p>
                        <p className="text-[12.5px] text-[var(--udbhav-ds-text-muted)]">
                          Kothrud Main Counter · Sample grocery invoice
                        </p>
                      </div>
                      <StatusBadge tone="info" label="UPI demo" />
                    </div>
                    <div className="divide-y divide-[var(--udbhav-ds-border)] text-[14px]">
                      {sampleItems.map(item => (
                        <div key={item.id} className="flex justify-between py-2.5 gap-3">
                          <span>{item.productName} × {item.quantity}</span>
                          <span className="tabular-nums font-medium">{formatINR(item.quantity * item.unitPrice, locale)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-col justify-between p-4 rounded-[var(--udbhav-ds-radius-lg)] border border-[var(--udbhav-ds-border)] bg-[var(--udbhav-ds-surface)]">
                    <div className="space-y-2 text-[13.5px]">
                      <div className="flex justify-between text-[var(--udbhav-ds-text-muted)]">
                        <span>Taxable value</span>
                        <span className="tabular-nums">{formatINR(sampleTotals.subtotal, locale)}</span>
                      </div>
                      <div className="flex justify-between text-[var(--udbhav-ds-text-muted)]">
                        <span>CGST + SGST</span>
                        <span className="tabular-nums">{formatINR(sampleTotals.totalTax, locale)}</span>
                      </div>
                      <div className="flex justify-between text-[16px] font-bold pt-2 border-t border-[var(--udbhav-ds-border)]">
                        <span>Grand Total</span>
                        <span className="tabular-nums">{formatINR(sampleTotals.grandTotal, locale)}</span>
                      </div>
                    </div>
                    <Button variant="primary" fullWidth className="mt-5" onClick={() => navigate('/register')}>
                      {t(locale, 'landing.startFree')}
                    </Button>
                  </div>
                </div>
              )}

              {previewTab === 'batches' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--udbhav-ds-border)]">
                    <p className="text-[15px] font-semibold">Batch expiry &amp; transfer visibility</p>
                    <StatusBadge tone="warning" label="Expiring soon" />
                  </div>
                  <p className="text-[14px] text-[var(--udbhav-ds-text-muted)]">
                    Augmentin 625 Duo · Batch <span className="udbhav-mono">AG2604B</span> · 9 strips remaining · Expiry 18 Jan 2027 · Kothrud Main Counter
                  </p>
                  <p className="text-[14px] text-[var(--udbhav-ds-text-muted)]">
                    Inter-store transfer <span className="udbhav-mono">TRF-26-040</span> · Dispatched 20 · Received 18 · Discrepancy logged with carton damage note.
                  </p>
                  <div className="pt-2">
                    <Button variant="outline" onClick={() => navigate('/register')}>{t(locale, 'landing.startFree')}</Button>
                  </div>
                </div>
              )}

              {previewTab === 'repair' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--udbhav-ds-border)]">
                    <p className="text-[15px] font-semibold">JOB-26-412 · Apple iPhone 14 (128 GB)</p>
                    <StatusBadge tone="info" label="In repair" />
                  </div>
                  <p className="text-[14px] text-[var(--udbhav-ds-text-muted)]">
                    IMEI <span className="udbhav-mono">354829110482910</span> · Intake: cracked front glass, touch intermittent · Accessories: Original box, SIM tray only
                  </p>
                  <p className="text-[14px] text-[var(--udbhav-ds-text-muted)]">
                    Approved estimate: <strong className="tabular-nums text-[var(--udbhav-ds-text)]">₹10,980</strong> (OLED Display ₹9,800 + Labor ₹1,180) · Assigned to Suresh Nair
                  </p>
                  <div className="pt-2">
                    <Button variant="outline" onClick={() => navigate('/register')}>{t(locale, 'landing.startFree')}</Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { icon: <Receipt className="h-5 w-5" />, title: t(locale, 'landing.featureBilling'), body: 'Inclusive or exclusive GST slabs, HSN/SAC codes, and split tenders across UPI, cash, card, and credit.' },
              { icon: <WifiOff className="h-5 w-5" />, title: 'Honest offline drafts', body: 'Unconfirmed drafts are always labeled pending sync so staff never hand out unposted invoices.' },
              { icon: <Boxes className="h-5 w-5" />, title: t(locale, 'landing.featureStock'), body: 'Track pharmacy expiry batches, loose kg/litre staples, and serialized electronics under one catalogue.' },
              { icon: <Calendar className="h-5 w-5" />, title: t(locale, 'landing.featureAppointments'), body: 'Overlap-safe bookings, expense reversals with reasons, and immutable audit entries.' },
            ].map((feat) => (
              <div key={feat.title} className="p-5 rounded-[var(--udbhav-ds-radius-lg)] border border-[var(--udbhav-ds-border)] bg-[var(--udbhav-ds-surface)]">
                <div className="h-9 w-9 rounded-[var(--udbhav-ds-radius-md)] bg-[var(--udbhav-ds-primary-soft)] text-[var(--udbhav-ds-primary-text)] flex items-center justify-center mb-3.5">
                  {feat.icon}
                </div>
                <h3 className="text-[15px] font-semibold text-[var(--udbhav-ds-text)]">{feat.title}</h3>
                <p className="text-[13.5px] text-[var(--udbhav-ds-text-muted)] mt-1.5 leading-relaxed">{feat.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="industries" className="scroll-mt-16 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-16">
          <div className="mb-8">
            <h2 className="text-[24px] sm:text-[28px] font-bold tracking-tight text-[var(--udbhav-ds-text)]">
              {t(locale, 'landing.forIndustries')}
            </h2>
            <p className="text-[14.5px] text-[var(--udbhav-ds-text-muted)] mt-1">
              Six tailored industry adapters running on one shared core.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {industries.map((ind) => (
              <button
                key={ind.key}
                type="button"
                onClick={() => navigate('/register')}
                className="group text-left flex flex-col overflow-hidden rounded-[var(--udbhav-ds-radius-lg)] border border-[var(--udbhav-ds-border)] bg-[var(--udbhav-ds-surface)] hover:border-[var(--udbhav-ds-border-strong)] transition-colors cursor-pointer"
              >
                <div className="aspect-[12/5] w-full overflow-hidden border-b border-[var(--udbhav-ds-border)]">
                  <LazyImage src={ind.image} alt="" className="w-full h-full object-cover motion-safe:transition-transform motion-safe:group-hover:scale-[1.02]" />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2 text-[var(--udbhav-ds-primary-text)] mb-2">
                    <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-[var(--udbhav-ds-text)]">
                      {ind.icon}
                      {t(locale, ind.key)}
                    </span>
                    <ArrowRight className="h-4 w-4 text-[var(--udbhav-ds-text-subtle)] group-hover:translate-x-0.5 transition-transform" />
                  </div>
                  <p className="text-[13.5px] text-[var(--udbhav-ds-text-muted)] leading-relaxed">{ind.desc}</p>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="border-t border-[var(--udbhav-ds-border)] bg-[var(--udbhav-ds-surface)]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <h2 className="text-[22px] sm:text-[26px] font-bold tracking-tight text-[var(--udbhav-ds-text)]">
                {t(locale, 'landing.ctaTitle')}
              </h2>
              <p className="text-[14.5px] text-[var(--udbhav-ds-text-muted)] mt-1">{t(locale, 'landing.ctaSub')}</p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Button variant="primary" size="lg" onClick={() => navigate('/register')}>
                {t(locale, 'landing.startFree')}
              </Button>
              <Button variant="outline" size="lg" leftIcon={<FileCheck2 className="h-4 w-4" />} onClick={() => navigate('/login')}>
                {t(locale, 'landing.signIn')}
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--udbhav-ds-border)] bg-[var(--udbhav-ds-canvas)]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px] text-[var(--udbhav-ds-text-muted)]">
          <span>{t(locale, 'landing.footerTagline')}</span>
          <div className="flex flex-wrap items-center gap-4">
            <button type="button" onClick={() => navigate('/login')} className="hover:text-[var(--udbhav-ds-text)] cursor-pointer">
              {t(locale, 'landing.signIn')}
            </button>
            <button type="button" onClick={() => navigate('/register')} className="hover:text-[var(--udbhav-ds-text)] cursor-pointer">
              {t(locale, 'landing.startFree')}
            </button>
            <a href="https://shopos-design-preview.vercel.app" target="_blank" rel="noreferrer" className="hover:text-[var(--udbhav-ds-text)]">
              Design preview
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}
