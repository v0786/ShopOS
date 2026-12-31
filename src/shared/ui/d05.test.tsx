// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { useState, type ChangeEvent } from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, fireEvent, screen, render } from '@testing-library/react'
import {
  StoragePicker,
  ScanPrintStates,
  Drawer,
  BottomNav,
  type StorageLevels,
  type StorageLocation,
} from './index'

afterEach(() => cleanup())

function mockViewport(width: number): void {
  window.matchMedia = ((query: string) => {
    const m = query.match(/min-width:\s*(\d+)px/)
    const min = m ? Number(m[1]) : 0
    return {
      matches: width >= min,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }
  }) as unknown as (query: string) => MediaQueryList
}

const storageLevels: StorageLevels = {
  zones: [{ id: 'z1', name: 'North Zone' }],
  aislesByZoneId: { z1: [{ id: 'a1', name: 'Aisle 1' }] },
  racksByAisleId: { a1: [{ id: 'r1', name: 'Rack 1' }] },
  shelvesByRackId: { r1: [{ id: 's1', name: 'Shelf 1' }] },
  binsByShelfId: { s1: [{ id: 'b1', name: 'Bin 1' }] },
}

function emptyLocation(): StorageLocation {
  return { zoneId: null, aisleId: null, rackId: null, shelfId: null, binId: null }
}

function change(element: Element, value: string): void {
  fireEvent.change(element, { target: { value } } as unknown as ChangeEvent<HTMLSelectElement>)
}

describe('D05 — Storage picker', () => {
  it('gates child levels behind parent selection, resets descendants, and associates labels', () => {
    const onChange = vi.fn()
    function Harness() {
      const [value, setValue] = useState<StorageLocation | null>(null)
      return (
        <StoragePicker
          locale="en"
          levels={storageLevels}
          value={value}
          onChange={(next) => {
            setValue(next)
            onChange(next)
          }}
        />
      )
    }
    render(<Harness />)

    const zone = screen.getByLabelText(/Zone/i)
    const aisle = screen.getByLabelText(/Aisle/i)
    expect(zone).not.toBeDisabled()
    expect(aisle).toBeDisabled()

    change(zone, 'z1')
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ zoneId: 'z1', aisleId: null }))
    expect(screen.getByLabelText(/Aisle/i)).not.toBeDisabled()

    change(screen.getByLabelText(/Aisle/i), 'a1')
    expect(screen.getByLabelText(/Rack/i)).not.toBeDisabled()

    change(screen.getByLabelText(/Rack/i), 'r1')
    change(screen.getByLabelText(/Shelf/i), 's1')
    change(screen.getByLabelText(/Bin/i), 'b1')
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ binId: 'b1' }))

    // Clearing an ancestor resets every descendant.
    change(screen.getByLabelText(/Zone/i), '')
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining(emptyLocation()))
    expect(screen.getByLabelText(/Aisle/i)).toBeDisabled()
  })

  it('reports picker-level error in an alert; confirm is unavailable until complete, then commits', () => {
    const onChange = vi.fn()
    function Harness() {
      const [value, setValue] = useState<StorageLocation | null>(null)
      return (
        <StoragePicker
          locale="en"
          levels={storageLevels}
          value={value}
          onChange={(next) => {
            setValue(next)
            onChange(next)
          }}
          error="Incomplete location"
          required
        />
      )
    }
    render(<Harness />)
    expect(screen.getByRole('alert')).toHaveTextContent('Incomplete location')

    let confirm = screen.getByRole('button', { name: /Confirm location/i })
    expect(confirm).toBeDisabled()

    change(screen.getByLabelText(/Zone/i), 'z1')
    confirm = screen.getByRole('button', { name: /Confirm location/i })
    expect(confirm).toBeDisabled()

    change(screen.getByLabelText(/Aisle/i), 'a1')
    change(screen.getByLabelText(/Rack/i), 'r1')
    change(screen.getByLabelText(/Shelf/i), 's1')
    change(screen.getByLabelText(/Bin/i), 'b1')
    confirm = screen.getByRole('button', { name: /Confirm location/i })
    expect(confirm).not.toBeDisabled()

    fireEvent.click(confirm)
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ zoneId: 'z1', binId: 'b1' }))
  })
})

