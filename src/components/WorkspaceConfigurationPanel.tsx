import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type {
  OrganizationWorkspaceConfiguration,
  WorkspaceConfigurationSelection,
  WorkspaceRegistry,
} from '../features/workspace-config/types'
import { validateWorkspaceSelection } from '../features/workspace-config/validation'
import { isDashboardWidgetSupported } from '../features/workspace-config/navigation'

export function WorkspaceConfigurationPanel({
  registry,
  configuration,
  entitledModuleIds,
  onSave,
}: {
  registry: WorkspaceRegistry
  configuration: OrganizationWorkspaceConfiguration
  entitledModuleIds?: string[]
  onSave: (selection: WorkspaceConfigurationSelection) => Promise<void>
}) {
  const [industryId, setIndustryId] = useState(configuration.industry_id)
  const [moduleIds, setModuleIds] = useState(configuration.enabled_module_ids)
  const [widgetIds, setWidgetIds] = useState(configuration.dashboard_widget_ids)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    setIndustryId(configuration.industry_id)
    setModuleIds(configuration.enabled_module_ids)
    setWidgetIds(configuration.dashboard_widget_ids)
    setError('')
    setSaved(false)
  }, [configuration])

  const selection = useMemo(() => ({ industryId, moduleIds, widgetIds }), [industryId, moduleIds, widgetIds])
  const validationErrors = useMemo(() => validateWorkspaceSelection(registry, selection), [registry, selection])
  const currentIndustry = registry.industries.find(industry => industry.industry_id === industryId)
  const currentIndustryModules = registry.industryModules
    .filter(item => item.industry_id === industryId)
    .sort((left, right) => left.sort_order - right.sort_order)
  const moduleById = new Map(registry.modules.map(module => [module.module_id, module]))
  const selectedModules = new Set(moduleIds)
  const entitledModules = entitledModuleIds ? new Set(entitledModuleIds) : null
  const availableWidgets = registry.dashboardWidgets
    .filter(widget => currentIndustryModules.some(item => item.module_id === widget.module_id)
      && selectedModules.has(widget.module_id)
      && isDashboardWidgetSupported(widget.widget_id)
      && widget.lifecycle !== 'planned')
    .sort((left, right) => left.sort_order - right.sort_order)

  const toggleModule = (moduleId: string, checked: boolean) => {
    setModuleIds(current => checked
      ? [...new Set([...current, moduleId])]
      : current.filter(id => id !== moduleId))
    if (!checked) {
      const moduleWidgets = registry.dashboardWidgets
        .filter(widget => widget.module_id === moduleId)
        .map(widget => widget.widget_id)
      setWidgetIds(current => current.filter(id => !moduleWidgets.includes(id)))
    }
    setError('')
    setSaved(false)
  }

  const toggleWidget = (widgetId: string, checked: boolean) => {
    setWidgetIds(current => checked
      ? [...new Set([...current, widgetId])]
      : current.filter(id => id !== widgetId))
    setError('')
    setSaved(false)
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setSaved(false)
    if (validationErrors.length) {
      setError(validationErrors[0])
      return
    }
    setSaving(true)
    try {
      await onSave(selection)
      setSaved(true)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Workspace settings could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  return <form className="workspace-config-form" onSubmit={submit}>
    <div className="workspace-config-heading">
      <div>
        <h2>Industry and modules</h2>
        <p>Choose the workspace profile and which available areas appear in its navigation.</p>
      </div>
      <span className="workspace-config-version">Configuration v{configuration.schema_version} · revision {configuration.revision}</span>
    </div>

    <label className="workspace-config-industry">
      Industry
      <select value={industryId} onChange={event => {
        const nextIndustry = event.target.value
        setIndustryId(nextIndustry)
        const defaults = registry.industryModules
          .filter(item => item.industry_id === nextIndustry && item.enabled_by_default)
          .map(item => item.module_id)
        const defaultsAndRequired = registry.industryModules
          .filter(item => item.industry_id === nextIndustry && (item.enabled_by_default || item.is_required))
          .map(item => item.module_id)
        setModuleIds(defaultsAndRequired)
        const enabled = new Set(defaults)
        setWidgetIds(registry.dashboardWidgets
          .filter(widget => widget.enabled_by_default && enabled.has(widget.module_id))
          .map(widget => widget.widget_id))
        setSaved(false)
        setError('')
      }}>
        {registry.industries.map(industry => <option
          key={industry.industry_id}
          value={industry.industry_id}
          disabled={industry.lifecycle !== 'available'}
        >{industry.name}{industry.lifecycle === 'planned' ? ' · planned' : ''}</option>)}
      </select>
    </label>

    <section className="workspace-config-section" aria-labelledby="workspace-modules-heading">
      <div className="workspace-config-section-heading">
        <div><h3 id="workspace-modules-heading">Workspace areas</h3><p>Module dependencies are checked before saving.</p></div>
      </div>
      <div className="workspace-config-options">
        {currentIndustryModules.map(industryModule => {
          const module = moduleById.get(industryModule.module_id)
          if (!module) return null
          const checked = selectedModules.has(module.module_id)
          const planUnavailable = Boolean(entitledModules && !entitledModules.has(module.module_id))
          const disabled = industryModule.is_required || module.lifecycle === 'planned' || !currentIndustry || (planUnavailable && !checked)
            || currentIndustry.lifecycle !== 'available'
          return <label className={`workspace-config-option${disabled ? ' disabled' : ''}`} key={module.module_id}>
            <input
              type="checkbox"
              checked={checked}
              disabled={disabled}
              onChange={event => toggleModule(module.module_id, event.target.checked)}
            />
            <span><strong>{module.name}</strong><small>{module.description}</small></span>
            <span className={`workspace-config-badge ${module.lifecycle}`}>
              {industryModule.is_required ? 'Required' : planUnavailable ? 'Plan restricted · remove' : module.lifecycle === 'planned' ? 'Planned' : module.lifecycle === 'demo' ? 'Demo' : 'Available'}
            </span>
          </label>
        })}
      </div>
    </section>

    <section className="workspace-config-section" aria-labelledby="workspace-widgets-heading">
      <div className="workspace-config-section-heading">
        <div><h3 id="workspace-widgets-heading">Dashboard widgets</h3><p>Choose which selected modules contribute a widget to the workspace dashboard.</p></div>
      </div>
      <div className="workspace-config-options widget-options">
        {availableWidgets.map(widget => <label className="workspace-config-option" key={widget.widget_id}>
          <input
            type="checkbox"
            checked={widgetIds.includes(widget.widget_id)}
            onChange={event => toggleWidget(widget.widget_id, event.target.checked)}
          />
          <span><strong>{widget.name}</strong><small>{widget.description}</small></span>
          <span className={`workspace-config-badge ${widget.lifecycle}`}>{widget.lifecycle === 'demo' ? 'Demo data' : 'Available'}</span>
        </label>)}
        {!availableWidgets.length && <p className="shop-empty">Enable an available module to see its dashboard widgets.</p>}
      </div>
    </section>

    <p className="workspace-config-note">The mobile-shop areas marked Demo still use browser-local demonstration data. This configuration controls their visibility; it does not make them production business records.</p>
    {validationErrors.length > 0 && <p className="workspace-config-validation" role="status">{validationErrors[0]}</p>}
    {error && <p className="shop-form-error" role="alert">{error}</p>}
    {saved && <p className="workspace-config-success" role="status">Workspace configuration saved.</p>}
    <div className="form-actions">
      <button className="primary" disabled={saving || validationErrors.length > 0}>
        {saving ? 'Saving…' : 'Save workspace configuration'}
      </button>
    </div>
  </form>
}
