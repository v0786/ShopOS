import { Button } from '../ui'

export interface PosQuickAmountsProps {
  amounts: readonly number[]
  onSelect: (amount: number) => void
  currencySymbol?: string
}

/** Touch-friendly (>= 44px) quick tender buttons for retail counters. */
export function PosQuickAmounts({
  amounts,
  onSelect,
  currencySymbol = '₹',
}: PosQuickAmountsProps) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Quick tender amounts">
      {amounts.map((amt) => (
        <Button
          key={amt}
          variant="secondary"
          size="md"
          className="tabular-nums"
          onClick={() => onSelect(amt)}
          title="Quick tender: F2=search, F8=checkout, Esc=cancel"
        >
          {currencySymbol}
          {amt}
        </Button>
      ))}
    </div>
  )
}
