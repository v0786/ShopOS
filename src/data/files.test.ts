import { describe, it, expect, beforeAll, afterAll, aroundEach } from 'vitest'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import { createTestDb, queryAsUser as request } from './testDb'

// Synthetic fixtures (seed.sql)
const APEX_OWNER = '00000000-0000-0000-0000-000000000001'
const APEX_ADMIN = '00000000-0000-0000-0000-000000000002'
const APEX_STAFF1 = '00000000-0000-0000-0000-000000000003' // assigned to DOWNTOWN only
const STAR_OWNER = '00000000-0000-0000-0000-000000000006'

const APEX_ORG = '10000000-0000-0000-0000-000000000001'
const STAR_ORG = '20000000-0000-0000-0000-000000000001'
const APEX_STORE_DT = '12000000-0000-0000-0000-000000000001'
const APEX_STORE_WST = '12000000-0000-0000-0000-000000000002'
const STAR_STORE_CTR = '22000000-0000-0000-0000-000000000001'

describe('E17 — File and document engine', () => {
  let cluster: PGlite
  let db: Transaction

  beforeAll(async () => { cluster = await createTestDb() }, 60_000)
  afterAll(async () => { await cluster?.close() })

  aroundEach(async run => {
    await cluster.transaction(async tx => {
      db = tx
      try {
        await run()
      } finally {
        await tx.rollback()
      }
    })
  })

  function q<T = Record<string, unknown>>(userId: string | null, sql: string, params: unknown[] = []) {
    return request<T>(db, userId, sql, params)
  }

  const DT_PATH = `${APEX_ORG}/${APEX_STORE_DT}/invoices/inv-001.pdf`
  const WST_PATH = `${APEX_ORG}/${APEX_STORE_WST}/invoices/inv-002.pdf`
  const ORG_PATH = `${APEX_ORG}/exports/report.csv`

  async function registerApexStoreFile(
    actor: string,
    storeId: string,
    path: string,
    overrides: Partial<{ mime: string; size: number; purpose: string; name: string }> = {},
  ) {
    const mime = overrides.mime ?? 'application/pdf'
    const size = overrides.size ?? 1024
    const purpose = overrides.purpose ?? 'invoice_document'
    const name = overrides.name ?? 'inv-001.pdf'
    return q<{ payload: { file_id: string; status: string } }>(actor, `
      SELECT public.register_file_object(
        $1::uuid, $2::uuid, 'business-files', $3, $4, $5, $6::bigint, $7, NULL
      ) AS payload
    `, [APEX_ORG, storeId, path, name, mime, size, purpose])
  }

  it('allows owner to register and read tenant-scoped file metadata', async () => {
    const rows = await registerApexStoreFile(APEX_OWNER, APEX_STORE_DT, DT_PATH)
    expect(rows[0].payload.status).toBe('active')
    expect(rows[0].payload.file_id).toBeTruthy()

    const visible = await q<{ id: string; storage_path: string; status: string }>(APEX_OWNER, `
      SELECT id, storage_path, status FROM public.file_objects WHERE organization_id = $1
    `, [APEX_ORG])
    expect(visible).toHaveLength(1)
    expect(visible[0].storage_path).toBe(DT_PATH)
    expect(visible[0].status).toBe('active')
  })

  it('allows admin to manage/register files (owner/admin manage per D-010)', async () => {
    const rows = await registerApexStoreFile(APEX_ADMIN, APEX_STORE_DT, DT_PATH)
    expect(rows[0].payload.status).toBe('active')

    const visible = await q<{ id: string }>(APEX_ADMIN, `
      SELECT id FROM public.file_objects WHERE organization_id = $1
    `, [APEX_ORG])
    expect(visible).toHaveLength(1)
  })

  it('allows assigned staff to register/read linked branch file metadata only', async () => {
    // Staff1 is assigned to DOWNTOWN only.
    const rows = await registerApexStoreFile(APEX_STAFF1, APEX_STORE_DT, DT_PATH)
    expect(rows[0].payload.status).toBe('active')

    const visible = await q<{ id: string; store_id: string }>(APEX_STAFF1, `
      SELECT id, store_id FROM public.file_objects WHERE organization_id = $1
    `, [APEX_ORG])
    expect(visible).toHaveLength(1)
    expect(visible[0].store_id).toBe(APEX_STORE_DT)
  })

  it('denies staff access to unassigned branch file metadata (D-010)', async () => {
    // File is in WEST branch; staff1 is not assigned to WEST.
    await registerApexStoreFile(APEX_OWNER, APEX_STORE_WST, WST_PATH)

    const visibleToStaff = await q<{ id: string }>(APEX_STAFF1, `
      SELECT id FROM public.file_objects WHERE organization_id = $1
    `, [APEX_ORG])
    expect(visibleToStaff).toHaveLength(0)

    // Owner/admin still retain access.
    const visibleToOwner = await q<{ id: string }>(APEX_OWNER, `
      SELECT id FROM public.file_objects WHERE organization_id = $1
    `, [APEX_ORG])
    expect(visibleToOwner).toHaveLength(1)
  })

  it('denies staff registration for an unassigned branch', async () => {
    await expect(registerApexStoreFile(APEX_STAFF1, APEX_STORE_WST, WST_PATH)).rejects.toMatchObject({ code: '42501' })
  })

  it('denies staff registration for org-level (unlinked) records', async () => {
    await expect(q(APEX_STAFF1, `
      SELECT public.register_file_object(
        $1::uuid, NULL, 'business-files', $2, 'report.csv', 'text/csv', 100::bigint, 'export', NULL
      )
    `, [APEX_ORG, ORG_PATH])).rejects.toMatchObject({ code: '42501' })
  })

  it('rejects disallowed MIME type and oversize file', async () => {
    await expect(registerApexStoreFile(APEX_OWNER, APEX_STORE_DT, `${APEX_ORG}/${APEX_STORE_DT}/x.exe`, {
      mime: 'application/x-msdownload',
      name: 'x.exe',
    })).rejects.toMatchObject({ code: '22023' })

    await expect(registerApexStoreFile(APEX_OWNER, APEX_STORE_DT, DT_PATH, {
      size: 10_485_761,
    })).rejects.toMatchObject({ code: '22023' })
  })

  it('archives file metadata (soft-delete) and does not hard delete', async () => {
    const reg = await registerApexStoreFile(APEX_OWNER, APEX_STORE_DT, DT_PATH)
    const fileId = reg[0].payload.file_id

    const archived = await q<{ payload: { status: string; already_archived: boolean } }>(APEX_OWNER, `
      SELECT public.archive_file_object($1::uuid, $2::uuid, 'No longer needed') AS payload
    `, [APEX_ORG, fileId])
    expect(archived[0].payload.status).toBe('archived')
    expect(archived[0].payload.already_archived).toBe(false)

    // Still readable by owner/admin (export/audit access preserved), but marked archived.
    const row = await q<{ status: string; archived_at: string | null; archive_reason: string | null }>(APEX_OWNER, `
      SELECT status, archived_at::text, archive_reason FROM public.file_objects WHERE id = $1
    `, [fileId])
    expect(row[0].status).toBe('archived')
    expect(row[0].archived_at).toBeTruthy()
    expect(row[0].archive_reason).toBe('No longer needed')

    // Direct hard delete is blocked (no DELETE policy/grant for authenticated).
    await expect(q(APEX_OWNER, `DELETE FROM public.file_objects WHERE id = $1`, [fileId])).rejects.toThrow()
    const stillThere = await q<{ id: string }>(APEX_OWNER, `SELECT id FROM public.file_objects WHERE id = $1`, [fileId])
    expect(stillThere).toHaveLength(1)
  })

  it('enforces tenant isolation for reads and registration (cross-tenant denied)', async () => {
    await registerApexStoreFile(APEX_OWNER, APEX_STORE_DT, DT_PATH)

    // Star owner cannot see Apex files.
    const starView = await q<{ id: string }>(STAR_OWNER, `SELECT id FROM public.file_objects WHERE organization_id = $1`, [APEX_ORG])
    expect(starView).toHaveLength(0)

    // Star owner cannot register metadata into Apex org.
    await expect(q(STAR_OWNER, `
      SELECT public.register_file_object(
        $1::uuid, $2::uuid, 'business-files', $3, 'steal.pdf', 'application/pdf', 100::bigint, 'invoice_document', NULL
      )
    `, [APEX_ORG, APEX_STORE_DT, DT_PATH])).rejects.toMatchObject({ code: '42501' })

    // Star owner cannot archive Apex file.
    const apexFile = await q<{ id: string }>(APEX_OWNER, `SELECT id FROM public.file_objects WHERE organization_id = $1`, [APEX_ORG])
    await expect(q(STAR_OWNER, `
      SELECT public.archive_file_object($1::uuid, $2::uuid, 'bad')
    `, [APEX_ORG, apexFile[0].id])).rejects.toMatchObject({ code: '22023' }) // not found in their scope

    // Sanity: Star owner can register in own org path.
    const starPath = `${STAR_ORG}/${STAR_STORE_CTR}/docs/doc.pdf`
    const starReg = await q<{ payload: { status: string } }>(STAR_OWNER, `
      SELECT public.register_file_object(
        $1::uuid, $2::uuid, 'business-files', $3, 'doc.pdf', 'application/pdf', 100::bigint, 'customer_document', NULL
      ) AS payload
    `, [STAR_ORG, STAR_STORE_CTR, starPath])
    expect(starReg[0].payload.status).toBe('active')
  })

  it('rejects path/org mismatch (prevents cross-tenant path spoofing)', async () => {
    await expect(q(APEX_OWNER, `
      SELECT public.register_file_object(
        $1::uuid, $2::uuid, 'business-files', $3, 'x.pdf', 'application/pdf', 100::bigint, 'invoice_document', NULL
      )
    `, [APEX_ORG, APEX_STORE_DT, `${STAR_ORG}/${APEX_STORE_DT}/x.pdf`])).rejects.toMatchObject({ code: '22023' })
  })
})