describe('D05 — Scan / print states', () => {
  it('loading state is busy — status text and spinner, no success, error or retry', () => {
    render(<ScanPrintStates operation="scan" status="loading" locale="en" />)
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent(/Scanning/i)
    expect(status).toHaveAttribute('aria-busy', 'true')
    expect(screen.queryByText('Barcode scanned')).not.toBeInTheDocument()
    expect(screen.queryByText('Scan failed')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Retry/i })).not.toBeInTheDocument()
  })

  it('error offers Retry that works, and an explicit disabled state when onRetry is unwired', () => {
    const onRetry = vi.fn()
    render(
      <ScanPrintStates
        operation="scan"
        status="error"
        message="Unreadable barcode"
        onRetry={onRetry}
        locale="en"
      />,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Scan failed')
    expect(screen.getByText('Unreadable barcode')).toBeInTheDocument()

    const retry = screen.getByRole('button', { name: /Retry/i })
    expect(retry).not.toBeDisabled()
    fireEvent.click(retry)
    expect(onRetry).toHaveBeenCalledTimes(1)

    cleanup()
    render(<ScanPrintStates operation="scan" status="error" message="x" locale="en" />)
    expect(screen.getByRole('button', { name: /Retry/i })).toBeDisabled()
  })

  it('success uses symbol plus label (never color alone) and translates EN/HI/MR', () => {
    render(<ScanPrintStates operation="scan" status="success" locale="en" />)
    expect(screen.getByText('✓')).toBeInTheDocument()
    expect(screen.getByText('Barcode scanned')).toBeInTheDocument()

    cleanup()
    render(<ScanPrintStates operation="scan" status="success" locale="hi" />)
    expect(screen.getByText('बारकोड स्कैन हुआ')).toBeInTheDocument()

    cleanup()
    render(<ScanPrintStates operation="print" status="success" locale="mr" />)
    expect(screen.getByText('प्रिंट झाला')).toBeInTheDocument()
  })
})

describe('D05 — Drawer', () => {
  it('renders title/description/children, keeps focus in panel, closes on Escape and close button', () => {
    const onClose = vi.fn()
    render(
      <Drawer open title="Confirm refund" description="Cannot be undone" onClose={onClose}>
        Refund ₹50.00?
      </Drawer>,
    )
    const dialog = screen.getByRole('dialog', { name: 'Confirm refund' })
    expect(dialog).toBeInTheDocument()
    expect(dialog).toHaveFocus()
    expect(screen.getByText('Cannot be undone')).toBeInTheDocument()
    expect(screen.getByText('Refund ₹50.00?')).toBeInTheDocument()

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)

    render(<Drawer open title="X" onClose={onClose}>y</Drawer>)
    const closeButtons = screen.getAllByRole('button', { name: /Close/i })
    fireEvent.click(closeButtons[closeButtons.length - 1])
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('uses a bottom sheet on mobile (360/390) and a side panel on tablet/desktop (768/1024/1440)', () => {
    const onClose = vi.fn()

    mockViewport(390)
    render(<Drawer open title="D" onClose={onClose}>x</Drawer>)
    expect(screen.getByRole('dialog')).toHaveClass('bottom-0')
    expect(screen.getByRole('dialog')).not.toHaveClass('top-0')
    cleanup()

    mockViewport(360)
    render(<Drawer open title="D" onClose={onClose}>x</Drawer>)
    expect(screen.getByRole('dialog')).toHaveClass('bottom-0')
    cleanup()

    mockViewport(1024)
    render(<Drawer open title="D" onClose={onClose}>x</Drawer>)
    expect(screen.getByRole('dialog')).toHaveClass('right-0')
    expect(screen.getByRole('dialog')).toHaveClass('h-full')
    expect(screen.getByRole('dialog')).not.toHaveClass('rounded-t-lg')
    cleanup()

    mockViewport(1440)
    render(<Drawer open placement="left" title="D" onClose={onClose}>x</Drawer>)
    expect(screen.getByRole('dialog')).toHaveClass('left-0')
    expect(screen.getByRole('dialog')).not.toHaveClass('right-0')
  })
})

describe('D05 — Bottom navigation (mobile shell)', () => {
  it('is visible on mobile, hidden on tablet/desktop, and every item calls onChange', () => {
    const onChange = vi.fn()
    const onStock = vi.fn()

    mockViewport(360)
    render(
      <BottomNav
        items={[
          { id: 'home', label: 'Home' },
          { id: 'stock', label: 'Stock', onClick: onStock },
        ]}
        activeId="home"
        onChange={onChange}
        locale="hi"
      />,
    )
    expect(screen.getByRole('navigation', { name: 'नीचे नेविगेशन' })).toBeInTheDocument()

    const home = screen.getByRole('button', { name: /Home/i })
    const stock = screen.getByRole('button', { name: /Stock/i })
    expect(home).toHaveAttribute('aria-current', 'true')
    expect(stock).not.toHaveAttribute('aria-current')

    fireEvent.click(stock)
    expect(onChange).toHaveBeenCalledWith('stock')
    expect(onStock).toHaveBeenCalledTimes(1)

    cleanup()
    mockViewport(768)
    render(<BottomNav items={[{ id: 'home', label: 'Home' }]} activeId="home" onChange={onChange} />)
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    cleanup()
    mockViewport(1440)
    render(<BottomNav items={[{ id: 'home', label: 'Home' }]} activeId="home" onChange={onChange} />)
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })
})
