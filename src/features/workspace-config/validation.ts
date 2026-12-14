import type {
  WorkspaceConfigurationSelection,
  WorkspaceRegistry,
} from './types'

export function getDefaultWorkspaceSelection(
  registry: WorkspaceRegistry,
  industryId: string,
): WorkspaceConfigurationSelection {
  const industryModules = registry.industryModules.filter(item => item.industry_id === industryId)
  const allowed = new Set(industryModules.map(item => item.module_id))
  const moduleById = new Map(registry.modules.map(module => [module.module_id, module]))
  const moduleIds = industryModules
    .filter(item => item.enabled_by_default || item.is_required)
    .filter(item => moduleById.get(item.module_id)?.lifecycle !== 'planned')
    .map(item => item.module_id)
  const enabled = new Set(moduleIds)
  const widgetIds = registry.dashboardWidgets
    .filter(widget => allowed.has(widget.module_id) && enabled.has(widget.module_id)
      && widget.enabled_by_default && widget.lifecycle !== 'planned')
    .map(widget => widget.widget_id)

  return { industryId, moduleIds, widgetIds }
}

export function validateWorkspaceSelection(
  registry: WorkspaceRegistry,
  selection: WorkspaceConfigurationSelection,
): string[] {
  const errors: string[] = []
  const industry = registry.industries.find(item => item.industry_id === selection.industryId)
  if (!industry || industry.lifecycle !== 'available') {
    return ['This industry is not available yet.']
  }

  if (new Set(selection.moduleIds).size !== selection.moduleIds.length) {
    errors.push('A module cannot be selected more than once.')
  }
  if (new Set(selection.widgetIds).size !== selection.widgetIds.length) {
    errors.push('A dashboard widget cannot be selected more than once.')
  }

  const allowed = new Set(
    registry.industryModules
      .filter(item => item.industry_id === selection.industryId)
      .map(item => item.module_id),
  )
  const selected = new Set(selection.moduleIds)
  const moduleById = new Map(registry.modules.map(item => [item.module_id, item]))

  for (const moduleId of selection.moduleIds) {
    const module = moduleById.get(moduleId)
    if (!allowed.has(moduleId) || !module || module.lifecycle === 'planned') {
      errors.push(`${module?.name || moduleId} is unavailable for this industry.`)
    }
  }

  for (const module of registry.industryModules) {
    if (module.industry_id === selection.industryId && module.is_required && !selected.has(module.module_id)) {
      errors.push(`${moduleById.get(module.module_id)?.name || module.module_id} is required.`)
    }
  }

  for (const dependency of registry.moduleDependencies) {
    if (selected.has(dependency.module_id) && !selected.has(dependency.dependency_module_id)) {
      const moduleName = moduleById.get(dependency.module_id)?.name || dependency.module_id
      const dependencyName = moduleById.get(dependency.dependency_module_id)?.name || dependency.dependency_module_id
      errors.push(`${moduleName} requires ${dependencyName}.`)
    }
  }

  const widgetById = new Map(registry.dashboardWidgets.map(item => [item.widget_id, item]))
  for (const widgetId of selection.widgetIds) {
    const widget = widgetById.get(widgetId)
    if (!widget || widget.lifecycle === 'planned' || moduleById.get(widget.module_id)?.lifecycle === 'planned'
      || !selected.has(widget.module_id) || !allowed.has(widget.module_id)) {
      errors.push(`${widget?.name || widgetId} requires an enabled module for this industry.`)
    }
  }

  return [...new Set(errors)]
}
