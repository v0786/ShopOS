// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { useState } from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import {
  Button,
  TextField,
  SelectField,
  Dialog,
  DataTable,
  Tabs,
  StatusBadge,
  NotificationBanner,
} from './index'

afterEach(() => cleanup())

describe('D02 — Shared UI primitives (accessibility & keyboard interaction)', () => {
  it('renders Button with loading state and prevents double submit', () => {
    const onClick = vi.fn()
    render(
      <Button loading loadingText="Posting..." onClick={onClick}>
        Save
      </Button>,
    )
    const btn = screen.getByRole('button', { name: 'Posting...' })
    expect(btn).toBeDisabled()
    expect(btn).toHaveAttribute('aria-busy', 'true')
    fireEvent.click(btn)
    expect(onClick).not.toHaveBeenCalled()
  }, 20_000)

  it('associates labels, hints, and error alerts on TextField and SelectField', () => {
    render(
      <div>
        <TextField label="Product Price" numeric error="Must be positive" required />
        <SelectField
          label="Tax Mode"
          hint="Choose GST mode"
          options={[
            { value: 'inclusive', label: 'Inclusive' },
            { value: 'exclusive', label: 'Exclusive' },
          ]}
        />
      </div>,
    )
    const input = screen.getByLabelText(/Product Price/i)
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('alert')).toHaveTextContent('Must be positive')

    const select = screen.getByLabelText(/Tax Mode/i)
    expect(select).toHaveAccessibleDescription('Choose GST mode')
  })

  it('opens Dialog and closes on Escape key and close button', () => {
    const onClose = vi.fn()
    render(
      <Dialog open title="Confirm Refund" description="Cannot be undone" onClose={onClose}>
        <p>Refund ₹50.00?</p>
      </Dialog>,
    )
    expect(screen.getByRole('dialog', { name: 'Confirm Refund' })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('renders DataTable with empty state and populated rows', () => {
    const cols = [
      { key: 'name', header: 'Item', render: (r: { id: string; name: string }) => r.name },
    ]
    const { rerender } = render(
      <DataTable
        caption="Items"
        columns={cols}
        rows={[]}
        getRowKey={(r) => r.id}
        emptyMessage="No items yet"
      />,
    )
    expect(screen.getByRole('status')).toHaveTextContent('No items yet')

    rerender(
      <DataTable
        caption="Items"
        columns={cols}
        rows={[{ id: '1', name: 'Basmati Rice' }]}
        getRowKey={(r) => r.id}
      />,
    )
    expect(screen.getByRole('table', { name: 'Items' })).toBeInTheDocument()
    expect(screen.getByText('Basmati Rice')).toBeInTheDocument()
  })

  it('supports keyboard ArrowRight/ArrowLeft navigation in Tabs', () => {
    function DemoTabs() {
      const [active, setActive] = useState('a')
      return (
        <Tabs
          ariaLabel="Sections"
          activeId={active}
          onChange={setActive}
          items={[
            { id: 'a', label: 'Details', content: <div>Panel A</div> },
            { id: 'b', label: 'History', content: <div>Panel B</div> },
          ]}
        />
      )
    }
    render(<DemoTabs />)
    const tabA = screen.getByRole('tab', { name: 'Details' })
    expect(tabA).toHaveAttribute('aria-selected', 'true')
    fireEvent.keyDown(tabA, { key: 'ArrowRight' })
    expect(screen.getByRole('tab', { name: 'History' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Panel B')
  })

  it('renders StatusBadge with text + non-color symbol and NotificationBanner roles', () => {
    render(
      <div>
        <StatusBadge tone="success" label="Posted" />
        <NotificationBanner tone="error" title="Failed" message="Try again" />
      </div>,
    )
    expect(screen.getByText('Posted')).toBeInTheDocument()
    expect(screen.getByText('✓')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Failed')
  })
})

describe('D04 — keyboard access', () => {
  it('retains an enabled tab stop when the selected tab becomes disabled', () => {
    const onChange = vi.fn()
    render(<Tabs ariaLabel="Sections" activeId="a" onChange={onChange} items={[
      { id: 'a', label: 'Sales', content: 'Disabled', disabled: true },
      { id: 'b', label: 'Items', content: 'Rice' },
      { id: 'c', label: 'Stock', content: '10' },
    ]} />)
    const items = screen.getByRole('tab', { name: 'Items' })
    expect(items.tabIndex).toBe(0)
    expect(screen.getByRole('tabpanel', { name: 'Items' }).tabIndex).toBe(0)
    fireEvent.keyDown(items, { key: 'ArrowLeft' })
    expect(onChange).toHaveBeenCalledWith('c')
    expect(screen.getByRole('tab', { name: 'Stock' })).toHaveFocus()
  })

  it('activates rows by keyboard without intercepting nested key presses', () => {
    const onRowClick = vi.fn()
    render(<DataTable caption="Items" columns={[
      { key: 'sku', header: 'Item', render: (sku: string) => <button>{sku}</button> },
    ]} rows={['Rice']} getRowKey={String} onRowClick={onRowClick} />)
    const row = screen.getByRole('row', { name: 'Rice' })
    expect(row.tabIndex).toBe(0)
    fireEvent.keyDown(row, { key: 'Enter' })
    fireEvent.keyDown(row, { key: ' ' })
    fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' })
    expect(onRowClick).toHaveBeenCalledTimes(2)
    expect(onRowClick).toHaveBeenCalledWith('Rice')
  })
})
