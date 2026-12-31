import { useState, type FormEvent } from 'react'
import { KeyRound, ShieldCheck } from 'lucide-react'
import { Button,TextField } from '../shared/ui'
import { supabase } from '../lib/supabase'
import { message,rpc,verifyCode } from './api'

export function Identity({onAccess,recovery=false,setup=false}:{onAccess:(role:string)=>void; recovery?:boolean; setup?:boolean}){
  const [mode,change]=useState<'login'|'forgot'|'password'|'verify'|'denied'>(recovery?'password':'login')
  const [feedback,set]=useState('')
  const [busy,wait]=useState(false)
  const [factor,enroll]=useState<{id:string;qr:string}>()
  const [reset,resetAfter]=useState(false)
  async function authorize(){
    const {data:{user}}=await supabase.auth.getUser()
    if(!user?.email_confirmed_at || !await rpc<boolean>('candidate')){
      await supabase.auth.signOut({scope:'local'})
      change('denied')
      return
    }
    const {data,error}=await supabase.auth.mfa.listFactors()
    if(error) throw error
    if(!data.totp.length){
      for(const factor of data.all.filter(item=>item.factor_type==='totp'&&item.status==='unverified'&&item.friendly_name==='ShopOS Admin')){
        const {error}=await supabase.auth.mfa.unenroll({factorId:factor.id})
        if(error)throw error
      }
      const result=await supabase.auth.mfa.enroll({factorType:'totp',issuer:'ShopOS Admin',friendlyName:'ShopOS Admin'})
      if(result.error)throw result.error
      enroll({id:result.data.id,qr:result.data.totp.qr_code})
    }
    change('verify')
  }
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    const form=new FormData(event.currentTarget)
    const email=String(form.get('email')||'').trim(), password=String(form.get('password')||'')
    wait(true);set('')
    try{
      if(mode==='forgot'){
        const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:location.origin+'/?recover=1'})
        if(error) throw error
        change('login');set('Check your inbox for a recovery link if the account exists.')
      }else if(mode==='password'){
        const {error}=await supabase.auth.updateUser({password})
        if(error) {
          if((await supabase.auth.mfa.listFactors()).data?.totp.length&&!reset){
            resetAfter(true);await authorize();return
          }
          throw error
        }
        await supabase.auth.signOut()
        history.replaceState(null,'','/')
        change('login');set('Password saved. Sign in again.')
      }else if(mode==='login'){
        const {error}=await supabase.auth.signInWithPassword({email,password})
        if(error)throw new Error('Sign-in failed. Check your credentials and email verification.')
        await authorize()
      }else if(mode==='verify'){
        await verifyCode(String(form.get('code')),factor?.id)
        if(reset){change('password');return}
        const role=await rpc<string|null>('role')
        if(!role || (setup && role!=='founder')){await supabase.auth.signOut({scope:'local'});change('denied');return}
        onAccess(role)
      }
    }catch(err){set(message(err))}finally{wait(false)}
  }
  const title={login:setup?'Verify platform owner':'Welcome back',forgot:'Recover access',password:'Set a new password',
    verify:factor?'Set up two-factor authentication':'Verify your identity',denied:'Access denied'}[mode]
  return <form onSubmit={submit} className="stack" key={mode}>
    <div className="stamp"><KeyRound size={21}/></div>
    <h2>{title}</h2>
    {mode==='denied' && <p>This account has no permission to open the admin portal. Contact the platform owner.</p>}
    {mode==='login' && <p>Sign in with your verified {setup?'owner':'staff'} account.</p>}
    {(mode==='login'||mode==='forgot')&& <TextField label="Work email" type="email" name="email" autoComplete="username" required/>}
    {(mode==='login'||mode==='password')&& <TextField label={mode==='login'?'Password':'New password'} type="password" name="password"
      autoComplete={mode==='login'?'current-password':'new-password'} minLength={mode==='password'?12:undefined} required/>}
    {mode==='verify'&&<>
      {factor && <><p>Scan this code with an authenticator app and keep your device secure.</p>
        <img width="180" height="180" src={factor.qr} alt="Authenticator enrollment QR code"/></>}
      <TextField label="Six-digit authenticator code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required/>
    </>}
    {feedback && <p role="alert">{feedback}</p>}
    {mode!=='denied'&&<Button fullWidth loading={busy} type="submit">{{login:'Sign in',forgot:'Send reset link',password:'Save password',verify:'Verify code'}[mode]}</Button>}
    {!setup && mode==='login' && <Button variant="ghost" disabled={busy} onClick={()=>{change('forgot');set('')}}>Forgot password?</Button>}
    {mode!=='login' && <Button variant="secondary" disabled={busy} onClick={async()=>{
      if(mode==='verify'&&factor) await supabase.auth.mfa.unenroll({factorId:factor.id})
      await supabase.auth.signOut({scope:'local'});history.replaceState(null,'','/');location.reload()
    }}>Back to sign-in</Button>}
    <small className="flex items-center gap-2"><ShieldCheck size={16}/> Authorized staff only · Two-factor security</small>
  </form>
}
