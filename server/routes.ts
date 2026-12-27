import {db,api,fail,id} from './core.ts'
import {order,createOrder,changeStatus} from './orders.ts'
import {z} from 'zod'
api.get('/catalog',async(_,s)=>{
const [products,customers,categories,discounts,store]=await Promise.all([db.product.findMany({orderBy:{id:'desc'}}),db.customer.findMany({orderBy:{name:'asc'}}),db.category.findMany(),db.discount.findMany(),db.store.findFirst()])
s.json({products,customers,categories,discounts,store})})
api.get('/sales',async(_,s)=>s.json(await db.sale.findMany({orderBy:{id:'desc'},include:{lines:true,changes:{orderBy:{id:'desc'}}}})))
api.use((r,s,next)=>{if(r.method!=='GET'&&s.locals.user.role==='Viewer')fail();next()})
api.post('/sales',async(r,s)=>s.json(await createOrder(order.parse(r.body),s.locals.user.name)))
api.patch('/sales/:id',async(r,s)=>{await changeStatus(id.parse(r.params.id),z.enum(['Shipped','Completed','Cancelled']).parse(r.body.status),s.locals.user.name);s.json({ok:true})})
