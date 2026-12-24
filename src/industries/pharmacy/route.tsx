// P17 PH02/PH03 — Pharmacy route.
//
// Pharmacy dashboard with medicine catalogue, prescriptions and dispensing.
// Access is module-gated via the workspace config in App.tsx.
// Regulated workflows remain behind the production activation flag (default OFF).
import { useCallback, useEffect, useState } from 'react'
import { useWorkspace } from '../../app/providers/workspace-provider'
import {
  Button, TextField, SelectField, StatusBadge, DataTable, NotificationBanner,
} from '../../shared/ui'
import { StatePanel } from '../../shared/patterns'
import { t } from '../../shared/i18n/translations'
import type { Locale } from '../../shared/tokens'
import {
  listPharmacyMedicinesSupabase,
  listPharmacyPrescriptionsSupabase,
  listPharmacyStockBatchesSupabase,
  getPharmacyDashboardStatsSupabase,
} from './service.supabase'

interface MedicineRow {
  id: string
  name: string
  scheduleClassification: string | null
  requiresPrescription: boolean
  isActive: boolean
}

interface PrescriptionRow {
  id: string
  patientName: string
  prescriberName: string
  medicineName: string
  status: string
  issueDate: string
}

interface StockBatchRow {
  id: string
  batchNumber: string
  expiryDate: string | null
  quantity: number
  isQuarantined: boolean
  isRecalled: boolean
}

