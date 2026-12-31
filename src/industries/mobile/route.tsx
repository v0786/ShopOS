// P08 M01 — Mobile & Electronics catalogue & stock route.
//
// Wired to the server-authoritative get_mobile_workspace / post_mobile_command
// RPCs through src/industries/mobile/service.ts. No fixture state: tenant and
// branch scope come from the workspace provider and are enforced by the RPCs.
import { useCallback, useEffect, useState } from 'react'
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
import { getMobileWorkspace, postMobileCommand } from './service'
import type { MobileBatch, MobileProductInput, MobileScope } from './types'

const LOW_STOCK_THRESHOLD = 5

function toProductRow(product: Awaited<ReturnType<typeof getMobileWorkspace>>['products'][number]): MobileProductRow {
  return {
    id: product.id,
    name: product.name,
    sku: product.sku,
    brand: product.brand,
    model: product.model,
    variant: product.variant ?? '',
    imeiRequired: product.imeiRequired,
    serialRequired: product.serialRequired,
    warrantyMonths: product.warrantyMonths,
    accessoryType: product.accessoryType,
    stockQty: product.stockQty,
    sellingPrice: product.sellingPrice,
    isLowStock: product.stockQty <= LOW_STOCK_THRESHOLD,
  }
}

function toBatch(unit: Awaited<ReturnType<typeof getMobileWorkspace>>['units'][number]): MobileBatch {
  return {
    id: unit.id,
    productId: unit.productId,
    productName: unit.productName,
    imei: unit.imei,
    serialNumber: unit.serialNumber,
    status: unit.status,
    costBasis: Number(unit.costBasis ?? 0),
  }
}

export function MobileRoute({ locale }: { locale: Locale }) {
  // The workspace provider exposes { workspaces, workspace, store, select, refresh };
  // it renders its own loading/error StatePanel, so context is null only pre-load.
  const context = useWorkspace()
  const organization = context?.workspace?.organization
  const store = context?.store
  const navigate = useNavigate()

  const scope: MobileScope | null = organization && store
    ? { organizationId: organization.id, storeId: store.id }
    : null

  const [view, setView] = useState<'catalogue' | 'add' | 'serial'>('catalogue')
  const [products, setProducts] = useState<MobileProductRow[]>([])
  const [serialStock, setSerialStock] = useState<MobileBatch[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async (active: MobileScope) => {
    setLoading(true)
    setError(null)
    try {
      const board = await getMobileWorkspace(active)
      setProducts((board.products ?? []).map(toProductRow))
      setSerialStock((board.units ?? []).map(toBatch))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load mobile workspace')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!scope) return
    void load(scope)
  }, [scope?.organizationId, scope?.storeId, load])

  if (!context) {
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

  const activeScope: MobileScope = { organizationId: organization.id, storeId: store.id }

  const handleAddProduct = async (product: {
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
    sellingPrice: number
    purchasePrice: number | null
  }) => {
    const input: MobileProductInput = {
      name: product.name,
      sku: product.sku,
      barcode: product.barcode,
      brand: product.brand,
      model: product.model,
      variant: product.variant,
      tracking: product.imeiRequired ? 'imei' : product.serialRequired ? 'serial' : 'none',
      accessoryType: product.accessoryType as MobileProductInput['accessoryType'],
      warrantyMonths: product.warrantyMonths,
      sellingPrice: product.sellingPrice.toFixed(2),
    }
    await postMobileCommand(activeScope, crypto.randomUUID(), { action: 'product', ...input })
    await load(activeScope)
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

      {error && (
        <StatePanel kind="error" title="Mobile workspace" description={error} onRetry={() => void load(activeScope)} />
      )}

      {view === 'catalogue' && (
        <div className="space-y-4">
          <MobileCatalogue products={products} onAdd={() => setView('add')} />
          <MobileWarrantyAlerts
            products={products.map((p) => ({
              id: p.id,
              name: p.name,
              warrantyMonths: p.warrantyMonths,
              stockQty: p.stockQty,
            }))}
          />
        </div>
      )}
      {view === 'add' && <MobileAddProduct onSave={handleAddProduct} />}
      {view === 'serial' && <MobileSerialStock stock={serialStock} />}
      {loading && <StatePanel kind="loading" title={t(locale, 'state.loading')} />}
    </div>
  )
}
