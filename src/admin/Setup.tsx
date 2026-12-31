import { useState,type FormEvent } from 'react'
import { ArrowRight,Check,Database,Globe2,LockKeyhole,Building2,UserRound,Blocks,ListChecks } from 'lucide-react'
import { Button,TextField,SelectField } from '../shared/ui'
import { initializePortal,supabase } from '../lib/supabase'
import { api,bearer,initial,message,providers,verifyCode,type Config,type Draft,type Status } from './api'
import { Identity } from './Auth'

const steps=['Welcome','Database','Domains','Company','Owner','Integrations','Review']
const icons=[LockKeyhole,Database,Globe2,Building2,UserRound,Blocks,ListChecks]
type Key = Exclude<keyof Config,'integrations'>
const company:[Key,string,string?][]=[['company','Legal name'],['brand','Brand name'],['businessEmail','Business email','email'],
  ['supportEmail','Support email','email'],['phone','Phone number','tel'],['address','Registered address'],['gstin','GSTIN'],
  ['logo','Logo URL','url'],['favicon','Favicon URL','url'],['currency','Currency'],['timezone','Time zone']]
export function Setup({status,settings}:{status?:Extract<Status,{installed:false}>;settings?:Draft}){
  const [draft,save]=useState(settings??status?.draft)
  const [config,update]=useState<Config>(draft?.config??initial)
  const [step,go]=useState(draft?Math.max(2,draft.step):1)
  const [verified,verify]=useState(Boolean(settings))
  const [busy,wait]=useState(false)
  const [notice,show]=useState('')
  const [connected,connect]=useState('')
  const [code,setCode]=useState('')
  const editing=!!settings
  const Icon=icons[step-1]
  const identity=step===5 && !verified
  function field(key:Key,label:string,type='text'){
    return <TextField key={key} type={type} label={label} value={config[key]} autoComplete="off"
      required={!['logo','favicon','gstin'].includes(key)} maxLength={512}
      readOnly={key==='currency'||(key==='url'&&!!connected)}
      onChange={e=>update({...config,[key]:e.target.value})}/>
  }
  async function run(task:()=>Promise<void>){
    wait(true);show('')
    try{await task()}catch(error){show(message(error))}finally{wait(false)}
  }
  async function testProject(){
    await api('test',{config},editing?await bearer():undefined)
    show('Connected. The ShopOS schema is compatible.')
  }
  async function testDomain(host:string){
    const result=await api<{verified:boolean;ssl:boolean}>('domain',{host},editing?await bearer():undefined)
    show(host+' · '+(result.verified?'Ownership verified':'TXT record pending')+' · '+(result.ssl?'TLS valid':'TLS unverified'))
  }
  function navigate(next:number){
    if(!editing && next>=5 && !connected){
      initializePortal(config.url,config.key);connect(config.url)
    }
    show('');go(next)
  }
  async function next(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    const body=new FormData(e.currentTarget)
    await run(async()=>{
      if(step===1){
        const value=await api<Draft>('unlock',{credential:body.get('credential')})
        save(value)
        if(value.config)update(value.config)
        go(Math.max(2,value.step));return
      }
      if(step===7){
        if(editing)await verifyCode(code)
        await api(editing?'update':'finish',{config,revision:draft?.history.length},await bearer())
        if(!editing) await supabase.auth.signOut({scope:'local'})
        location.assign('/');return
      }
      if(step===2) await testProject()
      if(!editing)save(await api<Draft>('draft',{config,step:step+1}))
      navigate(step+1)
    })
  }
  // A resumed installation must verify the owner again before completion.
  if(!editing && draft && step>=5 && !connected){
    return <section className="panel stack"><h2>Resume installation</h2><p>Reconnect to {config.url} and verify the platform owner.</p>
      <Button loading={busy} onClick={()=>run(async()=>{await testProject();navigate(5)})}>Resume setup</Button>
      <Button variant="secondary" onClick={()=>go(2)}>Review project</Button>{notice&&<p role="alert">{notice}</p>}</section>
  }
  return <div className="setup">
    <aside className="progress">
      <small>{editing?'Owner controls':'Installation'} · {step} / 7</small>
      <h2>{editing?'Settings':'Set up ShopOS'}</h2>
      <ol>{steps.map((s,i)=>editing&&i===0?null:<li key={s} aria-current={step===i+1?'step':undefined}>
        <span>{step>i+1?<Check size={15}/>:i+1}</span>{s}</li>)}</ol>
    </aside>
    <section className="panel">
    {identity ? <Identity setup onAccess={()=>verify(true)}/> :
    <form key={step} onSubmit={next} className="stack">
      <div className="stamp"><Icon size={22}/></div>
      <h2>{['Welcome to UDBHAV.AI','Connect ShopOS','Domain & SSL','Company profile','Platform owner','Integrations','Review settings'][step-1]}</h2>
      {step===1&&<>
        <p>Set up the ShopOS Admin Portal. Have your Supabase project, domain names and verified owner account ready.</p>
        <p className="hint">{status?.ready?'Setup service ready · Owner verification required':'Setup locked. Resume in the original browser or rotate the server setup credential.'}</p>
        <TextField label="Single-use setup credential" name="credential" type="password" autoComplete="off" required/>
      </>}
      {step===2&&<>
        <p>Connect the approved existing or newly provisioned Supabase project with the ShopOS migrations applied.</p>
        {field('url','Supabase project URL','url')}{field('key','Publishable key','password')}
        <small>Use only an sb_publishable_ key. Project replacement requires server approval. Testing never moves or modifies data.</small>
        <Button disabled={busy} variant="secondary" onClick={()=>run(testProject)}>Test connection</Button>
      </>}
      {step===3&&<>
        <p>Enter hostnames without https://. Point the admin hostname to the portal host through your DNS provider. Keep ShopOS pointed to its existing deployment.</p>
        {(['adminDomain','shopDomain'] as const).map(k=><div key={k} className="stack">
          {field(k,k==='adminDomain'?'Admin portal domain':'ShopOS application domain')}
          <small>TXT record at _shopos.{config[k]||'your-domain'}<br/>{draft?.proof}</small>
          <Button disabled={busy||!config[k]} variant="secondary" onClick={()=>run(()=>testDomain(config[k]))}>Check DNS & TLS</Button>
        </div>)}
        <small>Saved as pending configuration. Verification checks current records only. DNS changes and activation require owner approval.</small>
      </>}
      {step===4&&<div className="fields">{company.map(args=>field(...args))}
        <SelectField label="Default language" value={config.language} onChange={e=>update({...config,language:e.target.value})}
          options={[{value:'en',label:'English'},{value:'hi',label:'हिन्दी'},{value:'mr',label:'मराठी'}]}/></div>}
      {step===5&&<>
        <p>Account verified through ShopOS Auth. Use your verified email to recover your password.</p>
        {field('name','Full name')}{field('mobile','Mobile number','tel')}
      </>}
      {step===6&&<>
        <p>Select integrations to request. Provider credentials belong in the server secret store. You can return to this step later.</p>
        {providers.map(p=><label className="provider" key={p}><input type="checkbox" checked={config.integrations.includes(p)}
          onChange={e=>update({...config,integrations:e.target.checked?[...config.integrations,p]:config.integrations.filter(s=>s!==p)})}/>
          {p}<small>{draft?.available.includes(p)?'Reference configured · Inactive':'Not configured'}</small></label>)}
      </>}
      {step===7&&<>
        <dl className="review">{Object.entries(config).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{k==='key'?'••••••••':String(v)||'—'}</dd></div>)}</dl>
        {editing&&<TextField label="Confirm with a fresh authenticator code" inputMode="numeric" pattern="[0-9]{6}" value={code} onChange={e=>setCode(e.target.value)} required/>}
        {!editing&&<Button variant="ghost" onClick={()=>{verify(false);navigate(5)}}>Verify owner again</Button>}
      </>}
      {notice&&<p role="status" className="hint">{notice}</p>}
      <div className="actions">
        {step>2&&<Button variant="secondary" disabled={busy} onClick={()=>navigate(step-1)}>Back</Button>}
        <Button type="submit" loading={busy} disabled={step===1&&!status?.ready}>
          <span className="flex items-center gap-2">{step===1?'Start setup':step===7?editing?'Save settings':'Finish & sign in':'Continue'} <ArrowRight size={16}/></span>
        </Button>
      </div>
    </form>}
    </section>
    {editing&&<section className="panel stack"><h3>Configuration history</h3>
      <p>Loading an earlier revision fills the form. Review and verify before saving. The current database connection is retained.</p>
      {settings?.history.map((item,index)=><div key={item.at} className="actions">
        <p>{new Date(item.at).toLocaleString()} · {index===0?'Installation':item.fields.join(', ')||'No field changes'}</p>
        {index>0&&<Button disabled={busy} variant="secondary" onClick={()=>run(async()=>{
          const previous=await api<Config>('previous',{revision:index},await bearer())
          update(previous);setCode('');navigate(7)
        })}>Review previous version</Button>}
      </div>).reverse()}
    </section>}
  </div>
}
