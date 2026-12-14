import { describe, expect, it } from 'vitest'
import { FileText } from 'lucide-react'
import type { WorkspaceConfigurationData } from './types'
import type { NavigationModuleScreenProps } from './navigation'
import { getDashboardWidgetIds, getNavigationItems, navigationAdapters } from './navigation'

function DocumentsScreen(_props: NavigationModuleScreenProps) { return null }

function workspace(overrides: Partial<WorkspaceConfigurationData['configuration']> = {}): WorkspaceConfigurationData {
  const modules: WorkspaceConfigurationData['registry']['modules'] = [
    { module_id: 'core.dashboard', name: 'Overview', description: 'Workspace overview.', lifecycle: 'available', navigation_key: 'dashboard', navigation_group: 'primary', required_roles: [], capabilities: ['dashboard.view'], configuration_needs: [], is_core: true, sort_order: 0 },
    { module_id: 'mobile_shop.inventory_demo', name: 'Inventory', description: 'Inventory screen.', lifecycle: 'demo', navigation_key: 'inventory', navigation_group: 'primary', required_roles: [], capabilities: ['inventory.demo'], configuration_needs: ['branch.context'], is_core: false, sort_order: 10 },
    { module_id: 'core.workspace_configuration', name: 'Configuration', description: 'Manage workspace.', lifecycle: 'available', navigation_key: 'workspace-config', navigation_group: 'general', required_roles: ['owner', 'admin'], capabilities: ['workspace.configuration.manage'], configuration_needs: [], is_core: true, sort_order: 20 },
    { module_id: 'future.unavailable_route', name: 'Unavailable', description: 'No adapter.', lifecycle: 'available', navigation_key: 'future-route', navigation_group: 'primary', required_roles: [], capabilities: [], configuration_needs: [], is_core: false, sort_order: 30 },
    { module_id: 'future.planned', name: 'Planned', description: 'Not available.', lifecycle: 'planned', navigation_key: 'help', navigation_group: 'general', required_roles: [], capabilities: [], configuration_needs: [], is_core: false, sort_order: 40 },
  ]
  return {
    registry: {
      industries: [{ industry_id: 'mobile_shop', name: 'Mobile shop', description: '', lifecycle: 'available', sort_order: 1 }],
      modules,
      industryModules: modules.map(module => ({ industry_id: 'mobile_shop', module_id: module.module_id, enabled_by_default: true, is_required: false, sort_order: module.sort_order })),
      moduleDependencies: [],
      dashboardWidgets: [
        { widget_id: 'mobile_shop.sales_summary', name: 'Sales', description: '', module_id: 'mobile_shop.inventory_demo', lifecycle: 'demo', enabled_by_default: true, sort_order: 1 },
        { widget_id: 'future.unrendered', name: 'Unrendered', description: '', module_id: 'mobile_shop.inventory_demo', lifecycle: 'available', enabled_by_default: true, sort_order: 2 },
      ],
    },
    configuration: {
      organization_id: 'org-a', industry_id: 'mobile_shop', schema_version: 1, revision: 1,
      updated_by: null, updated_at: '2026-12-09T00:00:00Z',
      enabled_module_ids: ['core.dashboard', 'mobile_shop.inventory_demo', 'core.workspace_configuration', 'future.unavailable_route', 'future.planned'],
      dashboard_widget_ids: ['mobile_shop.sales_summary', 'future.unrendered'],
      ...overrides,
    },
  }
}

describe('getNavigationItems', () => {
  it('derives items from enabled modules, industry membership, lifecycle and user roles', () => {
    const items = getNavigationItems(workspace(), 'staff')
    expect(items.map(item => item.moduleId)).toEqual(['core.dashboard', 'mobile_shop.inventory_demo'])
    expect(items[1].hash).toBe('inventory')
  })

  it('does not create routes for modules without a frontend adapter or modules outside the industry', () => {
    const data = workspace()
    data.registry.industryModules = data.registry.industryModules.filter(item => item.module_id !== 'future.unavailable_route')
    expect(getNavigationItems(data, 'owner').map(item => item.moduleId)).not.toContain('future.unavailable_route')
    expect(getNavigationItems(workspace(), 'owner').map(item => item.moduleId)).not.toContain('future.unavailable_route')
    expect(getNavigationItems(workspace(), 'owner').map(item => item.moduleId)).not.toContain('future.planned')
  })

  it('filters modules that the active workspace subscription does not entitle', () => {
    const data = workspace()
    data.entitled_module_ids = ['core.dashboard', 'core.workspace_configuration']
    expect(getNavigationItems(data, 'owner').map(item => item.moduleId)).toEqual(['core.dashboard'])
  })

  it('supports a new registry module through an explicit adapter without changing the ShopSection list', () => {
    const data = workspace({ enabled_module_ids: ['core.dashboard', 'future.documents'] })
    data.registry.modules.push({
      module_id: 'future.documents', name: 'Documents', description: 'Business documents.', lifecycle: 'available',
      navigation_key: 'documents', navigation_group: 'general', required_roles: ['owner'],
      capabilities: ['documents.read'], configuration_needs: ['organization.profile'], is_core: false, sort_order: 50,
    })
    data.registry.industryModules.push({ industry_id: 'mobile_shop', module_id: 'future.documents', enabled_by_default: false, is_required: false, sort_order: 50 })
    const adapter = {
      moduleId: 'future.documents', navigationKey: 'documents', hash: 'documents', icon: FileText,
      screen: { kind: 'custom' as const, component: DocumentsScreen },
      legacy: { name: 'Documents', description: 'Documents screen.', group: 'general' as const, sortOrder: 50 },
    }
    expect(getNavigationItems(data, 'owner', false, [...navigationAdapters, adapter]).map(item => item.moduleId))
      .toEqual(['core.dashboard', 'future.documents'])
    expect(getNavigationItems(data, 'staff', false, [...navigationAdapters, adapter]).map(item => item.moduleId))
      .toEqual(['core.dashboard'])
  })

  it('preserves legacy navigation and route hashes when configuration is not supplied', () => {
    const items = getNavigationItems(undefined, 'owner', true)
    expect(items.map(item => item.hash)).toContain('stock-in')
    expect(items.map(item => item.name)).toContain('Stock In')
  })

  it('shows only enabled configured dashboard widgets with an implemented renderer', () => {
    expect(getDashboardWidgetIds(workspace())).toEqual(['mobile_shop.sales_summary'])
    const data = workspace({ enabled_module_ids: ['core.dashboard'] })
    expect(getDashboardWidgetIds(data)).toEqual([])
  })
})
