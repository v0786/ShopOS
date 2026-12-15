import { ArrowLeft, CircleAlert, Compass, EyeOff, RefreshCw } from 'lucide-react'

export type RouteStatus = 'forbidden' | 'not-found' | 'unavailable'

type RouteStatusPageProps = {
  status: RouteStatus
  reason?: string
  onGoToDashboard?: () => void
  onRetry?: () => void
  onSignOut?: () => void
}

export function RouteStatusPage({ status, reason, onGoToDashboard, onRetry, onSignOut }: RouteStatusPageProps) {
  const forbidden = status === 'forbidden'
  const unavailable = status === 'unavailable'
  const code = forbidden ? '403' : unavailable ? '503' : '404'
  const kicker = forbidden ? 'ACCESS RESTRICTED' : unavailable ? 'STORE CHECK' : 'PAGE NOT FOUND'
  const title = forbidden ? 'Forbidden 🙈' : unavailable ? 'We couldn’t check your store' : 'Page not found 🙈'
  const explanation = reason || (forbidden
    ? 'Your account is signed in, but its role or workspace access does not allow this page.'
    : unavailable
      ? 'ShopOS could not reach the account and store records. Your account has not been changed.'
      : 'This link may be outdated, or the page is not available in this workspace.')

  return <section className={`route-status-page ${forbidden ? 'forbidden' : unavailable ? 'unavailable' : 'not-found'}`} aria-labelledby="route-status-title" aria-live="polite">
    <div className="route-status-art" aria-hidden="true">
      <span className="route-status-orbit route-status-orbit-one" />
      <span className="route-status-orbit route-status-orbit-two" />
      <span className="route-status-symbol">{forbidden ? <EyeOff size={34} strokeWidth={1.6} /> : unavailable ? <CircleAlert size={34} strokeWidth={1.6} /> : <Compass size={34} strokeWidth={1.6} />}</span>
    </div>
    <p className="route-status-code">{code}</p>
    <p className="route-status-kicker">{kicker}</p>
    <h1 id="route-status-title">{title}</h1>
    <div className="route-status-reason"><strong>Reason</strong><p>{explanation}</p></div>
    <div className="route-status-actions">
      {onRetry && <button className="primary route-status-action" type="button" onClick={onRetry}><RefreshCw size={16} />Retry check</button>}
      {onGoToDashboard && <button className="primary route-status-action" type="button" onClick={onGoToDashboard}><ArrowLeft size={16} />Back to dashboard</button>}
      {onSignOut && <button className="route-status-secondary" type="button" onClick={onSignOut}>Sign in with another account</button>}
    </div>
  </section>
}
