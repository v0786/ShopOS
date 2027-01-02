// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MobileAddProduct, MobileCatalogue } from './components'

afterEach(cleanup)

it('shows the stored selling price independently of stock', () => {
  render(<MobileCatalogue products={[{
    id: 'one', name: 'Phone', sku: null, brand: 'Test', model: 'A', variant: '',
    imeiRequired: true, serialRequired: false, warrantyMonths: 12, accessoryType: null,
    stockQty: 0, sellingPrice: '15499.50', isLowStock: true,
  }]} onAdd={vi.fn()} />)
  expect(screen.getByText('₹15499.50')).toBeVisible()
})

it('uses one device identifier and clears it when switching to an accessory', () => {
  render(<MobileAddProduct onSave={vi.fn()} />)
  const imei = screen.getByLabelText('IMEI required')
  const serial = screen.getByLabelText('Serial required')
  fireEvent.click(imei)
  fireEvent.click(serial)
  expect(imei).not.toBeChecked()
  expect(serial).toBeChecked()
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'charger' } })
  expect(serial).not.toBeChecked()
  expect(imei).toBeDisabled()
  expect(serial).toBeDisabled()
})
