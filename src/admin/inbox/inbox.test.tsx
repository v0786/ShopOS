// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, fireEvent, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest'
import { createTestDb, queryAsUser } from '../../data/testDb'
import { Inbox, PublicEnquiry } from './index'
import { MerchantFeedback } from './MerchantFeedback'

const rpc=vi.hoisted(()=>vi.fn())
vi.mock('../../lib/supabase',()=>({supabase:{rpc}}))
const owner='00000000-0000-0000-0000-000000000001'
const founder='00000000-0000-0000-0000-000000000009'
const org='10000000-0000-0000-0000-000000000001'
const wait={timeout:15000}
let db:Awaited<ReturnType<typeof createTestDb>>
let actor:string|null

// Only replace network transport. All RPCs run on the migrated DB.
beforeAll(async()=>{
  db=await createTestDb()
  rpc.mockImplementation(async(name:string,args:Record<string,unknown>={})=>{
    const keys=Object.keys(args)
    if(!/^portal_[a-z_]+$/.test(name)||keys.some(k=>!/^p_[a-z_]+$/.test(k)))throw new Error('Unexpected RPC')
    const params=keys.map((k,i)=>k+' => $'+(i+1)).join(',')
    const [result]=await queryAsUser(db,actor,'select public.'+name+'('+params+') as data',Object.values(args),'aal2')
    return result
  })
})
afterEach(()=>{cleanup();rpc.mockClear()})
afterAll(async()=>{await db?.close()})

it('shows a submitted business enquiry in both CRM views',async()=>{
  actor=null
  render(<PublicEnquiry/>)
  const change=(label:RegExp,value:string)=>fireEvent.change(screen.getByLabelText(label),{target:{value}})
  change(/Business name/,'Sample Retail')
  change(/Contact person/,'Taylor')
  change(/Phone/,'9876543210')
  change(/Email/,'test@example.test')
  change(/Business requirements/,'Request demo')
  fireEvent.click(screen.getByRole('button',{name:'Send request'}))
  expect(await screen.findByText('Request received',{},wait)).toBeVisible()
  cleanup()
  actor=founder
  const view=render(<Inbox page="Connection Requests" role="founder" search=""/>)
  expect(await screen.findByText(/Sample Retail/,{},wait)).toBeVisible()
  view.rerender(<Inbox page="Sales Pipeline" role="founder" search="Sample"/>)
  expect(await screen.findByText(/Sample Retail/,{},wait)).toBeVisible()
},45000)

it('receives merchant feedback, displays aggregates and sends a visible reply',async()=>{
  actor=owner
  render(<MerchantFeedback org={org} locale="en"/>)
  fireEvent.click(screen.getByText('Help & feedback'))
  fireEvent.change(screen.getByLabelText(/What can we help/),{target:{value:'Feature request'}})
  fireEvent.change(screen.getByLabelText('Affected module'),{target:{value:'Checkout'}})
  fireEvent.change(screen.getByLabelText('Description'),{target:{value:'Faster search'}})
  fireEvent.click(screen.getByText('Send to ShopOS'))
  expect(await screen.findByText(/^Sent ·/,{},wait)).toBeVisible()
  cleanup()
  actor=founder
  render(<Inbox page="Feedback" search="" role="founder"/>)
  fireEvent.click(await screen.findByText('Satisfaction trends and top modules',{},wait))
  expect(await screen.findByText('Feature request · checkout · 1',{},wait)).toBeVisible()
  fireEvent.click(await screen.findByText(/Apex Mobiles/,{},wait))
  const detail=within(screen.getByRole('dialog'))
  expect(detail.getByText('Faster search')).toBeVisible()
  fireEvent.change(await detail.findByLabelText('Activity',{},wait),{target:{value:'Reply'}})
  fireEvent.change(detail.getByLabelText('Reply visible to merchant'),{target:{value:'Thanks for the suggestion'}})
  fireEvent.click(detail.getByText('Save and send reply'))
  expect(await screen.findByText('Saved',{},wait)).toBeVisible()
  cleanup()
  actor=owner
  render(<MerchantFeedback org={org} locale="en"/>)
  fireEvent.click(screen.getByText('Help & feedback'))
  fireEvent.click(await screen.findByText(/Feature request · New/,{},wait))
  expect(await screen.findByText('Thanks for the suggestion',{},wait)).toBeVisible()
},45000)
