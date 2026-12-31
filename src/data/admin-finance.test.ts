import {afterAll,beforeAll,expect,it} from 'vitest'
import {createTestDb,queryAsUser} from './testDb'

const owner='00000000-0000-0000-0000-000000000001'
const finance='00000000-0000-0000-0000-000000000002'
const founder='00000000-0000-0000-0000-000000000009'
const org='10000000-0000-0000-0000-000000000001'
const paid=crypto.randomUUID(),pending=crypto.randomUUID(),unverified=crypto.randomUUID()
let db:Awaited<ReturnType<typeof createTestDb>>
const call=async(actor:string|null,sql:string,args:unknown[]=[]) =>
  (await queryAsUser(db,actor,'select public.'+sql+' as result',args,'aal2'))[0].result
beforeAll(async()=>{
  db=await createTestDb()
  await db.query("insert into public.portal_staff(user_id,name,role) values($1,'Finance','finance')",[finance])
  for(const id of [paid,pending,unverified]) {
    await db.query(`insert into public.subscription_checkout_orders(id,organization_id,plan_id,plan_version,amount_paise,
      gst_paise,total_paise,idempotency_key,request_hash,provider_order_id,provider_payment_id,status,captured_at)
      select $1::uuid,$2,plan_id,version,10000,0,10000,gen_random_uuid(),'test',$1::uuid::text,'pay',$3,$4
      from public.subscription_plan_versions limit 1`,[id,org,id===pending?'pending':'captured',id===pending?null:new Date()])
  }
  await db.query(`insert into public.subscription_payment_events(organization_id,provider_order_id,provider_payment_id,
    event_id,event_type,amount_paise,status) values($1,$2,'pay','test','capture',10000,'captured')`,[org,paid])
})
afterAll(async()=>{await db?.close()})
const request='portal_request_refund($1,$2,$3,$4)'
const link="portal_link_invoice($1,'INV-001')"
const register="portal_review_register('Invoices',0)"
it('denies unauthenticated, tenant and insufficient MFA sessions',async()=>{
  for(const user of [null,owner]){
    await expect(call(user,register)).rejects.toMatchObject({code:'42501'})
    await expect(call(user,link,[paid])).rejects.toMatchObject({code:'42501'})
    await expect(call(user,request,[crypto.randomUUID(),paid,'1','request'])).rejects.toMatchObject({code:'42501'})
  }
  await expect(queryAsUser(db,founder,'select '+register)).rejects.toMatchObject({code:'42501'})
  await expect(queryAsUser(db,finance,'select * from public.portal_refund_requests',[],'aal2')).rejects.toMatchObject({code:'42501'})
})
it('reports pending checkouts separately and requires matching capture evidence',async()=>{
  expect(await call(founder,"portal_review_register('Pending',0)")).toMatchObject([{order_id:pending,total_paise:'10000'}])
  expect(await call(finance,"portal_review_register('Captured',0)")).toMatchObject([{order_id:paid}])
  for(const order of [pending,unverified]){
    await expect(call(finance,link,[order])).rejects.toMatchObject({code:'22023'})
    await expect(call(finance,request,[crypto.randomUUID(),order,'1','request'])).rejects.toMatchObject({code:'22023'})
  }
  expect(await call(founder,register)).toEqual([])
  for(let i=0;i<2;i++)expect(await call(finance,link,[paid])).toBe(true)
  expect(await call(founder,register)).toMatchObject([{order_id:paid,reference:'INV-001'}])
})
it('checks integer amounts and independent review, prevents duplicates and never changes the payment',async()=>{
  const id=crypto.randomUUID()
  for(const amount of ['0','-1','12.5','10001',null])
    await expect(call(finance,request,[id,paid,amount,'Duplicate'])).rejects.toMatchObject({code:'22023'})
  for(let i=0;i<2;i++)expect(await call(finance,request,[id,paid,'500','Duplicate'])).toBe(id)
  await expect(call(finance,request,[crypto.randomUUID(),paid,'500','Duplicate'])).rejects.toMatchObject({code:'23505'})
  const review="portal_review_refund($1,'Referred','Check with provider')"
  await expect(call(finance,review,[id])).rejects.toMatchObject({code:'42501'})
  await expect(call(founder,"portal_review_refund($1,'Paid','Invalid')",[id])).rejects.toMatchObject({code:'22023'})
  for(let i=0;i<2;i++)expect(await call(founder,review,[id])).toBe(true)
  expect(await call(finance,"portal_review_register('Requests',0)")).toMatchObject([
    {id,amount_paise:'500',payment_status:'captured',status:'Referred',reviewer:founder}
  ])
  expect((await db.query("select action from public.portal_history where action like 'refund %'")).rows).toHaveLength(2)
})
