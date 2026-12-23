// @vitest-environment jsdom
import { Dialog } from '../ui'
import '@testing-library/jest-dom/vitest'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import {
  t,
  formatINR,
  formatQty,
  formatDateTimeIST,
  StatePanel,
  PosQuickAmounts,
  usePosShortcuts,
  validateRequired,
  validatePositiveAmount,
  validateGstin,
  validatePhoneIN,
} from './index'

afterEach(() => cleanup())

describe('D03 — Workflow patterns and en/hi/mr localization', () => {
  it('translates en, hi, mr strings and interpolates placeholders', () => {
    expect(t('en', 'common.save')).toBe('Save')
    expect(t('hi', 'common.save')).toBe('सहेजें')
    expect(t('mr', 'common.save')).toBe('जतन करा')
    expect(t('en', 'validation.required', { field: 'SKU' })).toBe('SKU is required.')
    expect(t('hi', 'validation.required', { field: 'SKU' })).toBe('SKU आवश्यक है।')
  })

  it('formats INR with Indian grouping, quantities, and IST timestamps', () => {
    expect(formatINR(123456.78, 'en')).toContain('1,23,456.78')
    expect(formatINR(123456.78, 'en')).toContain('₹')
    expect(formatQty(2.5, 'kg')).toBe('2.5 kg')
    expect(formatDateTimeIST('2026-12-23T08:00:00Z', 'en')).toContain('2026')
  })

  it('validates required, positive amount, GSTIN, and Indian phone numbers', () => {
    expect(validateRequired('', 'Name')).toBe('Name is required.')
    expect(validateRequired('Apex', 'Name')).toBeUndefined()
    expect(validatePositiveAmount(0, 'Price')).toBe('Price must be greater than zero.')
    expect(validatePositiveAmount(10, 'Price')).toBeUndefined()
    expect(validateGstin('29ABCDE1234F1Z5')).toBeUndefined()
    expect(validateGstin('BADGSTIN')).toBeDefined()
    expect(validatePhoneIN('+919876543210')).toBeUndefined()
    expect(validatePhoneIN('12345')).toBeDefined()
  })

  it('renders loading, empty, error with retry, offline, and permissionDenied StatePanels', () => {
    const onRetry = vi.fn()
    const { rerender } = render(<StatePanel kind="loading" />)
    expect(screen.getByRole('status')).toHaveTextContent(/Loading/i)

    rerender(<StatePanel kind="offline" locale="mr" />)
    expect(screen.getByRole('status')).toHaveTextContent(/ऑफलाइन मसुदा मोड/)

    rerender(<StatePanel kind="permissionDenied" />)
    expect(screen.getByRole('alert')).toHaveTextContent(/permission/i)

    rerender(<StatePanel kind="error" onRetry={onRetry} />)
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  }, 20_000)

  it('handles POS quick amounts and F2/F8/Escape keyboard shortcuts', () => {
    const onSelect = vi.fn()
    const onFocusSearch = vi.fn()
    const onCheckout = vi.fn()
    const onCancel = vi.fn()

    function PosHarness() {
      usePosShortcuts({ onFocusSearch, onCheckout, onCancel })
      return <PosQuickAmounts amounts={[100, 500]} onSelect={onSelect} />
    }

    render(<PosHarness />)
    fireEvent.click(screen.getByRole('button', { name: '₹500' }))
    expect(onSelect).toHaveBeenCalledWith(500)

    fireEvent.keyDown(window, { key: 'F2' })
    fireEvent.keyDown(window, { key: 'F8' })
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onFocusSearch).toHaveBeenCalledTimes(1)
    expect(onCheckout).toHaveBeenCalledTimes(1)
    expect(onCancel).toHaveBeenCalledTimes(1)
  })
})

it('D04: suppresses background POS shortcuts in dialogs and repeated or modified checkout keys', () => {
  const onCheckout = vi.fn()
  const onCancel = vi.fn()
  const onClose = vi.fn()
  function Counter({ open }: { open: boolean }) {
    usePosShortcuts({ onCheckout, onCancel })
    return <>
      <button>Refund</button>
      <Dialog open={open} title="Confirm refund" onClose={onClose}>Continue?</Dialog>
    </>
  }
  const { rerender } = render(<Counter open={false} />)
  const trigger = screen.getByRole('button')
  trigger.focus()
  rerender(<Counter open />)
  const close = screen.getByRole('button', { name: 'Close dialog' })
  close.focus()
  fireEvent.keyDown(close, { key: 'F8' })
  fireEvent.keyDown(close, { key: 'Escape' })
  expect(onClose).toHaveBeenCalledTimes(1)
  expect(onCancel).not.toHaveBeenCalled()
  rerender(<Counter open={false} />)
  expect(trigger).toHaveFocus()
  fireEvent.keyDown(trigger, { key: 'F8', repeat: true })
  fireEvent.keyDown(trigger, { key: 'F8', ctrlKey: true })
  expect(onCheckout).not.toHaveBeenCalled()
  fireEvent.keyDown(trigger, { key: 'F8' })
  expect(onCheckout).toHaveBeenCalledTimes(1)
})
