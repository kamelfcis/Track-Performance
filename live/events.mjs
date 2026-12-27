import {Server} from 'socket.io'
import push from 'web-push'
import {AsyncLocalStorage} from 'node:async_hooks'
import {all,one,run} from '../database.mjs'
import {rights} from '../rights.mjs'
const scope=new AsyncLocalStorage()
let io,keys
const days=90*86400000
const types=['assignment','removed','permissions','player','test','result','injury','nutrition','inbody','goal','session','photo']
function kindOf(e){
 if(e.startsWith('assignment ')||e==='specialist assigned')return 'assignment'
 if(['specialist removed','unassigned'].includes(e))return 'removed'
 if(e==='permissions'||e.startsWith('can_')||['disable','enable','delete','edit','permission','editPermission','injuryPermission'].includes(e))return 'permissions'
 if(e.startsWith('created athlete')||e.startsWith('athlete '))return 'player'
 if(e==='create test')return 'test'
 const k=e.split(' ')[0]
 return types.includes(k)?k:null
}
export function signal(actor,event,target,changed,focus,seq){
 const kind=kindOf(event)
 if(kind)scope.getStore()?.push({actor,kind,event,target,changed,focus,seq})
}
function allowed(u,a,k){
 if(u.admin)return true
 if(!a||a.archived||a.coach!==u.id&&!a.overrides)return false
 const p=rights(u,a.coach===u.id?a:{},a.overrides||{})
 return k==='injury'?p.medical||p.injuries:['nutrition','inbody'].includes(k)?p.nutrition:k==='goal'?p.goals:k==='session'?p.weekly:k==='result'?p.results||p.group:true
}
async function deliver(uid,actor,kind,athlete,count=1,focus=null,seq=null){
 const row=await one('INSERT INTO alerts(recipient,actor,kind,athlete,stamp,amount,focus,audit_seq) SELECT id,?,?,?,?,?,?,? FROM users WHERE id=? AND enabled=1 AND NOT (muted @> ?::jsonb) RETURNING id',actor,kind,athlete,Date.now(),count,focus,seq,uid,JSON.stringify([kind]))
 io?.to(uid).emit('refresh')
 if(!row)return
 io?.to(uid).emit('bell')
 for(const d of await all('SELECT subscription FROM devices WHERE uid=?',uid)){
 push.sendNotification(d.subscription,JSON.stringify({id:row.id}),{TTL:300,timeout:7000}).catch(async e=>{
 if([404,410].includes(e.statusCode))await run('DELETE FROM devices WHERE endpoint=?',d.subscription.endpoint)
 }).catch(()=>{})
 }
}
async function publish(list){
 if(!list.length)return
 const actor=list[0].actor
 const admins=await all('SELECT id FROM users WHERE admin=1 AND enabled=1')
 const targets=new Map()
 const add=(id,k,a=null,focus=null,seq=null)=>{
 if(!id||id===actor)return
 const key=id+':'+k
 const x=targets.get(key)
 if(x){x.amount++;x.seq=null;if(x.focus!==focus)x.focus=null;if(x.a!==a)x.a=null}
 else targets.set(key,{id,k,a,focus,amount:1,seq})
 }
 for(const {kind:k,event,target,changed,focus,seq} of list){
 if(k==='permissions'){add(target,k);io?.to(target).emit('refresh');continue}
 if(k==='removed'){add(changed,k);continue}
 if(k==='test'){
 for(const u of await all('SELECT id,rights,role FROM users WHERE enabled=1 AND admin=0'))if(rights(u).performance)add(u.id,k,null,target,seq)
 continue
 }
 const id=event==='result'?(await one('SELECT athlete FROM results WHERE id=?',target))?.athlete:target
 if(!id)continue
 for(const u of admins)add(u.id,k,id,focus,seq)
 const rows=await all('SELECT u.id,u.rights,u.can_injuries,a.coach,a.medical,a.archived,s.overrides FROM athletes a JOIN users u ON u.enabled=1 AND u.admin=0 LEFT JOIN specialists s ON s.athlete=a.id AND s.uid=u.id WHERE a.id=? AND (u.id=a.coach OR s.uid IS NOT NULL)',id)
 for(const u of rows){
 if(u.archived){add(u.id,'removed');continue}
 if(!allowed(u,u,k))continue
 if(k==='player'&&event==='athlete edit'&&!changed?.includes('active'))io?.to(u.id).emit('refresh')
 else add(u.id,k,id,focus,seq)
 }
 }
 io?.to(actor).emit('refresh')
 for(const {id,k,a,amount,focus,seq} of targets.values())await deliver(id,actor,k,a,amount,focus,seq)
}
export function track(req,res,next){
 if(req.method!=='POST')return next()
 const list=[]
 res.once('finish',()=>{
 if(res.statusCode<300&&list.length)publish(list).catch(e=>console.error('alert',e.code||e.name))
 })
 scope.run(list,next)
}
export async function start(server,origin,sid){
 keys=(await one('SELECT keys FROM push_keys WHERE id=1'))?.keys
 if(!keys){
 await run('INSERT INTO push_keys VALUES(1,?) ON CONFLICT DO NOTHING',JSON.stringify(push.generateVAPIDKeys()))
 keys=(await one('SELECT keys FROM push_keys WHERE id=1')).keys
 }
 push.setVapidDetails(origin.startsWith('https:')?origin:'mailto:admin@example.org',keys.publicKey,keys.privateKey)
 io=new Server(server,{serveClient:false,transports:['websocket'],maxHttpBufferSize:4096,allowRequest:(req,cb)=>cb(null,req.headers.origin===origin)})
 io.use(async(socket,next)=>{
 try{
 const key=sid(socket.request),now=Date.now()
 const row=await one('SELECT uid,expires FROM sessions JOIN users ON uid=users.id WHERE sid=? AND enabled=1 AND expires>? AND (persistent OR seen>?)',key,now,now-1800000)
 if(!row)return next(Error('expired'))
 socket.data.uid=row.uid
 // A 30-day session exceeds Node's single timeout limit.
 let timer
 function scheduleExpiry(){
 const remaining=row.expires-Date.now()
 if(remaining<=0){socket.disconnect(true);return}
 timer=setTimeout(scheduleExpiry,Math.min(remaining,2147483647))
 }
 scheduleExpiry()
 socket.once('disconnect',()=>clearTimeout(timer))
 next()
 }catch{next(Error('unavailable'))}
 })
 io.on('connection',socket=>socket.join(socket.data.uid))
 const purge=()=>run('DELETE FROM alerts WHERE stamp<?',Date.now()-days).catch(()=>{})
 purge()
 const timer=setInterval(purge,3600000);timer.unref()
 server.once('close',()=>clearInterval(timer))
}
export function inbox(api,check){
 api.get('/alerts',async({user:u,query},res)=>{
 const id=query.id??null
 if(id!==null)check(typeof id==='string'&&/^[1-9][0-9]{0,17}$/.test(id))
 const rows=await all('SELECT n.id,n.focus,n.audit_seq,n.actor,n.kind,n.athlete,n.stamp,n.seen,n.amount,u.name AS author,a.name AS player,a.coach,a.medical,a.archived,s.overrides FROM alerts n LEFT JOIN users u ON u.id=n.actor LEFT JOIN athletes a ON a.id=n.athlete LEFT JOIN specialists s ON s.uid=n.recipient AND s.athlete=a.id WHERE recipient=? AND stamp>? AND (?::bigint IS NULL OR n.id=?) ORDER BY n.id DESC LIMIT 300',u.id,Date.now()-days,id,id)
 const visible=rows.filter(x=>!x.athlete||((!id||!x.archived)&&allowed(u,x,x.kind))).map(({coach,medical,overrides,archived,...row})=>({...row,stamp:Number(row.stamp)}))
 if(id&&visible[0]?.audit_seq){
 const item=visible[0]
 const detail=await one('SELECT event,target,subject,changed,changes FROM audit WHERE seq=? AND actor=?',item.audit_seq,item.actor)
 if(detail){
 if(item.kind==='inbody')item.focus=detail.changes?.[0]?.field||'weight'
 if(item.kind==='result'&&detail.event==='result')item.resultId=detail.target
 if(['result','test'].includes(item.kind))item.description=detail.subject
 if(item.kind==='player'&&detail.changed?.split(',').includes('active'))item.focus='active'
 }
 }
 for(const item of visible)delete item.audit_seq
 res.json({items:visible,publicKey:keys.publicKey,muted:(await one('SELECT muted FROM users WHERE id=?',u.id)).muted})
 })
 api.post('/alerts',async({user:u,body:b},res)=>{
 if(b.action==='clear'){
 check(/^[1-9][0-9]{0,17}$/.test(String(b.id)))
 await run('DELETE FROM alerts WHERE recipient=? AND id<=?',u.id,b.id)
 io?.to(u.id).emit('refresh')
 }else if(b.action==='read')await run('UPDATE alerts SET seen=true WHERE recipient=? AND id<=? AND (? OR id=?)',u.id,b.id,!!b.all,b.id)
 else if(b.action==='mute'){
 check(Array.isArray(b.muted)&&b.muted.length<=types.length&&b.muted.every(k=>types.includes(k)))
 await run('UPDATE users SET muted=? WHERE id=?',JSON.stringify(b.muted),u.id)
 }else if(b.action==='unsubscribe'){
 await run('DELETE FROM devices WHERE uid=? AND endpoint=?',u.id,b.endpoint)
 }else{
 const sub=b.subscription
 check(b.action==='subscribe'&&typeof sub?.endpoint==='string'&&sub.endpoint.length<2048&&typeof sub.keys?.auth==='string'&&typeof sub.keys?.p256dh==='string')
 const url=new URL(sub.endpoint)
 check(url.protocol==='https:'&&!url.port&&!url.username&&!url.password&&/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/.test(url.hostname))
 await run('INSERT INTO devices VALUES(?,?,?) ON CONFLICT(endpoint) DO UPDATE SET uid=excluded.uid,subscription=excluded.subscription',sub.endpoint,u.id,JSON.stringify(sub))
 }
 res.json({ok:true})
 })
}
