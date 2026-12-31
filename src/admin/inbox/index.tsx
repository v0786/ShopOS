import {useQuery} from '../api'
import { options, request } from './request'
import {useEffect, useState, type FormEvent} from 'react'
import {Button, DataTable, Dialog, SelectField, StatusBadge, TextField} from '../../shared/ui'
import {Thread, type Message} from './common'
import {Enquiry} from './Enquiry'
export {PublicEnquiry} from './Enquiry'

type Person={user_id:string,name:string,role:string}
type Row={
  id:string, category:string, kind:string, organization_id:string|null, stage:string, priority:string,
  record:Record<string,string>, rating:number|null, revision:number, assignee:string|null,
  created_at:string, follow_up:string|null, meeting:string|null, responded_at:string|null
}
type Detail={events:Message[],image:string|null}
type Props={page:string,search:string,role:string}
const leadStages=['New','Contacted','Qualified','Demo Scheduled','Demo Completed','Proposal Sent','Converted','Lost']
const supportStages=['New','Under Review','Planned','In Progress','Resolved','Closed']
const managerRoles=['founder','operations','sales_manager']
const formatDate=(s:string|null)=>s?new Date(s).toLocaleString('en-IN'):'—'

function localTime(value:string|null) {
  if(!value)return ''
  const date=new Date(value)
  return new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,16)
}

function exportLeads(rows:Row[]) {
  const lines=[['Reference','Business','Contact','Phone','Email','Source','Stage','Follow up','Meeting'],
    ...rows.slice(0,50).map(r=>[r.id,r.record.business,r.record.contact,r.record.phone,r.record.email,
      r.category,r.stage,r.follow_up,r.meeting])]
  const csv=lines.map(line=>line.map(field=>{
    const value=(field||'').replace(/[\r\n\t]/g,' ').replaceAll('"','""')
    return '"'+(/^\s*[=+@-]/.test(value)?"'":'')+value+'"'
  }).join(',')).join('\r\n')
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}))
  link.download='ShopOS-leads.csv'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}

function CaseEditor({row,people,role,onSaved}:{row:Row,people:Person[],role:string,onSaved:()=>void}) {
  const [detail,setDetail]=useState<Detail>()
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [reply,setReply]=useState(false)
  const sales=['lead','request'].includes(row.kind)
  const available=people.filter(p=>(sales?['operations','sales_manager','sales','consultant']:['operations','support']).includes(p.role))
  const canAssign=managerRoles.includes(role)
  const canLink=sales && !row.organization_id && managerRoles.includes(role)

  useEffect(()=>{
    let live=true
    request<Detail>('portal_case_detail',{p_id:row.id}).then(value=>{if(live)setDetail(value)},
      ()=>{if(live)setError('Could not load activity. Close and refresh the list.')})
    return ()=>{live=false}
  },[row.id])

  async function save(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    setBusy(true)
    setError('')
    const data=Object.fromEntries(new FormData(e.currentTarget))
    const toISO=(v:FormDataEntryValue)=>v?new Date(String(v)).toISOString():null
    try{
      await request('portal_case_update',{p_id:row.id,p_revision:row.revision,p_change:{
        ...data,assignee:canAssign?data.assignee:row.assignee,organization_id:canLink?data.organization_id:row.organization_id,
        follow_up:toISO(data.follow_up),meeting:toISO(data.meeting)
      }})
      onSaved()
    }catch(err){setError(err instanceof Error?err.message:'Could not save changes.')}
    finally{setBusy(false)}
  }

  return <div className="space-y-4 text-sm wrap-anywhere">
    <div className="space-y-1">
      <p>{row.id}</p>
      <p>Received {formatDate(row.created_at)} · {row.category}</p>
      {row.organization_id && <p>Merchant ID · {row.organization_id}</p>}
      {row.rating && <p>Rating · {row.rating} / 5</p>}
      {row.responded_at && <p>First response · {Math.ceil((Date.parse(row.responded_at)-Date.parse(row.created_at))/60000)} min</p>}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4">
        {Object.entries(row.record).filter(([,v])=>v).map(([k,v])=>
          <div key={k} className="contents"><dt className="capitalize font-medium">{k}</dt><dd className="whitespace-pre-wrap">{v}</dd></div>)}
      </dl>
    </div>
    {detail?.image && <details><summary>View screenshot</summary>
      <img alt="Merchant screenshot" src={'data:image/png;base64,'+detail.image} className="max-w-full"/></details>}
    {detail && <>
      <h3 className="font-semibold">Activity</h3>
      {detail.events.length?<Thread events={detail.events}/>:<p>No activity yet.</p>}
      <form className="grid gap-3" onSubmit={save}>
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField name="stage" label="Status" defaultValue={row.stage} options={options(sales?leadStages:supportStages)}/>
          <SelectField name="priority" label="Priority" defaultValue={row.priority} options={options(['Low','Normal','High','Urgent'])}/>
        </div>
        {canAssign && <SelectField name="assignee" label="Assigned to" defaultValue={row.assignee||''}
          options={[{value:'',label:'Unassigned'},...available.map(p=>({value:p.user_id,label:p.name+' · '+p.role})),
            ...(row.assignee&&!available.some(p=>p.user_id===row.assignee)?[{value:row.assignee,label:'Inactive staff'}]:[])]}/>}
        {canLink && <TextField name="organization_id" label="Link merchant ID" hint="Verify the merchant before linking. This link is permanent."/>}
        {sales && <TextField type="datetime-local" label="Meeting" name="meeting" defaultValue={localTime(row.meeting)}/>}
        <TextField type="datetime-local" label="Follow up" name="follow_up" defaultValue={localTime(row.follow_up)}/>
        <SelectField label="Activity" name="activity" options={options(sales?['Note','Call','Meeting','Escalation']:['Note','Reply','Escalation'])}
          onChange={e=>setReply(e.currentTarget.value==='Reply')}/>
        <label className="grid gap-1">{reply?'Reply visible to merchant':'Internal note'}
          <textarea key={String(reply)} name="message" rows={3} className="rounded-md border p-3" maxLength={3000} required={reply}/>
        </label>
        <Button loading={busy} type="submit">{reply?'Save and send reply':'Save changes'}</Button>
      </form>
    </>}
    {error && <p role="alert">{error}</p>}
  </div>
}

