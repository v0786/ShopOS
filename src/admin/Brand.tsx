import { Layers } from 'lucide-react'
export function Brand({name,logo}:{name:string;logo:string}){
  return <div className="brand">{logo?<img alt="" width={36} src={logo}/>:<Layers size={27}/>}<div>{name}<small>UDBHAV.AI / ADMIN</small></div></div>
}
