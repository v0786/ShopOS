import type { ReactNode } from 'react'

export interface ColumnDef<T> {
  key: string
  header: string
  numeric?: boolean
  render: (row: T) => ReactNode
}

export interface DataTableProps<T> {
  caption: string
  columns: readonly ColumnDef<T>[]
  rows: readonly T[]
  getRowKey: (row: T) => string
  emptyMessage?: string
  onRowClick?: (row: T) => void
}

/** Compact, horizontally scrollable data table for counter & back-office views. */
export function DataTable<T>({
  caption,
  columns,
  rows,
  getRowKey,
  emptyMessage = 'No records found.',
  onRowClick,
}: DataTableProps<T>) {
  if (rows.length === 0) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-md p-6 text-center text-sm"
        style={{
          backgroundColor: 'var(--udbhav-backgroundSecondary, #fafafa)',
          color: 'var(--udbhav-foregroundSecondary, #57534e)',
          border: '1px solid var(--udbhav-border, #e7e5e4)',
        }}
      >
        {emptyMessage}
      </div>
    )
  }

  return (
    <div
      className="w-full overflow-x-auto rounded-md"
      style={{
        backgroundColor: 'var(--udbhav-surface, #ffffff)',
        border: '1px solid var(--udbhav-border, #e7e5e4)',
      }}
    >
      <table className="w-full border-collapse text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr
            style={{
              backgroundColor: 'var(--udbhav-backgroundTertiary, #f5f5f4)',
              borderBottom: '1px solid var(--udbhav-border, #e7e5e4)',
            }}
          >
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={[
                  'px-3 py-2.5 text-xs font-semibold uppercase tracking-wide whitespace-nowrap',
                  col.numeric ? 'text-right' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                style={{ color: 'var(--udbhav-foregroundSecondary, #57534e)' }}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={getRowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              onKeyDown={onRowClick ? (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onRowClick(row); } } : undefined}
              tabIndex={onRowClick ? 0 : undefined}
              role={onRowClick ? 'button' : undefined}
              className={onRowClick ? 'cursor-pointer hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2' : undefined}
              style={{
                borderBottom: '1px solid var(--udbhav-border, #e7e5e4)',
                outlineColor: 'var(--udbhav-borderFocus, #22c55e)',
              }}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={[
                    'px-3 py-2.5 align-middle',
                    col.numeric ? 'tabular-nums text-right font-medium' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  style={{ color: 'var(--udbhav-foreground, #1c1917)' }}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
