// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { CustomerMenuRoute } from './index'

const rpc = vi.hoisted(() => vi.fn())
vi.mock('../../../lib/supabase', () => ({ supabase: { rpc } }))

afterEach(() => {
  cleanup()
  localStorage.clear()
  rpc.mockReset()
})

it('filters dishes and requires a valid size before adding the chosen quantity', async () => {
  rpc.mockResolvedValueOnce({ data: [{ ok: true, session_code: 'table1' }] })
    .mockResolvedValueOnce({ data: [{ ok: true, guest_token: 'guest1' }] })
    .mockResolvedValueOnce({ data: [
      { product_id: 'a', name: 'Tea', available: true, category: 'Drinks', price_paise: 2000 },
      { product_id: 'b', name: 'Dosa', available: true, category: 'Food', price_paise: 5000,
        modifier_groups: [{ id: 'size', name: 'Size', required: true, minSelection: 0, maxSelection: 1,
          options: [{ id: 'large', name: 'Large', price_delta: 1000, available: true }] }] },
    ] })
  render(<CustomerMenuRoute locale="en" qrToken="qr1" />)
  fireEvent.click(await screen.findByRole('button', { name: 'Food' }))
  expect(screen.queryByText('Tea')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Add to order' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Dosa' }))
  const add = dialog.getByRole('button', { name: 'Add to order' })
  expect(add).toBeDisabled()
  fireEvent.click(dialog.getByRole('button', { name: /Large/ }))
  fireEvent.click(dialog.getByRole('button', { name: '+' }))
  expect(dialog.getByText('₹120.00')).toBeVisible()
  fireEvent.click(add)
  expect(screen.getByText(/2 items.*₹120.00/)).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'All categories' }))
  expect(screen.getByText('Tea')).toBeVisible()
})

it('stops before menu access when the session rejects a guest', async () => {
  rpc.mockResolvedValueOnce({ data: [{ ok: true, session_code: 'closed' }] })
    .mockResolvedValueOnce({ data: [{ ok: false, error: 'Session closed' }] })
  render(<CustomerMenuRoute locale="en" qrToken="qr2" />)
  expect(await screen.findByText('Session closed')).toBeVisible()
  expect(rpc).toHaveBeenCalledTimes(2)
})
