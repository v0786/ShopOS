import {useEffect,useState,type FormEvent} from 'react'
import {Button,DataTable,Dialog,SelectField,StatusBadge,TextField} from '../shared/ui'
import { Records,Status,type Item } from './Reports'
import {supabase} from '../lib/supabase'
import {api,bearer,message,rpc,useQuery,verifyCode} from './api'

const roles=[
  ['operations','Operations manager','Merchant operations, sales and customer support'],
  ['sales_manager','Sales manager','Sales assignment, pipeline and exports'],
  ['sales','Sales executive','Assigned leads, meetings and follow ups'],
  ['consultant','Consultant','Assigned leads and consultation activity'],
  ['support','Customer support','Assigned feedback and support tickets'],
  ['finance','Finance manager','Subscription finance and reporting'],
  ['technical','Technical administrator','Technical monitoring'],
  ['hr','HR manager','Team directory and attendance']
]
interface Staff {
  user_id:string; name:string; role:string; active:boolean; manager:string|null
  territory:string; department:string; target:number
}
interface Activity {actor:string;action:string;created_at:string}
type Props={page:string;role:string;search:string}
const label=(key:string)=>roles.find(([value])=>key===value)?.[1]||key
const blank:Staff={user_id:'',name:'',role:'',active:false,manager:null,territory:'',department:'',target:0}

function AccessForm({staff,person,onSaved}:{staff:Staff[];person:Staff;onSaved:()=>void}) {
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [invited,setInvited]=useState('')
  async function invite(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    const data=new FormData(e.currentTarget)
    setBusy(true)
    setError('')
    try{
      await verifyCode(String(data.get('code')))
      const result=await api<{id:string}>('invite',{email:String(data.get('email')).trim()},await bearer())
      setInvited(result.id)
    }catch(err){setError(message(err))}
    finally{setBusy(false)}
  }
  async function save(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    const data=Object.fromEntries(new FormData(e.currentTarget))
    setBusy(true)
    setError('')
    try{
      if(!person.user_id && staff.some(p=>p.user_id===String(data.user).trim().toLowerCase())){
        throw new Error('This employee already exists. Edit their access in the directory.')
      }
      await verifyCode(String(data.code))
      await rpc('save_staff',{p_user:String(data.user).trim(),p_name:data.name,p_role:data.role,
        p_department:data.department,p_territory:data.territory,p_manager:data.manager||null,
        p_target:Number(data.target),p_active:data.access==='enabled'})
      onSaved()
    }catch(err){setError(message(err))}
    finally{setBusy(false)}
  }
  return <div className="stack">
    {!person.user_id && !invited && <details>
      <summary className="cursor-pointer py-3 font-medium">Invite a new account by email</summary>
      <form className="stack" onSubmit={invite}>
        <p>Email delivery must be enabled. Invitations alone grant no portal access.</p>
        <TextField label="Work email" name="email" type="email" required/>
        <TextField label="Owner authenticator code" name="code" pattern="[0-9]{6}" inputMode="numeric" required/>
        <Button type="submit" loading={busy} variant="secondary">Send invitation</Button>
      </form>
    </details>}
    {invited&&<p role="status">Invitation sent. Select a role and save access using a new code.</p>}
    <form className="stack" onSubmit={save}>
      <TextField key={invited} name="user" label="Supabase user ID" defaultValue={person.user_id||invited}
        readOnly={!!person.user_id||!!invited} required maxLength={36}/>
      <TextField label="Employee name" name="name" defaultValue={person.name} maxLength={100} required/>
      <SelectField label="Role" name="role" defaultValue={person.role} required
        options={[{label:'Select a role',value:''},...roles.map(([value,name])=>({value,label:name}))]}/>
      <div className="fields">
        <TextField label="Department" name="department" defaultValue={person.department} maxLength={80}/>
        <TextField label="Territory" name="territory" defaultValue={person.territory} maxLength={100}/>
        <TextField label="Sales target" name="target" type="number" min={0} max={2147483647} defaultValue={person.target}/>
        <SelectField label="Reports to" name="manager" defaultValue={person.manager||''}
          options={[{label:'No manager',value:''},...staff.filter(p=>p.user_id!==person.user_id).map(p=>({value:p.user_id,label:p.name}))]}/>
      </div>
      <SelectField label="Portal access" name="access" defaultValue={person.active?'enabled':'suspended'}
        options={[{value:'suspended',label:'Suspended'},{value:'enabled',label:'Enabled'}]}/>
      <TextField label="Owner authenticator code" name="code" pattern="[0-9]{6}" inputMode="numeric" required/>
      <Button type="submit" loading={busy}>Save employee access</Button>
    </form>
    {error&&<p role="alert">{error}</p>}
  </div>
}

