import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ChartNoAxesColumnIncreasing,
  FileText,
  Handshake,
  LayoutDashboard,
  LifeBuoy,
  Settings,
  ShoppingBag,
  Smartphone,
  Utensils,
  Stethoscope,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'
import type { ComponentType } from 'react'
import type { OrgRole } from '../../types/database'
import { GroceryWorkspaceScreen, RestaurantWorkspaceScreen, ClinicWorkspaceScreen } from '../../components/IndustryWorkspace'
import type {
  ModuleDefinition,
  NavigationGroup,
  WorkspaceConfigurationData,
} from './types'

export interface NavigationModuleScreenProps {
  organizationId: string
  storeId: string
  role: OrgRole
}

export type NavigationScreen =
  | { kind: 'dashboard' }
  | { kind: 'retail'; section: string }
  | { kind: 'settings' }
  | { kind: 'help' }
  | { kind: 'custom'; component: ComponentType<NavigationModuleScreenProps> }

export interface NavigationAdapter {
  moduleId: string
  navigationKey: string
  hash: string
  icon: LucideIcon
  screen: NavigationScreen
  legacy: {
    name: string
    description: string
    group: NavigationGroup
    requiredRoles?: OrgRole[]
    sortOrder: number
  }
}

export interface NavigationItem {
  moduleId: string
  name: string
  description: string
  navigationKey: string
  hash: string
  group: NavigationGroup
  sortOrder: number
  icon: LucideIcon
  screen: NavigationScreen
}

/**
 * Frontend-owned route adapters. Registry data can select these approved screens;
 * it cannot name arbitrary components or execute code. New routes are added here
 * alongside their implemented screen adapter.
 */
export const navigationAdapters: readonly NavigationAdapter[] = [
  { moduleId: 'core.dashboard', navigationKey: 'dashboard', hash: 'dashboard', icon: LayoutDashboard, screen: { kind: 'dashboard' }, legacy: { name: 'Dashboard', description: 'Your business at a glance.', group: 'primary', sortOrder: 0 } },
  { moduleId: 'mobile_shop.inventory_demo', navigationKey: 'inventory', hash: 'inventory', icon: Smartphone, screen: { kind: 'retail', section: 'Inventory' }, legacy: { name: 'Inventory', description: 'Track handset models, variants, IMEIs and available stock.', group: 'primary', sortOrder: 10 } },
  { moduleId: 'mobile_shop.stock_receiving_demo', navigationKey: 'stock_in', hash: 'stock-in', icon: ArrowDownToLine, screen: { kind: 'retail', section: 'Stock In' }, legacy: { name: 'Stock In', description: 'Review incoming supplier deliveries and stock received.', group: 'primary', sortOrder: 20 } },
  { moduleId: 'mobile_shop.stock_out_demo', navigationKey: 'stock_out', hash: 'stock-out', icon: ArrowUpFromLine, screen: { kind: 'retail', section: 'Stock Out' }, legacy: { name: 'Stock Out', description: 'Review phones sold, transferred, returned or written off.', group: 'primary', sortOrder: 30 } },
  { moduleId: 'mobile_shop.billing_demo', navigationKey: 'billing', hash: 'billing', icon: ShoppingBag, screen: { kind: 'retail', section: 'Billing' }, legacy: { name: 'Billing', description: 'Build a customer bill and review the amount due.', group: 'primary', sortOrder: 40 } },
  { moduleId: 'mobile_shop.invoices_demo', navigationKey: 'invoices', hash: 'invoices', icon: FileText, screen: { kind: 'retail', section: 'Invoices' }, legacy: { name: 'Invoices', description: 'Review customer bills and payment records.', group: 'primary', sortOrder: 50 } },
  { moduleId: 'mobile_shop.customers_demo', navigationKey: 'customers', hash: 'customers', icon: UsersRound, screen: { kind: 'retail', section: 'Customers' }, legacy: { name: 'Customers', description: 'Customer contacts, purchase history and warranty follow-ups.', group: 'primary', sortOrder: 60 } },
  { moduleId: 'mobile_shop.reports_demo', navigationKey: 'reports', hash: 'reports', icon: ChartNoAxesColumnIncreasing, screen: { kind: 'retail', section: 'Reports' }, legacy: { name: 'Reports', description: 'Sales and stock performance across your business.', group: 'primary', sortOrder: 70 } },
  { moduleId: 'mobile_shop.finance_partners_demo', navigationKey: 'finance_partners', hash: 'finance-partners', icon: Handshake, screen: { kind: 'retail', section: 'Finance Partners' }, legacy: { name: 'Finance Partners', description: 'Manage shop finance partner arrangements.', group: 'primary', sortOrder: 80 } },
  { moduleId: 'grocery.workspace', navigationKey: 'grocery', hash: 'grocery', icon: ShoppingBag, screen: { kind: 'custom', component: GroceryWorkspaceScreen }, legacy: { name: 'Grocery', description: 'Products, measured stock and purchase receipts.', group: 'primary', sortOrder: 15 } },
  { moduleId: 'restaurant.workspace', navigationKey: 'restaurant', hash: 'restaurant', icon: Utensils, screen: { kind: 'custom', component: RestaurantWorkspaceScreen }, legacy: { name: 'Restaurant', description: 'Menu, tables, orders and kitchen queue.', group: 'primary', sortOrder: 15 } },
  { moduleId: 'clinic.workspace', navigationKey: 'clinic', hash: 'clinic', icon: Stethoscope, screen: { kind: 'custom', component: ClinicWorkspaceScreen }, legacy: { name: 'Clinic', description: 'Patient registration and appointments.', group: 'primary', sortOrder: 15 } },
  { moduleId: 'core.workspace_settings', navigationKey: 'settings', hash: 'settings', icon: Settings, screen: { kind: 'settings' }, legacy: { name: 'Settings', description: 'Your profile and workspace settings.', group: 'general', sortOrder: 900 } },
  { moduleId: 'core.help', navigationKey: 'help', hash: 'help', icon: LifeBuoy, screen: { kind: 'help' }, legacy: { name: 'Help', description: 'Workspace guidance.', group: 'general', sortOrder: 920 } },
]