export function PharmacyRoute({ locale }: { locale: Locale }) {
  const context = useWorkspace()
  const workspace = context?.workspace
  const store = context?.store
  const [activeTab, setActiveTab] = useState<'medicines' | 'prescriptions' | 'stock'>('medicines')
  const [medicines, setMedicines] = useState<MedicineRow[]>([])
  const [prescriptions, setPrescriptions] = useState<PrescriptionRow[]>([])
  const [stockBatches, setStockBatches] = useState<StockBatchRow[]>([])
  const [stats, setStats] = useState<{
    medicinesToday: number
    prescriptionsToday: number
    pendingDispensing: number
    dispensedToday: number
    lowStockItems: number
    expiringSoonItems: number
  }>({ medicinesToday: 0, prescriptionsToday: 0, pendingDispensing: 0, dispensedToday: 0, lowStockItems: 0, expiringSoonItems: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [openMedicine, setOpenMedicine] = useState(false)
  const [medicineName, setMedicineName] = useState('')

  const loadData = useCallback(async () => {
    if (!workspace || !store) return
    setLoading(true)
    setError('')
    try {
      const [mRes, pRes, bRes, sRes] = await Promise.all([
        listPharmacyMedicinesSupabase(workspace.organization.id, store.id),
        listPharmacyPrescriptionsSupabase(workspace.organization.id, store.id),
        listPharmacyStockBatchesSupabase(workspace.organization.id, store.id),
        getPharmacyDashboardStatsSupabase(workspace.organization.id, store.id),
      ])
      setMedicines(mRes.map((m: any) => ({
        id: m.id, name: m.name,
        scheduleClassification: m.schedule_classification,
        requiresPrescription: m.requires_prescription,
        isActive: m.is_active,
      })))
      setPrescriptions(pRes.map((p: any) => ({
        id: p.id, patientName: p.patient_name,
        prescriberName: p.prescriber_name,
        medicineName: p.medicine_name,
        status: p.status,
        issueDate: p.issue_date,
      })))
      setStockBatches(bRes.map((b: any) => ({
        id: b.id, batchNumber: b.batch_number,
        expiryDate: b.expiry_date,
        quantity: Number(b.quantity),
        isQuarantined: b.is_quarantined,
        isRecalled: b.is_recalled,
      })))
      setStats(sRes)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load pharmacy data')
    } finally {
      setLoading(false)
    }
  }, [workspace, store])

  useEffect(() => { void loadData() }, [loadData])

  if (!workspace || !store) return <StatePanel kind="permissionDenied" locale={locale} />
  if (!workspace.access.has_access) return <StatePanel kind="permissionDenied" locale={locale} />
  if (!workspace.modules.includes('sales') && !workspace.modules.includes('catalogue')) {
    return <StatePanel kind="permissionDenied" locale={locale} />
  }

  const organization = workspace.organization
  const access = workspace.access

  const tabs: { id: 'medicines' | 'prescriptions' | 'stock'; label: string }[] = [
    { id: 'medicines', label: t(locale, 'pharmacy.tabMedicines') },
    { id: 'prescriptions', label: t(locale, 'pharmacy.tabPrescriptions') },
    { id: 'stock', label: t(locale, 'pharmacy.tabStock') },
  ]

  const isRestricted = (m: MedicineRow) => m.scheduleClassification === 'H' || m.scheduleClassification === 'H1' || m.scheduleClassification === 'X'

  if (loading) {
    return <StatePanel kind="loading" locale={locale} title={t(locale, 'state.loading')} />
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{t(locale, 'pharmacy.title')}</h1>
          <p className="text-sm">{organization.name} · {store.name}</p>
        </div>
        <div className="flex flex-wrap gap-2 items-center text-sm">
          <StatusBadge tone={access.has_access ? 'success' : 'warning'} label={access.status} />
          {stats.lowStockItems > 0 && <NotificationBanner tone="warning" title={t(locale, 'pharmacy.lowStock')} />}
        </div>
      </div>

      {error && <NotificationBanner tone="error" title={error} />}

      <div className="flex gap-2">
        {tabs.map(tab => (
          <Button
            key={tab.id}
            variant={activeTab === tab.id ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {/* Dashboard stats */}
      <div className="grid gap-3 md:grid-cols-3">
        <div className="p-4 rounded border bg-[var(--udbhav-card)]">
          <p className="text-xs text-[var(--udbhav-mutedForeground)]">{t(locale, 'pharmacy.statsMedicines')}</p>
          <p className="text-2xl font-semibold">{stats.medicinesToday}</p>
        </div>
        <div className="p-4 rounded border bg-[var(--udbhav-card)]">
          <p className="text-xs text-[var(--udbhav-mutedForeground)]">{t(locale, 'pharmacy.statsPrescriptions')}</p>
          <p className="text-2xl font-semibold">{stats.prescriptionsToday}</p>
        </div>
        <div className="p-4 rounded border bg-[var(--udbhav-card)]">
          <p className="text-xs text-[var(--udbhav-mutedForeground)]">{t(locale, 'pharmacy.statsPendingDispensing')}</p>
          <p className="text-2xl font-semibold">{stats.pendingDispensing}</p>
        </div>
      </div>

      {/* Medicines tab */}
      {activeTab === 'medicines' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end gap-2">
            <Button variant="primary" size="sm" onClick={() => setOpenMedicine(true)}>{t(locale, 'pharmacy.addMedicine')}</Button>
          </div>
          <DataTable
            caption={t(locale, 'pharmacy.medicinesCaption')}
            columns={[
              { key: 'name', header: t(locale, 'pharmacy.colName'), render: (m: MedicineRow) => m.name },
              { key: 'scheduleClassification', header: t(locale, 'pharmacy.colSchedule'), render: (m: MedicineRow) => m.scheduleClassification ?? t(locale, 'pharmacy.none') },
              { key: 'requiresPrescription', header: t(locale, 'pharmacy.colRx'), render: (m: MedicineRow) => m.requiresPrescription ? t(locale, 'pharmacy.yes') : t(locale, 'pharmacy.no') },
              { key: 'isActive', header: t(locale, 'pharmacy.colActive'), render: (m: MedicineRow) => m.isActive ? t(locale, 'pharmacy.active') : t(locale, 'pharmacy.inactive') },
            ]}
            rows={medicines}
            getRowKey={(m) => m.id}
            emptyMessage={t(locale, 'pharmacy.noMedicines')}
          />
          {medicines.some(isRestricted) && (
            <NotificationBanner tone="info" title={t(locale, 'pharmacy.restrictedNotice')} />
          )}
        </div>
      )}

      {/* Prescriptions tab */}
      {activeTab === 'prescriptions' && (
        <div className="flex flex-col gap-4">
          <DataTable
            caption={t(locale, 'pharmacy.prescriptionsCaption')}
            columns={[
              { key: 'patientName', header: t(locale, 'pharmacy.colPatient'), render: (p: PrescriptionRow) => p.patientName },
              { key: 'prescriberName', header: t(locale, 'pharmacy.colPrescriber'), render: (p: PrescriptionRow) => p.prescriberName },
              { key: 'medicineName', header: t(locale, 'pharmacy.colMedicine'), render: (p: PrescriptionRow) => p.medicineName },
              { key: 'status', header: t(locale, 'pharmacy.colStatus'), render: (p: PrescriptionRow) => p.status },
            ]}
            rows={prescriptions}
            getRowKey={(p) => p.id}
            emptyMessage={t(locale, 'pharmacy.noPrescriptions')}
          />
        </div>
      )}

      {/* Stock tab */}
      {activeTab === 'stock' && (
        <div className="flex flex-col gap-4">
          <DataTable
            caption={t(locale, 'pharmacy.stockCaption')}
            columns={[
              { key: 'batchNumber', header: t(locale, 'pharmacy.colBatch'), render: (b: StockBatchRow) => b.batchNumber },
              { key: 'expiryDate', header: t(locale, 'pharmacy.colExpiry'), render: (b: StockBatchRow) => b.expiryDate ?? t(locale, 'pharmacy.none') },
              { key: 'quantity', header: t(locale, 'pharmacy.colQty'), numeric: true, render: (b: StockBatchRow) => String(b.quantity) },
              { key: 'isQuarantined', header: t(locale, 'pharmacy.colQuarantined'), render: (b: StockBatchRow) => b.isQuarantined ? t(locale, 'pharmacy.yes') : t(locale, 'pharmacy.no') },
            ]}
            rows={stockBatches}
            getRowKey={(b) => b.id}
            emptyMessage={t(locale, 'pharmacy.noStock')}
          />
        </div>
      )}

      {/* Add medicine dialog */}
      {openMedicine && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-[var(--udbhav-card)] rounded p-6 w-full max-w-md shadow-xl">
            <h2 className="text-lg font-semibold mb-4">{t(locale, 'pharmacy.addMedicine')}</h2>
            <form onSubmit={(e) => {
              e.preventDefault()
              setOpenMedicine(false)
            }} className="space-y-3">
              <TextField label={t(locale, 'pharmacy.colName')} value={medicineName} onChange={e => setMedicineName(e.currentTarget.value)} required />
              <SelectField label={t(locale, 'pharmacy.colSchedule')} value="" options={[]} onChange={() => {}} />
              <Button variant="primary" type="submit">{t(locale, 'common.save')}</Button>
              <Button variant="secondary" type="button" onClick={() => setOpenMedicine(false)}>{t(locale, 'common.cancel')}</Button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
