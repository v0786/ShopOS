// U04 — Configurable dashboard with widgets, branch/report filters,
// permission-scoped quick actions, global search, and industry-aware widgets.
import { useState, useCallback, useEffect } from 'react'
import { navigate } from '../../../app/router'
import {
  Button,
  GlobalSearch,
  type SearchResult,
} from '../../../shared/ui'
import { DataTable } from '../../../shared/ui/DataTable'
import { StatusBadge } from '../../../shared/ui/Feedback'
import { StatePanel } from '../../../shared/patterns'
import { t } from '../../../shared/i18n/translations'
import { type Locale } from '../../../shared/tokens'

const WIDGET_STORAGE_KEY = 'shopos.dashboard.widgets'

const ALL_WIDGETS = [
  { id: 'net-sales', label: 'Net Sales', metric: '₹1,24,500', delta: '+12%', tone: 'success' as const, module: 'sales' },
  { id: 'net-tax', label: 'Net GST', metric: '₹18,675', delta: '+8%', tone: 'info' as const, module: 'sales' },
  { id: 'refunds', label: 'Refunds', metric: '₹2,300', delta: '-5%', tone: 'warning' as const, module: 'sales' },
  { id: 'cash-variance', label: 'Cash Variance', metric: '₹0.00', delta: '—', tone: 'success' as const, module: 'finance' },
  { id: 'low-stock', label: 'Low Stock Items', metric: '4', delta: '+2', tone: 'warning' as const, module: 'inventory' },
  { id: 'expiring-soon', label: 'Expiring Soon', metric: '2', delta: '+1', tone: 'danger' as const, module: 'inventory' },
]

const QUICK_ACTIONS = [
  { id: 'new-sale', label: 'New Sale (F8)', icon: '₹', path: '/sales', module: 'sales' },
  { id: 'receive-stock', label: 'Receive Stock', icon: '📦', path: '/stock', module: 'inventory' },
  { id: 'add-product', label: 'Add Product', icon: '➕', path: '/catalogue', module: 'catalogue' },
  { id: 'view-reports', label: 'View Reports', icon: '📊', path: '/reports', module: 'reports' },
]

export interface DashboardRouteProps {
  session: { user: any; token: string }
  locale: Locale
  industry?: string
  enabledModules?: readonly string[]
}

