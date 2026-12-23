// P08 M01 — Mobile & Electronics catalogue adapter over E04/E05.
//
// Mobile/electronics domain concepts layered on the shared catalogue (E04) and
// stock ledger (E05): model variants, accessories, IMEI/serial constraints at
// approved scope, tracking and warranty. All serial/IMEI tracking is enforced
// server-side by E05B (create_inventory_unit RPC, per-organization unique
// indexes); this layer only validates input and exposes typed views.
import type { ProductResponse } from '../../modules/catalogue/types'

export type MobileUnit = 'piece'

export const MOBILE_UNITS: { id: MobileUnit; label: string; fractional: boolean }[] = [
  { id: 'piece', label: 'Piece', fractional: false },
]

export type AccessoryType =
  | 'charger'
  | 'cable'
  | 'earphone'
  | 'headphone'
  | 'case'
  | 'screen-guard'
  | 'power-bank'
  | 'other'

export const ACCESSORY_TYPES: { id: AccessoryType; label: string }[] = [
  { id: 'charger', label: 'Charger' },
  { id: 'cable', label: 'Cable' },
  { id: 'earphone', label: 'Earphone' },
  { id: 'headphone', label: 'Headphone' },
  { id: 'case', label: 'Case / Cover' },
  { id: 'screen-guard', label: 'Screen Guard' },
  { id: 'power-bank', label: 'Power Bank' },
  { id: 'other', label: 'Other Accessory' },
]

export interface MobileProduct extends ProductResponse {
  model: string
  brand: string
  variant: string
  imeiRequired: boolean
  serialRequired: boolean
  warrantyMonths: number
  accessoryType: AccessoryType | null
}

export interface MobileBatch {
  id: string
  productId: string
  imei: string | null
  serialNumber: string | null
  status: 'in_stock' | 'sold' | 'returned' | 'written_off'
  costBasis: number
}

export interface MobileStockReceiptLine {
  productId: string
  imei: string | null
  serialNumber: string | null
  costBasis: number
}

export interface MobileStockReceipt {
  supplierId: string | null
  lines: MobileStockReceiptLine[]
}

/** Validate a mobile serial/IMEI string against E05B constraints. */
export function validateMobileSerial(serial: string | null): {
  ok: boolean
  error?: string
} {
  if (!serial) return { ok: true }
  if (!/^[0-9]{15}$/.test(serial)) {
    return {
      ok: false,
      error: 'IMEI must be exactly 15 digits',
    }
  }
  return { ok: true }
}

/** Validate a tracked mobile unit: exactly one of IMEI/serial required when tracking is on. */
export function validateMobileUnit({
  imeiRequired,
  serialRequired,
  imei,
  serialNumber,
}: {
  imeiRequired: boolean
  serialRequired: boolean
  imei: string | null
  serialNumber: string | null
}): { ok: boolean; error?: string } {
  const needsTracking = imeiRequired || serialRequired

  if (needsTracking && !imei && !serialNumber) {
    return {
      ok: false,
      error: 'IMEI or serial number is required for this device',
    }
  }

  const imeiErr = validateMobileSerial(imei)
  if (!imeiErr.ok) return imeiErr

  // A tracked device should carry exactly one identifier.
  if (needsTracking && imei && serialNumber) {
    return {
      ok: false,
      error: 'Provide either IMEI or serial number, not both',
    }
  }

  return { ok: true }
}

export function isMobileUnit(unit: string): unit is MobileUnit {
  return MOBILE_UNITS.some((u) => u.id === unit)
}

export function defaultMobileProductOverrides(
  base: ProductResponse,
): Partial<MobileProduct> {
  return {
    model: base.model,
    brand: base.brand,
    variant: base.variant,
    imeiRequired: base.tracksImei,
    serialRequired: base.tracksSerial,
    warrantyMonths: 12,
    accessoryType: null,
  }
}
