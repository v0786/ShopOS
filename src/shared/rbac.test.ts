/**
 * SEC-06 — RBAC matrix unit tests.
 */
import { describe, expect, it } from 'vitest'
import { can, roleActions, ROLES, type Role } from './rbac'

describe('RBAC matrix (SEC-06)', () => {
  it('lists all known roles', () => {
    expect(ROLES).toEqual(['owner', 'admin', 'staff', 'technician'])
  })

  it('owner can perform every action', () => {
    const all = new Set([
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
    ])
    for (const action of all) {
      expect(can('owner', action)).toBe(true)
    }
  })

  it('admin cannot manage organization or billing', () => {
    expect(can('admin', 'manage_organization')).toBe(false)
    expect(can('admin', 'manage_billing')).toBe(false)
  })

  it('admin can manage staff and modules', () => {
    expect(can('admin', 'manage_staff')).toBe(true)
    expect(can('admin', 'manage_modules')).toBe(true)
  })

  it('staff cannot refund sales or view audit log', () => {
    expect(can('staff', 'refund_sale')).toBe(false)
    expect(can('staff', 'view_audit_log')).toBe(false)
    expect(can('staff', 'manage_staff')).toBe(false)
  })

  it('staff can create sales and receive stock', () => {
    expect(can('staff', 'create_sale')).toBe(true)
    expect(can('staff', 'receive_stock')).toBe(true)
  })

  it('technician can only schedule appointments and view customer data', () => {
    expect(can('technician', 'schedule_appointments')).toBe(true)
    expect(can('technician', 'view_customer_data')).toBe(true)
    expect(can('technician', 'create_sale')).toBe(false)
    expect(can('technician', 'manage_catalogue')).toBe(false)
  })

  it('unknown role is denied everything (least privilege)', () => {
    expect(can('platform_admin' as Role, 'create_sale')).toBe(false)
    expect(can('unknown-role' as Role, 'view_reports')).toBe(false)
    expect(can(null as unknown as Role, 'create_sale')).toBe(false)
  })

  it('roleActions returns a sorted, deduplicated list', () => {
    const staff = roleActions('staff')
    expect(staff).toEqual([...staff].sort())
    expect(new Set(staff).size).toBe(staff.length)
  })
})
