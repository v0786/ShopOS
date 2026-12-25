/**
 * SEC-06 — Role-Based Access Control (RBAC) matrix.
 *
 * Defines the ShopOS role model and a pure `can(role, action)` helper used by
 * UI components to gate visibility of actions. Server-side authorization
 * remains enforced by RLS policies and trusted RPCs; this module is the
 * client-side mirror so the UI never offers an action the backend would reject.
 *
 * Roles: owner, admin, staff, technician (+ platform_admin handled server-side).
 * Actions are feature-scoped and mapped to the roles permitted to perform them.
 */

export type Role = 'owner' | 'admin' | 'staff' | 'technician'

export type Action =
  | 'manage_organization'
  | 'manage_billing'
  | 'manage_staff'
  | 'manage_modules'
  | 'view_reports'
  | 'create_sale'
  | 'refund_sale'
  | 'receive_stock'
  | 'adjust_stock'
  | 'manage_catalogue'
  | 'view_customer_data'
  | 'schedule_appointments'
  | 'view_audit_log'

/** Role hierarchy: each role inherits all actions of the roles listed below it. */
const ROLE_INHERITS: Record<Role, Role[]> = {
  owner: ['admin'],
  admin: ['staff'],
  staff: [],
  technician: [],
}

/** Actions permitted directly by each role (before inheritance). */
const ROLE_ACTIONS: Record<Role, Action[]> = {
  owner: [
    'manage_organization',
    'manage_billing',
    'manage_staff',
    'manage_modules',
    'view_reports',
    'create_sale',
    'refund_sale',
    'receive_stock',
    'adjust_stock',
    'manage_catalogue',
    'view_customer_data',
    'schedule_appointments',
    'view_audit_log',
  ],
  admin: [
    'manage_staff',
    'manage_modules',
    'view_reports',
    'create_sale',
    'refund_sale',
    'receive_stock',
    'adjust_stock',
    'manage_catalogue',
    'view_customer_data',
    'schedule_appointments',
    'view_audit_log',
  ],
  staff: [
    'create_sale',
    'receive_stock',
    'manage_catalogue',
    'view_customer_data',
    'schedule_appointments',
  ],
  technician: ['schedule_appointments', 'view_customer_data'],
}

/** Compute the full action set for a role, including inherited actions. */
function actionsFor(role: Role): Set<Action> {
  const set = new Set<Action>()
  const stack: Role[] = [role]
  const seen = new Set<Role>()
  while (stack.length) {
    const r = stack.pop()!
    if (seen.has(r)) continue
    seen.add(r)
    for (const a of ROLE_ACTIONS[r] ?? []) set.add(a)
    for (const parent of ROLE_INHERITS[r] ?? []) stack.push(parent)
  }
  return set
}

/** Action sets per role, computed once. */
const ROLE_ACTION_SETS: Record<Role, Set<Action>> = {
  owner: actionsFor('owner'),
  admin: actionsFor('admin'),
  staff: actionsFor('staff'),
  technician: actionsFor('technician'),
}

/**
 * Return true if `role` is permitted to perform `action`.
 * Unknown roles are denied by default (least privilege).
 */
export function can(role: unknown, action: unknown): boolean {
  if (typeof role !== 'string' || typeof action !== 'string') return false
  return (ROLE_ACTION_SETS[role as Role] ?? new Set()).has(action as Action)
}

/** Return the full set of actions permitted for a role. */
export function roleActions(role: unknown): Action[] {
  if (typeof role !== 'string') return []
  return Array.from(ROLE_ACTION_SETS[role as Role] ?? new Set()).sort()
}

/** All known roles. */
export const ROLES: Role[] = ['owner', 'admin', 'staff', 'technician']