function Attendance({people}:{people?:Staff[]}) {
  const {data,error,refresh}=useQuery<Activity[]>('log')
  const [self,setSelf]=useState({id:'',email:''})
  const [notice,setNotice]=useState('')
  const [busy,setBusy]=useState(false)
  useEffect(()=>{
    let active=true
    void supabase.auth.getUser().then(({data:{user}})=>{
      if(user&&active)setSelf({id:user.id,email:user.email||''})
    })
    return ()=>{active=false}
  },[])
  async function record(action:string) {
    setBusy(true)
    try{await rpc('activity',{p_action:action});setNotice('Attendance recorded.');refresh()}
    catch(err){setNotice(message(err))}
    finally{setBusy(false)}
  }
  const records=data?.filter(a=>['check in','check out'].includes(a.action)&&(people||a.actor===self.id))||[]
  return <section className="panel stack">
    <h2>Recent attendance</h2>
    {!people&&<>
      <p>{self.email}</p>
      <div className="actions">
        <Button disabled={busy} onClick={()=>void record('check in')}>Check in</Button>
        <Button disabled={busy} variant="secondary" onClick={()=>void record('check out')}>Check out</Button>
      </div>
    </>}
    {notice&&<p role="status">{notice}</p>}
    {error?<p role="alert">{error}</p>:!data?<p role="status">Loading attendance…</p>:
      <DataTable rows={records} getRowKey={r=>r.actor+r.created_at} caption="Recent attendance"
        columns={[
          {key:'name',header:'Employee',render:r=>people?.find(s=>s.user_id===r.actor)?.name||(r.actor===self.id?self.email:r.actor)},
          {key:'action',header:'Activity',render:r=>r.action},
          {key:'time',header:'Time',render:r=>new Date(r.created_at).toLocaleString('en-IN')}
        ]}/>}
  </section>
}

function Targets(){
  const result=useQuery<Item[]>('targets')
  return <section className="panel stack"><h3>Sales performance</h3>
    <p>Current assignments and all-time conversions by employee</p>
    {result.data?<Records rows={result.data} title="Sales performance"/>:<Status {...result}/>}
  </section>
}
function Directory({page,role,search}:Props) {
  const {data,error,refresh}=useQuery<Staff[]>('team')
  const [editing,edit]=useState<Staff>()
  const [saved,setSaved]=useState(false)
  if(error)return <div className="panel stack"><p role="alert">{error}</p><Button onClick={refresh}>Retry</Button></div>
  if(!data)return <p role="status">Loading team…</p>
  const rows=data.filter(p=>[p.name,p.territory,p.department,label(p.role),p.user_id].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
  if(page==='Territories')rows.sort((a,b)=>a.territory.localeCompare(b.territory))
  if(page==='Performance')rows.sort((a,b)=>b.target-a.target)
  return <div className="stack">
    <div className="actions">
      <p>{rows.length} employees · {rows.filter(r=>r.active).length} active</p>
      {role==='founder'&&<Button onClick={()=>{edit(blank);setSaved(false)}}>Add employee</Button>}
    </div>
    {saved&&<p role="status">Employee access saved.</p>}
    <DataTable caption={page} rows={rows} getRowKey={p=>p.user_id} columns={[
      {key:'name',header:'Employee',render:p=>role==='founder'?<Button variant="ghost" onClick={()=>{edit(p);setSaved(false)}}>{p.name}</Button>:p.name},
      {key:'active',header:'Access',render:p=><StatusBadge tone={p.active?'success':'warning'} label={p.active?'Enabled':'Suspended'}/>},
      {key:'role',header:'Role',render:p=>label(p.role)},
      {key:'department',header:'Department',render:p=>p.department||'—'},
      {key:'manager',header:'Reports to',render:p=>data.find(s=>s.user_id===p.manager)?.name||'—'},
      {key:'territory',header:'Territory',render:p=>p.territory||'—'},
      {key:'target',header:'Sales target',numeric:true,render:p=>p.target.toLocaleString('en-IN')}
    ]}/>
    {page==='Roles and Permissions'&&<section className="panel stack">
      <h2>Role permissions</h2>
      <p>Founder access is managed outside the employee directory.</p>
      {roles.map(([value,name,permissions])=><p key={value}><strong>{name}</strong> · {permissions}</p>)}
    </section>}
    {page==='Performance'&&<><Targets/><Attendance people={data}/></>}
    <Dialog open={!!editing} title={editing?.user_id?'Edit employee':'Add employee'} onClose={()=>edit(undefined)}>
      {editing&&<AccessForm staff={data} person={editing} onSaved={()=>{edit(undefined);setSaved(true);refresh()}}/>}
    </Dialog>
  </div>
}

export function Team(props:Props) {
  if(props.page==='My Profile')return <div className="stack">
    <p>Signed in as {props.role==='founder'?'Founder':label(props.role)}</p>
    <Attendance/>
  </div>
  return <Directory {...props}/>
}
