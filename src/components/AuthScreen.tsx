import React, { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, BadgeCheck, Layers3, ShieldCheck, Store } from 'lucide-react'
import './auth-screen.css'

export type OAuthProvider = 'google' | 'facebook'

export interface AuthScreenProps {
  onSignIn: (email: string, password: string) => Promise<void>
  onSignUpAndOnboard: (params: {
    email: string
    password: string
    fullName: string
    orgName: string
    orgSlug: string
    storeName: string
    storeCode: string
  }) => Promise<'confirmation_pending' | 'workspace_ready' | void>
  onOAuthSignIn?: (provider: OAuthProvider, intent: 'signin' | 'signup') => Promise<void>
  onResetPassword?: (email: string) => Promise<void>
  onCompletePasswordReset?: (password: string) => Promise<void>
  emailVerified?: boolean
  onEmailVerifiedContinue?: () => Promise<void>
  recoveryMode?: boolean
  statusMessage?: string
  onCancel?: () => void
}

function ProviderMark({ provider }: { provider: OAuthProvider }) {
  if (provider === 'google') {
    return <svg aria-hidden="true" viewBox="0 0 24 24" className="provider-mark"><path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.52h3.24c1.9-1.75 2.98-4.33 2.98-7.37Z"/><path fill="#34A853" d="M12 22c2.7 0 4.97-.9 6.62-2.4l-3.24-2.52c-.9.6-2.04.96-3.38.96-2.6 0-4.8-1.76-5.58-4.12H3.08v2.6A10 10 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.42 13.92A6 6 0 0 1 6.1 12c0-.67.12-1.32.32-1.92v-2.6H3.08A10 10 0 0 0 2 12c0 1.62.39 3.16 1.08 4.52l3.34-2.6Z"/><path fill="#EA4335" d="M12 5.96c1.47 0 2.79.5 3.82 1.5l2.86-2.86C16.97 2.99 14.7 2 12 2a10 10 0 0 0-8.92 5.48l3.34 2.6C7.2 7.72 9.4 5.96 12 5.96Z"/></svg>
  }
  return <span aria-hidden="true" className="facebook-mark">f</span>
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message
  if (typeof error === 'string' && error.trim()) return error
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const message = error.message
    if (typeof message === 'string' && message.trim()) return message
  }
  return fallback
}

