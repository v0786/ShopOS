import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { listWorkspaces, type Workspace } from '../../modules/workspace'
import { StatePanel } from '../../shared/patterns'
import type { Locale } from '../../shared/tokens'

type Selection = { organizationId?: string; storeId?: string }

export interface WorkspaceContextValue {
  workspaces: Workspace[]
  workspace?: Workspace
  store?: Workspace['stores'][number]
  select(selection: Selection): void
  refresh(organizationId?: string): void
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null)

export function useWorkspace() {
  return useContext(WorkspaceContext)
}

// Selection is a hint only. Never cache organization details, roles or access grants.
function loadSelection(key: string): Selection {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '{}') ?? {}
  } catch {
    return {}
  }
}

export function WorkspaceProvider({ userId, locale, children }: {
  userId: string
  locale: Locale
  children: ReactNode
}) {
  const storageKey = 'shopos.workspace.' + userId
  const [selection, select] = useState(() => loadSelection(storageKey))
  const [revision, reload] = useState(0)
  const [list, setList] = useState<Workspace[] | 'error'>()

  useEffect(() => {
    let current = true
    void listWorkspaces().then(
      rows => { if (current) setList(rows) },
      () => { if (current) setList('error') },
    )
    return () => { current = false }
  }, [revision])

  function refresh(organizationId?: string) {
    if (organizationId) select({ organizationId })
    setList(undefined)
    reload(n => n + 1)
  }

  const workspaces = Array.isArray(list) ? list : []
  const workspace = workspaces.find(w => w.organization.id === selection.organizationId) ?? workspaces[0]
  const store = workspace?.stores.find(s => s.id === selection.storeId) ?? workspace?.stores[0]
  const organizationId = workspace?.organization.id
  const storeId = store?.id
  useEffect(() => {
    if (!organizationId || !storeId) return
    const detail = { organizationId, storeId }
    try {
      localStorage.setItem(storageKey, JSON.stringify(detail))
    } catch { /* Selection is optional when storage is unavailable. */ }
    window.dispatchEvent(new CustomEvent('shopos.workspace-changed', { detail }))
  }, [organizationId, storeId, storageKey])

  if (!list) return <StatePanel kind="loading" locale={locale} />
  if (list === 'error') return <StatePanel kind="error" locale={locale} onRetry={() => refresh()} />
  return (
    <WorkspaceContext.Provider
      key={JSON.stringify([organizationId, storeId])}
      value={{ workspaces, workspace, store, select, refresh }}
    >
      {children}
    </WorkspaceContext.Provider>
  )
}