export function Inbox(props:Props) {
  if(props.page==='Knowledge Base')return <section className="grid gap-4">
    {[
      ['Merchant onboarding','Check the business name and contact details. Confirm the merchant can sign in and select the correct workspace. Never request a password or one-time code.'],
      ['Subscription and billing','Ask for the order reference. Compare the subscription and payment record, then escalate discrepancies to finance. A screenshot alone cannot authorize activation.'],
      ['Reporting a bug','Record the affected module, device and the steps that led to the problem. Ask the merchant to remove personal, medical and payment information from screenshots.']
    ].map(([title,body])=><details key={title} className="rounded-xl border p-4">
      <summary className="cursor-pointer font-semibold">{title}</summary><p className="mt-2">{body}</p>
    </details>)}
  </section>
  return <Queue key={JSON.stringify(props)} {...props}/>
}

function FeedbackTrends() {
  type Trends={
    months:{month:string,submissions:number,ratings:number,average:number|null}[],
    topics:{category:string,module_name:string,amount:number}[]
  }
  const {data,error,refresh}=useQuery<Trends>('feedback_trends')
  if(error)return <p role="alert">{error} <Button variant="secondary" onClick={refresh}>Retry</Button></p>
  if(!data?.months.length)return null
  return <details className="panel">
    <summary className="cursor-pointer py-2 font-semibold">Satisfaction trends and top modules</summary>
    <div className="columns">
      <div className="stack">
        <h3>Recent months · IST</h3>
        {data.months.map(m=><p key={m.month}>{m.month} · {m.submissions} received · {m.average==null?'No ratings':m.average+' / 5 ('+m.ratings+' ratings)'}</p>)}
      </div>
      <div className="stack">
        <h3>Most reported modules · All time</h3>
        {data.topics.map(t=><p key={t.category+t.module_name} className="wrap-anywhere">{t.category} · {t.module_name} · {t.amount}</p>)}
        {!data.topics.length && <p>No bugs, complaints or feature requests.</p>}
      </div>
    </div>
    <small>Across all feedback and support tickets you can view, including those outside the current filters.</small>
  </details>
}

