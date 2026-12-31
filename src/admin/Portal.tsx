import { lazy,useEffect,useState } from 'react'
import { initializePortal,supabase } from '../lib/supabase'
import { Button,SkeletonCard } from '../shared/ui'
import { api,message,rpc,type Status } from './api'
import { Identity } from './Auth'
import { Setup } from './Setup'
import { Brand } from './Brand'
const Shell=lazy(()=>import('./Shell').then(module=>({default:module.Shell})))
const PublicEnquiry=lazy(()=>import('./inbox/Enquiry').then(module=>({default:module.PublicEnquiry})))


function Installed({status}:{status:Extract<Status,{installed:true}>}){
  const [access,grant]=useState<{role:string;id:string}>()
  const [loading,wait]=useState(true)
  const [notice,set]=useState('')
  const recovery=new URLSearchParams(location.search).has('recover')
  const close=()=>{location.replace('/')}
  useEffect(()=>{
    let generation=0
    let userId=''
    const storageKey='shopos-portal-last-active'
    const expired=()=>Date.now()-Number(sessionStorage.getItem(storageKey)||0)>15*60000
    const invalidate=()=>{
      generation++
      userId=''
      grant(undefined)
      wait(false)
    }
    const lock=()=>{
      invalidate()
      sessionStorage.removeItem(storageKey)
      sessionStorage.removeItem('shopos-portal-auth')
      set('Session locked after 15 minutes without activity.')
      void supabase.auth.signOut({scope:'local'})
    }
    const activity=()=>{
      if(!userId)return
      if(expired()){lock();return}
      sessionStorage.setItem(storageKey,String(Date.now()))
    }
    const events=['pointerdown','keydown','scroll']
    const validate=async()=>{
      const check=++generation
      try {
        const {data:{session}}=await supabase.auth.getSession()
        if(check!==generation)return
        if(!session||recovery||!session.user.email_confirmed_at){invalidate();return}
        if(expired()){lock();return}
        const id=session.user.id
        const role=await rpc<string|null>('role')
        if(check!==generation)return
        if(!role){invalidate();return}
        if(userId!==id){
          await rpc('activity',{p_action:'portal opened'})
          if(check!==generation)return
        }
        if(expired()){lock();return}
        userId=id
        grant({role,id})
      }catch(e){
        if(check===generation){invalidate();set(message(e))}
      }finally{if(check===generation)wait(false)}
    }
    const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
      if(event==='SIGNED_OUT'||(event==='SIGNED_IN'&&session?.user.id!==userId)){
        invalidate()
        sessionStorage.removeItem(storageKey)
      }
    })
    void validate()
    const timer=setInterval(()=>{
      if(!userId)return
      if(expired())lock()
      else void validate()
    },30000)
    events.forEach(e=>window.addEventListener(e,activity))
    return ()=>{generation++;subscription.unsubscribe();clearInterval(timer);events.forEach(e=>window.removeEventListener(e,activity))}
  },[recovery])
  if(loading)return <SkeletonCard/>
  if(access)return <Shell key={access.id+access.role} role={access.role} brand={status.brand} language={status.language} logo={status.logo} close={close}/>
  return <main className="auth-page"><section className="auth-art">
    <Brand name={status.brand} logo={status.logo}/>
    <div><small>OPERATIONS / 01</small><h1>ShopOS<br/>Admin Portal</h1></div>
    <small>UDBHAV.AI · Internal operations</small>
  </section>
  <section className="panel stack">{notice&&<p role="status">{notice}</p>}
    <Identity recovery={recovery} onAccess={()=>{sessionStorage.setItem('shopos-portal-last-active',String(Date.now()));location.reload()}}/>
  </section></main>
}
export function Portal(){
  const [status,save]=useState<Status>()
  const [error,set]=useState('')
  useEffect(()=>{
    api<Status>('status').then(info=>{
      if(info.installed){
        initializePortal(info.url,info.key)
        if(info.favicon){
          const icon=document.createElement('link')
          icon.rel='icon';icon.href=info.favicon;document.head.appendChild(icon)
        }
      }
      save(info)
    }).catch(e=>set(message(e)))
  },[])
  if(error)return <main className="welcome stack"><h1>Portal unavailable</h1><p role="alert">{error}</p><Button onClick={()=>location.reload()}>Retry</Button></main>
  if(!status)return <main className="welcome"><SkeletonCard/></main>
  if(!status.installed)return <main className="welcome stack"><Brand name="ShopOS" logo=""/><Setup status={status}/></main>
  if(location.hash==='#/connect')return <PublicEnquiry/>
  return <Installed status={status}/>
}
