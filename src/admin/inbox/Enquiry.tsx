import { options, request } from './request'
import { useState, type FormEvent } from 'react'
import { Button, SelectField, TextField } from '../../shared/ui'
import { Description } from './common'

const reasons=['Demo','Contact sales','Onboarding','Callback','Upgrade','Business enquiry']
const sources=['Referral','Walk-in','Phone','Campaign','Other']

export function PublicEnquiry() {
  return <main className="mx-auto max-w-2xl px-5 py-10">
    <p className="text-xs font-bold tracking-widest">UDBHAV.AI / SHOPOS</p>
    <h1 className="mt-4 text-3xl font-semibold">Connect with ShopOS</h1>
    <p className="my-4">Share your business contact details so our team can follow up with you.</p>
    <Enquiry/>
  </main>
}

export function Enquiry({onSaved}:{onSaved?:(id:string)=>void}) {
  const [id]=useState(()=>crypto.randomUUID())
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [success,setSuccess]=useState(false)
  const manual=!!onSaved
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data=Object.fromEntries(new FormData(e.currentTarget))
    setBusy(true)
    setError('')
    try{
      const result=await request<string>('portal_enquiry',{p_id:id,p_details:data,p_manual:manual})
      if(result!==id) throw new Error('Unable to confirm. Retry this request.')
      setSuccess(true)
      onSaved?.(id)
    }catch(err){setError(err instanceof Error?err.message:'Unable to send.')}
    finally{setBusy(false)}
  }
  if(success)return <div className="rounded-xl border p-5 wrap-anywhere" role="status">
    <h2 className="text-lg font-semibold">Request received</h2>
    <p>Save this reference for future contact.</p>
    <p className="mt-3 font-mono">{id}</p>
  </div>
  return <form className="grid gap-4" onSubmit={submit}>
    <SelectField name="category" label={manual?'Source':'How can we help?'} options={options(manual?sources:reasons)}/>
    <div className="grid gap-3 sm:grid-cols-2">
      <TextField name="business" label="Business name" required minLength={2} maxLength={160} autoComplete="organization"/>
      <TextField name="contact" label="Contact person" required minLength={2} maxLength={100} autoComplete="name"/>
      <TextField name="phone" label="Phone" type="tel" required minLength={8} maxLength={20} autoComplete="tel"/>
      <TextField name="email" label="Email" type="email" required maxLength={254} autoComplete="email"/>
      <TextField name="industry" label="Industry" maxLength={100}/>
      <TextField name="branches" label="Branches" type="number" min={1} max={99999}/>
      <TextField name="city" label="City" maxLength={100}/>
      <TextField name="state" label="State" maxLength={100}/>
      <TextField name="pin" label="PIN code" inputMode="numeric" pattern="[0-9]{6}"/>
      <SelectField name="plan" label="Plan of interest" options={options(['Undecided','Essential','Advance','Enterprise'])}/>
    </div>
    <input type="text" name="website" hidden aria-hidden tabIndex={-1} autoComplete="off"/>
    <Description label="Business requirements"/>
    {error && <p role="alert">{error}</p>}
    <Button loading={busy} type="submit">{manual?'Save lead':'Send request'}</Button>
  </form>
}
