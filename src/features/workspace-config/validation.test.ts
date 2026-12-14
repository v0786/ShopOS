import { describe, expect, it } from 'vitest'
import type { WorkspaceRegistry } from './types'
import { validateWorkspaceSelection } from './validation'

const registry: WorkspaceRegistry = {
  industries: [
    { industry_id: 'retail', name: 'Retail', description: '', lifecycle: 'available', sort_order: 1 },
    { industry_id: 'clinic', name: 'Clinic', description: '', lifecycle: 'planned', sort_order: 2 },
  ],
  modules: [
    { module_id: 'core.dashboard', name: 'Dashboard', description: '', lifecycle: 'available', navigation_key: 'dashboard', navigation_group: 'primary', required_roles: [], capabilities: ['dashboard.view'], configuration_needs: [], is_core: true, sort_order: 0 },
    { module_id: 'core.catalog', name: 'Catalog', description: '', lifecycle: 'available', navigation_key: null, navigation_group: null, required_roles: [], capabilities: ['catalog.read'], configuration_needs: ['organization.profile'], is_core: true, sort_order: 10 },
    { module_id: 'core.inventory', name: 'Inventory', description: '', lifecycle: 'available', navigation_key: 'inventory', navigation_group: 'primary', required_roles: ['owner', 'admin'], capabilities: ['inventory.view'], configuration_needs: ['branch.context'], is_core: true, sort_order: 20 },
    { module_id: 'future.module', name: 'Future module', description: '', lifecycle: 'available', navigation_key: null, navigation_group: null, required_roles: [], capabilities: [], configuration_needs: [], is_core: false, sort_order: 25 },
    { module_id: 'industry.expiry', name: 'Expiry', description: '', lifecycle: 'planned', navigation_key: null, navigation_group: null, required_roles: [], capabilities: [], configuration_needs: [], is_core: false, sort_order: 30 },
  ],
  industryModules: [
    { industry_id: 'retail', module_id: 'core.dashboard', enabled_by_default: true, is_required: true, sort_order: 0 },
    { industry_id: 'retail', module_id: 'core.catalog', enabled_by_default: true, is_required: true, sort_order: 10 },
    { industry_id: 'retail', module_id: 'core.inventory', enabled_by_default: false, is_required: false, sort_order: 20 },
    { industry_id: 'retail', module_id: 'industry.expiry', enabled_by_default: false, is_required: false, sort_order: 30 },
  ],
  moduleDependencies: [{ module_id: 'core.inventory', dependency_module_id: 'core.catalog' }],
  dashboardWidgets: [
    { widget_id: 'dashboard.summary', name: 'Summary', description: '', module_id: 'core.dashboard', lifecycle: 'available', enabled_by_default: true, sort_order: 0 },
    { widget_id: 'inventory.expiry', name: 'Expiry', description: '', module_id: 'core.inventory', lifecycle: 'planned', enabled_by_default: false, sort_order: 10 },
    { widget_id: 'future.widget', name: 'Future widget', description: '', module_id: 'future.module', lifecycle: 'available', enabled_by_default: false, sort_order: 20 },
  ],
}

describe('validateWorkspaceSelection', () => {
  it('accepts valid enabled modules and widgets', () => {
    expect(validateWorkspaceSelection(registry, {
      industryId: 'retail',
      moduleIds: ['core.dashboard', 'core.catalog', 'core.inventory'],
      widgetIds: ['dashboard.summary'],
    })).toEqual([])
  })

  it('rejects unavailable industries, duplicate selections and required module omission', () => {
    expect(validateWorkspaceSelection(registry, { industryId: 'clinic', moduleIds: [], widgetIds: [] })).toContain('This industry is not available yet.')
    const errors = validateWorkspaceSelection(registry, {
      industryId: 'retail',
      moduleIds: ['core.dashboard', 'core.dashboard'],
      widgetIds: ['dashboard.summary', 'dashboard.summary'],
    })
    expect(errors).toContain('A module cannot be selected more than once.')
    expect(errors).toContain('A dashboard widget cannot be selected more than once.')
    expect(errors).toContain('Catalog is required.')
  })

  it('rejects modules outside the industry, planned modules and missing dependencies', () => {
    const errors = validateWorkspaceSelection(registry, {
      industryId: 'retail',
      moduleIds: ['core.dashboard', 'industry.expiry', 'core.inventory'],
      widgetIds: [],
    })
    expect(errors).toContain('Expiry is unavailable for this industry.')
    expect(errors).toContain('Inventory requires Catalog.')
  })

  it('rejects widgets for disabled modules and planned widgets', () => {
    const errors = validateWorkspaceSelection(registry, {
      industryId: 'retail',
      moduleIds: ['core.dashboard', 'core.catalog'],
      widgetIds: ['inventory.expiry'],
    })
    expect(errors).toContain('Expiry requires an enabled module for this industry.')
    const wrongIndustry = validateWorkspaceSelection(registry, {
      industryId: 'retail',
      moduleIds: ['core.dashboard', 'core.catalog'],
      widgetIds: ['future.widget'],
    })
    expect(wrongIndustry).toContain('Future widget requires an enabled module for this industry.')
  })
})
