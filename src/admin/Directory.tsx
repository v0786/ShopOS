import { useState,type FormEvent } from 'react'
import { Button,SelectField,TextField } from '../shared/ui'
import { message,rpc,useQuery,value } from './api'
import { Status } from './Reports'

type Account={
  id:string;name:string;representative:string|null;verified:boolean;follow_up:string|null
  status:string;industry:string;timeline:{created_at:string;detail:{note:string}}[]|null
}
type Person={name:string;user_id:string;role:string}
function Review({account,people,refresh}:{account:Account;people:Person[];refresh:()=>void}){
  const [error,set]=useState('')
  const [busy,wait]=useState(false)
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    const data=new FormData(e.currentTarget)
    wait(true);set('')
    try {
      await rpc('save_account',{p_org:account.id,p_rep:data.get('rep')||null,p_verified:data.has('verified'),
        p_follow:data.get('date')||null,p_note:data.get('note')})
      refresh()
    }catch(err){set(message(err))}finally{wait(false)}
  }
  return <form className="stack" onSubmit={submit}>
    <div className="fields">
      <SelectField label="Representative" name="rep" defaultValue={account.representative??''}
        options={[{value:'',label:'Unassigned'},...people.filter(p=>['operations','sales_manager','sales','consultant','support'].includes(p.role))
          .map(p=>({value:p.user_id,label:p.name+' · '+p.role}))]}/>
      <TextField label="Next follow-up" name="date" type="date" defaultValue={account.follow_up??''}/>
    </div>
    <label><input name="verified" type="checkbox" defaultChecked={account.verified}/> Business verified</label>
    <TextField label="Internal note and reason" name="note" minLength={5} maxLength={500} required/>
    {error&&<p role="alert">{error}</p>}
    <Button type="submit" loading={busy}>Save account review</Button>
  </form>
}
export function Directory({search,role}:{search:string;role:string}){
  const [index,move]=useState(0)
  const result=useQuery<Account[]>('directory',{p_search:search,p_page:index})
  const people=useQuery<Person[]>('people')
  if(!result.data)return <Status {...result}/>
  return <div className="stack">
    {!result.data.length&&<p>No matching merchant accounts.</p>}
    {result.data.map(a=><details className="panel" key={a.id}>
      <summary><strong>{a.name}</strong> · {a.industry??'Unclassified'} · {a.status} {a.verified?'· Verified':''}</summary>
      <div className="stack mt-4">
        <dl className="review">{Object.entries(a).filter(([k])=>k!=='timeline').map(([k,v])=>
          <div key={k}><dt>{k.replaceAll('_',' ')}</dt><dd>{value(v)}</dd></div>)}</dl>
        {a.timeline?.map(t=><p key={t.created_at}>{value(t.created_at)} · {t.detail.note}</p>)}
        {['founder','operations'].includes(role)&& (people.data?<Review account={a} people={people.data} refresh={result.refresh}/>:<Status {...people}/>)}
      </div>
    </details>)}
    <div className="actions"><Button variant="secondary" disabled={!index} onClick={()=>move(index-1)}>Previous</Button>
      <Button variant="secondary" disabled={result.data.length<25} onClick={()=>move(index+1)}>Next</Button></div>
  </div>
}
