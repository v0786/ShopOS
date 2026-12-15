// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { describe, expect, it, vi, afterEach } from 'vitest'
import { Dashboard } from './Dashboard'
import type { Organization, Store } from '../types/database'
import type { WorkspaceConfigurationData } from '../features/workspace-config/types'
import { FileText } from 'lucide-react'
import { navigationAdapters } from '../features/workspace-config/navigation'
import type { NavigationModuleScreenProps } from '../features/workspace-config/navigation'

function DocumentsModule({ organizationId }: NavigationModuleScreenProps) {
  return <h2>Documents for {organizationId}</h2>
}

describe('Dashboard Component', () => {
  afterEach(() => {
    cleanup()
  })

  const mockOrgs: Organization[] = [
    {
      id: 'org-1',
      name: 'Apex Mobiles',
      slug: 'apex-mobiles',
      created_by: 'user-1',
      created_at: '2026-10-13T00:00:00Z',
      updated_at: '2026-10-13T00:00:00Z',
    },
    {
      id: 'org-2',
      name: 'Star Cellular',
      slug: 'star-cellular',
      created_by: 'user-2',
      created_at: '2026-10-13T00:00:00Z',
      updated_at: '2026-10-13T00:00:00Z',
    },
  ]

  const mockStores: Store[] = [
    {
      id: 'store-1',
      organization_id: 'org-1',
      name: 'Apex Downtown',
      code: 'APEX-DT',
      address: '12 MG Road',
      phone: '+918012345678',
      is_active: true,
      created_at: '2026-10-13T00:00:00Z',
      updated_at: '2026-10-13T00:00:00Z',
    },
    {
      id: 'store-2',
      organization_id: 'org-1',
      name: 'Apex West',
      code: 'APEX-WST',
      address: '45 Indiranagar',
      phone: '+918012345679',
      is_active: true,
      created_at: '2026-10-13T00:00:00Z',
      updated_at: '2026-10-13T00:00:00Z',
    },
  ]

  it('renders organization and store selectors with accessible labels', () => {
    const handleSelectOrg = vi.fn()
    const handleSelectStore = vi.fn()

    render(
      <Dashboard
        organizations={mockOrgs}
        activeOrganization={mockOrgs[0]}
        stores={mockStores}
        activeStore={mockStores[0]}
        onSelectOrganization={handleSelectOrg}
        onSelectStore={handleSelectStore}
      />
    )

    const orgSelect = screen.getByLabelText(/active organization/i) as HTMLSelectElement
    expect(orgSelect).toBeDefined()
    expect(orgSelect.value).toBe('org-1')

    const storeSelect = screen.getByLabelText(/active store/i) as HTMLSelectElement
    expect(storeSelect).toBeDefined()
    expect(storeSelect.value).toBe('store-1')

    expect(screen.getByRole('heading', { level: 1, name: 'Welcome, there' })).toBeDefined()
    expect(screen.getAllByText(/Apex Mobiles/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Apex Downtown/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/APEX-DT/i).length).toBeGreaterThan(0)
  })

  it('calls onSelectStore when switching store', () => {
    const handleSelectOrg = vi.fn()
    const handleSelectStore = vi.fn()

    render(
      <Dashboard
        organizations={mockOrgs}
        activeOrganization={mockOrgs[0]}
        stores={mockStores}
        activeStore={mockStores[0]}
        onSelectOrganization={handleSelectOrg}
        onSelectStore={handleSelectStore}
      />
    )

    const switchBtn = screen.getByRole('button', { name: /switch store/i })
    fireEvent.click(switchBtn)

    expect(handleSelectStore).toHaveBeenCalledWith('store-2')
  })

  it('calls onSelectOrganization when organization dropdown changes', () => {
    const handleSelectOrg = vi.fn()
    const handleSelectStore = vi.fn()

    render(
      <Dashboard
        organizations={mockOrgs}
        activeOrganization={mockOrgs[0]}
        stores={mockStores}
        activeStore={mockStores[0]}
        onSelectOrganization={handleSelectOrg}
        onSelectStore={handleSelectStore}
      />
    )

    const orgSelect = screen.getByLabelText(/active organization/i)
    fireEvent.change(orgSelect, { target: { value: 'org-2' } })

    expect(handleSelectOrg).toHaveBeenCalledWith('org-2')
  })

  it('renders registry-enabled navigation and rejects a direct hash to a disabled module', async () => {
    window.location.hash = '#inventory'
    const modules: WorkspaceConfigurationData['registry']['modules'] = [
      { module_id: 'core.dashboard', name: 'Overview', description: 'Business overview.', lifecycle: 'available', navigation_key: 'dashboard', navigation_group: 'primary', required_roles: [], capabilities: ['dashboard.view'], configuration_needs: [], is_core: true, sort_order: 0 },
      { module_id: 'mobile_shop.inventory_demo', name: 'Inventory', description: 'Demo inventory.', lifecycle: 'demo', navigation_key: 'inventory', navigation_group: 'primary', required_roles: ['owner'], capabilities: ['inventory.demo'], configuration_needs: ['branch.context'], is_core: false, sort_order: 10 },
    ]
    const configuration: WorkspaceConfigurationData = {
      registry: {
        industries: [{ industry_id: 'mobile_shop', name: 'Mobile shop', description: '', lifecycle: 'available', sort_order: 1 }],
        modules,
        industryModules: modules.map(module => ({ industry_id: 'mobile_shop', module_id: module.module_id, enabled_by_default: true, is_required: false, sort_order: module.sort_order })),
        moduleDependencies: [],
        dashboardWidgets: [],
      },
      configuration: {
        organization_id: 'org-1', industry_id: 'mobile_shop', schema_version: 1, revision: 1,
        updated_by: null, updated_at: '2026-12-09T00:00:00Z',
        enabled_module_ids: ['core.dashboard'], dashboard_widget_ids: [],
      },
    }

    render(
      <Dashboard
        userRole="owner"
        organizations={mockOrgs}
        activeOrganization={mockOrgs[0]}
        stores={mockStores}
        activeStore={mockStores[0]}
        workspaceConfigurationState={{ status: 'ready', data: configuration }}
        onSelectOrganization={vi.fn()}
        onSelectStore={vi.fn()}
      />,
    )

    expect(screen.getByRole('button', { name: 'Overview' })).toBeDefined()
    expect(screen.queryByRole('button', { name: 'Inventory' })).toBeNull()
    await screen.findByRole('heading', { level: 1, name: 'Welcome, there' })
    expect(window.location.hash).toBe('#dashboard')
  })

  it('opens an added module through its frontend screen adapter and preserves route hashes', () => {
    window.location.hash = '#dashboard'
    const modules: WorkspaceConfigurationData['registry']['modules'] = [
      { module_id: 'core.dashboard', name: 'Overview', description: 'Business overview.', lifecycle: 'available', navigation_key: 'dashboard', navigation_group: 'primary', required_roles: [], capabilities: ['dashboard.view'], configuration_needs: [], is_core: true, sort_order: 0 },
      { module_id: 'future.documents', name: 'Documents', description: 'Tenant documents.', lifecycle: 'available', navigation_key: 'documents', navigation_group: 'general', required_roles: ['owner'], capabilities: ['documents.read'], configuration_needs: ['organization.profile'], is_core: false, sort_order: 50 },
    ]
    const config: WorkspaceConfigurationData = {
      registry: {
        industries: [{ industry_id: 'mobile_shop', name: 'Mobile shop', description: '', lifecycle: 'available', sort_order: 1 }],
        modules,
        industryModules: modules.map(module => ({ industry_id: 'mobile_shop', module_id: module.module_id, enabled_by_default: true, is_required: false, sort_order: module.sort_order })),
        moduleDependencies: [], dashboardWidgets: [],
      },
      configuration: {
        organization_id: 'org-1', industry_id: 'mobile_shop', schema_version: 1, revision: 1,
        updated_by: null, updated_at: '2026-12-10T00:00:00Z',
        enabled_module_ids: modules.map(module => module.module_id), dashboard_widget_ids: [],
      },
    }
    const adapter = {
      moduleId: 'future.documents', navigationKey: 'documents', hash: 'documents', icon: FileText,
      screen: { kind: 'custom' as const, component: DocumentsModule },
      legacy: { name: 'Documents', description: 'Tenant documents.', group: 'general' as const, sortOrder: 50 },
    }
    const dashboard = render(
      <Dashboard
        userRole="owner"
        organizations={mockOrgs}
        activeOrganization={mockOrgs[0]}
        stores={mockStores}
        activeStore={mockStores[0]}
        workspaceConfigurationState={{ status: 'ready', data: config }}
        navigationAdapterRegistry={[...navigationAdapters, adapter]}
        onSelectOrganization={vi.fn()}
        onSelectStore={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Documents' }))
    expect(window.location.hash).toBe('#documents')
    expect(screen.getByRole('heading', { level: 1, name: 'Documents' })).toBeDefined()
    expect(screen.getByRole('heading', { level: 2, name: 'Documents for org-1' })).toBeDefined()

    dashboard.unmount()
    window.location.hash = '#documents'
    render(
      <Dashboard
        userRole="owner"
        organizations={mockOrgs}
        activeOrganization={mockOrgs[0]}
        stores={mockStores}
        activeStore={mockStores[0]}
        workspaceConfigurationState={{ status: 'ready', data: config }}
        navigationAdapterRegistry={[...navigationAdapters, adapter]}
        onSelectOrganization={vi.fn()}
        onSelectStore={vi.fn()}
      />,
    )
    expect(screen.getByRole('heading', { level: 2, name: 'Documents for org-1' })).toBeDefined()
  })
})
