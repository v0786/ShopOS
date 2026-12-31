// Single-instance portal host. Only installation metadata lives here.
// All business records and identity checks belong to the existing Supabase project.
import { createServer } from 'node:http'
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto'
import { readFileSync, mkdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { resolveTxt } from 'node:dns/promises'
import { connect } from 'node:tls'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'

const digest = value => createHash('sha256').update(value).digest('hex')
const nonce = () => randomBytes(32).toString('hex')
class Failure extends Error {
  constructor(message, status = 400) { super(message); this.status = status }
}
function check(ok, message, code) { if (!ok) throw new Failure(message, code) }
const denied = 'Owner verification required.'
const providers = ['SMTP','SMS','WhatsApp','Payments','Storage','Analytics','Webhooks']
const fields = ['url','key','adminDomain','shopDomain','company','brand','logo','favicon','businessEmail',
  'supportEmail','phone','address','gstin','currency','timezone','language','name','mobile']
const domain = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/
function settings(input, complete, env) {
  const c = {}
  for (const key of fields) {
    const value = input?.[key] ?? ''
    check(typeof value === 'string' && value.length <= 512,'Invalid field '+key)
    c[key] = value.trim()
  }
  c.integrations = providers.filter(name => Array.isArray(input?.integrations) && input.integrations.includes(name))
  check(c.url === env.PORTAL_PROJECT && /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(c.url),
    'Use the Supabase project approved on this server.')
  check(/^sb_publishable_[\w-]{16,256}$/.test(c.key),'Enter a Supabase publishable key only.')
  if (!complete) return c
  for (const field of fields.filter(f=>!['gstin','logo','favicon'].includes(f))) check(c[field],'Missing '+field)
  check(domain.test(c.shopDomain) && domain.test(c.adminDomain) && c.adminDomain!==c.shopDomain,'Use two distinct domain names.')
  check([c.supportEmail,c.businessEmail].every(v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)),'Check email addresses.')
  check([c.mobile,c.phone].every(v=>/^\+?[0-9 -]{10,18}$/.test(v)),'Check phone numbers.')
  check(!c.gstin || /^[A-Z0-9]{15}$/.test(c.gstin),'Check GSTIN.')
  for (const k of ['logo','favicon']) check(!c[k] || /^https:\/\/[^\s]+$/.test(c[k]),'Use an HTTPS image URL.')
  check(['en','hi','mr'].includes(c.language) && c.currency==='INR','Unsupported language or currency.')
  try { Intl.DateTimeFormat('en',{timeZone:c.timezone}) } catch { throw new Failure('Invalid time zone.') }
  return c
}
function client(c, token) {
  return createClient(c.url,c.key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
    global:{headers:token?{Authorization:'Bearer '+token}:{},fetch:(url,init)=>fetch(url,{...init,redirect:'error',signal:AbortSignal.timeout(10000)})}})
}
async function probe(c) {
  const result = await client(c).rpc('portal_compatibility')
  check(!result.error && result.data===1,'Check the project URL, publishable key and required ShopOS migrations.',422)
}
async function owner(c, token, env, fresh) {
  check(typeof token==='string' && token.length>20,denied,403)
  const supabase = client(c,token)
  const {data:{user},error} = await supabase.auth.getUser(token)
  check(!error && user?.email_confirmed_at && user.id===env.PORTAL_OWNER_ID,denied,403)
  const role = await supabase.rpc('portal_role')
  check(!role.error && role.data==='founder',denied,403)
  if (fresh) {
    // getUser and the authenticated RPC above have verified this exact bearer.
    const claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString())
    check(claims.amr?.some(a=>['totp','mfa/totp'].includes(a.method) && Number.isFinite(a.timestamp) && Math.abs(Date.now()/1000-a.timestamp)<300),
      'Verify your authenticator code again before saving.',403)
  }
  return user
}
async function dnsCheck(host, proof, env) {
  check(domain.test(host) && (env.PORTAL_DOMAINS||'').split(',').includes(host),'Domain needs approval in PORTAL_DOMAINS.')
  const answers = await resolveTxt('_shopos.'+host).catch(()=>[])
  const verified = answers.some(row=>row.join('')===proof)
  const ssl = verified && await new Promise(done=>{
    const socket = connect({host,port:443,servername:host,rejectUnauthorized:true},()=>{
      done(socket.authorized);socket.destroy()
    })
    socket.setTimeout(5000,()=>socket.destroy())
    socket.on('error',()=>done(false)).on('close',()=>done(false))
  })
  return {verified,ssl}
}

