import { formatINR } from '../../shared/i18n/format'
import { DataTable } from '../../shared/ui/DataTable'
import { formatGroceryQty } from './types'
import type { PosCartItem } from './pos.components'
import type { calculateLineTotals } from './pos.service'

export type OrderItem = Pick<PosCartItem, 'id' | 'productName' | 'quantity' | 'unit' | 'unitPrice' | 'discountAmount'>

interface Props {
  items: readonly OrderItem[]
  cartTotals: ReturnType<typeof calculateLineTotals>
}

/** Read-only payment summary shared by the grocery counter and its public example. */
export function GroceryOrderSummary({ items, cartTotals }: Props) {
  return (
    <div className="@container bg-[var(--udbhav-surface,#ffffff)] rounded-lg border border-[var(--udbhav-border,#e7e5e4)] p-4">
      <h3 className="font-semibold mb-3">Order Summary</h3>
      {/* In a narrow counter, show quantity and unit price below the item name. */}
      <div className="[&_td]:[overflow-wrap:normal] [&_td:not(:first-child)]:whitespace-nowrap @max-sm:[&_tr>:nth-child(2)]:hidden @max-sm:[&_tr>:nth-child(3)]:hidden">
        <DataTable
          caption="Items"
          columns={[
            {
              key: 'name', header: 'Item', render: (r: OrderItem) => (
                <>
                  {r.productName}
                  <span className="block text-xs tabular-nums @sm:hidden">
                    {r.unit === 'piece' ? r.quantity : formatGroceryQty(r.quantity, r.unit)} × {formatINR(r.unitPrice)}
                  </span>
                </>
              ),
            },
            { key: 'qty', header: 'Qty', numeric: true, render: (r: OrderItem) => r.unit === 'piece' ? r.quantity : formatGroceryQty(r.quantity, r.unit) },
            { key: 'price', header: 'Price', numeric: true, render: (r: OrderItem) => formatINR(r.unitPrice) },
            { key: 'total', header: 'Total', numeric: true, render: (r: OrderItem) => formatINR(r.quantity * r.unitPrice - r.discountAmount) },
          ]}
          rows={items}
          getRowKey={(r) => r.id}
        />
      </div>
      <div className="mt-3 space-y-1 text-sm">
        <div className="flex justify-between"><span>Subtotal</span><span>{formatINR(cartTotals.subtotal)}</span></div>
        {cartTotals.totalDiscount > 0 && <div className="flex justify-between text-[var(--udbhav-success,#15803d)]"><span>Discount</span><span>-{formatINR(cartTotals.totalDiscount)}</span></div>}
        <div className="flex justify-between"><span>Tax</span><span>{formatINR(cartTotals.totalTax)}</span></div>
        <div className="flex justify-between border-t border-[var(--udbhav-border,#e7e5e4)] pt-1 font-semibold text-lg"><span>Total</span><span>{formatINR(cartTotals.grandTotal)}</span></div>
      </div>
    </div>
  )
}
