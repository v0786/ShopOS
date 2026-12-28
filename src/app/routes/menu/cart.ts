// P09 RQR — Client-side cart for the public QR customer menu.
//
// Persisted in localStorage so the cart survives refreshes. Each device
// maintains its own individual cart; it is not a confirmed transaction
// until the server accepts the order (offline drafts are not confirmed
// transactions).
export interface CartLine {
  productId: string
  name: string
  pricePaise: number
  quantity: number
  modifierSelections: Record<string, string[]>
  specialInstructions?: string
}

const STORAGE_KEY = 'shopos.qr.cart'

function read(): CartLine[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    return JSON.parse(raw) as CartLine[]
  } catch {
    return []
  }
}

function write(lines: CartLine[]) {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(STORAGE_KEY, JSON.stringify(lines))
  window.dispatchEvent(new CustomEvent('shopos.cart-changed', { detail: { lines } }))
}

export const cartStore = {
  lines(): CartLine[] {
    return read()
  },

  add(line: CartLine) {
    const lines = read()
    const existing = lines.find(
      (l) =>
        l.productId === line.productId &&
        JSON.stringify(l.modifierSelections) === JSON.stringify(line.modifierSelections) &&
        l.specialInstructions === line.specialInstructions,
    )
    if (existing) {
      existing.quantity += line.quantity
    } else {
      lines.push(line)
    }
    write(lines)
  },

  setQuantity(productId: string, quantity: number) {
    const lines = read()
    for (const l of lines) {
      if (l.productId === productId) {
        if (quantity <= 0) {
          const idx = lines.indexOf(l)
          if (idx >= 0) lines.splice(idx, 1)
        } else {
          l.quantity = quantity
        }
        break
      }
    }
    write(lines)
  },

  clear() {
    write([])
  },

  totalPaise(): number {
    return read().reduce((sum, l) => sum + l.pricePaise * l.quantity, 0)
  },

  count(): number {
    return read().reduce((sum, l) => sum + l.quantity, 0)
  },

  onChange(listener: (lines: CartLine[]) => void) {
    const handler = (e: CustomEvent) => listener(e.detail.lines)
    window.addEventListener('shopos.cart-changed', handler as EventListener)
    return () => window.removeEventListener('shopos.cart-changed', handler as EventListener)
  },
}
