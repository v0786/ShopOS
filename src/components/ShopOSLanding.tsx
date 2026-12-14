import { useState } from 'react'
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Boxes,
  Building2,
  Check,
  CircleDot,
  CreditCard,
  Layers3,
  MapPin,
  ReceiptText,
  Settings2,
  Smartphone,
  Store,
} from 'lucide-react'
import './shopos-landing.css'

interface ShopOSLandingProps {
  onGetStarted: () => void
  onSignIn: () => void
  onOpenPricing: () => void
}

const setupScenes = [
  {
    label: 'Start with your business',
    short: 'The starting point',
    title: 'Give your business a home.',
    description: 'Add your shop details and set up its first branch in one guided flow.',
    marker: '01',
    color: 'lime',
    tags: ['Business profile', 'First branch', 'Owner access'],
  },
  {
    label: 'Choose your workspace',
    short: 'Make it yours',
    title: 'Choose the tools that fit.',
    description: 'Pick your business type and configure a workspace around the way you work.',
    marker: '02',
    color: 'orange',
    tags: ['Mobile shop', 'Retail', 'More to come'],
  },
  {
    label: 'Set the details',
    short: 'The important bits',
    title: 'Set the details up front.',
    description: 'Add your contact, invoice, tax status and payment preferences during setup.',
    marker: '03',
    color: 'blue',
    tags: ['Invoice details', 'GST status', 'Payment options'],
  },
  {
    label: 'Make your next move',
    short: 'Ready when you are',
    title: 'Open your ShopOS workspace.',
    description: 'Your business setup and chosen modules are ready to pick up from your dashboard.',
    marker: '04',
    color: 'pink',
    tags: ['Your workspace', 'Your settings', 'Your next step'],
  },
]

