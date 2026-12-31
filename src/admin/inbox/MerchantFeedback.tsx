import { options, request } from './request'
import { useEffect, useState, type FormEvent } from 'react'
import { Button, Dialog, SelectField, TextField } from '../../shared/ui'
import type { Locale } from '../../shared/tokens'
import { Thread, Description, Rating, type Message } from './common'

const categories=['Support ticket','General feedback','Bug','Feature request','User experience',
  'Performance','Billing','Complaint','Suggestion','Appreciation']
const labels={en:'Help & feedback',hi:'सहायता और सुझाव',mr:'मदत आणि अभिप्राय'}
type Case={id:string,category:string,description:string,stage:string,events:Message[]}

async function readScreenshot(value:FormDataEntryValue|null) {
  if(!(value instanceof File) || !value.size) return null
  if(value.type!=='image/png' || value.size>524288) throw new Error('Choose a PNG up to 512 KB.')
  return new Promise<string>((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(String(reader.result).split(',')[1])
    reader.onerror=()=>reject(new Error('Could not read this screenshot.'))
    reader.readAsDataURL(value)
  })
}

export function MerchantFeedback({org,locale}:{org:string,locale:Locale}) {
  const [open,setOpen]=useState(false)
  return <>
    <Button variant="secondary" size="sm" onClick={()=>setOpen(true)}>{labels[locale]}</Button>
    <Dialog open={open} title={labels[locale]} onClose={()=>setOpen(false)}>
      <FeedbackForm org={org}/>
    </Dialog>
  </>
}

function FeedbackForm({org}:{org:string}) {
  const [key,setKey]=useState(()=>crypto.randomUUID())
  const [items,setItems]=useState<Case[]>()
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [saved,setSaved]=useState('')
  const [reload,setReload]=useState(0)
  useEffect(()=>{
    let live=true
    request<Case[]>('portal_my_cases',{p_org:org}).then(rows=>{if(live)setItems(rows)},
      ()=>{if(live)setError('Could not load your requests.')})
    return ()=>{live=false}
  },[org,reload])
  async function submit(e:FormEvent<HTMLFormElement>,id?:string) {
    e.preventDefault()
    const form=e.currentTarget
    const data=new FormData(form)
    setBusy(true)
    setError('')
    setSaved('')
    const p_rating=Number(data.get('rating'))||null
    try{
      if(id) await request('portal_case_reply',{p_id:id,p_message:data.get('message'),p_rating})
      else {
        await request('portal_feedback',{p_id:key,p_org:org,p_category:data.get('category'),p_description:data.get('description'),
          p_module:data.get('module'),p_rating,p_png:await readScreenshot(data.get('screenshot'))})
        setKey(crypto.randomUUID())
      }
      form.reset()
      setSaved('Sent · '+(id||key))
      setReload(n=>n+1)
    }catch(err){setError(err instanceof Error?err.message:'Unable to send.')}
    finally{setBusy(false)}
  }
  return <div className="space-y-4">
    <form className="grid gap-3" onSubmit={e=>submit(e)}>
      <SelectField name="category" label="What can we help with?" options={options(categories)}/>
      <TextField name="module" label="Affected module" maxLength={100}/>
      <Description/>
      <Rating/>
      <TextField name="screenshot" type="file" accept="image/png" label="Screenshot (PNG up to 512 KB)"
        hint="Remove customer details, medical information, payment data and passwords before sending."/>
      <Button type="submit" loading={busy}>Send to ShopOS</Button>
    </form>
    {saved && <p role="status" className="wrap-anywhere">{saved}</p>}
    {error && <p role="alert">{error}</p>}
    <div className="flex items-center justify-between">
      <h3 className="font-semibold">My recent requests</h3>
      <Button variant="ghost" onClick={()=>{setError('');setReload(n=>n+1)}}>Refresh</Button>
    </div>
    {items?.length===0 && <p>No requests yet.</p>}
    {items?.map(item=><details key={item.id} className="space-y-3 rounded-md border p-3 text-sm wrap-anywhere">
      <summary className="cursor-pointer py-2 font-medium">{item.category} · {item.stage} · {item.id.slice(0,8)}</summary>
      <p>{item.description}</p>
      <Thread events={item.events}/>
      <form className="grid gap-2" onSubmit={e=>submit(e,item.id)}>
        <TextField label="Message" name="message" required maxLength={3000}/>
        <Rating/>
        <Button type="submit" loading={busy}>Reply</Button>
      </form>
    </details>)}
  </div>
}
