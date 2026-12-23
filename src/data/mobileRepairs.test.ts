import type { PGlite, Transaction } from '@electric-sql/pglite'
import { afterAll, aroundEach, beforeAll, describe, expect, it } from 'vitest'
import type { RepairBoard, RepairCommand, RepairResult } from '../industries/mobile/repairs'
import { createTestDb, queryAsUser } from './testDb'

const org = '10000000-0000-0000-0000-000000000001'
const store = '12000000-0000-0000-0000-000000000001'
const west = '12000000-0000-0000-0000-000000000002'
const owner = '00000000-0000-0000-0000-000000000001'
const staff = '00000000-0000-0000-0000-000000000003'
const westStaff = '00000000-0000-0000-0000-000000000004'
const inactive = '00000000-0000-0000-0000-000000000005'
const otherOwner = '00000000-0000-0000-0000-000000000006'
const platformAdmin = '00000000-0000-0000-0000-000000000009'
const intake = { action: 'create', device: 'Demo handset', condition: 'Light wear', issue: 'No power' } as const

describe('P08 M03 repair jobs', () => {
  let cluster: PGlite
  let db: Transaction
  let customerId: string
  beforeAll(async () => { cluster = await createTestDb() }, 90_000)
  afterAll(async () => { await cluster?.close() })

  aroundEach(async run => {
    await cluster.transaction(async transaction => {
      db = transaction
      try {
        customerId = await customer(store)
        await run()
      } finally {
        await db.rollback()
      }
    })
  })

  async function customer(branch: string) {
    const [row] = await queryAsUser<{ id: string }>(db, owner,
      "SELECT (public.upsert_customer($1,$2,NULL,'Test buyer')).id", [org, branch])
    return row.id
  }

  async function post(command: RepairCommand, key = crypto.randomUUID(), actor = owner, branch = store) {
    const [row] = await queryAsUser<{ result: RepairResult }>(db, actor,
      'SELECT public.post_mobile_repair($1,$2,$3,$4) AS result', [org, branch, key, JSON.stringify(command)])
    return row.result
  }

  async function board(actor: string | null = owner, search = '', branch = store) {
    const [row] = await queryAsUser<{ result: RepairBoard }>(db, actor,
      'SELECT public.get_mobile_repairs($1,$2,$3) AS result', [org, branch, search])
    return row.result
  }

  async function file(branch: string) {
    const [row] = await queryAsUser<{ id: string }>(db, owner, `
      SELECT public.register_file_object($1,$2,'business-files',$3,'intake.pdf','application/pdf',
        112,'customer_document',NULL)->>'file_id' AS id
    `, [org, branch, `${org}/${branch}/intake.pdf`])
    return row.id
  }

  it('uses the workspace owner as an available technician before a profile exists', async () => {
    const userId = crypto.randomUUID()
    await db.query('INSERT INTO auth.users (id) VALUES ($1)', [userId])
    const [{ id }] = await queryAsUser<{ id: string }>(db, userId, `SELECT public.provision_workspace('{
      "businessName":"Test repair","businessSlug":"test-repair","storeName":"Main","industry":"mobile",
      "modules":["stock","crm"],"ownerName":"New owner","taxEnabled":false
    }') AS id`)
    const [{ branch }] = (await db.query<{ branch: string }>(
      'SELECT id AS branch FROM public.stores WHERE organization_id=$1', [id])).rows
    const [{ result }] = await queryAsUser<{ result: RepairBoard }>(db, userId,
      'SELECT public.get_mobile_repairs($1,$2) AS result', [id, branch])
    expect(result.technicians).toEqual([{ id: userId, name: 'New owner' }])
  })

  it('checks technician eligibility, approval evidence, state order and replay identity', async () => {
    const key = crypto.randomUUID()
    const command = { ...intake, customerId }
    const { jobId } = await post(command, key)
    expect(await post(command, key)).toMatchObject({ jobId, duplicate: true, status: 'received' })
    await expect(post({ ...command, device: 'Another' }, key)).rejects.toMatchObject({ code: '23505' })
    await expect(post({ action: 'start', jobId })).rejects.toMatchObject({ code: '23514' })
    const estimate = { action: 'estimate', technicianId: staff, amount: '23.50', jobId } as const
    for (const technicianId of [inactive, otherOwner, westStaff]) {
      await expect(post({ ...estimate, technicianId })).rejects.toMatchObject({ code: '22023' })
    }
    for (const amount of ['-2', '23.501', 'NaN']) {
      await expect(post({ ...estimate, amount })).rejects.toMatchObject({ code: '22023' })
    }
    await post(estimate)
    await expect(post({ action: 'approve', jobId, note: ' \n\t' })).rejects.toMatchObject({ code: '22023' })
    await expect(post({ action: 'start', jobId })).rejects.toMatchObject({ code: '23514' })
    await post({ action: 'approve', jobId, note: 'Counter approval A' })
    await db.query("UPDATE public.organization_memberships SET status='deactivated' WHERE user_id=$1", [staff])
    await expect(post({ action: 'start', jobId })).rejects.toMatchObject({ code: '22023' })
    await post({ action: 'assign', jobId, technicianId: owner })
    await post({ action: 'start', jobId })
    await expect(post({ action: 'deliver', jobId })).rejects.toMatchObject({ code: '23514' })
    await post({ action: 'ready', jobId })
    await post({ action: 'deliver', jobId })
    await expect(post({ action: 'cancel', jobId, note: 'Late' })).rejects.toMatchObject({ code: '23514' })
    const { jobs } = await board(owner, jobId)
    expect(jobs[0]).toMatchObject({ status: 'delivered', amount: '23.50', technicianId: owner })
    expect(jobs[0].history.map(event => event.action)).toEqual([
      'create', 'estimate', 'approve', 'assign', 'start', 'ready', 'deliver',
    ])
    const audit = await db.query("SELECT action FROM public.audit_events WHERE entity_type='mobile_repair' AND entity_id=$1", [jobId])
    expect(audit.rows).toHaveLength(7)
  })

  it('deducts whole parts by one audited adjustment, rolling back invalid usage', async () => {
    const { jobId } = await post({ ...intake, customerId })
    const [{ productId }] = await queryAsUser<{ productId: string }>(db, owner, `
      SELECT (public.create_product($1,'Test screen',NULL,NULL,'','','','','piece','',
        false,NULL,false,false,120,75)).id AS "productId"
    `, [org])
    await db.query(`
      INSERT INTO public.mobile_products(organization_id,product_id,warranty_months,accessory_type)
      VALUES ($1,$2,0,'spare-part')
    `, [org, productId])
    await queryAsUser(db, owner, `
      SELECT public.adjust_stock_quantity($1,$2,$3,2,'adjustment','Opening inventory',gen_random_uuid(),'opening')
    `, [org, store, productId])
    const part = { action: 'part', productId, jobId, quantity: '1' } as const
    await post({ action: 'estimate', jobId, technicianId: owner, amount: '0' })
    await expect(post(part)).rejects.toMatchObject({ code: '23514' })
    await post({ action: 'approve', jobId, note: 'Counter approval B' })
    await post({ action: 'start', jobId })
    await expect(post({ ...part, quantity: '0.5' })).rejects.toMatchObject({ code: '22023' })
    await expect(post({ ...part, quantity: '3' })).rejects.toMatchObject({ code: '23514' })
    const key = crypto.randomUUID()
    expect(await post(part, key)).toMatchObject({ duplicate: false })
    expect(await post(part, key)).toMatchObject({ duplicate: true })
    await expect(post({ action: 'cancel', jobId, note: 'Retain stock' })).rejects.toMatchObject({ code: '23514' })
    const result = await db.query(`
      SELECT inventory.quantity_on_hand::int AS stock, movement.quantity_delta::int AS delta
      FROM public.mobile_repair_events event JOIN public.stock_movements movement ON movement.source_id=event.adjustment_id
      JOIN public.store_inventory inventory ON inventory.product_id=movement.product_id
      WHERE event.job_id=$1 AND event.action='part'
    `, [jobId])
    expect(result.rows).toEqual([{ stock: 1, delta: -1 }])
    expect((await board()).jobs[0].history.at(-1)).toMatchObject({ productName: 'Test screen', quantity: '1' })
  })

  it('prevents incorrect customer and file links and hides private details from staff', async () => {
    const fileId = await file(store)
    await expect(post({ ...intake, customerId, fileId: await file(west) })).rejects.toMatchObject({ code: '22023' })
    await expect(post({ ...intake, customerId: await customer(west) })).rejects.toMatchObject({ code: '22023' })
    const { jobId } = await post({ ...intake, customerId, fileId })
    expect((await board()).jobs[0]).toMatchObject({ fileId, fileName: 'intake.pdf' })
    await post({ action: 'cancel', jobId, note: 'Customer declined' })
    const visible = await board(staff, 'HANDSET')
    expect(visible).toMatchObject({ technicians: [], files: [] })
    expect(visible.jobs[0]).toMatchObject({ id: jobId, status: 'cancelled', fileId: null, fileName: null })
    expect(visible.jobs[0].history.at(-1)?.note).toBeNull()
    await queryAsUser(db, owner, "SELECT public.archive_file_object($1,$2,'Archive intake')", [org, fileId])
    expect((await board()).jobs[0].fileName).toBeNull()
    await expect(post({ ...intake, customerId, fileId })).rejects.toMatchObject({ code: '22023' })
    await db.query('UPDATE public.customers SET store_id=NULL WHERE id=$1', [customerId])
    expect((await board(staff)).jobs).toEqual([])
  })

  it('denies unrelated roles, unassigned branches, direct table reads and disabled CRM', async () => {
    const command = { ...intake, customerId }
    await post(command)
    for (const actor of [null, westStaff, inactive, otherOwner, platformAdmin]) {
      await expect(board(actor)).rejects.toMatchObject({ code: '42501' })
    }
    await expect(board(staff, '', west)).rejects.toMatchObject({ code: '42501' })
    await expect(post(command, crypto.randomUUID(), staff)).rejects.toMatchObject({ code: '42501' })
    await expect(queryAsUser(db, owner, 'SELECT * FROM public.mobile_repair_jobs')).rejects.toMatchObject({ code: '42501' })
    await expect(queryAsUser(db, owner, 'DELETE FROM public.mobile_repair_events')).rejects.toMatchObject({ code: '42501' })
    await db.query(`
      INSERT INTO public.workspace_configuration(organization_id,industry,modules,owner_name,payment_methods)
      VALUES ($1,'mobile',ARRAY['stock','catalogue'],'Shop',ARRAY['cash'])
    `, [org])
    await expect(board()).rejects.toMatchObject({ code: '42501' })
    await expect(post(command)).rejects.toMatchObject({ code: '42501' })
  })
})
