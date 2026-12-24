import { describe, it, expect, beforeAll, afterAll, aroundEach } from 'vitest'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import { createTestDb, queryAsUser as request } from './testDb'

const APEX_OWNER = '00000000-0000-0000-0000-000000000001'
const APEX_STAFF1 = '00000000-0000-0000-0000-000000000003'
const STAR_OWNER = '00000000-0000-0000-0000-000000000006'
const APEX_ORG = '10000000-0000-0000-0000-000000000001'
const APEX_STORE_DT = '12000000-0000-0000-0000-000000000001'
const APEX_STORE_WST = '12000000-0000-0000-0000-000000000002'

describe('P10 Clinic — patients, doctors, visits, prescriptions', () => {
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

  async function insertPatient(userId: string, orgId: string, storeId: string, name = 'Test Patient') {
    const rows = await queryAsUser<{ id: string }>(userId,
      `INSERT INTO public.clinic_patients (organization_id, store_id, name) VALUES ($1::uuid,$2::uuid,$3::text) RETURNING id`,
      [orgId, storeId, name],
    )
    return rows[0].id
  }

  describe('schema isolation', () => {
    it('creates clinic domain tables and RLS', async () => {
      const tables = await db.query(`
        SELECT
          to_regclass('public.clinic_patients') IS NOT NULL AS patients,
          to_regclass('public.clinic_patient_consent') IS NOT NULL AS consent,
          to_regclass('public.clinic_doctors') IS NOT NULL AS doctors,
          to_regclass('public.clinic_staff') IS NOT NULL AS staff,
          to_regclass('public.clinic_visits') IS NOT NULL AS visits,
          to_regclass('public.clinic_prescriptions') IS NOT NULL AS prescriptions
      `)
      expect(tables.rows[0]).toEqual({
        patients: true, consent: true, doctors: true, staff: true, visits: true, prescriptions: true,
      })
      const policies = await db.query(`SELECT count(*) AS c FROM pg_policies WHERE tablename LIKE 'clinic_%'`)
      expect(Number((policies.rows[0] as { c: string | number }).c)).toBeGreaterThanOrEqual(12)
    })
  })

  describe('patients', () => {
    it('owner creates a patient in their org and branch (RLS allowed)', async () => {
      const id = await insertPatient(APEX_OWNER, APEX_ORG, APEX_STORE_DT, 'Priya Agarwal')
      const rows = await queryAsUser<{ name: string }>(APEX_OWNER,
        `SELECT name FROM public.clinic_patients WHERE id = $1::uuid`, [id],
      )
      expect(rows[0].name).toBe('Priya Agarwal')
    })

    it('denies cross-tenant patient read (Star cannot see Apex patient)', async () => {
      const id = await insertPatient(APEX_OWNER, APEX_ORG, APEX_STORE_DT, 'Apex Secret')
      const rows = await queryAsUser<{ id: string }>(STAR_OWNER,
        `SELECT id FROM public.clinic_patients WHERE id = $1::uuid`, [id],
      )
      expect(rows.length).toBe(0)
    })

    it('denies staff creation of patients in a branch they are not assigned to', async () => {
      let error: unknown = null
      try {
        await queryAsUser<{ id: string }>(APEX_STAFF1,
          `INSERT INTO public.clinic_patients (organization_id, store_id, name) VALUES ($1::uuid,$2::uuid,$3::text) RETURNING id`,
          [APEX_ORG, APEX_STORE_WST, 'Wrong Branch'],
        )
      } catch (e) {
        error = e
      }
      expect(error).not.toBeNull()
    })
  })

  describe('patient consent (append-only ledger)', () => {
    it('records consent and reads it back for an entitled member', async () => {
      const patientId = await insertPatient(APEX_OWNER, APEX_ORG, APEX_STORE_DT, 'Consent Test')
      await queryAsUser(APEX_OWNER,
        `INSERT INTO public.clinic_patient_consent (organization_id, patient_id, consent_type, granted, recorded_by) VALUES ($1::uuid,$2::uuid,$3::text,$4::boolean,$5::uuid)`,
        [APEX_ORG, patientId, 'treatment', true, APEX_OWNER],
      )
      const rows = await queryAsUser<{ granted: boolean }>(APEX_OWNER,
        `SELECT granted FROM public.clinic_patient_consent WHERE patient_id = $1::uuid AND consent_type = 'treatment'`,
        [patientId],
      )
      expect(rows[0].granted).toBe(true)
    })
  })

  describe('doctors', () => {
    it('owner creates a clinic doctor linked to a shared service_resource', async () => {
      const resourceRows = await queryAsUser<{ id: string }>(APEX_OWNER,
        `INSERT INTO public.service_resources (organization_id, store_id, name, resource_type) VALUES ($1::uuid,$2::uuid,$3::text,$4::text) RETURNING id`,
        [APEX_ORG, APEX_STORE_DT, 'Dr. Clinician', 'doctor'],
      )
      const resourceId = resourceRows[0].id
      await queryAsUser(APEX_OWNER,
        `INSERT INTO public.clinic_doctors (organization_id, store_id, resource_id, name) VALUES ($1::uuid,$2::uuid,$3::uuid,$4::text)`,
        [APEX_ORG, APEX_STORE_DT, resourceId, 'Dr. Test'],
      )
      const rows = await queryAsUser<{ name: string }>(APEX_OWNER,
        `SELECT name FROM public.clinic_doctors WHERE organization_id = $1::uuid AND resource_id = $2::uuid`,
        [APEX_ORG, resourceId],
      )
      expect(rows[0].name).toBe('Dr. Test')
    })
  })

  describe('visits and prescriptions', () => {
    it('owner creates a visit and a prescription linked to it', async () => {
      const patientId = await insertPatient(APEX_OWNER, APEX_ORG, APEX_STORE_DT, 'Visit Patient')
      const visits = await queryAsUser<{ id: string }>(APEX_OWNER,
        `INSERT INTO public.clinic_visits (organization_id, store_id, patient_id, reason, clinician_notes, created_by) VALUES ($1::uuid,$2::uuid,$3::uuid,$4::text,$5::text,$6::uuid) RETURNING id`,
        [APEX_ORG, APEX_STORE_DT, patientId, 'General checkup', 'Notes', APEX_OWNER],
      )
      const visitId = visits[0].id
      // Need a doctor for the prescription; create one (linked to a resource).
      const resourceRows = await queryAsUser<{ id: string }>(APEX_OWNER,
        `INSERT INTO public.service_resources (organization_id, store_id, name, resource_type) VALUES ($1::uuid,$2::uuid,$3::text,$4::text) RETURNING id`,
        [APEX_ORG, APEX_STORE_DT, 'Dr. Visit', 'doctor'],
      )
      const doctor = await queryAsUser<{ id: string }>(APEX_OWNER,
        `INSERT INTO public.clinic_doctors (organization_id, store_id, resource_id, name) VALUES ($1::uuid,$2::uuid,$3::uuid,$4::text) RETURNING id`,
        [APEX_ORG, APEX_STORE_DT, resourceRows[0].id, 'Dr. Visit'],
      )
      const prescription = await queryAsUser<{ id: string }>(APEX_OWNER,
        `INSERT INTO public.clinic_prescriptions (organization_id, store_id, visit_id, patient_id, doctor_id, medicine_name, created_by) VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::uuid,$6::text,$7::uuid) RETURNING id`,
        [APEX_ORG, APEX_STORE_DT, visitId, patientId, doctor[0].id, 'Paracetamol 500mg', APEX_OWNER],
      )
      expect(prescription[0].id).toBeTruthy()
    })

    it('denies cross-tenant visit read', async () => {
      const patientId = await insertPatient(APEX_OWNER, APEX_ORG, APEX_STORE_DT, 'Visit Patient 2')
      const visitId = (await queryAsUser<{ id: string }>(APEX_OWNER,
        `INSERT INTO public.clinic_visits (organization_id, store_id, patient_id, reason, created_by) VALUES ($1::uuid,$2::uuid,$3::uuid,$4::text,$5::uuid) RETURNING id`,
        [APEX_ORG, APEX_STORE_DT, patientId, 'Checkup', APEX_OWNER],
      ))[0].id
      const rows = await queryAsUser<{ id: string }>(STAR_OWNER,
        `SELECT id FROM public.clinic_visits WHERE id = $1::uuid`, [visitId],
      )
      expect(rows.length).toBe(0)
    })
  })
})
