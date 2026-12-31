import {useState,type FormEvent} from 'react'
import {Button,DataTable,Dialog,SelectField,TextField} from '../shared/ui'
import {message,rpc,useQuery} from './api'

interface Entry {
  order_id:string;name:string;payment_status:string;created_at:string
  id?:string;status?:string;reason?:string;review_note?:string;can_review?:boolean
  actor?:string;reviewer?:string;reviewed_at?:string;amount_paise?:string
  plan_id?:string;total_paise?:string;reference?:string;linked_at?:string
}
const money=(paise:string)=>{
  const amount=BigInt(paise)
  return '₹'+(amount/100n).toLocaleString('en-IN')+'.'+String(amount%100n).padStart(2,'0')
}
function Edit({row,invoice,saved}:{row:Entry;invoice:boolean;saved:()=>void}){
  const [key]=useState(()=>crypto.randomUUID())
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    const fields=Object.fromEntries(new FormData(e.currentTarget))
    setError('')
    setBusy(true)
    try{
      if(invoice){
        await rpc('link_invoice',{p_order:row.order_id,p_reference:fields.reference})
      }else if(row.id){
        await rpc('review_refund',{p_id:row.id,p_outcome:fields.outcome,p_note:fields.reason})
      }else{
        const [whole,fraction='']=String(fields.amount).split('.')
        const paise=BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'))
        if(paise<=0n||paise>BigInt(row.total_paise!))throw new Error('Enter a positive amount within the captured total.')
        await rpc('request_refund',{p_id:key,p_order:row.order_id,p_amount:String(paise),p_reason:fields.reason})
      }
      saved()
    }catch(err){setError(message(err))}
    finally{setBusy(false)}
  }
  return <form className="stack" onSubmit={submit}>
    <strong>{row.name} · {money(row.amount_paise||row.total_paise!)}</strong>
    <p className="wrap-anywhere">Checkout {row.order_id}</p>
    {row.id&&<>
      <p>{row.reason}</p>
      <p>Requested by {row.actor}</p>
      <SelectField label="Review outcome" name="outcome" required options={[
        {label:'Choose outcome',value:''},{label:'Refer for separate review',value:'Referred'},
        {label:'Decline request',value:'Declined'}
      ]}/>
    </>}
    {invoice?<TextField required label="Existing external invoice reference" name="reference" maxLength={120}
      pattern={'[a-zA-Z0-9][a-zA-Z0-9.\\/_\\-]{0,119}'} hint="Verify the external document first. This link is permanent."/>:<>
      {!row.id&&<TextField required label="Amount in INR" name="amount" inputMode="decimal" pattern="[0-9]{1,17}([.][0-9]{1,2})?"/>}
      <TextField required label={row.id?'Review note':'Reason for request'} name="reason" minLength={5} maxLength={500}
        hint="Avoid bank details or other sensitive information."/>
    </>}
    {error&&<p role="alert">{error} Check the reference, capture and existing requests before retrying.</p>}
    <Button type="submit" loading={busy}>{invoice?'Link reference':row.id?'Record review':'Record request'}</Button>
  </form>
}

export function FinanceReview({page}:{page:string}){
  return <Register key={page} invoice={page==='Invoices'}/>
}

function Register({invoice}:{invoice:boolean}){
  const primary=invoice?'Invoices':'Requests'
  const [view,change]=useState(primary)
  const [index,setIndex]=useState(0)
  const [edit,setEdit]=useState<Entry>()
  const [notice,setNotice]=useState('')
  const {data,error,refresh}=useQuery<Entry[]>('review_register',{p_view:view,p_page:index})
  const requests=view==='Requests'
  function select(next:string){
    change(next)
    setIndex(0)
    setNotice('')
    setEdit(undefined)
  }
  function finish(){
    select(primary)
    refresh()
    setNotice(invoice?'Invoice reference linked.':'Refund record saved. No funds moved.')
  }
  return <section className="panel stack">
    <h2>{invoice?'External invoice register':'Refund requests'}</h2>
    <p>{invoice?'Link an existing invoice to a matched capture. ShopOS does not issue tax documents here.':
      'A second authorized person reviews each request. Recording a referral does not authorize or send a refund.'}</p>
    <div className="actions">
      {[primary,'Captured',...(invoice?['Pending']:[])].map(option=><Button key={option} aria-pressed={option===view}
        variant={option===view?'primary':'secondary'} onClick={()=>select(option)}>
        {option==='Captured'?'Matched captures':option==='Pending'?'Outstanding checkouts':option}
      </Button>)}
      <Button variant="ghost" onClick={refresh}>Refresh</Button>
    </div>
    {view==='Pending'&&<small>Pending checkout attempts may be abandoned or repeated. They are not receivables.</small>}
    {notice&&<p role="status">{notice}</p>}
    {error?<p role="alert">{error}</p>:!data?<p role="status">Loading records…</p>:<>
      <DataTable caption={view} rows={data} getRowKey={r=>r.id||r.order_id} columns={[
        {key:'merchant',header:'Merchant',render:r=><div>{r.name}<p>{r.plan_id}</p></div>},
        {key:'checkout',header:'Checkout',render:r=><div className="min-w-32 wrap-anywhere">{r.order_id}
          <p>{new Date(r.created_at).toLocaleString('en-IN')}</p></div>},
        {key:'total',header:requests?'Requested':'Order total',numeric:true,render:r=>money(r.amount_paise||r.total_paise!)},
        {key:'state',header:'Payment',render:r=>r.payment_status},
        {key:'action',header:requests?'Review':'Reference',render:r=><div className="min-w-40 space-y-2 wrap-anywhere">
          {r.reference&&<p>{r.reference} · {new Date(r.linked_at!).toLocaleDateString('en-IN')}</p>}
          {r.status&&<details>
            <summary className="cursor-pointer py-2">{r.status}</summary>
            <p>{r.id}</p><p>{r.reason} · {r.actor}</p>
            {r.reviewer&&<p>{r.review_note} · {r.reviewer} · {new Date(r.reviewed_at!).toLocaleString('en-IN')}</p>}
          </details>}
          {(r.can_review||(view==='Captured'&&r.total_paise&&(!invoice||!r.reference)))&&
            <Button onClick={()=>setEdit(r)} size="sm">{invoice?'Link invoice':requests?'Review':'Request refund'}</Button>}
          {view==='Pending'&&'—'}
        </div>}
      ]}/>
      <div className="actions">
        <Button variant="secondary" disabled={!index} onClick={()=>setIndex(index-1)}>Previous</Button>
        <Button variant="secondary" disabled={data.length<30} onClick={()=>setIndex(index+1)}>Next</Button>
      </div>
    </>}
    <Dialog open={!!edit} title={invoice?'Link invoice':requests?'Review refund request':'Request refund'} onClose={()=>setEdit(undefined)}>
      {edit&&<Edit row={edit} invoice={invoice} saved={finish}/>}
    </Dialog>
  </section>
}
