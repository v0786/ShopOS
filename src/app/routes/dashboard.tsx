import { MerchantFeedback } from '../../admin/inbox/MerchantFeedback'
import { useEffect, useState } from 'react'
import { ALL_MODULES, INDUSTRIES, getDashboard, type Dashboard } from '../../modules/workspace'
import { Button, SelectField, StatusBadge, TextField } from '../../shared/ui'
import { StatePanel } from '../../shared/patterns'
import { formatDateTimeIST } from '../../shared/i18n/format'
import { t } from '../../shared/i18n/translations'
import type { Locale } from '../../shared/tokens'
import { useWorkspace } from '../providers/workspace-provider'
import { useNavigate, usePathname } from '../router'

export function DashboardRoute({ locale }: { locale: Locale }) {
  const context = useWorkspace()
  const navigate = useNavigate()
  const pathname = usePathname()
  const moduleId = pathname.startsWith('/dashboard/') ? pathname.slice('/dashboard/'.length) : ''
  const [days, setDays] = useState<1 | 7 | 30>(7)
  if (!context?.workspace) return <StatePanel kind="permissionDenied" locale={locale} />
  const { workspaces, workspace, store, select } = context
  const { organization, access } = workspace
  const industry = INDUSTRIES.find(i => i.id === workspace.industry)
  const enabled = access.has_access && store && (!moduleId || workspace.modules.includes(moduleId))

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{t(locale, 'common.dashboard')}</h1>
          <p className="text-sm">{organization.name}{industry && ' · ' + industry.label}</p>
        </div>
        <div className="flex flex-wrap gap-2 items-center text-sm">
          <MerchantFeedback key={organization.id} org={organization.id} locale={locale}/>
          <StatusBadge tone={access.has_access ? 'success' : 'warning'} label={access.status} />
          {access.trial_ends_at && <span>Trial ends {formatDateTimeIST(access.trial_ends_at, locale)}</span>}
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <SelectField label="Workspace" value={organization.id}
          options={workspaces.map(w => ({ value: w.organization.id, label: w.organization.name }))}
          onChange={event => {
            select({ organizationId: event.currentTarget.value })
            navigate('/dashboard')
          }}
        />
        <SelectField label="Branch" value={store?.id ?? ''}
          options={workspace.stores.map(s => ({ value: s.id, label: s.name }))}
          onChange={event => select({ organizationId: organization.id, storeId: event.currentTarget.value })}
        />
        <SelectField label="Report period" value={days}
          options={[{ value: '1', label: 'Today' }, { value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }]}
          onChange={event => setDays(Number(event.currentTarget.value) as 1 | 7 | 30)}
        />
      </div>
      {enabled && store ? (
        <BranchReport key={moduleId} locale={locale} organizationId={organization.id}
          storeId={store.id} days={days} moduleId={moduleId} modules={workspace.modules} />
      ) : <StatePanel kind="permissionDenied" locale={locale} />}
    </div>
  )
}

interface ReportProps {
  locale: Locale
  organizationId: string
  storeId: string
  days: 1 | 7 | 30
  moduleId: string
  modules: string[]
}

function BranchReport({ locale, organizationId, storeId, days, moduleId, modules }: ReportProps) {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<'overview' | 'quick'>('overview')
  const [draft, setDraft] = useState('')
  const [query, setQuery] = useState('')
  const [revision, reload] = useState(0)
  const [response, setResponse] = useState<{ key: string; data?: Dashboard }>()
  const key = JSON.stringify([organizationId, storeId, days, query, revision])
  useEffect(() => {
    let current = true
    void getDashboard(organizationId, storeId, days, query).then(
      data => { if (current) setResponse({ key, data }) },
      () => { if (current) setResponse({ key }) },
    )
    return () => { current = false }
  }, [organizationId, storeId, days, query, key])

  const data = response?.key === key ? response.data : undefined
  // Use workspace modules directly for selected so it's reliable regardless of RPC response timing
  const selected = modules.includes(moduleId) ? ALL_MODULES.find(item => item.id === moduleId) : undefined
  // actions for Quick actions bar - filter ALL_MODULES by what's in the workspace modules
  const actions = ALL_MODULES.filter(item => modules.includes(item.id))
  // results from dashboard RPC - fallback to empty array
  const results = data?.results ?? []
  const retry = () => reload(n => n + 1)
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button variant={activeTab === 'overview' ? 'primary' : 'ghost'} size="sm"
          aria-pressed={activeTab === 'overview'} onClick={() => setActiveTab('overview')}>Overview</Button>
        <Button variant={activeTab === 'quick' ? 'primary' : 'ghost'} size="sm"
          aria-pressed={activeTab === 'quick'} onClick={() => setActiveTab('quick')}>Quick actions</Button>
      </div>
      {response?.key !== key ? <StatePanel kind="loading" locale={locale} /> : !data ? (
        <StatePanel kind="error" locale={locale} onRetry={retry} />
      ) : activeTab === 'quick' ? (
        actions.length ? <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {actions.map(item => (
            <Button key={item.id} variant="secondary" onClick={() => {
              setActiveTab('overview')
              navigate('/dashboard/' + item.id)
            }}>View {item.label}</Button>
          ))}
        </div> : <StatePanel kind="empty" locale={locale} />
      ) : !moduleId && (
        data.widgets.length ? <dl className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {data.widgets.map(widget => (
            <div key={widget.id} className="rounded-lg p-4 border border-[var(--udbhav-border)] bg-[var(--udbhav-surface)]">
              <dt className="text-sm text-[color:var(--udbhav-foregroundSecondary)]">{widget.label}</dt>
              <dd className="text-xl font-semibold tabular-nums">{widget.value}</dd>
            </div>
          ))}
        </dl> : <StatePanel kind="empty" locale={locale} />
      )}
      <form role="search" className="grid gap-3 items-end md:grid-cols-[1fr_auto]" onSubmit={event => {
        event.preventDefault()
        setQuery(draft.trim())
        retry()
      }}>
        <TextField type="search" label={selected ? 'Search ' + selected.label : 'Global search'}
          maxLength={80} value={draft} onChange={event => setDraft(event.currentTarget.value)} />
        <Button type="submit">{t(locale, 'common.search')}</Button>
      </form>
      {data && (moduleId || query) && (
        <section aria-live="polite" className="space-y-2">
          <h2 className="font-semibold">{selected?.label ?? 'Search results'}</h2>
          {moduleId && !selected ? <StatePanel kind="permissionDenied" locale={locale} />
            : results?.length ? <ul className="divide-y">
              {results.map(row => (
                <li className="py-3" key={row.module + '/' + row.id}>
                  <span className="block text-xs text-[color:var(--udbhav-foregroundSecondary)]">
                    {ALL_MODULES.find(item => item.id === row.module)?.label}
                  </span>
                  {row.label}
                </li>
              ))}
            </ul> : <StatePanel kind="empty" locale={locale} />}
        </section>
      )}
    </div>
  )
}