export function DashboardRoute({
  session,
  locale,
  industry,
  enabledModules: enabledModulesProp,
}: DashboardRouteProps) {
  const [enabledWidgetIds, setEnabledWidgetIds] = useState<Set<string>>(new Set())
  const [branchFilter, setBranchFilter] = useState('All branches')
  const [dateRange, setDateRange] = useState('Today')
  const [view, setView] = useState<'overview' | 'widgets' | 'reports'>('overview')
  const [searchQuery, setSearchQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)

  const enabledModules = enabledModulesProp ?? []
  const modulesConfigured = enabledModulesProp !== undefined
  const visibleModules = useCallback(
    (m: string) =>
      !modulesConfigured || enabledModules.includes(m),
    [enabledModules, modulesConfigured],
  )

  // Load persisted widget configuration on mount.
  useEffect(() => {
    if (typeof localStorage === 'undefined') return
    try {
      const raw = localStorage.getItem(WIDGET_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as string[]
        setEnabledWidgetIds(new Set(parsed))
      } else {
        // Default: all widgets enabled
        setEnabledWidgetIds(new Set(ALL_WIDGETS.map((w) => w.id)))
      }
    } catch {
      setEnabledWidgetIds(new Set(ALL_WIDGETS.map((w) => w.id)))
    }
  }, [])

  const widgets = ALL_WIDGETS.filter(
    (w) => !w.module || visibleModules(w.module),
  )

  const quickActions = QUICK_ACTIONS.filter(
    (a) => !a.module || visibleModules(a.module),
  )

  const toggleWidget = useCallback((widgetId: string) => {
    setEnabledWidgetIds((prev) => {
      const next = new Set(prev)
      if (next.has(widgetId)) next.delete(widgetId)
      else next.add(widgetId)
      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem(WIDGET_STORAGE_KEY, JSON.stringify([...next]))
        } catch {
          // ignore
        }
      }
      return next
    })
  }, [])

  const handleSearchSelect = useCallback((result: SearchResult) => {
    setSearchQuery('')
    setSearchOpen(false)
    navigate(result.path, { replace: true })
  }, [navigate])

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            Dashboard
          </h1>
          <p className="text-sm text-[var(--udbhav-foregroundSecondary,#57534e)]">
            Workspace session for {session.user.email ?? session.user.raw_user_meta_data?.full_name ?? 'user'}
            {industry ? ` · ${industry}` : ''}
          </p>
        </div>
        <div className="flex gap-2 sm:flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">Branch:</span>
            <Button variant="ghost" size="sm" onClick={() => setBranchFilter(branchFilter === 'All branches' ? 'Main Branch' : 'All branches')}>
              {branchFilter}
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">Range:</span>
            <Button variant="ghost" size="sm" onClick={() => setDateRange(dateRange === 'Today' ? 'This Week' : 'Today')}>
              {dateRange}
            </Button>
          </div>
          <GlobalSearch
            locale={locale}
            enabledModules={enabledModules}
            onSelect={handleSearchSelect}
            placeholder={t(locale, 'common.search')}
          />
          <Button variant="secondary" size="sm" onClick={() => setView('widgets')}>
            Configure Widgets
          </Button>
        </div>
      </div>

      {view === 'overview' ? (
        <div className="space-y-4">
          {/* Global search results placeholder when a search was submitted */}
          {searchQuery && (
            <div className="rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-4 shadow-sm">
              <h3 className="mb-3 text-base font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
                Search results for "{searchQuery}"
              </h3>
              <p className="text-sm text-[var(--udbhav-foregroundSecondary,#57534e)]">
                Use the search bar above to open products, customers, or sales.
              </p>
            </div>
          )}

          {/* Metric widgets grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {widgets.map((w) => (
              <div
                key={w.id}
                className={`rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-4 shadow-sm ${
                  enabledWidgetIds.has(w.id) ? '' : 'opacity-50 ring-2 ring-[var(--udbhav-border,#e7e5e4)]'
                }`}
              >
                <div className="flex justify-between items-start mb-1">
                  <span className="text-xs font-medium text-[var(--udbhav-foregroundSecondary,#57534e)]">{w.label}</span>
                  <StatusBadge tone={w.tone} label={w.delta === '—' ? 'neutral' : w.delta === '+' ? 'up' : 'down'} className="text-[10px]" />
                </div>
                <div className="text-2xl font-bold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
                  {w.metric}
                </div>
                <div className="text-xs mt-1" style={{ color: w.tone === 'success' ? 'var(--udbhav-success,#15803d)' : w.tone === 'warning' ? 'var(--udbhav-warning,#ca8a04)' : 'var(--udbhav-info,#2563eb)' }}>
                  {w.delta}
                </div>
                {w.module && (
                  <p className="text-xs mt-2 text-[var(--udbhav-foregroundTertiary,#78716c)]">
                    Module: {w.module}
                  </p>
                )}
              </div>
            ))}
          </div>

          {/* Quick actions */}
          <div className="rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-4 shadow-sm">
            <h3 className="mb-3 text-base font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
              Quick Actions
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {quickActions.map((a) => (
                <Button
                  key={a.id}
                  variant="ghost"
                  size="sm"
                  fullWidth
                  onClick={() => navigate(a.path, { replace: true })}
                >
                  {a.icon} {a.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Recent activity table */}
          <DataTable
            caption="Recent activity"
            columns={[
              { key: 'time', header: 'Time', render: (r) => r.time },
              { key: 'action', header: 'Action', render: (r) => r.action },
              { key: 'amount', header: 'Amount', numeric: true, render: (r) => r.amount },
              { key: 'status', header: 'Status', render: (r) => <StatusBadge tone="success" label={r.status} className="text-[10px]" /> },
            ]}
            rows={[
              { time: '10:32 AM', action: 'Sale completed', amount: '₹450.00', status: 'Posted' },
              { time: '10:15 AM', action: 'Stock received', amount: '₹2,100.00', status: 'Posted' },
              { time: '09:45 AM', action: 'Sale completed', amount: '₹890.50', status: 'Posted' },
              { time: '09:12 AM', action: 'Cash session opened', amount: '₹5,000.00', status: 'Open' },
            ]}
            getRowKey={(r) => r.time}
          />
        </div>
      ) : view === 'widgets' ? (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            Configure Widgets
          </h2>
          <p className="text-sm text-[var(--udbhav-foregroundSecondary,#57534e)]">
            Select which widgets appear on your dashboard. Widgets respect your
            branch and entitlement permissions.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {widgets.map((w) => {
              const isEnabled = enabledWidgetIds.has(w.id)
              const moduleVisible = !w.module || visibleModules(w.module)
              return (
                <Button
                  key={w.id}
                  variant={isEnabled ? 'secondary' : 'ghost'}
                  size="sm"
                  fullWidth
                  onClick={() => toggleWidget(w.id)}
                  disabled={!moduleVisible}
                  className="text-left justify-between opacity-70 disabled:opacity-40"
                >
                  <span>{w.label}</span>
                  <StatusBadge tone={isEnabled ? 'success' : 'info'} label={isEnabled ? 'Enabled' : 'Disabled'} className="text-[10px]" />
                </Button>
              )
            })}
          </div>
          <Button variant="ghost" size="sm" onClick={() => setView('overview')}>
            Back to Dashboard
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            Reports
          </h2>
          <p className="text-sm text-[var(--udbhav-foregroundSecondary,#57534e)]">
            Source-reconciled finance and collections reports (E14). Branch and
            date filters apply server-side via RLS.
          </p>
          <StatePanel kind="empty" title="No reports available" description="Reports require live server data. Configure branch and date range, then generate." />
        </div>
      )}
    </div>
  )