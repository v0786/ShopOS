import { supabase } from '../../lib/supabase'


export async function request<T>(name:string, args:Record<string,unknown>={}) {
  const {data,error}=await supabase.rpc(name,args)
  if(error) {
    if(error.code==='40001') throw new Error('Another person updated this item. Close it and refresh before editing.')
    if(error.code==='P0001') throw new Error('Check for a recent duplicate or retry later.')
    if(error.code==='42501') throw new Error('Access denied. Check your role or sign in again.')
    throw new Error('Request failed. Check the information and try again.')
  }
  return data as T
}
export const options=(values:string[])=>values.map(value=>({value,label:value}))
