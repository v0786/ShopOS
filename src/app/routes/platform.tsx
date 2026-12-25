import { useCallback, useEffect, useState } from 'react'
import { formatDateTimeIST } from '../../shared/i18n/format'
import { t } from '../../shared/i18n/translations'
import { StatePanel } from '../../shared/patterns'
import type { Locale } from '../../shared/tokens'
import { Button, Dialog, StatusBadge, TextField } from '../../shared/ui'
import { normalizePagination } from '../../shared/pagination'
import { platformLabels } from '../../modules/platform/labels'
import {
  getOverview, performAction, PlatformDenied,
  type Action, type Overview, type PlatformWorkspace,
} from '../../modules/platform/service'

const DEFAULT_PAGE_SIZE = 25
type Selection = { workspace: PlatformWorkspace; action: Action }

export function PlatformRoute({ locale, onDenied }: { locale: Locale; onDenied: () => void }) {
  const labels = platformLabels(locale)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState({ search: '', page: 1, pageSize: DEFAULT_PAGE_SIZE })
  const [overview, setOverview] = useState<Overview>()
  const [error, setError] = useState(false)
  const [selection, setSelection] = useState<Selection>()
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [reason, setReason] = useState('')
  const close = useCallback(() => {
    if (!saving) {
      setReason('')
      setSelection(undefined)
    }
  }, [saving])

  const { page, pageSize, offset } = normalizePagination(query)

  const reload = (next: typeof query) => {
    setOverview(undefined)
    setError(false)
    setQuery(next)
  }

  useEffect(() => {
    let current = true
    void getOverview(query.search, offset).then(
      data => { if (current) setOverview(data) },
      failure => {
        if (!current) return
        if (failure instanceof PlatformDenied) onDenied()
        else setError(true)
      },
    )
    return () => { current = false }
  }, [query, offset, onDenied])

  const confirm = async () => {
    if (!selection || saving || reason.trim().length < 5) return
    const { workspace, action } = selection
    setSaving(true)
    setNotice('')
    try {
      const result = await performAction(workspace.id, action, reason)
      setNotice(workspace.name + ' · ' + (action.kind === 'diagnose'
        ? [result.status, labels.stores + ' ' + result.stores, labels.members + ' ' + result.members].join(' · ')
        : labels.saved))
      reload({ ...query })
    } catch (failure) {
      if (failure instanceof PlatformDenied) onDenied()
      else {
        setError(true)
        setOverview(undefined)
        setNotice(labels.failed)
      }
    } finally {
      setSaving(false)
      setReason('')
      setSelection(undefined)
    }
  }

  const actionButton = (workspace: PlatformWorkspace, action: Action) => (
    <Button size="sm" variant="secondary" onClick={() => setSelection({ workspace, action })}>
      {labels[action.kind]}
    </Button>
  )

  return (
    <section className="mx-auto max-w-5xl space-y-5 break-words text-sm">
      <h1 className="text-xl font-semibold">{labels.title}</h1>
      <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
        event.preventDefault()
        setNotice('')
        reload({ ...query, search: search.trim(), page: 1 })
      }}>
        <div className="min-w-0 flex-1">
          <TextField type="search" label={labels.search} value={search} maxLength={100}
            onChange={e => setSearch(e.target.value)} />
        </div>
        <Button type="submit">{t(locale, 'common.search')}</Button>
      </form>
      {notice && <p role="status" className="font-medium">{notice}</p>}
      {error ? (
        <StatePanel locale={locale} kind="error" onRetry={() => { setNotice(''); reload({ ...query }) }} />
      ) : !overview ? <StatePanel locale={locale} kind="loading" /> : (
        <>
          <dl className="grid grid-cols-3 gap-3">
            {(['total', 'disabled', 'pending'] as const).map(key => (
              <div key={key} className="rounded-lg bg-[var(--udbhav-backgroundSecondary,#fafafa)] p-3">
                <dt>{labels[key]}</dt>
                <dd className="text-xl font-semibold tabular-nums">{overview[key].toLocaleString(locale + '-IN')}</dd>
              </div>
            ))}
          </dl>
          {!overview.workspaces.length && <StatePanel kind="empty" locale={locale} />}
          {overview.workspaces.map(workspace => (
            <article key={workspace.id} className="space-y-3 rounded-lg border border-[var(--udbhav-border,#e7e5e4)] p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold">{workspace.name}</h2>
                  <p>{workspace.slug}</p>
                </div>
                <StatusBadge tone={workspace.disabled ? 'error' : 'success'}
                  label={workspace.disabled ? labels.disabled : labels.enabled} />
              </div>
              <p>{labels.plan} · {workspace.plan_id ?? '—'} {workspace.plan_version != null && 'v' + workspace.plan_version} · {workspace.status}</p>
              {workspace.trial_ends_at && <p>{labels.trial} · {formatDateTimeIST(workspace.trial_ends_at, locale)}</p>}
              {workspace.paid_through && <p>{labels.paid} · {formatDateTimeIST(workspace.paid_through, locale)}</p>}
              <details>
                <summary className="cursor-pointer py-2 font-medium">{labels.modules} ({workspace.features.length})</summary>
                {workspace.features.map(feature => {
                  const disabled = workspace.disabled_features.includes(feature)
                  return (
                    <div key={feature} className="flex flex-wrap items-center justify-between gap-2 py-1">
                      <span>{feature} · {disabled ? labels.disabled : labels.enabled}</span>
                      {actionButton(workspace, { kind: disabled ? 'enable_feature' : 'disable_feature', feature })}
                    </div>
                  )
                })}
              </details>
              <div className="flex flex-wrap gap-2">
                {actionButton(workspace, { kind: 'diagnose' })}
                {actionButton(workspace, { kind: workspace.disabled ? 'enable' : 'disable' })}
              </div>
            </article>
          ))}
          {overview.matched > pageSize && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button variant="secondary" disabled={page === 1}
                onClick={() => reload({ ...query, page: page - 1 })}>{labels.previous}</Button>
              <span>{offset + 1}–{offset + overview.workspaces.length} / {overview.matched}</span>
              <Button variant="secondary" disabled={offset + pageSize >= overview.matched}
                onClick={() => reload({ ...query, page: page + 1 })}>{labels.next}</Button>
            </div>
          )}
        </>
      )}
      {selection && (
        <Dialog open onClose={close} title={labels[selection.action.kind]}
          description={[selection.workspace.name, selection.workspace.slug,
            'feature' in selection.action && selection.action.feature].filter(Boolean).join(' · ')}>
          <form className="space-y-4" onSubmit={event => { event.preventDefault(); void confirm() }}>
            {selection.action.kind === 'disable_feature' && selection.action.feature === 'inventory' && (
              <p role="alert" className="font-medium">{labels.inventoryWarning}</p>
            )}
            <TextField label={labels.reason} hint={labels.hint} value={reason} disabled={saving}
              required minLength={5} maxLength={300} onChange={e => setReason(e.target.value)} />
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary" disabled={saving} onClick={close}>{t(locale, 'common.cancel')}</Button>
              <Button type="submit" variant={selection.action.kind.startsWith('disable') ? 'danger' : 'primary'}
                loading={saving} disabled={saving || reason.trim().length < 5}>{labels.confirm}</Button>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  )
}
