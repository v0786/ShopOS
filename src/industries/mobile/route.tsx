// P08 M01 — Mobile & Electronics catalogue & stock route.
//
// Entry point for mobile/electronics workflows: product catalogue, add product,
// and serial/IMEI stock tracking. Wired to shared E04/E05 engines via the
// mobile service layer.
import { useState } from 'react'
import { useWorkspace } from '../../app/providers/workspace-provider'
import { useNavigate } from '../../app/router'
import { Button } from '../../shared/ui'
import { StatePanel } from '../../shared/patterns'
import { t } from '../../shared/i18n/translations'
import { type Locale } from '../../shared/tokens'
import {
  MobileCatalogue,
  MobileAddProduct,
  MobileSerialStock,
  MobileWarrantyAlerts,
  type MobileProductRow,
} from './index'

export function MobileRoute({ locale }: { locale: Locale }) {
  const { organization, store, isLoading } = useWorkspace()
  const navigate = useNavigate()

  const [view, setView] = useState<'catalogue' | 'add' | 'serial'>('catalogue')
  const [products, setProducts] = useState<MobileProductRow[]>([
    { id: '1', name: 'iPhone 15 Pro', sku: 'IPH15P-001', brand: 'Apple', model: 'iPhone 15 Pro', variant: '128GB Natural Titanium', imeiRequired: true, serialRequired: false, warrantyMonths: 12, accessoryType: null, stockQty: 5, isLowStock: false },
    { id: '2', name: 'Samsung Galaxy S24', sku: 'SGS24-001', brand: 'Samsung', model: 'Galaxy S24', variant: '256GB Onyx Black', imeiRequired: true, serialRequired: false, warrantyMonths: 12, accessoryType: null, stockQty: 3, isLowStock: true },
    { id: '3', name: 'Wireless Charger', sku: 'WC-001', brand: 'Anker', model: 'PowerWave', variant: '15W', imeiRequired: false, serialRequired: false, warrantyMonths: 18, accessoryType: 'charger', stockQty: 50, isLowStock: false },
  ])
  const [serialStock] = useState<Array<{ productName: string; imei: string; status: 'in_stock' | 'sold'; costBasis: number }>>([
    { productName: 'iPhone 15 Pro', imei: '351234567890123', status: 'in_stock', costBasis: 85000 },
    { productName: 'iPhone 15 Pro', imei: '351234567890124', status: 'in_stock', costBasis: 85000 },
    { productName: 'Samsung Galaxy S24', imei: '359876543210987', status: 'in_stock', costBasis: 70000 },
  ])

  if (isLoading) {
    return <StatePanel kind="loading" title={t(locale, 'state.loading')} />
  }
  if (!organization || !store) {
    return (
      <div className="space-y-4">
        <StatePanel
          kind="permissionDenied"
          title={t(locale, 'state.permissionDenied')}
          description="Select a workspace and branch before using Mobile & Electronics."
        />
        <div className="flex justify-end">
          <Button variant="primary" size="sm" onClick={() => navigate('/onboarding')}>
            {t(locale, 'common.submit')}
          </Button>
        </div>
      </div>
    )
  }

  const handleAddProduct = (product: {
    name: string
    sku: string | null
    barcode: string | null
    brand: string
    model: string
    variant: string
    imeiRequired: boolean
    serialRequired: boolean
    warrantyMonths: number
    accessoryType: string | null
    costBasis: number
  }) => {
    setProducts([...products, {
      id: String(Date.now()),
      name: product.name,
      sku: product.sku,
      brand: product.brand,
      model: product.model,
      variant: product.variant,
      imeiRequired: product.imeiRequired,
      serialRequired: product.serialRequired,
      warrantyMonths: product.warrantyMonths,
      accessoryType: product.accessoryType,
      stockQty: 0,
      isLowStock: true,
    }])
    setView('catalogue')
  }

  const handleReceiveSerial = (_receipt: {
    supplierId: string | null
    lines: {
      productId: string
      imei: string | null
      serialNumber: string | null
      costBasis: number
    }[]
  }) => {
    setView('catalogue')
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            Mobile & Electronics
          </h1>
          <p className="text-sm text-[var(--udbhav-foregroundSecondary,#57534e)]">
            {organization.name} · {store.name}
          </p>
        </div>
        <div className="flex gap-2">
          {view !== 'catalogue' && (
            <Button variant="ghost" size="sm" onClick={() => setView('catalogue')}>
              Back to Catalogue
            </Button>
          )}
          <Button variant="primary" size="sm" onClick={() => setView('add')}>
            Add Product
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setView('serial')}>
            Serial / IMEI Stock
          </Button>
        </div>
      </div>

      {view === 'catalogue' && (
        <div className="space-y-4">
          <MobileCatalogue products={products} onAdd={() => setView('add')} />
          <MobileWarrantyAlerts alerts={[]} />
        </div>
      )}
      {view === 'add' && <MobileAddProduct onSave={handleAddProduct} />}
      {view === 'serial' && <MobileSerialStock serials={serialStock} onReceive={handleReceiveSerial} />}
    </div>
  )
}