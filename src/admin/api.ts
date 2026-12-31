import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export const providers = ['SMTP','SMS','WhatsApp','Payments','Storage','Analytics','Webhooks']
export interface Config {
  url:string; key:string; adminDomain:string; shopDomain:string; brand:string; company:string
  name:string; mobile:string; phone:string; address:string; gstin:string; businessEmail:string
  supportEmail:string; currency:string; timezone:string; language:string; logo:string; favicon:string
  integrations:string[]
}
export const initial:Config = {
  url:'',key:'',adminDomain:'',shopDomain:'',company:'',brand:'ShopOS',name:'',mobile:'',phone:'',
  address:'',gstin:'',businessEmail:'',supportEmail:'',currency:'INR',timezone:'Asia/Kolkata',
  language:'en',logo:'',favicon:'',integrations:[],
}
export type Draft = {config?:Config; step:number; proof:string; available:string[]; history:{at:string; actor:string; fields:string[]}[]}
export type Status = {installed:false; ready:boolean; draft?:Draft} | ({installed:true} & Pick<Config,'url'|'key'|'brand'|'language'|'logo'|'favicon'>)
export async function api<T>(route:string,body:unknown={},token?:string):Promise<T>{
  const result = await fetch('/api/'+route,{method:'POST',headers:{
    'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})
  },body:JSON.stringify(body)})
  const data = await result.json()
  if(!result.ok) throw new Error(data.error||'Check the portal service.')
  return data
}
export async function rpc<T>(name:string,args?:Record<string,unknown>):Promise<T>{
  const {data,error} = await supabase.rpc('portal_'+name,args)
  if(error) throw new Error(error.code==='42501'?'Access denied.':'Request failed. Check permissions and try again.')
  return data as T
}
export function message(error:unknown){ return error instanceof Error?error.message:'Unable to complete request.' }
export function useQuery<T>(name:string,params:Record<string,unknown>={}){
  const args=JSON.stringify(params)
  const [rev,reload]=useState(0)
  const id=JSON.stringify([name,args,rev])
  const [state,set]=useState<{id?:string;error?:string; data?:T}>({})
  useEffect(()=>{
    let current=true
    rpc<T>(name,JSON.parse(args)).then(data=>{if(current)set({id,data})},e=>{if(current)set({id,error:message(e)})})
    return ()=>{current=false}
  },[name,args,id])
  return {...(state.id===id?state:{}),refresh:()=>reload(v=>v+1)}
}
export async function bearer(){
  const {data:{session}}=await supabase.auth.getSession()
  if(!session) throw new Error('Sign in again.')
  return session.access_token
}
export async function verifyCode(code:string, factorId?:string){
  const id = factorId ?? (await supabase.auth.mfa.listFactors()).data?.totp[0]?.id
  if(!id) throw new Error('No authenticator found.')
  const {error}=await supabase.auth.mfa.challengeAndVerify({factorId:id,code})
  if(error) throw new Error('Invalid or expired authenticator code.')
}
export function value(v:unknown){
  if(v==null||v==='')return '—'
  if(typeof v==='object')return JSON.stringify(v)
  if(typeof v==='boolean')return v?'Yes':'No'
  if(typeof v==='string'&&/^\d{4}-\d\d-\d\dT/.test(v))return new Date(v).toLocaleString('en-IN')
  return String(v)
}