function Queue({page,search,role}:Props) {
  const sales=!['Support Tickets','Feedback','Feature Requests'].includes(page)
  const stages=sales?leadStages:supportStages
  const [stage,setStage]=useState('')
  const [offset,setOffset]=useState(0)
  const [revision,refresh]=useState(0)
  const [state,setState]=useState<{key:string,rows:Row[],people:Person[],error?:boolean}>()
  const [editing,setEditing]=useState<Row>()
  const [adding,setAdding]=useState(false)
  const [board,setBoard]=useState(page==='Sales Pipeline')
  const [notice,setNotice]=useState('')
  const key=JSON.stringify([stage,offset,revision])
  useEffect(()=>{
    let live=true
    const timer=setTimeout(()=>{
      Promise.all([
        request<Row[]>('portal_inbox',{p_page:page,p_search:search.trim(),p_offset:offset,p_stage:stage}),
        request<Person[]>('portal_people')
      ]).then(([rows,people])=>{if(live)setState({key,rows,people})},
        ()=>{if(live)setState({key,rows:[],people:[],error:true})})
    },200)
    return ()=>{live=false;clearTimeout(timer)}
  },[page,search,stage,offset,key])
  const rows=state?.rows.slice(0,50)||[]
  const assignee=(row:Row)=>state?.people.find(p=>p.user_id===row.assignee)?.name || (row.assignee?'Inactive':'Unassigned')
  function saved(){
    setAdding(false)
    setEditing(undefined)
    setNotice('Saved')
    refresh(n=>n+1)
  }
  const due=(row:Row)=>row.follow_up && new Date(row.follow_up)<new Date() && !['Converted','Lost','Resolved','Closed'].includes(row.stage)
  const link=(row:Row)=><button type="button" className="min-h-11 cursor-pointer text-left font-medium underline underline-offset-4 wrap-anywhere"
    onClick={()=>setEditing(row)}>{row.record.business||row.category} · {row.id.slice(0,8)}</button>
  return <section className="grid min-w-0 gap-4">
    <div className="flex flex-wrap items-end gap-2">
      <SelectField label="Filter by status" value={stage} options={[{value:'',label:'All statuses'},...options(stages)]}
        onChange={e=>{setStage(e.currentTarget.value);setOffset(0)}}/>
      <Button variant="secondary" onClick={()=>refresh(n=>n+1)}>Refresh</Button>
      {sales && <>
        <Button variant="secondary" onClick={()=>setBoard(!board)}>{board?'Table':'Board'}</Button>
        {managerRoles.includes(role) && <Button variant="secondary" disabled={!rows.length||state?.key!==key}
          onClick={()=>void request<Row[]>('portal_export_leads',{p_page:page,p_search:search.trim(),p_offset:offset,p_stage:stage})
            .then(exportLeads,()=>setNotice('Export failed. Check your permissions.'))}>Export page</Button>}
        <Button onClick={()=>setAdding(true)}>Add lead</Button>
      </>}
    </div>
    {!sales && <FeedbackTrends key={revision}/>}
    {notice && <p role="status">{notice}</p>}
    {state?.key!==key?<p role="status">Loading…</p>:state.error?<p role="alert">Unable to load. Refresh to retry.</p>:<>
      {board && rows.length>0?<div className="flex min-w-0 gap-3 overflow-x-auto pb-4" role="region" tabIndex={0} aria-label="Sales pipeline">
        {stages.filter(s=>!stage||stage===s).map(s=>{
          const cards=rows.filter(row=>row.stage===s)
          return <section key={s} className="w-60 shrink-0 space-y-3 rounded-xl border p-3">
            <h3 className="font-semibold">{s} · {cards.length}</h3>
            {cards.map(row=><article key={row.id} className="rounded-lg bg-[var(--udbhav-surface)] p-3 text-sm shadow-sm">
              {link(row)}<p>{row.category}</p><p>{assignee(row)}</p>
              {due(row)&&<StatusBadge tone="warning" label="Follow up due"/>}
            </article>)}
          </section>
        })}
      </div>:<DataTable caption={page} rows={rows} getRowKey={row=>row.id}
        columns={[
          {key:'id',header:'Business / ref',render:link},
          {key:'category',header:sales?'Source':'Category',render:row=>row.category},
          {key:'status',header:'Status',render:row=><StatusBadge tone={['Closed','Resolved','Converted'].includes(row.stage)?'success':'info'} label={row.stage}/>},
          {key:'priority',header:'Priority',render:row=>row.priority},
          {key:'assignee',header:'Assigned to',render:assignee},
          {key:'context',header:sales?'Contact':'Rating',render:row=>sales?row.record.contact:row.rating?row.rating+' / 5':'—'},
          {key:'date',header:page==='Meetings'?'Meeting':'Follow up',render:row=><>
            {formatDate(page==='Meetings'?row.meeting:row.follow_up)}
            {due(row)&&<StatusBadge tone="warning" label="Follow up due"/>}</>},
          {key:'created',header:'Received',render:row=>formatDate(row.created_at)}
        ]}/>}
      {(offset>0||state.rows.length>50)&&<div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" disabled={!offset} onClick={()=>setOffset(offset-50)}>Previous</Button>
        <span>Page {1+offset/50}</span>
        <Button variant="secondary" disabled={state.rows.length<=50} onClick={()=>setOffset(offset+50)}>Next</Button>
      </div>}
    </>}
    <Dialog open={adding} title="Add lead" onClose={()=>setAdding(false)}><Enquiry onSaved={saved}/></Dialog>
    <Dialog open={!!editing} title={editing?.record.business||'Details'} onClose={()=>setEditing(undefined)}>
      {editing&&<CaseEditor row={editing} role={role} people={state?.people||[]} onSaved={saved}/>}
    </Dialog>
  </section>
}
