import { SelectField } from '../../shared/ui'
import { options } from './request'

export function Rating() {
  return <SelectField label="Rating" name="rating" options={[
    {value:'',label:'No rating'},...options(['5','4','3','2','1'])
  ]}/>
}
export type Message={event:string,body:string,occurred_at:string}
export function Thread({events}:{events:Message[]}) {
  return <ol className="grid gap-2 text-sm">
    {events.map((e,i)=><li key={i} className="border-l-2 pl-3 wrap-anywhere">
      <p className="text-xs font-semibold">{e.event} · {new Date(e.occurred_at).toLocaleString('en-IN')}</p>
      <p className="whitespace-pre-wrap">{e.event==='Update'?summarize(e.body):e.body}</p>
    </li>)}
  </ol>
}
function summarize(body:string) {
  const update=JSON.parse(body)
  return [update.stage,update.priority,update.assignee && 'Assigned to '+update.assignee,
    update.follow_up && 'Follow up '+new Date(update.follow_up).toLocaleString('en-IN'),
    update.meeting && 'Meeting '+new Date(update.meeting).toLocaleString('en-IN')].filter(Boolean).join(' · ')
}
export function Description({label='Description'}:{label?:string}) {
  return <label className="grid gap-1 text-sm font-medium">{label}
    <textarea name="description" className="w-full rounded-md border p-3" required minLength={3} maxLength={2000} rows={4}/>
  </label>
}
