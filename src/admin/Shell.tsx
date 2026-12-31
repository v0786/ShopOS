import { useEffect,useState } from 'react'
import { Bell,ChevronRight,Menu,LogOut,Search,UserRound,PanelLeft } from 'lucide-react'
import { Button,Drawer,SelectField } from '../shared/ui'
import { supabase } from '../lib/supabase'
import { PlatformRoute } from '../app/routes/platform'
import type { Locale } from '../shared/tokens'
import { Brand } from './Brand'
import { Setup } from './Setup'
import { api,bearer,message,type Draft } from './api'
import { Dashboard,Finance,Health,Log,Status } from './Reports'
import { Directory } from './Directory'
import { Inbox } from './inbox'
import { FinanceReview } from './FinanceReview'
import { Team } from './Team'

const sales=['Leads','Connection Requests','Sales Pipeline','Meetings','Follow-ups']
const support=['Support Tickets','Feedback','Feature Requests','Knowledge Base']
const team=['Employees','Roles and Permissions','Territories','Performance']
const finance=['Subscriptions','Payments','Invoices','Refunds','Commissions']
const merchant=['Clients','Merchants']
const reports=['Reports','Merchant Analytics','Subscription Analytics']
const groups:[string,string[],string[]][]=[
  ['Overview',['Dashboard','Notifications'],[]],
  ['Sales',sales,['operations','sales_manager','sales','consultant']],
  ['Customers',merchant,['operations','sales_manager','sales','consultant','support']],
  ['Administration',['Onboarding'],['founder']],
  ['Customer experience',support,['operations','support']],
  ['Finance',['Revenue',...finance],['finance']],
  ['Organization',team,['hr']],
  ['Analytics',reports,['operations','finance']],
  ['System',['System Health'],['technical']],
  ['Configuration',['Integrations','Audit Logs','Settings'],['founder']],
  ['Account',['My Profile','Help'],[]],
]
function navigation(role:string){
  return groups.filter(([, ,roles])=>role==='founder'||!roles.length||roles.includes(role))
}
const translations:Record<string,[string,string]>={
  Dashboard:['डैशबोर्ड','डॅशबोर्ड'],Notifications:['सूचनाएँ','सूचना'],Leads:['संभावित ग्राहक','संभाव्य ग्राहक'],
  'Connection Requests':['संपर्क अनुरोध','संपर्क विनंत्या'],'Sales Pipeline':['बिक्री प्रक्रिया','विक्री प्रक्रिया'],
  Meetings:['बैठकें','बैठका'],'Follow-ups':['अनुवर्ती संपर्क','पाठपुरावा'],Clients:['ग्राहक','ग्राहक'],Merchants:['व्यापारी','व्यापारी'],
  Onboarding:['व्यापारी प्रबंधन','व्यापारी व्यवस्थापन'],Subscriptions:['सदस्यता','सदस्यता'],
  'Support Tickets':['सहायता टिकट','मदत तिकिटे'],Feedback:['प्रतिक्रिया','अभिप्राय'],'Feature Requests':['सुविधा अनुरोध','सुविधा विनंत्या'],
  'Knowledge Base':['ज्ञान केंद्र','ज्ञान केंद्र'],Revenue:['राजस्व','महसूल'],Payments:['भुगतान','देयके'],Refunds:['धनवापसी','परतावे'],
  Invoices:['चालान','पावत्या'],Commissions:['कमीशन','कमिशन'],Employees:['कर्मचारी','कर्मचारी'],'Roles and Permissions':['भूमिकाएँ और अनुमतियाँ','भूमिका आणि परवानग्या'],
  Territories:['क्षेत्र','प्रदेश'],Performance:['प्रदर्शन','कामगिरी'], Reports:['रिपोर्ट','अहवाल'],
  'Merchant Analytics':['व्यापारी विश्लेषण','व्यापारी विश्लेषण'],'Subscription Analytics':['सदस्यता विश्लेषण','सदस्यता विश्लेषण'],
  'System Health':['सिस्टम स्थिति','प्रणाली स्थिती'],Integrations:['एकीकरण','जोडण्या'],'Audit Logs':['ऑडिट लॉग','लेखापरीक्षण नोंदी'],
  Settings:['सेटिंग्स','सेटिंग्ज'],'My Profile':['मेरी प्रोफ़ाइल','माझी प्रोफाइल'],Help:['सहायता','मदत'],
}
function Settings({integrations}:{integrations:boolean}){
  const [draft,save]=useState<Draft>()
  const [error,set]=useState('')
  useEffect(()=>{bearer().then(token=>api<Draft>('settings',{},token)).then(save,e=>set(message(e)))},[])
  if(!draft)return <Status error={error} refresh={()=>location.reload()}/>
  return <Setup settings={{...draft,step:integrations?6:2}}/>
}
function current(){
  try{return decodeURIComponent(location.hash.slice(2))||'Dashboard'}catch{return 'Dashboard'}
}
export function Shell({role,language,brand,logo,close}:{role:string;language:string;brand:string;logo:string;close:()=>void}){
  const [page,change]=useState(current)
  const [locale,translate]=useState<Locale>(language==='hi'||language==='mr'?language:'en')
  const [drawer,open]=useState(false)
  const [compact,toggle]=useState(false)
  const [search,find]=useState('')
  const [term,type]=useState('')
  const [notice,set]=useState('')
  useEffect(()=>{
    const read=()=>{change(current());open(false);find('');type('')}
    window.addEventListener('hashchange',read)
    return ()=>window.removeEventListener('hashchange',read)
  },[])
  useEffect(()=>{document.documentElement.lang=locale},[locale])
  const label=(p:string)=>locale==='en'?p:translations[p]?.[locale==='hi'?0:1]||p
  const allowed=navigation(role)
  const group=allowed.find(([,items])=>items.includes(page))
  const link=(p:string)=>'#/'+encodeURIComponent(p)
  async function logout(global=false){
    const result=await supabase.auth.signOut({scope:global?'global':'local'})
    if(result.error)set('Could not end all sessions. Retry sign-out.')
    else close()
  }
  const nav=<nav aria-label="Portal">
    {allowed.map(([header,items])=><section key={header}>
      <small>{header}</small>{items.map(p=><a key={p} href={link(p)} aria-current={page===p?'page':undefined} onClick={()=>open(false)}>{label(p)}{page===p&&<ChevronRight size={15}/>}</a>)}
    </section>)}
    <Button variant="secondary" onClick={()=>logout()}><span className="flex gap-2 items-center"><LogOut size={16}/> Sign out</span></Button>
  </nav>
  const props={page,role,search}
  function content(){
    if(!group)return <p role="alert">Access denied. This page is outside your assigned role.</p>
    if([...sales,...support].includes(page))return <Inbox {...props}/>
    if(merchant.includes(page))return <Directory search={search} role={role} key={search}/>
    if(page==='Onboarding')return <PlatformRoute locale={locale} onDenied={close}/>
    if(page==='Invoices'||page==='Refunds')return <div className="stack"><FinanceReview page={page}/>{page==='Refunds'&&<Finance page={page}/>}</div>
    if(finance.includes(page))return <Finance page={page}/>
    if(page==='System Health')return <Health/>
    if(page==='Audit Logs')return <Log/>
    if(page==='Settings'||page==='Integrations')return <Settings integrations={page==='Integrations'}/>
    if(team.includes(page)||page==='My Profile')return <div className="stack"><Team {...props}/>
      {page==='My Profile'&&<Button variant="secondary" onClick={()=>logout(true)}>Sign out on all devices</Button>}</div>
    if(page==='Help')return <article className="panel stack"><h3>Working with ShopOS</h3>
      <p>Share the <a href="/#/connect" target="_blank" rel="noreferrer">business enquiry form</a> with prospective merchants. Existing merchants can send tickets from Help & feedback in ShopOS.</p>
      <p>Use My Profile to record attendance or end all sessions. Contact the platform owner to change access.</p></article>
    return <Dashboard role={role} page={page}/>
  }
  const matches=term?allowed.flatMap(([,items])=>items).filter(p=>(p+' '+label(p)).toLowerCase().includes(term.toLowerCase())):[]
  return <div className={'shell '+(compact?'compact':'')}>
    <aside className="sidebar"><Brand name={brand} logo={logo}/>{nav}</aside>
    <Drawer title="ShopOS Admin" open={drawer} placement="left" onClose={()=>open(false)} locale={locale}>{nav}</Drawer>
    <div className="workspace">
      <header className="toolbar">
        <button className="mobile" aria-label="Open menu" onClick={()=>open(true)}><Menu/></button>
        <button className="desktop" aria-label="Toggle sidebar" onClick={()=>toggle(!compact)}><PanelLeft size={20}/></button>
        <div className="finder"><Search size={17}/><input type="search" aria-label="Search pages and records" placeholder="Search pages or filter list"
          value={term} onChange={e=>{type(e.target.value);find(e.target.value)}} onKeyDown={e=>{if(e.key==='Escape')type('')}}/>
          {!!matches.length&&<div className="results">{matches.map(p=><a href={link(p)} key={p} onClick={()=>{type('');find('')}}>{label(p)}</a>)}</div>}</div>
        <a href={link('Notifications')} aria-label="Notifications"><Bell size={20}/></a>
        <a href={link('My Profile')} aria-label="My profile"><UserRound size={20}/></a>
      </header>
      <main className="content stack">
        <div className="heading"><div><small>ShopOS / {group?.[0]??'Account'}</small><h1>{label(page)}</h1></div>
        <SelectField label="Language" value={locale} onChange={e=>translate(e.target.value as Locale)}
          options={[{value:'en',label:'English'},{value:'hi',label:'हिन्दी'},{value:'mr',label:'मराठी'}]}/></div>
        {notice&&<p role="alert">{notice}</p>}
        {page==='Dashboard'&&<div className="actions">{['Leads','Merchants','Support Tickets','Employees','Payments','My Profile'].filter(p=>allowed.some(([,items])=>items.includes(p))).map(p=>
          <a className="shortcut" key={p} href={link(p)}>{label(p)} <ChevronRight size={14}/></a>)}</div>}
        <div key={page}>{content()}</div>
      </main>
    </div>
  </div>
}
