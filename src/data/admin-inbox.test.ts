import {beforeAll,afterAll,it,expect,describe} from 'vitest'
import {createTestDb, queryAsUser} from './testDb'
import type {PGlite} from '@electric-sql/pglite'

const user=(n:number)=>'00000000-0000-0000-0000-00000000000'+n
const owner=user(1), salesperson=user(2), admin=user(9), other=user(6)
const org='10000000-0000-0000-0000-000000000001'
const details={business:'Example',phone:'1234567890',contact:'Ana',email:'ana@example.test',description:'Call please',category:'Callback'}
const changes={stage:'Contacted',priority:'Normal',activity:'Note',message:'Private',assignee:salesperson}
let db:PGlite
const query=async(actor:string|null,sql:string,args:unknown[]=[]) =>
  (await queryAsUser<{result:unknown}>(db,actor,'select '+sql+' as result',args,'aal2'))[0].result

describe('SA08 / SA13 intake and staff isolation',()=>{
  beforeAll(async()=>{
    db=await createTestDb()
    await db.query("insert into public.portal_staff(user_id,name,role) values($1,'Sales','sales'),($2,'Agent','support')",[salesperson,user(3)])
  })
  afterAll(async()=>{await db?.close()})

  it('accepts public requests once, denies reads, requires assigned staff with MFA',async()=>{
    const id=crypto.randomUUID()
    for(let i=0;i<2;i++) expect(await query(null,'portal_enquiry($1,$2)',[details,id])).toBe(id)
    await expect(query(null,'portal_enquiry($1,$2)',[details,crypto.randomUUID()])).rejects.toThrow()
    await expect(query(null,'portal_enquiry($1,$2,true)',[{...details,category:'Phone'},crypto.randomUUID()])).rejects.toThrow()
    await expect(query(null,"portal_inbox('Leads')")).rejects.toThrow()
    await expect(query(null,'(select count(*) from public.portal_cases)')).rejects.toThrow()
    await expect(query(owner,"portal_inbox('Leads')")).rejects.toThrow()
    await expect(queryAsUser(db,admin,"select portal_inbox('Leads')")).rejects.toThrow()
    await expect(query(salesperson,"portal_export_leads('Leads','',0,'')")).rejects.toThrow()
    expect(await query(admin,"portal_export_leads('Leads','',0,'')")).toMatchObject([{id}])
    expect(await query(admin,"portal_inbox('Connection Requests','Example')")).toMatchObject([{id,stage:'New'}])
    expect(await query(admin,'portal_reminders()')).toMatchObject([{id,action:'New request'}])
    expect(await query(salesperson,'portal_reminders()')).toEqual([])
    await expect(query(owner,'portal_targets()')).rejects.toMatchObject({code:'42501'})
    expect(await query(admin,'portal_targets()')).toMatchObject([{name:'Sales',assigned:0}])
    expect(await query(admin,'portal_inbox_stats()')).toMatchObject({pending:1,leads:1})
    expect(await query(salesperson,"portal_inbox('Leads')")).toEqual([])
    expect(await query(admin,'portal_case_update($1,1,$2)',[id,changes])).toBe(2)
    expect(await query(salesperson,"portal_inbox('Sales Pipeline')")).toMatchObject([{id,stage:'Contacted'}])
    await expect(query(salesperson,'portal_case_update($1,2,$2)',[id,{...changes,assignee:''}])).rejects.toThrow()
    await expect(query(admin,'portal_case_update($1,1,$2)',[id,changes])).rejects.toThrow()
    expect(await query(admin,'portal_case_update($1,2,$2)',[id,{...changes,assignee:''}])).toBe(3)
    await expect(query(salesperson,'portal_case_detail($1)',[id])).rejects.toThrow()
  })

  it('uses DB05 for existing leads and keeps internal communications private',async()=>{
    const id=await query(owner,"create_platform_sales_lead($1,null,'Pat','1234567891','pat@example.test','salon','walkin','Meeting')",[org])
    const rows=await query(admin,"portal_inbox('Leads','pat@example.test')") as {id:string}[]
    expect(rows).toMatchObject([{lead_id:id,organization_id:org}])
    await query(admin,'portal_case_update($1,1,$2)',[rows[0].id,{...changes,organization_id:org}])
    expect(await query(owner,'(select status from platform_sales_leads where id=$1)',[id])).toBe('contacted')
    await expect(query(owner,'portal_case_detail($1)',[rows[0].id])).rejects.toThrow()
  })

  it('isolates feedback by membership and author, publishes only intentional replies',async()=>{
    const id=crypto.randomUUID()
    const submit="portal_feedback($1,$2,'Bug','App error','Reports',4)"
    await expect(query(other,submit,[org,id])).rejects.toThrow()
    expect(await query(owner,submit,[org,id])).toBe(id)
    expect(await query(user(3),"portal_inbox('Feedback')")).toEqual([])
    await expect(query(user(3),'portal_case_detail($1)',[id])).rejects.toThrow()
    expect(await query(salesperson,"portal_inbox('Feedback')")).toEqual([])
    const change={...changes,organization_id:org,assignee:user(3),stage:'In Progress'}
    await query(admin,'portal_case_update($1,1,$2)',[id,change])
    expect(await query(user(3),"portal_inbox('Feedback')")).toMatchObject([{id,rating:4}])
    await query(user(3),'portal_case_update($1,2,$2)',[id,{...change,activity:'Reply',message:'Checking'}])
    expect(await query(owner,'portal_my_cases($1)',[org])).toMatchObject([{id,events:[{body:'Checking'}]}])
    expect(await query(salesperson,'portal_my_cases($1)',[org])).toEqual([])
    await expect(query(other,"portal_case_reply($1,'Hello',null)",[id])).rejects.toThrow()
    await query(owner,"portal_case_reply($1,'Thanks',5)",[id])
    expect(await query(user(3),'portal_feedback_trends()')).toMatchObject({
      topics:[{category:'Bug',module_name:'reports',amount:1}],
      months:[{submissions:1,ratings:1,average:5}]
    })
    await expect(query(salesperson,'portal_feedback_trends()')).rejects.toMatchObject({code:'42501'})
    expect(await query(admin,'portal_inbox_stats()')).toMatchObject({rating:5})
  })
})
