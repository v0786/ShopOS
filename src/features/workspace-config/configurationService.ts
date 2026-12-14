import { supabase } from '../../lib/supabase'
import type {
  DashboardWidgetDefinition,
  IndustryDefinition,
  IndustryModuleDefinition,
  ModuleDefinition,
  ModuleDependency,
  OrganizationWorkspaceConfiguration,
  WorkspaceConfigurationData,
  WorkspaceConfigurationSelection,
  WorkspaceRegistry,
} from './types'

function throwOnError(error: { message: string } | null): void {
  if (error) throw new Error(error.message)
}

export const configurationService = {
  async getRegistry(): Promise<WorkspaceRegistry> {
    const [industries, modules, industryModules, moduleDependencies, dashboardWidgets] = await Promise.all([
      supabase.from('ubos_industries').select('*').order('sort_order'),
      supabase.from('ubos_modules').select('*').order('sort_order'),
      supabase.from('ubos_industry_modules').select('*').order('sort_order'),
      supabase.from('ubos_module_dependencies').select('*'),
      supabase.from('ubos_dashboard_widgets').select('*').order('sort_order'),
    ])

    throwOnError(industries.error)
    throwOnError(modules.error)
    throwOnError(industryModules.error)
    throwOnError(moduleDependencies.error)
    throwOnError(dashboardWidgets.error)

    return {
      industries: (industries.data || []) as IndustryDefinition[],
      modules: (modules.data || []) as ModuleDefinition[],
      industryModules: (industryModules.data || []) as IndustryModuleDefinition[],
      moduleDependencies: (moduleDependencies.data || []) as ModuleDependency[],
      dashboardWidgets: (dashboardWidgets.data || []) as DashboardWidgetDefinition[],
    }
  },

  async getForOrganization(organizationId: string): Promise<OrganizationWorkspaceConfiguration> {
    const [configuration, modules, widgets] = await Promise.all([
      supabase
        .from('organization_configurations')
        .select('organization_id,industry_id,schema_version,revision,updated_by,updated_at')
        .eq('organization_id', organizationId)
        .single(),
      supabase
        .from('organization_enabled_modules')
        .select('module_id')
        .eq('organization_id', organizationId)
        .order('sort_order'),
      supabase
        .from('organization_dashboard_widgets')
        .select('widget_id')
        .eq('organization_id', organizationId)
        .order('sort_order'),
    ])

    throwOnError(configuration.error)
    throwOnError(modules.error)
    throwOnError(widgets.error)

    return {
      ...(configuration.data as Omit<OrganizationWorkspaceConfiguration, 'enabled_module_ids' | 'dashboard_widget_ids'>),
      enabled_module_ids: (modules.data || []).map(row => row.module_id),
      dashboard_widget_ids: (widgets.data || []).map(row => row.widget_id),
    }
  },

  async loadForOrganization(organizationId: string): Promise<WorkspaceConfigurationData> {
    const [registry, configuration] = await Promise.all([
      this.getRegistry(),
      this.getForOrganization(organizationId),
    ])
    const entitlements = await Promise.all(registry.modules.map(async module => {
      const { data, error } = await supabase.rpc('can_access_workspace_application', {
        p_organization_id: organizationId,
        p_application_id: module.module_id,
      })
      throwOnError(error)
      return data ? module.module_id : null
    }))
    return { registry, configuration, entitled_module_ids: entitlements.filter((moduleId): moduleId is string => moduleId !== null) }
  },

  async update(
    organizationId: string,
    selection: WorkspaceConfigurationSelection,
    expectedRevision: number,
  ): Promise<OrganizationWorkspaceConfiguration> {
    const { error } = await supabase.rpc('configure_organization_workspace', {
      p_organization_id: organizationId,
      p_industry_id: selection.industryId,
      p_module_ids: selection.moduleIds,
      p_widget_ids: selection.widgetIds,
      p_expected_revision: expectedRevision,
    })
    throwOnError(error)
    return this.getForOrganization(organizationId)
  },
}
