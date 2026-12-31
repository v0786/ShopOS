import { afterAll, beforeAll, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { createTestDb, queryAsUser } from './testDb'

let db: PGlite
const founder = '00000000-0000-0000-0000-000000000009'
const owner = '00000000-0000-0000-0000-000000000001'
const employee = '00000000-0000-0000-0000-000000000002'
const org = '10000000-0000-0000-0000-000000000001'
beforeAll(async () => { db = await createTestDb() })
afterAll(async () => { await db?.close() })
const rpc = (id: string|null, sql:string, args:unknown[] = []) => queryAsUser(db,id,'select public.'+sql+' as result',args,'aal2')
it('denies anonymous, merchant, and password-only sessions', async () => {
  expect(await rpc(null,'portal_compatibility()')).toEqual([{result:1}])
  expect(await rpc(founder,'portal_health()')).toMatchObject([{result:{database:'Connected'}}])
  await expect(queryAsUser(db,founder,'select public.portal_role() as role')).resolves.toEqual([{role:null}])
  for (const id of [null,owner]) {
    for (const call of ["portal_report(30,'')","portal_directory('',0)","portal_finance('Payments',0)",'portal_team()']) {
      await expect(rpc(id,call)).rejects.toMatchObject({code:'42501'})
    }
  }
})
it('returns actual aggregates and limited financial records', async () => {
  expect(await rpc(founder,"portal_report(30,'')")).toMatchObject([{result:{total:2,trials:2}}])
  for (const view of ['Subscriptions','Payments','Refunds','Commissions']) {
    expect(await rpc(founder,'portal_finance($1,0)',[view])).toMatchObject([{result:expect.any(Array)}])
  }
})
it('separates staff assignment, sales access, attendance, suspension and auditing', async () => {
  const save = "portal_save_staff($1,'Sales rep','sales',$2,'Sales','West',null,4)"
  await expect(rpc(owner,save,[employee,true])).rejects.toMatchObject({code:'42501'})
  await rpc(founder,save,[employee,true])
  expect(await rpc(employee,"portal_directory('',0)")).toEqual([{result:[]}])
  await rpc(founder,"portal_save_account($1,$2,true,null,'Verified address')",[org,employee])
  expect(await rpc(employee,"portal_directory('',0)")).toMatchObject([{result:[{id:org,verified:true}]}])
  await rpc(employee,"portal_activity('check in')")
  await expect(rpc(employee,"portal_finance('Payments',0)")).rejects.toMatchObject({code:'42501'})
  await expect(queryAsUser(db,employee,'select * from public.portal_staff')).rejects.toMatchObject({code:'42501'})
  await rpc(founder,save,[employee,false])
  await expect(rpc(employee,"portal_directory('',0)")).rejects.toMatchObject({code:'42501'})
  expect((await rpc(founder,'portal_log()'))[0].result).toHaveLength(4)
})
