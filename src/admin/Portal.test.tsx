// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Portal } from './Portal'
import { Setup } from './Setup'
import { Shell } from './Shell'
import { initial } from './api'

const rpc=vi.hoisted(()=>vi.fn())
const auth=vi.hoisted(()=>({
  onAuthStateChange:()=>({data:{subscription:{unsubscribe:vi.fn()}}}),
  getSession:vi.fn(),getUser:vi.fn(),signInWithPassword:vi.fn(),signOut:vi.fn(),
  mfa:{enroll:vi.fn(),listFactors:vi.fn(),challengeAndVerify:vi.fn()}
}))
vi.mock('../lib/supabase',()=>({supabase:{auth,rpc},initializePortal:vi.fn()}))
const fetchMock=vi.fn()
const status={installed:true,brand:'ShopOS',language:'en',logo:'',url:'https://example.supabase.co',key:'sb_publishable_example'}
const draft={step:1,history:[],proof:'shopos=test',available:[]}
const response=(value:unknown)=>({ok:true,json:async()=>value})
beforeEach(()=>{
  vi.stubGlobal('fetch',fetchMock)
  auth.getSession.mockResolvedValue({data:{session:null}})
  rpc.mockResolvedValue({data:null,error:null})
})
afterEach(()=>{
  cleanup();sessionStorage.clear();vi.unstubAllGlobals();vi.resetAllMocks();history.replaceState(null,'','/')
})
it('requires the one-time credential and resumes at the database after a reload',async()=>{
  fetchMock.mockResolvedValueOnce(response({installed:false,ready:true})).mockResolvedValueOnce(response(draft))
  const {unmount}=render(<Portal/>)
  fireEvent.change(await screen.findByLabelText(/Single-use/),{target:{value:'synthetic'}})
  fireEvent.click(screen.getByText('Start setup'))
  expect(await screen.findByText('Connect ShopOS')).toBeInTheDocument()
  expect(screen.queryByText('Start setup')).toBeNull()
  unmount()
  render(<Setup status={{installed:false,ready:false,draft}}/>)
  expect(screen.getByText('Test connection')).toBeInTheDocument()
})
it('rejects a merchant password session before showing internal content or enrolling MFA',async()=>{
  fetchMock.mockResolvedValueOnce(response(status))
  auth.getUser.mockResolvedValue({data:{user:{email_confirmed_at:'2026-01-01'}}})
  auth.signInWithPassword.mockResolvedValue({error:null})
  rpc.mockResolvedValue({data:false,error:null})
  history.replaceState(null,'','/#/Employees')
  render(<Portal/>)
  fireEvent.change(await screen.findByLabelText(/Work email/),{target:{value:'merchant@example.org'}})
  fireEvent.change(screen.getByLabelText(/Password/),{target:{value:'local-test-password'}})
  fireEvent.click(screen.getByRole('button',{name:'Sign in'}))
  expect(await screen.findByText('Access denied')).toBeInTheDocument()
  expect(auth.signOut).toHaveBeenCalled()
  expect(auth.mfa.enroll).not.toHaveBeenCalled()
  expect(screen.queryByText('Employees')).toBeNull()
})
it('denies direct finance navigation to a sales executive and hides protected menu entries',()=>{
  history.replaceState(null,'','/#/Payments')
  render(<Shell role="sales" brand="ShopOS" logo="" language="en" close={()=>{}}/>)
  expect(screen.getByRole('alert')).toHaveTextContent('Access denied')
  expect(screen.queryByRole('link',{name:'Payments'})).toBeNull()
  expect(screen.getByRole('link',{name:'Leads'})).toBeInTheDocument()
  expect(rpc).not.toHaveBeenCalled()
})
it('renders the editable owner settings and requires a fresh authenticator code',async()=>{
  const config={...initial,url:status.url,key:status.key}
  render(<Setup settings={{...draft,step:7,config}}/>)
  expect(screen.queryByText(status.key)).toBeNull()
  expect(screen.getByLabelText(/fresh authenticator/)).toBeRequired()
  fireEvent.click(screen.getByText('Back'))
  expect(screen.getByText('SMTP')).toBeInTheDocument()
})

it('discards a role lookup that finishes after sign-out',async()=>{
  fetchMock.mockResolvedValueOnce(response(status))
  sessionStorage.setItem('shopos-portal-last-active',String(Date.now()))
  const session={user:{id:'first',email_confirmed_at:'2026-01-01'}}
  auth.getSession.mockResolvedValue({data:{session}})
  let signOut:()=>void=()=>{}
  const subscription=vi.spyOn(auth,'onAuthStateChange').mockImplementation((...args:unknown[])=>{
    const callback=args[0] as (event:string)=>void
    signOut=()=>callback('SIGNED_OUT')
    return {data:{subscription:{unsubscribe:vi.fn()}}}
  })
  let complete:(result:unknown)=>void=()=>{}
  rpc.mockReturnValueOnce(new Promise(resolve=>{complete=resolve}))
  render(<Portal/>)
  await waitFor(()=>expect(rpc).toHaveBeenCalledWith('portal_role',undefined))
  await act(async()=>{signOut();complete({data:'founder',error:null})})
  expect(screen.getByText('Welcome back')).toBeVisible()
  expect(rpc).toHaveBeenCalledTimes(1)
  subscription.mockRestore()
})
it('locks an idle session before fetching private records',async()=>{
  fetchMock.mockResolvedValueOnce(response(status))
  sessionStorage.setItem('shopos-portal-last-active',String(Date.now()-16*60000))
  sessionStorage.setItem('shopos-portal-auth','expired')
  auth.getSession.mockResolvedValue({data:{session:{user:{id:'first',email_confirmed_at:'2026-01-01'}}}})
  render(<Portal/>)
  expect(await screen.findByText(/Session locked/)).toBeVisible()
  expect(sessionStorage.getItem('shopos-portal-auth')).toBeNull()
  expect(rpc).not.toHaveBeenCalled()
})