function getAuthErrorMessage(error: unknown, fallback: string): string {
  const message = getErrorMessage(error, fallback)
  if (/invalid login credentials|invalid email or password|email or password is incorrect/i.test(message)) {
    return 'The email or password you entered is incorrect. Check your details or reset your password and try again.'
  }
  if (/user not found|no user found|account .*not found|email .*not associated/i.test(message)) {
    return 'We could not find an account with that email. Check the address or create a new account.'
  }
  if (/email not confirmed|email.*not verified/i.test(message)) {
    return 'Please confirm your email using the link we sent you, then sign in again.'
  }
  if (/already registered|already exists|user already exists/i.test(message)) {
    return 'An account with this email already exists. Sign in or reset your password.'
  }
  if (/could not find the table ['"]?public\.(?:profiles|organizations)['"]? in the schema cache|relation ['"]?public\.(?:profiles|organizations)['"]? does not exist/i.test(message)) {
    return 'We could not finish setting up your account. Please try again shortly. If this keeps happening, contact support.'
  }
  // Never show raw backend, database, or provider details in the authentication UI.
  return fallback
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onSignIn, onSignUpAndOnboard, onOAuthSignIn, onResetPassword, onCompletePasswordReset, emailVerified = false, onEmailVerifiedContinue, recoveryMode = false, statusMessage, onCancel }) => {
  const [tab, setTab] = useState<'signin' | 'signup' | 'reset' | 'new-password'>(recoveryMode ? 'new-password' : 'signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [orgName, setOrgName] = useState('')
  const [storeName, setStoreName] = useState('')
  const [storeCode, setStoreCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmationPending, setConfirmationPending] = useState(false)
  const [resetSent, setResetSent] = useState(false)
  const isSubmitting = useRef(false)

  const continueAfterEmailVerification = async () => {
    setError(null)
    setLoading(true)
    try {
      if (!onEmailVerifiedContinue) throw new Error('Please return to sign in to continue.')
      await onEmailVerifiedContinue()
    } catch (err: unknown) {
      setError(getAuthErrorMessage(err, 'Your email is verified, but ShopOS could not continue. Please try again.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (recoveryMode) {
      setTab('new-password')
      setError(null)
      setResetSent(false)
    }
  }, [recoveryMode])

  const handleOAuth = async (provider: OAuthProvider) => {
    setError(null)
    setConfirmationPending(false)
    setLoading(true)
    try {
      if (!onOAuthSignIn) throw new Error('Social sign-in is not configured yet.')
      await onOAuthSignIn(provider, tab === 'signup' ? 'signup' : 'signin')
    } catch (err: unknown) {
      setError(getAuthErrorMessage(err, 'Could not start social sign-in.'))
      setLoading(false)
    }
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (isSubmitting.current) return
    isSubmitting.current = true
    setError(null)
    setResetSent(false)
    setConfirmationPending(false)
    setLoading(true)
    try {
      if (tab === 'reset') {
        if (!email.trim()) throw new Error('Enter your email address to receive a reset link.')
        if (!onResetPassword) throw new Error('Password reset is not available right now.')
        await onResetPassword(email.trim())
        setResetSent(true)
        return
      }
      if (tab === 'new-password') {
        if (!password || password.length < 8) throw new Error('Use a password with at least 8 characters.')
        if (password !== confirmPassword) throw new Error('The passwords do not match.')
        if (!onCompletePasswordReset) throw new Error('Password update is not available right now.')
        await onCompletePasswordReset(password)
        return
      }
      if (!email.trim() || !password) throw new Error('Please enter both email and password.')
      if (tab === 'signin') {
        await onSignIn(email.trim(), password)
        return
      }
      if (password.length < 8) throw new Error('Use a password with at least 8 characters.')
      if (!fullName.trim()) throw new Error('Please enter your full name.')
      if (!orgName.trim()) throw new Error('Please enter your organization or shop name.')
      if (!storeName.trim() || !storeCode.trim()) throw new Error('Enter your first store branch name and code.')
      const orgSlug = orgName.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '')
      const result = await onSignUpAndOnboard({
        email: email.trim(), password, fullName: fullName.trim(), orgName: orgName.trim(),
        orgSlug: orgSlug || 'my-shop', storeName: storeName.trim(), storeCode: storeCode.trim().toUpperCase(),
      })
      if (result === 'confirmation_pending') setConfirmationPending(true)
    } catch (err: unknown) {
      setError(getAuthErrorMessage(err, 'We could not complete that request. Check your details and try again.'))
    } finally {
      isSubmitting.current = false
      setLoading(false)
    }
  }

  return (
    <main className="auth-screen">
      <div className="auth-wash auth-wash-a" aria-hidden="true" />
      <div className="auth-wash auth-wash-b" aria-hidden="true" />
      <header className="auth-header">
        <a className="auth-brand" href="#home" onClick={(event) => { event.preventDefault(); onCancel?.() }}>
          <span className="auth-brand-mark"><Store size={18} /></span><span className="auth-brand-word">shop<span>os</span></span>
        </a>
        {onCancel && <button type="button" className="auth-back" onClick={onCancel}><ArrowLeft size={15} /> Back to home</button>}
      </header>
      {emailVerified ? <section className="auth-verified-panel" role="status" aria-live="polite">
        <div className="auth-verified-icon"><BadgeCheck size={34} strokeWidth={1.7} /></div>
        <p className="auth-kicker">EMAIL CONFIRMATION</p>
        <h1>Email verified</h1>
        <p className="auth-verified-copy">Your email address is confirmed. Continue to finish setting up your ShopOS workspace.</p>
        {error && <div role="alert" className="auth-error">{error}</div>}
        <button type="button" className="auth-submit" disabled={loading} onClick={() => void continueAfterEmailVerification()}>
          {loading ? 'Please wait…' : 'Continue to ShopOS'}<ArrowRight size={16} />
        </button>
        <p className="auth-privacy"><ShieldCheck size={13} /> Your account is protected by ShopOS authentication.</p>
      </section> : <div className={`auth-layout${tab === 'reset' || tab === 'new-password' ? ' auth-recovery-layout' : ''}`}>
        <section className="auth-intro">
          <p className="auth-intro-chip"><span aria-hidden="true">✳</span> A LITTLE MORE ROOM TO RUN YOUR SHOP</p>
          <h1>Your shop day,<br /><em>in better order.</em></h1>
          <p>Sign in to pick up where you left off, or create a workspace for your shop.</p>
          <div className="auth-workspace-art" aria-hidden="true">
            <div className="auth-workspace-frame">
              <div className="auth-workspace-head"><span><Store size={13} /> SHOPOS WORKSPACE</span><b>01 / 04</b></div>
              <div className="auth-workspace-body">
                <span className="auth-workspace-kicker">A CLEARER START</span>
                <h2>Good things<br />start here.</h2>
                <div className="auth-workspace-progress"><i /><i /><i /><i /></div>
                <div className="auth-workspace-row"><span className="auth-workspace-icon"><Store size={17} /></span><span><b>Business profile</b><small>A home for your shop</small></span><BadgeCheck size={17} /></div>
                <div className="auth-workspace-row secondary"><span className="auth-workspace-icon"><Layers3 size={17} /></span><span><b>Choose your tools</b><small>Made for your kind of business</small></span><ArrowRight size={15} /></div>
              </div>
              <div className="auth-workspace-foot"><span><i /> Your setup, your call</span><b>STEP 01</b></div>
            </div>
            <div className="auth-workspace-sticker">YOUR SHOP<br /><b>YOUR RHYTHM</b></div>
          </div>
          <div className="auth-benefits">
            <span><i><ShieldCheck size={15} /></i> One workspace for your store team</span>
            <span><i><Store size={15} /></i> Built around mobile retail</span>
          </div>
        </section>
        <section className="auth-panel" aria-labelledby="auth-title">
          <div className="auth-panel-heading"><p className="auth-kicker">{tab === 'reset' || tab === 'new-password' ? 'ACCOUNT RECOVERY' : 'WELCOME TO SHOPOS'}</p><h2 id="auth-title">{tab === 'signin' ? 'Welcome back' : tab === 'signup' ? 'Create your workspace' : tab === 'reset' ? 'Reset your password' : 'Choose a new password'}</h2><p>{tab === 'signin' ? 'Sign in to manage your shop.' : tab === 'signup' ? 'Start with your account and first store.' : tab === 'reset' ? 'We will email a secure password reset link.' : 'Choose a new password for your ShopOS account.'}</p></div>
          {(tab === 'signin' || tab === 'signup') && <div className="auth-tabs" role="tablist" aria-label="Account access">
            <button type="button" role="tab" aria-selected={tab === 'signin'} className={tab === 'signin' ? 'active' : ''} onClick={() => { setTab('signin'); setError(null); setResetSent(false); setConfirmationPending(false) }}>Sign in</button>
            <button type="button" role="tab" aria-selected={tab === 'signup'} className={tab === 'signup' ? 'active' : ''} onClick={() => { setTab('signup'); setError(null); setResetSent(false); setConfirmationPending(false) }}>Register</button>
          </div>}
          {error && <div role="alert" className="auth-error">{error}</div>}
          {statusMessage && <div role="status" className="auth-success">{statusMessage}</div>}
          {confirmationPending && <div role="status" className="auth-success">If this email can be registered, a confirmation link is on its way. Check your inbox and spam folder. After confirming, sign in to finish setting up your workspace. <button type="button" className="auth-link" onClick={() => { setTab('signin'); setConfirmationPending(false); setError(null) }}>Go to sign in</button></div>}
          {resetSent && <div role="status" className="auth-success">If an account exists for that email, a password reset link has been sent.</div>}
          {(tab === 'signin' || tab === 'signup') && <><div className="auth-socials">
            <button type="button" disabled={loading} onClick={() => void handleOAuth('google')}><ProviderMark provider="google" />Continue with Google</button>
            <button type="button" disabled={loading} onClick={() => void handleOAuth('facebook')}><ProviderMark provider="facebook" />Continue with Facebook</button>
          </div>
          <div className="auth-divider"><span>or continue with email</span></div></>}
          <form onSubmit={handleSubmit} className="auth-form">
            {tab === 'signup' && <label>Owner full name<input type="text" required autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="e.g. Ramesh Patel" /></label>}
            {(tab === 'signin' || tab === 'signup' || tab === 'reset') && <label>Email address<input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@yourshop.in" /></label>}
            {(tab === 'signin' || tab === 'signup' || tab === 'new-password') && <label>{tab === 'new-password' ? 'New password' : 'Password'}<input type="password" required minLength={tab === 'signup' || tab === 'new-password' ? 8 : undefined} autoComplete={tab === 'signin' ? 'current-password' : 'new-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={tab === 'signin' ? 'Enter your password' : 'At least 8 characters'} /></label>}
            {tab === 'new-password' && <label>Confirm new password<input type="password" required minLength={8} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Re-enter your new password" /></label>}
            {tab === 'signup' && <>
              <label>Organization or shop name<input type="text" required autoComplete="organization" value={orgName} onChange={(event) => setOrgName(event.target.value)} placeholder="e.g. City Mobile Hub" /></label>
              <div className="auth-fields-row"><label>First store branch<input type="text" required value={storeName} onChange={(event) => setStoreName(event.target.value)} placeholder="Main Market" /></label><label>Store code<input type="text" required value={storeCode} onChange={(event) => setStoreCode(event.target.value)} placeholder="MAIN" /></label></div>
            </>}
            {tab === 'signin' && <button type="button" className="auth-link" onClick={() => { setTab('reset'); setError(null); setResetSent(false); }}>Forgot password?</button>}
            {tab === 'reset' && <button type="button" className="auth-link" onClick={() => { setTab('signin'); setError(null); setResetSent(false); }}>Back to sign in</button>}
            <button type="submit" disabled={loading || (confirmationPending && tab === 'signup')} className="auth-submit">{loading ? 'Please wait…' : confirmationPending && tab === 'signup' ? 'Check your inbox' : tab === 'signin' ? 'Sign in to ShopOS' : tab === 'signup' ? 'Create account & store' : tab === 'reset' ? 'Send reset link' : 'Update password'}{!confirmationPending && <ArrowRight size={16} />}</button>
          </form>
          <p className="auth-privacy"><ShieldCheck size={13} /> Your account details are protected by ShopOS authentication.</p>
        </section>
      </div>}
    </main>
  )
}