export function ShopOSLanding({ onGetStarted, onSignIn, onOpenPricing }: ShopOSLandingProps) {
  const [activeScene, setActiveScene] = useState(0)
  const scene = setupScenes[activeScene]

  return (
    <main className="shopos-page" id="top">
      <header className="shopos-header">
        <a className="shopos-brand" href="#top" aria-label="ShopOS home">
          <span className="shopos-brand-mark" aria-hidden="true"><Store size={18} strokeWidth={2.4} /></span>
          <span>shop<span>os</span></span>
        </a>
        <nav className="shopos-nav" aria-label="Main navigation">
          <a href="#workspace">The workspace</a>
          <a href="#story">How it starts</a>
          <button type="button" onClick={onOpenPricing}>Plans</button>
        </nav>
        <div className="shopos-header-actions">
          <a className="shopos-signin" href="#auth" onClick={(event) => { event.preventDefault(); onSignIn() }}>Sign in</a>
          <button className="shopos-nav-cta" type="button" onClick={onGetStarted}>Get started <ArrowUpRight size={16} /></button>
        </div>
      </header>

      <section className="shopos-hero" aria-labelledby="shopos-hero-title">
        <div className="shopos-hero-sun" aria-hidden="true" />
        <div className="shopos-hero-copy">
          <p className="shopos-overline"><span className="overline-star" aria-hidden="true">✳</span> A little more room to run your shop</p>
          <h1 id="shopos-hero-title">A steadier way to run your <em>mobile shop.</em></h1>
          <p className="shopos-hero-description">Set up your business in one clear workspace. Choose the tools you need, add the details that matter, and make your next move with ShopOS.</p>
          <div className="shopos-hero-actions">
            <button type="button" className="shopos-button shopos-button-dark" onClick={onGetStarted}>Create your account <ArrowRight size={17} /></button>
            <a href="#story" className="shopos-text-link">See how it comes together <ArrowDown size={16} /></a>
          </div>
          <p className="shopos-setup-note" role="status"><span aria-hidden="true" />Mobile retail workspace · shop onboarding after sign-up</p>
        </div>

        <div className="shopos-hero-art" role="img" aria-label="Illustrated ShopOS workspace preview with business setup, branch, and module cards">
          <div className="hero-art-orbit orbit-one" aria-hidden="true" />
          <div className="hero-art-orbit orbit-two" aria-hidden="true" />
          <div className="hero-art-sticker sticker-top" aria-hidden="true"><span>YOUR SHOP</span><strong>YOUR<br />RHYTHM</strong></div>
          <div className="hero-art-sticker sticker-bottom" aria-hidden="true"><span className="sticker-check"><Check size={13} /></span><span>Setup that<br /><b>moves with you</b></span></div>
          <div className="hero-art-device">
            <div className="device-screen">
              <div className="device-topbar">
                <span className="device-brand"><span aria-hidden="true"><Store size={12} /></span> ShopOS</span>
                <span className="device-avatar" aria-hidden="true">S</span>
              </div>
              <div className="device-body">
                <span className="device-caption">YOUR WORKSPACE PREVIEW</span>
                <h2>Good things<br />start here.</h2>
                <div className="device-progress"><span /><span /><span /><span /></div>
                <div className="device-setup-card">
                  <div className="setup-card-icon"><Building2 size={16} /></div>
                  <span><b>Business profile</b><small>A home for your shop</small></span>
                  <BadgeCheck size={16} className="setup-card-check" />
                </div>
                <div className="device-setup-card device-setup-card-secondary">
                  <div className="setup-card-icon setup-card-icon-orange"><Layers3 size={16} /></div>
                  <span><b>Choose your tools</b><small>Made for your kind of business</small></span>
                  <ArrowRight size={14} />
                </div>
                <div className="device-bottomline"><span><CircleDot size={10} /> Setup in progress</span><span>01 / 04</span></div>
              </div>
            </div>
          </div>
          <div className="hero-float-card float-branch" aria-hidden="true"><span className="float-icon float-icon-blue"><MapPin size={15} /></span><span><small>One workspace</small><b>First branch</b></span><span className="float-number">01</span></div>
          <div className="hero-float-card float-modules" aria-hidden="true"><span className="float-icon float-icon-pink"><Boxes size={15} /></span><span><small>Your setup</small><b>Tools that fit</b></span><span className="float-tick"><Check size={13} /></span></div>
          <span className="hero-art-caption" aria-hidden="true">A fresh start, with the details in place.</span>
        </div>

        <a className="hero-scroll-cue" href="#story" aria-label="Scroll to see how ShopOS gets set up"><span>THE SETUP STORY</span><ArrowDown size={15} /></a>
        <div className="shopos-hero-bottom" aria-hidden="true"><span>LESS JUGGLE</span><i /><span>MORE GOOD SHOP DAYS</span><i /><span>ALL IN SHOPOS</span></div>
      </section>

      <section className="shopos-story" id="story" aria-labelledby="story-title">
        <div className="story-intro">
          <p className="shopos-overline"><span className="overline-number">01—04</span> Your story starts here</p>
          <h2 id="story-title">A few good steps.<br /><em>A clearer start.</em></h2>
          <p>From the first hello to your first workspace, setup keeps the important choices together.</p>
        </div>
        <div className="shopos-storyboard">
          <div className="story-steps" role="group" aria-label="ShopOS setup story">
            {setupScenes.map((item, index) => (
              <button
                className={`story-step${activeScene === index ? ' is-active' : ''}`}
                key={item.marker}
                type="button"
                aria-pressed={activeScene === index}
                aria-controls="story-stage"
                onClick={() => setActiveScene(index)}
              >
                <span className="story-step-number">{item.marker}</span>
                <span className="story-step-name">{item.label}</span>
                <ArrowUpRight className="story-step-arrow" size={17} aria-hidden="true" />
              </button>
            ))}
          </div>
          <div className={`story-stage story-stage-${scene.color}`} id="story-stage" data-scene={scene.marker} aria-live="polite" aria-atomic="true">
            <div className="stage-decoration stage-decoration-one" aria-hidden="true" />
            <div className="stage-decoration stage-decoration-two" aria-hidden="true" />
            <div className="stage-window">
              <div className="stage-window-head"><span className="stage-window-brand"><Store size={13} /> ShopOS</span><span className="stage-window-progress">STEP {scene.marker} <i> / 04</i></span></div>
              <div className="stage-window-content">
                <span className="stage-kicker">{scene.short}</span>
                <h3>{scene.title}</h3>
                <p>{scene.description}</p>
                <div className="stage-tags">
                  {scene.tags.map((tag, index) => <span key={tag} className={index === 0 ? 'stage-tag-selected' : ''}>{index === 0 && <Check size={11} />} {tag}</span>)}
                </div>
              </div>
              <div className="stage-window-footer"><span><span className="stage-live-dot" /> Your setup, your call</span><span className="stage-next">{scene.marker}<ArrowRight size={12} /></span></div>
            </div>
            <div className="stage-float stage-float-top" aria-hidden="true"><span className="stage-float-icon"><Settings2 size={15} /></span><span>Thoughtful<br /><b>by default</b></span></div>
            <div className="stage-float stage-float-bottom" aria-hidden="true"><span className="stage-float-icon stage-float-icon-orange"><Check size={15} /></span><span>One step<br /><b>at a time</b></span></div>
            <span className="stage-marker" aria-hidden="true">{scene.marker}</span>
          </div>
        </div>
      </section>

      <section className="shopos-workspace" id="workspace" aria-labelledby="workspace-title">
        <div className="workspace-heading">
          <p className="shopos-overline"><span className="overline-star overline-star-orange" aria-hidden="true">✳</span> The useful things, all together</p>
          <h2 id="workspace-title">Every shop has its own <em>little universe.</em></h2>
          <p>ShopOS gives your business a workspace to start from, then lets you set it up around your shop.</p>
        </div>
        <div className="workspace-cards">
          <article className="workspace-card workspace-card-lime">
            <div className="workspace-card-top"><span>01 / YOUR BUSINESS</span><span className="workspace-icon"><Store size={18} /></span></div>
            <h3>A home for<br />your business.</h3>
            <p>Keep your business profile and first branch details together from the start.</p>
            <div className="mini-workspace mini-profile" aria-hidden="true"><span className="mini-profile-mark"><Store size={16} /></span><span><b>Your shop name</b><small>Business profile</small></span><BadgeCheck size={15} /></div>
          </article>
          <article className="workspace-card workspace-card-orange">
            <div className="workspace-card-top"><span>02 / YOUR WORKFLOW</span><span className="workspace-icon"><Layers3 size={18} /></span></div>
            <h3>Set it up<br />your way.</h3>
            <p>Choose an industry and configure the modules available for your workspace.</p>
            <div className="mini-module-stack" aria-hidden="true"><span><Smartphone size={14} /> Mobile shop <small className="module-status module-status-available">Available</small></span><span><ReceiptText size={14} /> Billing <small className="module-status module-status-demo">Demo</small></span><span><Boxes size={14} /> Inventory <small className="module-status module-status-demo">Demo</small></span></div>
          </article>
          <article className="workspace-card workspace-card-blue">
            <div className="workspace-card-top"><span>03 / YOUR PLAN</span><span className="workspace-icon"><CreditCard size={18} /></span></div>
            <h3>Room to<br />find your pace.</h3>
            <p>Compare workspace plans and see the options before you make a choice.</p>
            <button type="button" className="mini-plan-link" onClick={onOpenPricing}>See ShopOS plans <ArrowUpRight size={14} /></button>
          </article>
        </div>
        <p className="workspace-note"><span className="workspace-note-mark"><Check size={12} /></span> Your business setup is saved to your ShopOS workspace.</p>
      </section>

      <section className="shopos-last-call" id="get-started" aria-labelledby="last-call-title">
        <div className="last-call-shapes" aria-hidden="true"><span /><span /><span /></div>
        <div className="last-call-content">
          <p className="shopos-overline"><span className="overline-star" aria-hidden="true">✳</span> Your next chapter, whenever you're ready</p>
          <h2 id="last-call-title">Let’s make a little<br /><em>more room</em> for business.</h2>
          <p>Set up your workspace, choose your plan, and get started with ShopOS.</p>
          <div className="last-call-actions">
            <button type="button" className="shopos-button shopos-button-light" onClick={onGetStarted}>Create your account <ArrowRight size={17} /></button>
            <a href="#auth" onClick={(event) => { event.preventDefault(); onSignIn() }}>Already have an account? Sign in</a>
          </div>
        </div>
        <div className="last-call-stamp" aria-hidden="true"><span>GOOD<br />SHOPS<br />GROW</span><span className="stamp-icon"><Store size={20} /></span></div>
      </section>

      <div className="shopos-pricing-row" id="plans">
        <span>Different shops. Different starts. Find your plan.</span>
        <button type="button" onClick={onOpenPricing}>Compare all five Universal OS plans <ArrowRight size={15} /></button>
      </div>

      <footer className="shopos-footer">
        <a className="shopos-brand" href="#top" aria-label="ShopOS home"><span className="shopos-brand-mark" aria-hidden="true"><Store size={17} /></span><span>shop<span>os</span></span></a>
        <span>Built for independent mobile retailers and repair teams.</span>
        <div><a href="#story">How it starts</a><a href="#auth" onClick={(event) => { event.preventDefault(); onSignIn() }}>Sign in <ArrowRight size={13} /></a></div>
      </footer>
    </main>
  )
}
