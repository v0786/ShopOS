// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ShopOnboarding } from './ShopOnboarding'

const { getRegistry } = vi.hoisted(() => ({ getRegistry: vi.fn() }))
vi.mock('../features/workspace-config/configurationService', () => ({
  configurationService: { getRegistry },
}))

const registry = {
  industries: [{ industry_id: 'mobile_shop', name: 'Mobile shop', description: 'Mobile retail', lifecycle: 'available', sort_order: 1 }],
  modules: [
    { module_id: 'core.dashboard', name: 'Dashboard', description: 'Overview', lifecycle: 'available', navigation_key: 'dashboard', navigation_group: 'primary', required_roles: [], capabilities: [], configuration_needs: [], is_core: true, sort_order: 1 },
    { module_id: 'core.settings', name: 'Settings', description: 'Workspace settings', lifecycle: 'available', navigation_key: 'settings', navigation_group: 'general', required_roles: ['owner'], capabilities: [], configuration_needs: [], is_core: true, sort_order: 2 },
    { module_id: 'mobile.inventory_demo', name: 'Inventory demo', description: 'Demo inventory', lifecycle: 'demo', navigation_key: 'inventory', navigation_group: 'primary', required_roles: [], capabilities: [], configuration_needs: [], is_core: false, sort_order: 3 },
  ],
  industryModules: [
    { industry_id: 'mobile_shop', module_id: 'core.dashboard', enabled_by_default: true, is_required: true, sort_order: 1 },
    { industry_id: 'mobile_shop', module_id: 'core.settings', enabled_by_default: true, is_required: true, sort_order: 2 },
    { industry_id: 'mobile_shop', module_id: 'mobile.inventory_demo', enabled_by_default: true, is_required: false, sort_order: 3 },
  ],
  moduleDependencies: [],
  dashboardWidgets: [],
}

describe('ShopOnboarding', () => {
  beforeEach(() => getRegistry.mockResolvedValue(registry))

  it('collects business setup, module selection, GST status, payment preferences, and invoice details', async () => {
    const onComplete = vi.fn().mockResolvedValue(undefined)
    render(<ShopOnboarding initialShopName="" requireFirstStore onComplete={onComplete} />)

    fireEvent.change(await screen.findByLabelText('Business name'), { target: { value: 'City Mobile Hub' } })
    fireEvent.change(screen.getByLabelText('Owner or manager mobile'), { target: { value: '+919876543210' } })
    fireEvent.change(screen.getByLabelText('Where did you hear about ShopOS?'), { target: { value: 'search' } })
    fireEvent.change(screen.getByLabelText('First store name'), { target: { value: 'Main Market' } })
    fireEvent.change(screen.getByLabelText('Store code'), { target: { value: 'MAIN' } })
    fireEvent.click(screen.getByRole('button', { name: /continue to workspace areas/i }))

    expect(await screen.findByRole('heading', { name: 'Choose your workspace profile' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /continue to invoice details/i }))
    expect(await screen.findByRole('heading', { name: 'Set up invoice details' })).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Shop address'), { target: { value: '12 Market Road' } })
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Mumbai' } })
    fireEvent.change(screen.getByLabelText('PIN code'), { target: { value: '400001' } })
    fireEvent.change(screen.getByLabelText('State or union territory'), { target: { value: '27' } })
    fireEvent.click(screen.getByLabelText('Cash'))
    fireEvent.click(screen.getByRole('button', { name: /finish business setup/i }))

    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({
      shopName: 'City Mobile Hub', discoverySource: 'search', gstRegistered: false, gstin: '', paymentMethods: ['cash'],
      city: 'Mumbai', pincode: '400001', stateCode: '27',
    }), expect.objectContaining({
      industryId: 'mobile_shop',
      moduleIds: expect.arrayContaining(['core.dashboard', 'core.settings', 'mobile.inventory_demo']),
    }))
  })
})
