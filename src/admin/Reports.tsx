import { useState,type ReactNode } from 'react'
import { Button,DataTable,SelectField,SkeletonCard } from '../shared/ui'
import { useQuery,value } from './api'
export type Item=Record<string,unknown>
export function Records({rows,title}:{rows:Item[];title:string}){
  return <DataTable<{row:Item;index:number}> caption={title} rows={rows.map((row,index)=>({row,index}))} getRowKey={r=>String(r.index)}
    columns={Object.keys(rows[0]??{}).map(key=>({key,header:key.replaceAll('_',' '),render:({row})=><span className="wrap-anywhere">{value(row[key])}</span>}))}/>
}
export function Status({error,refresh}:{error?:string;refresh:()=>void}){
  return error?<div role="alert">{error} <Button variant="secondary" onClick={refresh}>Try again</Button></div>:<SkeletonCard/>
}
function Metric({label,children}:{label:string;children:ReactNode}){
  return <div className="metric"><dt>{label}</dt><dd>{children}</dd></div>
}
const currency=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'})
interface Report {total:number;active:number;trials:number;paid:number;expired:number;renewals:number;new:number;previous:number;arr:string|null;collections:string;trend:number[]}
function Analytics(){
  const [days,range]=useState('30')
  const [industry,filter]=useState('')
  const [selected,select]=useState<number>()
  const result=useQuery<Report>('report',{p_days:Number(days),p_industry:industry})
  const d=result.data
  return <>
    <div className="actions">
      <SelectField label="Reporting period" value={days} onChange={e=>range(e.target.value)}
        options={['7','30','90','365'].map(value=>({value,label:'Last '+value+' days'}))}/>
      <SelectField label="Industry" value={industry} onChange={e=>filter(e.target.value)}
        options={['','mobile','grocery','restaurant','clinic','salon','pharmacy'].map(value=>({value,label:value||'All industries'}))}/>
      <Button variant="secondary" onClick={result.refresh}>Refresh</Button>
    </div>
    {!d?<Status {...result}/>:<>
      <dl className="metrics">
        <Metric label="Registered merchants">{d.total}</Metric><Metric label="Active merchants">{d.active}</Metric>
        <Metric label="In trial">{d.trials}</Metric><Metric label="Paid subscriptions">{d.paid}</Metric>
        <Metric label="Expired">{d.expired}</Metric><Metric label="Renewing in 30 days">{d.renewals}</Metric>
      </dl>
      <div className="columns">
        <article className="panel stack">
          <h3>New registrations</h3>
          <p><strong>{d.new}</strong> this period · {d.previous} in the previous {days} days</p>
          <div className="bars">{d.trend.map((count,i)=><button key={i} onClick={()=>select(i)} aria-pressed={selected===i}
            aria-label={'Period '+(i+1)+', '+count+' registrations'}><b>{count}</b><span style={{height:Math.max(2,90*count/Math.max(1,...d.trend))+'px'}}/>{i+1}</button>)}</div>
          <small aria-live="polite">{selected==null?'Seven equal intervals, oldest to newest.':('Interval '+(selected+1)+' · '+d.trend[selected]+' registrations')}</small>
        </article>
        <article className="panel stack">
          <h3>Subscription revenue</h3>
          <dl className="review">
            <div><dt>Estimated ARR</dt><dd>{d.arr===null?'Unavailable':currency.format(+d.arr)}</dd></div>
            <div><dt>Normalized MRR</dt><dd>{d.arr===null?'Unavailable':currency.format(+d.arr/12)}</dd></div>
            <div><dt>Captured in period</dt><dd>{currency.format(+d.collections)}</dd></div>
          </dl>
          <small>Estimates use current active plan versions before GST. Captures include GST and exclude refunded orders. Sandbox records may be present.</small>
          <small>Churn unavailable without historical subscription snapshots.</small>
        </article>
      </div>
    </>}
  </>
}
function InboxSummary({role}:{role:string}){
  const result=useQuery<{leads:number;pending:number;converted:number;tickets:number;rating:number|null}>('inbox_stats')
  const d=result.data
  if(!d)return <Status {...result}/>
  return <section className="stack">
    <h3>Work queues · All time</h3>
    <dl className="metrics">
      {role!=='support'&&<>
        <Metric label="Leads">{d.leads}</Metric><Metric label="Pending requests">{d.pending}</Metric>
        <Metric label="Conversion">{d.leads?(100*d.converted/d.leads).toFixed(1)+'%':'—'}</Metric>
      </>}
      {['founder','operations','support'].includes(role)&&<>
        <Metric label="Open tickets">{d.tickets}</Metric><Metric label="Average rating">{d.rating==null?'—':d.rating+' / 5'}</Metric>
      </>}
    </dl>
  </section>
}
export function Log(){
  const result=useQuery<Item[]>('log')
  return <article className="panel stack"><h3>Recent activity</h3>{result.data?<Records title="Activity" rows={result.data}/>:<Status {...result}/>}</article>
}
export function Health(){
  const result=useQuery<Item>('health')
  return <article className="panel stack">
    <h3>Service checks</h3>
    {result.data?<dl className="review">{Object.entries(result.data).map(([k,v])=><div key={k}><dt>{k.replaceAll('_',' ')}</dt><dd>{value(v)}</dd></div>)}</dl>:<Status {...result}/>}
    <Button variant="secondary" onClick={result.refresh}>Run checks</Button>
    <p>External monitoring unavailable for backups, email delivery, payment gateway, webhooks, errors and security alerts.</p>
  </article>
}
function Reminders(){
  const result=useQuery<Item[]>('reminders')
  return <section className="panel stack">
    <h3>Due in 24 hours and overdue</h3>
    <p>Follow-ups, meetings, new requests and urgent tickets. Search the relevant queue by reference ID to open an item.</p>
    {result.data?<Records title="Notifications" rows={result.data}/>:<Status {...result}/>}
    <Button variant="secondary" onClick={result.refresh}>Refresh reminders</Button>
  </section>
}
export function Dashboard({role,page}:{role:string;page:string}){
  return <div className="stack">
    {page==='Notifications'&&<Reminders/>}
    {page!=='Notifications'&&['founder','operations','finance'].includes(role)&&<Analytics/>}
    {['founder','operations','sales','consultant','sales_manager','support'].includes(role)&&<InboxSummary role={role}/>}
    {page==='Dashboard'&&['technical','founder'].includes(role)&&<Health/>}
    <Log/>
  </div>
}
export function Finance({page}:{page:string}){
  const [index,move]=useState(0)
  const result=useQuery<Item[]>('finance',{p_view:page,p_page:index})
  return <article className="panel stack">
    <p>Read-only {page.toLowerCase()} · ShopOS {page==='Commissions'?'commission ledger':'subscription service'}</p>
    {result.data?<><Records title={page} rows={result.data}/>
      <div className="actions"><Button variant="secondary" disabled={!index} onClick={()=>move(index-1)}>Previous</Button>
        <Button variant="secondary" disabled={result.data.length<30} onClick={()=>move(index+1)}>Next</Button></div></>:<Status {...result}/>}
  </article>
}
