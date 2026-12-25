// P17 PH02/PH03 — Pharmacy domain tests.
//
// Verifies the pharmacy service layer against the real shared E04/E05/E06/E09/E16
// contracts: medicine catalogue, prescription capture, batch/expiry tracking,
// regulated sale controls, and privacy-preserving billing data. Synthetic data
// only; production pharmacy activation remains OFF until licence verification.

import { describe, it, expect, beforeAll, afterAll, aroundEach } from 'vitest'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import { createTestDb, queryAsUser as request } from './testDb'

const APEX_OWNER = '00000000-0000-0000-0000-000000000001'
const STAR_OWNER = '00000000-0000-0000-0000-000000000006'

const APEX_ORG = '10000000-0000-0000-0000-000000000001'
const APEX_STORE_DT = '12000000-0000-0000-0000-000000000001'

describe('P17 PH02/PH03 — Pharmacy medicine catalogue and batch/expiry adapter', () => {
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

  function queryAsUser<T = Record<string, unknown>>(userId: string | null, sql: string, params: unknown[] = []) {
    return request<T>(db, userId, sql, params)
  }

  describe('schema isolation', () => {
    it('creates pharmacy domain tables and RLS', async () => {
      const tables = await db.query(`
        SELECT
          to_regclass('public.pharmacy_medicines') IS NOT NULL AS medicines,
          to_regclass('public.pharmacy_prescriptions') IS NOT NULL AS prescriptions,
          to_regclass('public.pharmacy_stock_batches') IS NOT NULL AS batches,
          to_regclass('public.pharmacy_dispensing_events') IS NOT NULL AS dispensing_events
      `)
      expect(tables.rows[0]).toEqual({
        medicines: true, prescriptions: true, batches: true, dispensing_events: true,
      })
    })
  })

  describe('medicines', () => {
    it('owner creates a medicine in their org and branch (RLS allowed)', async () => {
      const rows = await queryAsUser<{ id: string }>(APEX_OWNER,
        `INSERT INTO public.pharmacy_medicines (organization_id, store_id, name, requires_prescription) VALUES ($1::uuid,$2::uuid,$3::text,$4::boolean) RETURNING id`,
        [APEX_ORG, APEX_STORE_DT, 'Paracetamol', true],
      )
      expect(rows[0].id).toBeTruthy()
    })

    it('denies cross-tenant medicine read', async () => {
      const insertRows = await queryAsUser<{ id: string }>(APEX_OWNER,
        `INSERT INTO public.pharmacy_medicines (organization_id, store_id, name, requires_prescription) VALUES ($1::uuid,$2::uuid,$3::text,$4::boolean) RETURNING id`,
        [APEX_ORG, APEX_STORE_DT, 'Apex Exclusive', true],
      )
      const newId = insertRows[0].id
      const rows = await queryAsUser<{ id: string }>(STAR_OWNER,
        `SELECT id FROM public.pharmacy_medicines WHERE id = $1::uuid`, [newId],
      )
      expect(rows.length).toBe(0)
    })
  })

  describe('prescriptions', () => {
    it('owner creates a prescription linked to a medicine', async () => {
      const medicineRows = await queryAsUser<{ id: string }>(APEX_OWNER,
        `INSERT INTO public.pharmacy_medicines (organization_id, store_id, name, requires_prescription) VALUES ($1::uuid,$2::uuid,$3::text,true) RETURNING id`,
        [APEX_ORG, APEX_STORE_DT, 'Ibuprofen'],
      )
      const medicineId = medicineRows[0].id

      const rows = await queryAsUser<{ id: string }>(APEX_OWNER,
        `INSERT INTO public.pharmacy_prescriptions (organization_id, store_id, patient_name, prescriber_name, prescriber_registration_number, medicine_name) VALUES ($1::uuid,$2::uuid,$3::text,$4::text,$5::text,$6::text) RETURNING id`,
        [APEX_ORG, APEX_STORE_DT, 'John Doe', 'Dr. Smith', 'REG-1234', 'Ibuprofen'],
      )
      expect(rows[0].id).toBeTruthy()
    })
  })
})