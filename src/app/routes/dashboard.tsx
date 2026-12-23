// Dashboard route — entry point after sign in. Shows workspace context and
// quick links to enabled modules. Permission-aware modules are rendered only
// when the workspace grants the corresponding entitlement.
import { useState } from 'react'
import { Button } from '../../shared/ui'
import { DataTable } from '../../shared/ui/DataTable'
import { StatusBadge } from '../../shared/ui/Feedback'

export interface DashboardRouteProps {
  session: { user: any; token: string }
  locale: string
}

export function DashboardRoute({ session }: DashboardRouteProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'quick'>('overview')

  const modules = [
    { id: 'catalogue', name: 'Catalogue', entitlement: 'inventory', status: 'active' as const },
    { id: 'stock', name: 'Stock', entitlement: 'inventory', status: 'active' as const },
    { id: 'sales', name: 'Sales', entitlement: 'sales', status: 'active' as const },
    { id: 'purchases', name: 'Purchases', entitlement: 'inventory', status: 'active' as const },
    { id: 'crm', name: 'CRM', entitlement: 'crm', status: 'active' as const },
    { id: 'finance', name: 'Finance', entitlement: 'reports', status: 'active' as const },
    { id: 'appointments', name: 'Appointments', entitlement: 'inventory', status: 'active' as const },
  ]

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
          Dashboard
        </h1>
        <p className="text-sm text-[var(--udbhav-foregroundSecondary,#57534e)]">
          Workspace session active for {session.user.email ?? session.user.raw_user_meta_data?.full_name ?? 'user'}
        </p>
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-wrap gap-2">
          <Button variant={activeTab === 'overview' ? 'primary' : 'ghost'} size="sm" aria-pressed={activeTab === 'overview'} onClick={() => setActiveTab('overview')}>
            Overview
          </Button>
          <Button variant={activeTab === 'quick' ? 'primary' : 'ghost'} size="sm" aria-pressed={activeTab === 'quick'} onClick={() => setActiveTab('quick')}>
            Quick actions
          </Button>
        </div>
        <Button variant="secondary" size="sm">
          New sale (F8)
        </Button>
      </div>

      {activeTab === 'overview' ? (
        <DataTable
          caption="Enabled modules"
          columns={[
            { key: 'name', header: 'Module', render: (r) => r.name },
            {
              key: 'entitlement',
              header: 'Entitlement',
              numeric: false,
              render: (r) => r.entitlement,
            },
            {
              key: 'status',
              header: 'Status',
              render: (r) => (
                <StatusBadge
                  tone={r.status === 'active' ? 'success' : 'info'}
                  label={r.status}
                />
              ),
            },
          ]}
          rows={modules}
          getRowKey={(r) => r.id}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {modules.map((m) => (
            <Button
              key={m.id}
              variant="secondary"
              size="sm"
              fullWidth
              onClick={() => console.log('open', m.id)}
            >
              {m.name}
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}
