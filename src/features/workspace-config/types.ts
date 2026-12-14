import type { OrgRole } from '../../types/database'

export type RegistryLifecycle = 'available' | 'demo' | 'planned'
export type IndustryLifecycle = 'available' | 'planned'
export type NavigationGroup = 'primary' | 'general'

export interface IndustryDefinition {
  industry_id: string
  name: string
  description: string
  lifecycle: IndustryLifecycle
  sort_order: number
}

export interface ModuleDefinition {
  module_id: string
  name: string
  description: string
  lifecycle: RegistryLifecycle
  navigation_key: string | null
  navigation_group: NavigationGroup | null
  required_roles: OrgRole[]
  /** Declarative product capabilities; never grants access by itself. */
  capabilities: string[]
  /** Configuration values a tenant must provide before this module is operational. */
  configuration_needs: string[]
  is_core: boolean
  sort_order: number
}

export interface IndustryModuleDefinition {
  industry_id: string
  module_id: string
  enabled_by_default: boolean
  is_required: boolean
  sort_order: number
}

export interface ModuleDependency {
  module_id: string
  dependency_module_id: string
}

export interface DashboardWidgetDefinition {
  widget_id: string
  name: string
  description: string
  module_id: string
  lifecycle: RegistryLifecycle
  enabled_by_default: boolean
  sort_order: number
}

export interface WorkspaceRegistry {
  industries: IndustryDefinition[]
  modules: ModuleDefinition[]
  industryModules: IndustryModuleDefinition[]
  moduleDependencies: ModuleDependency[]
  dashboardWidgets: DashboardWidgetDefinition[]
}

export interface OrganizationWorkspaceConfiguration {
  organization_id: string
  industry_id: string
  schema_version: number
  revision: number
  updated_by: string | null
  updated_at: string
  enabled_module_ids: string[]
  dashboard_widget_ids: string[]
}

export interface WorkspaceConfigurationSelection {
  industryId: string
  moduleIds: string[]
  widgetIds: string[]
}

export interface WorkspaceConfigurationData {
  registry: WorkspaceRegistry
  configuration: OrganizationWorkspaceConfiguration
  /** Server-authorized plan applications for presentation filtering; database policies remain authoritative. */
  entitled_module_ids?: string[]
}

export function roleCanConfigureWorkspace(role: OrgRole): boolean {
  return role === 'owner' || role === 'admin'
}
