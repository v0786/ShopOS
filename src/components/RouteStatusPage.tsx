import { ArrowLeft, Compass, ShieldAlert } from 'lucide-react'

export type RouteStatus = 'forbidden' | 'not-found'

export function RouteStatusPage({ status, onGoToDashboard }: { status: RouteStatus; onGoToDashboard: () => void }) {
  const forbidden = status === 'forbidden'

  return <section className={`route-status-page ${forbidden ? 'forbidden' : 'not-found'}`} aria-labelledby="route-status-title" aria-live="polite">
    <div className="route-status-art" aria-hidden="true">
      <span className="route-status-orbit route-status-orbit-one" />
      <span className="route-status-orbit route-status-orbit-two" />
      <span className="route-status-symbol">{forbidden ? <ShieldAlert size={34} strokeWidth={1.6} /> : <Compass size={34} strokeWidth={1.6} />}</span>
    </div>
    <p className="route-status-code">{forbidden ? '403' : '404'}</p>
    <p className="route-status-kicker">{forbidden ? 'ACCESS CONTROL' : 'PAGE NOT FOUND'}</p>
    <h1 id="route-status-title">{forbidden ? 'Access denied' : 'We can’t find that page'}</h1>
    <p className="route-status-copy">{forbidden
      ? 'You don’t have permission to open this page in the current workspace.'
      : 'This page may have moved or isn’t available in this workspace.'}</p>
    <button className="primary route-status-action" type="button" onClick={onGoToDashboard}><ArrowLeft size={16} />Back to dashboard</button>
  </section>
}
