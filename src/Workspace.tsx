import {Place,type Catalog} from './Place'
import {useQuery} from '@tanstack/react-query'
import {useState} from 'react'
import {api,type User} from './api'
export default function Workspace({me}:{me:User}){const {data}=useQuery({queryKey:['catalog'],queryFn:()=>api<Catalog>('catalog')})
const [active,show]=useState(false)
return <main className="gate"><section><h1>{me.name}</h1><button onClick={()=>show(true)}>New order</button>{active&&data&&<Place catalog={data} close={()=>show(false)}/>}</section></main>}