export function portalServer(env, services={probe,owner,dnsCheck}) {
  const origin = new URL(env.PORTAL_ORIGIN)
  check(origin.origin===env.PORTAL_ORIGIN && (origin.protocol==='https:'||['localhost','127.0.0.1'].includes(origin.hostname)), 'Use an HTTPS origin.')
  check(env.PORTAL_STATE && env.PORTAL_OWNER_ID && env.PORTAL_PROJECT,'Missing portal environment settings.')
  const db = new DatabaseSync(env.PORTAL_STATE)
  db.exec('create table if not exists installation (id integer primary key check(id=1), version integer, value text)')
  db.prepare('insert or ignore into installation values(1,0,?)').run(JSON.stringify({used:[],proof:'shopos='+nonce(),step:1,history:[]}))
  const dist = fileURLToPath(new URL('./dist/',import.meta.url))
  let attempts=0, start=0
  async function api(route,body,req,res) {
    const {version,value}=db.prepare('select version,value from installation where id=1').get()
    const state=JSON.parse(value)
    const save=()=>{
      const result=db.prepare('update installation set version=version+1,value=? where id=1 and version=?').run(JSON.stringify(state),version)
      check(result.changes===1,'Configuration changed. Reload to continue.',409)
    }
    const token=req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1]
    const session=req.headers.cookie?.match(/(?:^|; )shopos_setup=([0-9a-f]{64})(?:;|$)/)?.[1]
    const unlocked=!state.done && session && digest(session)===state.session && Date.now()<state.expiry
    const view=()=>({config:state.config,step:state.step,proof:state.proof,history:state.history.map(({at,actor,fields})=>({at,actor,fields})),
      available:providers.filter(p=>env['PORTAL_'+p.toUpperCase()+'_REF'])})
    if(route==='status') {
      if(!state.done) return {installed:false,ready:Boolean(env.PORTAL_SETUP_TOKEN?.length>=32 && !state.used.includes(digest(env.PORTAL_SETUP_TOKEN)) && env.PORTAL_PROJECT),...(unlocked?{draft:view()}: {})}
      check(state.config.url===env.PORTAL_PROJECT,'Database replacement requires an approved migration.',409)
      const {url,key,brand,language,logo,favicon}=state.config
      return {installed:true,url,key,brand,language,logo,favicon}
    }
    if(route==='unlock') {
      check(!state.done,'Installation closed.',410)
      if(Date.now()-start>60000){start=Date.now();attempts=0}
      check(++attempts<=12,'Try again in one minute.',429)
      const expected=env.PORTAL_SETUP_TOKEN||''
      const hash=digest(expected)
      check(expected.length>=32 && typeof body.credential==='string' && !state.used.includes(hash)
        && timingSafeEqual(Buffer.from(hash),Buffer.from(digest(body.credential))),denied,403)
      const secret=nonce()
      state.session=digest(secret);state.expiry=Date.now()+3600000;state.used.push(hash)
      save()
      res.setHeader('Set-Cookie','shopos_setup='+secret+'; Max-Age=3600; Path=/api; HttpOnly; SameSite=Strict'+(origin.protocol==='https:'?'; Secure':''))
      return view()
    }
    if(!state.done) check(unlocked,denied,403)
    else {
      check(['settings','update','domain','test','invite','previous'].includes(route),'Installation closed.',410)
      check(state.config.url===env.PORTAL_PROJECT,'Database replacement requires an approved migration.',409)
      await services.owner(state.config,token,env,['update','invite'].includes(route))
      if(route==='settings') return view()
      if(route==='previous') {
        check(Number.isInteger(body.revision) && body.revision>=1 && body.revision<state.history.length,'Invalid revision.')
        const previous=state.history[body.revision].previous
        // Restoring preferences never swaps the verified project or restores an old key.
        return {...previous,url:state.config.url,key:state.config.key}
      }
      if(route==='invite') {
        check(env.PORTAL_INVITES==='enabled' && env.PORTAL_SERVICE_KEY,'Email invitations are not configured.',409)
        check(typeof body.email==='string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email),'Invalid email.')
        const admin=client({...state.config,key:env.PORTAL_SERVICE_KEY})
        const {data,error}=await admin.auth.admin.inviteUserByEmail(body.email,{redirectTo:origin.origin+'/?recover=1'})
        check(!error && data.user,'Invitation failed. Check Auth settings.',422)
        return {id:data.user.id}
      }
    }
    if(route==='domain') return services.dnsCheck(body.host,state.proof,env)
    const config=settings(body.config,route==='finish'||route==='update',env)
    if(route==='test'){await services.probe(config);return {ok:true}}
    if(route==='draft') {
      check(Number.isInteger(body.step)&&body.step>=1&&body.step<=7,'Invalid step.')
      state.config=config;state.step=body.step;save();return view()
    }
    check(route===(state.done?'update':'finish'),'Unknown operation.',404)
    if(state.done) check(body.revision===state.history.length,'Reload settings before saving changes.',409)
    await services.probe(config)
    const user=await services.owner(config,token,env,true)
    state.history.push({at:new Date().toISOString(),actor:user.id,fields:Object.keys(config).filter(k=>JSON.stringify(state.config?.[k])!==JSON.stringify(config[k])),previous:state.config})
    state.config=config;state.done=true;delete state.session;delete state.expiry
    save()
    return {ok:true}
  }
  const server=createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Content-Security-Policy', "default-src 'self'; connect-src 'self' https://*.supabase.co; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
    try {
      const path=req.url.split('?')[0]
      if(path.startsWith('/api/')){
        res.setHeader('Content-Type','application/json')
        check(req.method==='POST' && req.headers.origin===origin.origin && req.headers['content-type']==='application/json','Request rejected.',403)
        let raw=''
        req.setEncoding('utf8')
        for await(const part of req){raw+=part;check(raw.length<16384,'Body too large.',413)}
        let body
        try { body=JSON.parse(raw) } catch { throw new Failure('Invalid JSON.') }
        check(body && typeof body==='object' && !Array.isArray(body),'Invalid request.')
        const result=await api(path.slice(5),body,req,res)
        res.end(JSON.stringify(result))
      }else{
        const asset=/^\/assets\/[\w.-]+\.(js|css|woff2)$/.exec(path)
        check(req.method==='GET' && (asset||path==='/'),'Not found.',404)
        res.setHeader('Content-Type',asset?{js:'text/javascript',css:'text/css',woff2:'font/woff2'}[asset[1]]:'text/html; charset=utf-8')
        res.end(readFileSync(join(dist,asset?path:'index.html')))
      }
    }catch(error){
      res.statusCode=error.status||500
      res.end(JSON.stringify({error:error instanceof Failure?error.message:'Portal service unavailable.'}))
    }
  })
  server.once('close',()=>db.close())
  return server
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  process.umask(0o077)
  if(process.env.PORTAL_STATE) mkdirSync(resolve(process.env.PORTAL_STATE,'..'),{recursive:true,mode:0o700})
  portalServer(process.env).listen(Number(process.env.PORT||4180),'127.0.0.1')
}
