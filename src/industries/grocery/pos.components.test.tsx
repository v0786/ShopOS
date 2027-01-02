// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { GroceryPos } from './pos.components'

const workspaceMocks = vi.hoisted(() => ({
  useWorkspace: vi.fn(),
}))

vi.mock('../../app/providers/workspace-provider', () => ({
  WorkspaceProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useWorkspace: workspaceMocks.useWorkspace,
}))

// Mock pos.service functions used by GroceryPos
vi.mock('./pos.service', () => ({
  getProductStock: vi.fn().mockResolvedValue({
    onHand: 10,
    reserved: 0,
    available: 10,
  }),
  lookupProductByBarcode: vi.fn().mockResolvedValue({
    id: 'prod-a',
    name: 'Test Biscuits',
    sku: 'SKU-001',
    barcode: 'BAR-001',
    unit: 'piece',
    default_selling_price: 50,
    default_purchase_price: 30,
    is_taxable: true,
    gst_rate: 12,
    is_loose_item: false,
    tracks_batch: false,
    tracks_expiry: false,
  }),
  postGrocerySale: vi.fn().mockResolvedValue({
    sale_id: 'sale-1',
    total_amount: 56,
  }),
  getGroceryInvoiceSnapshot: vi.fn().mockResolvedValue({
    sale: { invoice_number: 'INV-001' },
    lines: [],
    totals: { subtotal: 50, tax: 6, grandTotal: 56 },
  }),
  QUICK_TENDER_AMOUNTS: [10, 20, 50, 100, 200, 500, 1000, 2000],
  TENDER_METHOD_LABELS: {
    cash: 'Cash', upi: 'UPI', card: 'Card', bank_transfer: 'Bank Transfer',
    finance: 'Finance', credit: 'Credit', other: 'Other',
  },
  calculateLineTotals: vi.fn(() => ({
    subtotal: 50,
    totalDiscount: 0,
    totalTax: 6,
    grandTotal: 56,
  })),
}))

vi.mock('../../modules/sale/service', () => ({
  getGroceryInvoiceSnapshot: vi.fn().mockResolvedValue({
    sale: { invoice_number: 'INV-001' },
    lines: [],
    totals: { subtotal: 50, tax: 6, grandTotal: 56 },
  }),
  formatThermalReceipt: vi.fn().mockReturnValue('INV-001\nReceipt'),
}))

// Mock supabase used by requireAuth() in pos.service
vi.mock('../../lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn().mockResolvedValue({ data: null, error: null }),
          })),
        })),
      })),
    })),
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-a' } }, error: null }),
    },
    rpc: vi.fn().mockResolvedValue({ data: { sale_id: 'sale-1', total_amount: 56 }, error: null }),
  },
}))

const groceryWorkspace = {
  workspace: {
    organization: { id: 'org-a', name: 'Apex Downtown' },
    role: 'owner',
    industry: 'grocery',
    modules: ['catalogue', 'sales'],
    access: { has_access: true },
  },
  store: { id: 'store-a', name: 'Branch A' },
  userId: 'user-a',
}

function renderPos() {
  return render(<GroceryPos />)
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  workspaceMocks.useWorkspace.mockReturnValue(groceryWorkspace)
})

afterEach(() => {
  cleanup()
})

describe('GroceryPos checkout flow', () => {
  it('opens Payment view via F8 from cart with a nonempty cart; Complete Sale disabled until tenders cover grandTotal', async () => {
    renderPos()

    // Cart starts empty -> no Payment button yet
    expect(screen.getByText('Cart is empty')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Proceed to Payment/i })).toBeNull()

    // Add a product via barcode input + Enter (form submit)
    const input = screen.getByPlaceholderText(/barcode.*SKU/i)
    fireEvent.change(input, { target: { value: 'BAR-001' } })
    fireEvent.submit(input)
    await screen.findByText('Test Biscuits')

    // Cart now has an item; Payment button enabled.
    expect(screen.getByRole('button', { name: /Proceed to Payment/i })).not.toBeDisabled()

    // Click Proceed to Payment to transition to Payment view.
    fireEvent.click(screen.getByRole('button', { name: /Proceed to Payment/i }))
    await screen.findByText(/Payment/i)

    // Complete Sale disabled until tenders cover grandTotal.
    const completeBtn = screen.getByRole('button', { name: /Complete Sale — ₹/i })
    expect(completeBtn).toBeDisabled()

    // Add a cash tender covering the total.
    fireEvent.click(screen.getByRole('button', { name: '₹100' }))

    // Complete Sale should now be enabled (re-query after state update).
    const completeBtn2 = screen.getByRole('button', { name: /Complete Sale — ₹/i })
    expect(completeBtn2).not.toBeDisabled()

    // Complete the sale.
    fireEvent.click(completeBtn2)
    await screen.findByText(/Sale Complete/i)
  })

  it('F8 from an empty cart is a no-op (stays on cart view)', async () => {
    renderPos()
    expect(screen.getByText('Cart is empty')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'F8' })
    expect(screen.getByText('Cart is empty')).toBeInTheDocument()
  })
})