/** Widget IDs with a real renderer in the current dashboard. */
export const dashboardWidgetAdapters = [
  'core.organization_summary',
  'mobile_shop.sales_summary',
  'mobile_shop.inventory_summary',
  'mobile_shop.low_stock',
  'mobile_shop.recent_invoices',
] as const

const dashboardWidgetAdapterIds = new Set<string>(dashboardWidgetAdapters)

export function isDashboardWidgetSupported(widgetId: string): boolean {
  return dashboardWidgetAdapterIds.has(widgetId)
}

export function getDashboardWidgetIds(workspace: WorkspaceConfigurationData | undefined): string[] {
  if (!workspace) return []
  const enabledModules = new Set(workspace.configuration.enabled_module_ids)
  const widgetsById = new Map(workspace.registry.dashboardWidgets.map(widget => [widget.widget_id, widget]))
  const modulesById = new Map(workspace.registry.modules.map(module => [module.module_id, module]))
  const industryModules = new Set(workspace.registry.industryModules
    .filter(item => item.industry_id === workspace.configuration.industry_id)
    .map(item => item.module_id))
  return workspace.configuration.dashboard_widget_ids.filter(widgetId => {
    const widget = widgetsById.get(widgetId)
    const module = widget ? modulesById.get(widget.module_id) : undefined
    return Boolean(widget && widget.lifecycle !== 'planned'
      && enabledModules.has(widget.module_id)
      && industryModules.has(widget.module_id)
      && module?.lifecycle !== 'planned'
      && isDashboardWidgetSupported(widgetId))
  })
}

function roleIsAllowed(module: Pick<ModuleDefinition, 'required_roles'>, role: OrgRole): boolean {
  return module.required_roles.length === 0 || module.required_roles.includes(role)
}

export function getNavigationItems(
  workspace: WorkspaceConfigurationData | undefined,
  role: OrgRole,
  useLegacyNavigation = false,
  adapters: readonly NavigationAdapter[] = navigationAdapters,
): NavigationItem[] {
  if (useLegacyNavigation) {
    return adapters
      .filter(adapter => !adapter.legacy.requiredRoles?.length || adapter.legacy.requiredRoles.includes(role))
      .map(adapter => ({
        moduleId: adapter.moduleId,
        name: adapter.legacy.name,
        description: adapter.legacy.description,
        navigationKey: adapter.navigationKey,
        hash: adapter.hash,
        group: adapter.legacy.group,
        sortOrder: adapter.legacy.sortOrder,
        icon: adapter.icon,
        screen: adapter.screen,
      }))
      .sort((left, right) => left.sortOrder - right.sortOrder)
  }

  if (!workspace) return []
  const enabled = new Set(workspace.configuration.enabled_module_ids)
  const entitled = workspace.entitled_module_ids ? new Set(workspace.entitled_module_ids) : null
  const industryModules = new Set(workspace.registry.industryModules
    .filter(item => item.industry_id === workspace.configuration.industry_id)
    .map(item => item.module_id))
  const adapterByModule = new Map(adapters.map(adapter => [adapter.moduleId, adapter]))

  return workspace.registry.modules.flatMap(module => {
    if (!enabled.has(module.module_id) || !industryModules.has(module.module_id)
      || module.lifecycle === 'planned' || !module.navigation_key || !module.navigation_group) return []
    if (entitled && !entitled.has(module.module_id)) return []
    if (!roleIsAllowed(module, role)) return []
    const adapter = adapterByModule.get(module.module_id)
    if (!adapter || adapter.navigationKey !== module.navigation_key) return []
    return [{
      moduleId: module.module_id,
      name: module.name,
      description: module.description,
      navigationKey: module.navigation_key,
      hash: adapter.hash,
      group: module.navigation_group,
      sortOrder: module.sort_order,
      icon: adapter.icon,
      screen: adapter.screen,
    }]
  }).sort((left, right) => left.sortOrder - right.sortOrder)
}
