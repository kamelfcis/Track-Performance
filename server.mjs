import {existsSync} from 'node:fs'
import {diff,playerDiff,permitted} from './changes.mjs'
import {track,signal,start,inbox} from './live/events.mjs'
import {rights,roles,permissions} from './rights.mjs'
import {nutritionService} from './nutrition-service.mjs'
import {sections,profileBlocks,defaults} from './visibility.mjs'
import {normalizePhone,nations} from './player-data.mjs'
import express from 'express'
import helmet from 'helmet'
import {rateLimit} from 'express-rate-limit'
import {one,all,run,transaction} from './database.mjs'
import {randomBytes,randomUUID,createHash,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {S3Client,PutObjectCommand,GetObjectCommand,DeleteObjectCommand} from '@aws-sdk/client-s3'
import {dayOf,groupResults,validRange} from './report-template.mjs'
import {pdfReport} from './report-pdf.mjs'

const env=process.env,port=Number(env.PORT||58322),origin=env.APP_ORIGIN||'http://127.0.0.1:'+port
const secure=origin.startsWith('https://')
const viewOrigin=origin==='https://trackplayer.abdelrhmanabdelkhalek.com'?'https://view.trackplayer.abdelrhmanabdelkhalek.com':origin
if(!secure&&(origin!=='http://127.0.0.1:'+port||env.NODE_ENV==='production'))throw Error('HTTPS origin required')
const token=()=>randomBytes(32).toString('hex'),hash=x=>createHash('sha256').update(x).digest('hex')
const audit=async(actor,event,target='',subject=null,changed=null,focus=null,changes=null)=>{const row=await one(
 'INSERT INTO audit(time,actor,event,target,who,subject,changed,changes) VALUES(?,?,?,?,(SELECT name FROM users WHERE id=?),?,?,?) RETURNING seq',
 Date.now(),actor,event,target,actor,subject,changed,changes?.length?JSON.stringify(changes):null);signal(actor,event,target,changed,focus,row.seq)}
function check(ok,status=400){if(!ok)throw Object.assign(Error(),{status})}
const playerCode=a=>'TP-'+String(a.rowid).padStart(5,'0')
function str(x,max=100,min=1){check(typeof x==='string'&&x.trim().length>=min&&x.trim().length<=max);return x.trim()}
function email(x){const v=str(x,254).toLowerCase();check(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v));return v}
const invite=()=>{const raw=token();return {link:origin+'/#invite='+raw,args:[hash(raw),Date.now()+86400000]}}
let busy=0
const waiting=[]
if(!await one("SELECT id FROM users WHERE id='admin'")){
 if(!env.ADMIN_EMAIL||!env.ADMIN_PASSWORD||!env.ADMIN_PASSWORD.length)throw Error('Set ADMIN_EMAIL and ADMIN_PASSWORD')
 const addr=email(env.ADMIN_EMAIL)
 const salt=token(),pw=await derive(env.ADMIN_PASSWORD,salt)
 await run("INSERT INTO users(id,name,admin,email,salt,pw) VALUES('admin','Abdelrhman',1,?,?,?) ON CONFLICT(id) DO NOTHING",addr,salt,pw)
}
if(!await one('SELECT id FROM tests')){
 const seed=JSON.parse((await import('node:fs')).readFileSync('tests.json','utf8'))
 await transaction(async()=>{
 for(const t of seed)await run('INSERT INTO tests(id,name,unit,up,updated) VALUES(?,?,?,?,?)',t.id,t.name,t.unit,t.up,Date.now())
 })
}
const bucket=env.R2_BUCKET
const r2=bucket&&env.R2_ACCOUNT_ID&&env.R2_ACCESS_KEY_ID&&env.R2_SECRET_ACCESS_KEY?new S3Client({region:'auto',endpoint:'https://'+env.R2_ACCOUNT_ID+'.r2.cloudflarestorage.com',credentials:{accessKeyId:env.R2_ACCESS_KEY_ID,secretAccessKey:env.R2_SECRET_ACCESS_KEY},requestChecksumCalculation:'WHEN_REQUIRED'}):null
const app=express(),api=express.Router()
app.disable('x-powered-by')
app.use(helmet({strictTransportSecurity:secure?undefined:false,contentSecurityPolicy:{directives:{'img-src':["'self'",'data:','blob:'],'upgrade-insecure-requests':secure?[]:null,'frame-ancestors':["'none'"]}}}))
app.use('/api',api)
api.get('/health',async(req,res)=>{
 res.set('Cache-Control','no-store')
 await one('SELECT 1 FROM users LIMIT 1')
 res.json({ok:true,version:process.env.TRACKPLAYER_RELEASE||'local',run:process.env.TP_RUN,asset:process.env.TP_ASSET,confirmed:existsSync('.confirmed')})
})
api.use(track)
api.use(async(req,res,next)=>{
 res.set('Cache-Control','no-store')
 const guestRoute=viewOrigin!==origin&&req.method==='POST'&&/^\/viewer\/(open|read|close)$/.test(req.path)&&req.headers.origin===viewOrigin
 if(guestRoute){
  check(['127.0.0.1:'+port,new URL(viewOrigin).host].includes(req.headers.host)&&req.headers['x-aa']==='1',403)
 }else{
  check(req.headers.host===new URL(origin).host,403)
  if(req.method!=='GET')check(req.headers.origin===origin&&req.headers['x-aa']==='1',403)
 }
 next()
})
const json=express.json({limit:'16kb'}),profileJSON=express.json({limit:'2mb'})
api.use((req,res,next)=>req.method==='POST'&&req.path==='/athletes'?next():req.method==='POST'&&/^\/athletes\/[^/]+(?:\/nutrition)?$/.test(req.path)?profileJSON(req,res,next):json(req,res,next))
const limit=rateLimit({windowMs:600000,limit:30,skipSuccessfulRequests:true,legacyHeaders:false})
const sessionLifetime=30*24*60*60*1000
const cookie=secure?'__Host-aa':'aa_session',opts={secure,httpOnly:true,sameSite:'strict',path:'/'}
const sid=req=>hash((req.headers.cookie||'').split('; ').find(s=>s.startsWith(cookie+'='))?.slice(cookie.length+1)||'')
async function session(req,res,id,salt){
 const raw=token(),now=Date.now()
 await run('DELETE FROM sessions WHERE expires<=? OR sid=? OR (NOT persistent AND seen<?)',now,sid(req),now-1800000)
 check(await run('INSERT INTO sessions(sid,uid,expires,seen,persistent) SELECT ?,id,?::bigint,?::bigint,TRUE FROM users WHERE id=? AND enabled=1 AND salt=? AND pw IS NOT NULL',hash(raw),now+sessionLifetime,now,id,salt),401)
 res.cookie(cookie,raw,{...opts,maxAge:sessionLifetime})
 await audit(id,'login')
 const user=await one('SELECT id,name,email,phone,admin,can_add,can_edit,can_injuries,role,rights,avatar FROM users WHERE id=? AND enabled=1',id)
 check(user,401)
 res.json({ok:true,state:await dashboard({...user,expires:now+sessionLifetime})})
}
const invited=async b=>await one('SELECT * FROM users WHERE invite=? AND until>? AND enabled=1 AND pw IS NULL',hash(str(b.token)),Date.now())
async function derive(password,salt){
 check(typeof password==='string'&&password.length<=256)
 if(busy<3)busy++
 else {
   check(waiting.length<24,429)
   await new Promise(resolve=>waiting.push(resolve))
 }
 try{return await promisify(scrypt)(password,salt,64,{N:131072,r:8,p:1,maxmem:192*1024*1024})}finally{if(waiting.length)waiting.shift()();else busy--}
}
api.post('/setup',limit,async({body:b},res)=>{
 const u=await invited(b);check(u,401)
 res.json({email:u.email,reset:u.resetting})
})
api.post('/activate',limit,async(req,res)=>{
 const b=req.body,u=await invited(b);check(u,401)
 const salt=token()
 check(typeof b.password==='string'&&b.password.length>0)
 const pw=await derive(b.password,salt)
 await transaction(async()=>{
 check(await run('UPDATE users SET pw=?,salt=?,invite=NULL,until=NULL,resetting=false,fail=0,locked=0 WHERE id=? AND invite=? AND until>? AND enabled=1',pw,salt,u.id,u.invite,Date.now()),401)
 await run('DELETE FROM sessions WHERE uid=?',u.id)
 await audit(u.id,u.resetting?'reset complete':'activated')
 })
 await session(req,res,u.id,salt)
})
api.post('/login',limit,async(req,res)=>{
 const b=req.body,u=await one('SELECT * FROM users WHERE email=? AND enabled=1 AND pw IS NOT NULL',email(b.email))
 const pw=await derive(b.password,u?.salt||'invalid')
 if(!u||!timingSafeEqual(pw,u.pw)||!await run('UPDATE users SET fail=0,locked=0 WHERE id=? AND enabled=1 AND locked<=? AND salt=?',u.id,Date.now(),u.salt)){
 if(u&&u.locked<=Date.now()){await run('UPDATE users SET fail=(fail+1)%6,locked=CASE WHEN fail>=5 THEN ?::bigint ELSE 0 END WHERE id=?',Date.now()+600000,u.id);await audit(u.id,'login failed')}
 return res.status(401).json({error:401,field:!u?"email":u.locked>Date.now()?"locked":"password"})
 }
 await session(req,res,u.id,u.salt)
})
api.post('/logout',async(req,res)=>{
 const s=await one('DELETE FROM sessions WHERE sid=? RETURNING uid',sid(req))
 if(s)await audit(s.uid,'logout')
 res.clearCookie(cookie,opts).json({ok:true})
})
api.post('/touch',async(req,res)=>{
 const now=Date.now()
 check(await run('UPDATE sessions SET seen=? WHERE sid=? AND uid=? AND expires>? AND (persistent OR seen>?)',now,sid(req),req.headers['x-user']||'',now,now-1800000),401)
 res.json({ok:true})
})
const validView=' FROM profile_links p JOIN athletes a ON a.id=p.athlete JOIN users u ON p.issuer=u.id WHERE NOT a.archived AND a.version=p.version AND a.revision=p.revision AND u.enabled=1 AND (u.admin=1 OR a.coach=u.id OR EXISTS(SELECT 1 FROM specialists sp WHERE sp.uid=u.id AND sp.athlete=a.id)) AND p.expires>?'
const viewKey=value=>{check(typeof value==='string'&&/^[a-f0-9]{64}$/.test(value),410);return hash(value)}
api.post('/viewer/open',rateLimit({windowMs:60000,limit:90,skipSuccessfulRequests:true,legacyHeaders:false}),async({body},res)=>{
 // Bind retries to this browser's random opening attempt, without extending expiry.
 const retry=body.attempt!==undefined
 const viewer=retry?hash('open:'+viewKey(body.key)+':'+viewKey(body.attempt)):token()
 const minutes=await transaction(async()=>{
 const row=await one('SELECT p.athlete,p.minutes,a.name'+validView+' AND p.secret=? FOR UPDATE OF p',Date.now(),viewKey(body.key))
 if(!row&&retry){
 const previous=await one('SELECT p.minutes'+validView+' AND p.viewer=?',Date.now(),hash(viewer))
 check(previous,410)
 return previous.minutes
 }
 check(row,410)
 check(await run('UPDATE profile_links SET secret=NULL,viewer=?,expires=? WHERE athlete=? AND secret=? AND expires>?',hash(viewer),Date.now()+row.minutes*60000,row.athlete,hash(body.key),Date.now()),410)
 await run('INSERT INTO audit(time,actor,event,target,who,subject) VALUES(?,NULL,?,?,?,?)',Date.now(),'share opened',row.athlete,'Guest',row.name)
 return row.minutes
 })
 res.json({viewer,minutes})
})
api.post('/viewer/close',async({body},res)=>{
 await run('DELETE FROM profile_links WHERE viewer=?',viewKey(body.viewer))
 res.json({ok:true})
})
function visibility(value,u,a){
 check(Array.isArray(value)&&value.length>0&&value.length<=Object.keys(sections).length&&value.every(k=>typeof k==='string'&&Object.hasOwn(sections,k)))
 check(!value.includes('notes')||value.includes('weekly'))
 check(!value.includes('injuries')||a.perms.medical,403)
 check(!(value.includes('inbody')||value.includes('plan'))||a.perms.nutrition,403)
 check(u.admin||a.perms.performance||!value.some(k=>['results','weekly','notes','goals'].includes(k)),403)
 return [...new Set(value)]
}
function visibleTraining(items,options){
 const list=[]
 for(const r of items){
 if(r.kind==='session'&&options.includes('weekly')){
 list.push(options.includes('notes')?r:{kind:r.kind,day:r.day,end:r.end,completed:r.completed,missed:r.missed})
 }else if(r.kind==='goal'&&options.includes('goals')){
 if(r.target!=null&&!options.includes('results')){
 const {best,done,...target}=r
 list.push(target)
 }else list.push(r)
 }
 }
 return list
}
async function trainingSummary(id,logs,from='1900-01-01',to='2100-01-01'){
 const start=new Date(from)
 start.setUTCDate(start.getUTCDate()-6)
 const rows=await all("SELECT p.kind,p.day,p.payload,t.name,t.up,t.unit FROM player_training p LEFT JOIN tests t ON t.id=(p.payload->>'test') WHERE p.athlete=? AND NOT p.removed AND p.day<=? AND ((p.kind='session' AND p.day>=?) OR (p.kind='goal' AND p.day>=?)) ORDER BY p.day DESC,p.updated DESC",id,to,start.toISOString().slice(0,10),from.slice(0,7)+'-01')
 const best=new Map()
 for(const l of logs){
 const d=dayOf(l.time)
 if(d<from||d>to)continue
 const k=d.slice(0,7)+l.test
 if(!best.has(k)||(l.up?l.v>best.get(k):l.v<best.get(k)))best.set(k,l.v)
 }
 return rows.map(({kind,day,payload:p,name,up,unit})=>{
 if(kind==='session'){
 const end=new Date(Date.parse(day)+6*86400000).toISOString().slice(0,10)
 return {kind,day,end,completed:p.completed,missed:p.missed,reason:p.reason,notes:p.notes}
 }
 if(!p.test)return {kind,day,text:p.text,done:p.done}
 const v=best.get(day.slice(0,7)+p.test)
 return {kind,day,name,unit,up,target:p.target,best:v??null,done:v!=null&&(up?v>=p.target:v<=p.target)}
 })
}
api.post('/viewer/read',async({body},res)=>{
 const validate=()=>one('SELECT p.athlete,p.expires,p.training,p.visibility,a.health,a.rowid,a.name,a.club,a.bio,a.photo'+validView+' AND p.viewer=?',Date.now(),viewKey(body.viewer))
 const a=await validate()
 check(a,410)
 if(body.check)return res.json({remaining:a.expires-Date.now()})
 if(body.planFile){
 check(a.visibility?.includes('plan'),403)
 const f=await nutrition.file(a.athlete,body.planFile,true)
 check(await validate(),410)
 return nutrition.send(res,f)
 }
 if(body.photo){
 check(a.photo&&r2&&(!a.visibility||a.visibility.includes('photo')),404)
 const file=await r2.send(new GetObjectCommand({Bucket:bucket,Key:a.photo}))
 const bytes=await file.Body.transformToByteArray()
 check((await validate())?.photo===a.photo,410)
 return res.type('jpeg').send(Buffer.from(bytes))
 }
 const logs=await all('SELECT t.id AS test,t.name,t.unit,t.up,r.value AS v,r.time FROM results r JOIN tests t ON r.test=t.id WHERE NOT r.deleted AND r.athlete=? ORDER BY r.time DESC,r.received DESC',a.athlete)
 const inbody=a.visibility?.includes('inbody')?await nutrition.readings(a.athlete):undefined
 const plan=a.visibility?.includes('plan')?await nutrition.plan(a.athlete):undefined
 const training=a.training?await trainingSummary(a.athlete,logs):[]
 check(await validate(),410)
 if(a.visibility){
 const v=a.visibility
 return res.json({inbody,plan,visibility:v,blocks:profileBlocks(a,v),...(v.includes('identity')?{name:a.name,code:playerCode(a)}:{}),photo:v.includes('photo')&&!!a.photo,logs:v.includes('results')?logs:[],training:visibleTraining(training,v),remaining:a.expires-Date.now()})
 }
 res.json({training,code:playerCode(a),name:a.name,club:a.club,position:a.bio.position,number:a.bio.number,photo:!!a.photo,logs,remaining:a.expires-Date.now()})
})
api.use(async(req,res,next)=>{
 const s=sid(req),now=Date.now()
 req.user=await one('SELECT id,name,email,phone,admin,can_add,can_edit,can_injuries,role,rights,avatar,expires FROM sessions JOIN users ON users.id=uid WHERE sid=? AND enabled=1 AND pw IS NOT NULL AND expires>? AND (persistent OR seen>?)',s,now,now-1800000)
 check(req.user,401)
 if(req.method!=='GET'){check(req.headers['x-user']===req.user.id,403);await run('UPDATE sessions SET seen=? WHERE sid=?',now,s)}
 next()
})
inbox(api,check)
async function access(u,id,lock=false){
 const a=await one('SELECT * FROM athletes WHERE id=?'+(lock?' FOR UPDATE':''),id)
 check(a&&!a.archived,403)
 const spec=u.admin?null:await one('SELECT overrides FROM specialists WHERE uid=? AND athlete=?',u.id,id)
 if(!u.admin){
 const current=await one('SELECT rights,can_edit,can_injuries,can_add FROM users WHERE id=? AND enabled=1 AND removed=0',u.id)
 check(current,403)
 u={...u,...current}
 }
 check(u.admin||a.coach===u.id||spec,403)
 a.perms=rights(u,a.coach===u.id?a:{},spec?.overrides)
 return a
}
const nutrition=nutritionService({api,check,access,str,audit,r2,bucket})
api.get('/account/avatar',async({user:u,query},res)=>{
 check(u.admin&&r2&&u.avatar&&query.v===u.avatar.split('/').pop(),404)
 const file=await r2.send(new GetObjectCommand({Bucket:bucket,Key:u.avatar}))
 res.type('jpeg').send(Buffer.from(await file.Body.transformToByteArray()))
})
api.post('/account/avatar',express.raw({type:'image/jpeg',limit:'2mb'}),async({user:u,body},res)=>{
 check(u.admin,403)
 check(r2,503)
 check(Buffer.isBuffer(body)&&body.length>4&&body[0]===255&&body[1]===216&&body[2]===255&&body.at(-2)===255&&body.at(-1)===217)
 const version=randomUUID()+'.jpg',Key='accounts/'+u.id+'/'+version
 await r2.send(new PutObjectCommand({Bucket:bucket,Key,Body:body,ContentType:'image/jpeg'}))
 if(!await run('UPDATE users SET avatar=? WHERE id=? AND enabled=1 AND admin=1 AND avatar IS NOT DISTINCT FROM ?',Key,u.id,u.avatar)){
 await r2.send(new DeleteObjectCommand({Bucket:bucket,Key}))
 check(false,409)
 }
 await audit(u.id,'avatar',u.id,u.name)
 if(u.avatar)await r2.send(new DeleteObjectCommand({Bucket:bucket,Key:u.avatar})).catch(()=>audit(u.id,'cleanup'))
 res.json({avatar:version})
})
api.post('/share/:id',async({params,user,body},res)=>res.json(await transaction(async()=>{
 const a=await access(user,params.id,true)
 check(a.perms.share,403)
 const id=a.id
 if(body.action==='status'){
 const p=await one('SELECT p.expires,p.minutes,p.viewer IS NOT NULL AS opened'+validView+' AND p.athlete=?',Date.now(),id)
 return {active:p||null}
 }
 if(body.action==='revoke'){
 await run('DELETE FROM profile_links WHERE athlete=?',id)
 await audit(user.id,'share revoked',id,a.name)
 return {active:null}
 }
 check(body.action==='issue'&&[5,15,30,60].includes(body.minutes))
 check(a.version===body.version&&a.revision===body.revision,409)
 if(!user.admin&&!a.perms.performance)check(body.visibility,403)
 const view=body.visibility===undefined?null:visibility(body.visibility,user,a)
 const key=token(),expires=Date.now()+86400000
 await run('DELETE FROM profile_links WHERE athlete=?',id)
 await run('INSERT INTO profile_links(athlete,issuer,version,revision,secret,minutes,expires,training,visibility) VALUES(?,?,?,?,?,?,?,TRUE,?)',id,user.id,a.version,a.revision,hash(key),body.minutes,expires,view?JSON.stringify(view):null)
 await audit(user.id,'share issued',id,a.name)
 return {link:viewOrigin+'/#view='+key,active:{expires,minutes:body.minutes,opened:false}}
})))

async function dashboard(u){
 u.avatar=u.avatar?.split('/').pop()||null
 const specs=await all('SELECT * FROM specialists WHERE ?=1 OR uid=?',u.admin,u.id)
 const people=await all('SELECT athletes.*,(SELECT max(seq)::text FROM audit WHERE target=athletes.id) AS stamp FROM athletes WHERE NOT archived AND (?=1 OR coach=? OR id IN (SELECT athlete FROM specialists WHERE uid=?)) ORDER BY rowid DESC',u.admin,u.id,u.id)
 const byId=new Map()
 const revisions=new Map((await all("SELECT athlete,revision FROM nutrition")).map(x=>[x.athlete,x.revision]))
 for(const a of people){
 const links=specs.filter(x=>x.athlete===a.id)
 if(u.admin)a.specialists=links
 a.perms=rights(u,a.coach===u.id?a:{},links[0]?.overrides)
 if(!u.admin){
 a.medical=a.perms.medical
 if(!a.perms.medical){delete a.note;if(a.perms.injuries)a.health={injuries:a.health?.injuries||[]};else delete a.health}
 if(!a.perms.performance&&!a.perms.edit&&!a.perms.share&&!a.perms.pdf)a.bio={dob:a.bio?.dob,gender:a.bio?.gender}
 }
 if(a.perms.nutrition)a.nutRevision=revisions.get(a.id)||0
 a.code=playerCode(a)
 a.portrait=a.photo?.split('/').pop()
 a.photo=!!a.photo
 a.logs=[]
 byId.set(a.id,a)
 }
 const logs=await all('SELECT r.id,r.revision,r.athlete,r.test,r.value AS v,r.time,users.name AS "by" FROM results r JOIN users ON users.id=r.uid JOIN athletes a ON a.id=r.athlete WHERE NOT r.deleted AND NOT a.archived AND (?=1 OR a.coach=? OR a.id IN (SELECT athlete FROM specialists WHERE uid=?)) ORDER BY r.time DESC,r.received DESC',u.admin,u.id,u.id)
 for(const {athlete,...l} of logs)if(u.admin||byId.get(athlete)?.perms.performance)byId.get(athlete)?.logs.push(l)
 return {user:u,people,coaches:await all('SELECT id,name,email,enabled,can_add,can_edit,can_injuries,role,rights,resetting,pw IS NOT NULL AS active,until FROM users WHERE admin=0 AND removed=0 AND (?=1 OR id=?) ORDER BY rowid',u.admin,u.id),tests:await all('SELECT * FROM tests ORDER BY rowid'),storage:!!r2}
}
api.get('/state',async({user:u},res)=>res.json(await dashboard(u)))
const accountLimit=rateLimit({windowMs:600000,limit:8,skipSuccessfulRequests:true,keyGenerator:req=>req.user.id,legacyHeaders:false})
async function confirmPassword(req){
 const u=await one('SELECT id,salt,pw FROM users WHERE id=? AND enabled=1',req.user.id)
 if(!u?.pw||!timingSafeEqual(await derive(req.body.current,u.salt),u.pw)){
 await audit(req.user.id,'verification failed')
 check(false,403)
 }
 return u.salt
}
async function lockAccount(req,salt){
 const u=await one('SELECT u.* FROM users u JOIN sessions s ON s.uid=u.id WHERE u.id=? AND u.salt=? AND u.enabled=1 AND s.sid=? AND s.expires>? FOR UPDATE',req.user.id,salt,sid(req),Date.now())
 check(u,401)
 return u
}
api.post('/account',accountLimit,async(req,res)=>{
 const b=req.body,id=req.user.id
 check(b.id===undefined&&b.admin===undefined&&b.role===undefined)
 const salt=await confirmPassword(req)
 if(b.action==='profile'){
 const name=str(b.name),addr=email(b.email),phone=str(b.phone??'',40,0)
 await transaction(async()=>{
 const old=await lockAccount(req,salt)
 const fields=['name','email','phone'].filter(k=>old[k]!==({name,email:addr,phone})[k])
 if(!fields.length)return
 await audit(id,'profile '+fields.join(','),'',old.name===name?null:old.name+' → '+name)
 await run('UPDATE users SET name=?,email=?,phone=? WHERE id=?',name,addr,phone,id)
 if(old.email!==addr)await run('DELETE FROM sessions WHERE uid=? AND sid<>?',id,sid(req))
 })
 }else{
 check(b.action==='password'&&typeof b.password==='string'&&b.password.length>0&&b.password!==b.current)
 const fresh=token(),pw=await derive(b.password,fresh)
 await transaction(async()=>{
 await lockAccount(req,salt)
 await run('UPDATE users SET pw=?,salt=?,locked=0,fail=0 WHERE id=?',pw,fresh,id)
 await run('DELETE FROM sessions WHERE uid=?',id)
 await audit(id,'password changed')
 })
 res.clearCookie(cookie,opts)
 }
 res.json({ok:true})
})
async function saveResult(u,b,batch=false){
 return transaction(async()=>{
 check(typeof b.id==='string'&&/^[a-f0-9-]{36}$/.test(b.id)&&typeof b.athlete==='string'&&typeof b.test==='string')
 const a=await access(u,b.athlete,true)
 check(batch&&b.group?a.perms.group:a.perms.results,403)
 check(a.version===b.version,409)
 check(Number.isFinite(b.v)&&b.v>0&&b.v<=1e7&&Number.isSafeInteger(b.time)&&b.time>0&&b.time<=Date.now()+300000)
 const test=await one('SELECT name,unit,archived FROM tests WHERE id=? FOR SHARE',b.test)
 check(test)
 const old=await one('SELECT * FROM results WHERE id=?',b.id)
 if(old)check(!old.deleted&&old.uid===u.id&&old.athlete===b.athlete&&old.test===b.test&&old.value===b.v&&old.time===b.time,409)
 else{
 check(a.active&&!test.archived,409)
 await run('INSERT INTO results(id,athlete,test,uid,value,time,version,received) VALUES(?,?,?,?,?,?,?,?)',b.id,b.athlete,b.test,u.id,b.v,b.time,b.version,Date.now())
 await audit(u.id,'result',b.id,a.name+' · '+test.name+' · '+b.v+' '+test.unit,null,b.test)
 }
 return {ok:true}
 })
}
api.post('/results',async({user:u,body:b},res)=>res.json(await saveResult(u,b)))
api.post('/results/batch',async({user,body},res)=>{
 check(Array.isArray(body.items)&&body.items.length>0&&body.items.length<=40)
 const statuses=[]
 for(const item of body.items){
 try{
 check(item&&typeof item==='object')
 await saveResult(user,item,true)
 statuses.push(200)
 }catch(e){
 if(![400,403,409].includes(e.status))throw e
 statuses.push(e.status)
 }
 }
 res.json({statuses})
})
const reportLimit=rateLimit({windowMs:60000,limit:12,keyGenerator:req=>req.user.id,legacyHeaders:false})
// Bound the queue before loading private files or starting Chrome.
let activeReports=0
const reportQueue=[]
async function runReport(req,res){
 if(activeReports>=2){
 check(reportQueue.length<16,429)
 await new Promise((resolve,reject)=>{
 const grant=()=>{clearTimeout(timer);resolve()}
 const timer=setTimeout(()=>{
 reportQueue.splice(reportQueue.indexOf(grant),1)
 reject(Object.assign(Error('Report queue timeout'),{status:429}))
 },30000)
 reportQueue.push(grant)
 })
 }else activeReports++
 try{
 if(!res.destroyed)await generateReport(req,res)
 }finally{
 if(reportQueue.length)reportQueue.shift()()
 else activeReports--
 }
}
api.post('/reports/:id',reportLimit,runReport)
async function generateReport(req,res){
 const {user:u,params:{id},body:{from,to,lang}}=req
 check(validRange(from,to)&&['ar','en'].includes(lang))
 const a=await access(u,id)
 check(a.perms.pdf,403)
 const view=visibility(req.body.visibility??defaults,u,a)
 const coach=await one('SELECT name FROM users WHERE id=?',a.coach)
 const rows=await all('SELECT r.time,r.test,r.value AS v,t.name,t.unit,t.up,t.archived,u.name AS recorder FROM results r JOIN tests t ON r.test=t.id JOIN users u ON r.uid=u.id WHERE NOT r.deleted AND athlete=? AND r.time>=? AND r.time<? ORDER BY r.time,r.received',id,Date.parse(from)-86400000,Date.parse(to)+86400000)
 let photo
 if(view.includes('photo')&&a.photo&&r2){
 const file=await r2.send(new GetObjectCommand({Bucket:bucket,Key:a.photo}))
 photo='data:image/jpeg;base64,'+Buffer.from(await file.Body.transformToByteArray()).toString('base64')
 }
 const training=visibleTraining(await trainingSummary(id,rows,from,to),view)
 const inbody=view.includes('inbody')?await nutrition.readings(id,from,to):undefined
 const plan=view.includes('plan')?await nutrition.plan(id):null
 const attachments=[]
 if(plan)for(const f of plan.files)attachments.push(await nutrition.file(id,f.id,true))
 const pdf=await pdfReport({inbody,plan,attachments,training,blocks:profileBlocks(a,view),visibility:view,athlete:view.includes('identity')?{name:a.name,code:playerCode(a)}:{name:lang==='ar'?'لاعب':'Player'},coach:coach?.name??(lang==='ar'?'بدون مدرب':'Unassigned'),photo,lang,from,to,groups:view.includes('results')?groupResults(rows,from,to):[]})
 const now=Date.now()
 check(await one('SELECT uid FROM sessions JOIN users ON users.id=uid WHERE sid=? AND uid=? AND enabled=1 AND expires>? AND (persistent OR seen>?)',sid(req),u.id,now,now-1800000),401)
 const fresh=await access(u,id)
 check(fresh.perms.pdf,403);visibility(view,u,fresh)
 if(inbody)check((fresh.perms.nutrition)&&JSON.stringify(inbody)===JSON.stringify(await nutrition.readings(id,from,to)),409)
 if(plan)check((fresh.perms.nutrition)&&JSON.stringify(plan)===JSON.stringify(await nutrition.plan(id)),409)
 check(a.version===fresh.version&&a.revision===fresh.revision&&a.photo===fresh.photo,409)
 await audit(u.id,'report '+from+' '+to+' '+lang,id,a.name)
 res.attachment('TrackPlayer-'+from+'-'+to+'.pdf').type('application/pdf').send(pdf)
}
function trainingDay(day){
 check(typeof day==='string'&&/^20\d\d-\d\d-\d\d$/.test(day))
 const d=new Date(day+'T00:00:00Z')
 check(Number.isFinite(+d)&&d.toISOString().slice(0,10)===day)
 return day
}
api.get('/athletes/:id/training',async({user:u,params:{id},query:q},res)=>{
 const a=await access(u,id)
 check(q.kind==='session'?a.perms.weekly:a.perms.goals,403)
 const from=trainingDay(q.from),to=trainingDay(q.to)
 check(['session','goal'].includes(q.kind)&&from<=to&&Date.parse(to)-Date.parse(from)<=31*86400000)
 res.json(await all('SELECT id,day,payload,revision FROM player_training WHERE athlete=? AND kind=? AND NOT removed AND day BETWEEN ? AND ? ORDER BY day DESC,updated DESC',id,q.kind,from,to))
})
api.post('/athletes/:id/training',async({user:u,params:{id},body:b},res)=>res.json(await transaction(async()=>{
 const a=await access(u,id,true)
 check(a.active&&a.version===b.version,409)
 const kind=b.kind
 check(kind==='session'?a.perms.weekly:a.perms.goals,403)
 check(['session','goal'].includes(kind))
 const itemId=b.id?str(b.id):randomUUID()
 const old=b.id?await one('SELECT * FROM player_training WHERE id=? AND athlete=? AND kind=? AND NOT removed FOR UPDATE',itemId,id,kind):null
 if(b.id)check(old&&old.revision===b.revision,409)
 let payload
 if(b.action==='remove'){
 check(old)
 await run('UPDATE player_training SET removed=true,updated=?,actor=?,revision=revision+1 WHERE id=?',Date.now(),u.id,itemId)
 }else{
 check(b.action==='save')
 const day=trainingDay(b.day)
 if(kind==='session'){
 check(new Date(day).getUTCDay()===6)
 check([b.completed,b.missed].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=999))
 payload={completed:b.completed,missed:b.missed,reason:b.missed?str(b.reason,1000):'',notes:str(b.notes??'',1000,0)}
 }else{
 check(day.endsWith('-01'))
 if(b.test){
 const test=await one('SELECT * FROM tests WHERE id=?',str(b.test))
 check(test&&(!test.archived||old?.payload.test===test.id))
 check(Number.isFinite(b.target)&&b.target>0&&b.target<=1e7)
 payload={test:test.id,target:b.target}
 }else{
 check(typeof b.done==='boolean')
 payload={text:str(b.text,300),done:b.done}
 }
 }
 if(old)await run('UPDATE player_training SET payload=?,day=?,actor=?,updated=?,revision=revision+1 WHERE id=?',JSON.stringify(payload),day,u.id,Date.now(),itemId)
 else await run('INSERT INTO player_training(id,athlete,kind,day,payload,updated,actor) VALUES(?,?,?,?,?,?,?)',itemId,id,kind,day,JSON.stringify(payload),Date.now(),u.id)
 }
 const trainingChanges=diff(kind,old?.payload,payload)
 for(const item of trainingChanges)if(item.field==='test'){
 for(const side of ['before','after'])if(item[side])item[side]=(await one('SELECT name FROM tests WHERE id=?',item[side]))?.name||'—'
 }
 await audit(u.id,kind+' '+(b.action==='remove'?'removed':old?'edited':'added'),id,a.name,null,b.action==='remove'?old.day:b.day,trainingChanges)
 return {id:itemId}
})))

api.get('/athletes/:id/history',async({user:u,params:{id},query},res)=>{
 const a=await access(u,id)
 const before=query.before||'9223372036854775807'
 check(typeof before==='string'&&/^[0-9]{1,19}$/.test(before)&&BigInt(before)<=9223372036854775807n)
 const rows=await all(`SELECT l.seq::text AS cursor,l.time,COALESCE(l.who,actor.name) AS who,
 CASE WHEN l.event LIKE 'assignment %' THEN 'assignment' WHEN l.event LIKE 'created athlete %' THEN 'created' ELSE l.event END AS event,
 l.changed,l.changes,COALESCE(r.original_value,r.value) AS value,CASE WHEN l.event IN ('result edited','result restored','result deleted') THEN l.subject END AS detail,t.name AS test,t.unit
 FROM audit l LEFT JOIN users actor ON actor.id=l.actor
 LEFT JOIN results r ON l.event='result' AND r.id=l.target AND r.athlete=?
 LEFT JOIN tests t ON t.id=r.test
 WHERE l.seq < ? AND (r.id IS NOT NULL OR (l.target=? AND ((?=1 AND l.event IN ('injury added','injury edited','inbody recorded','nutrition saved','nutrition upload','nutrition removed')) OR l.event IN ('result edited','result restored','result deleted','photo','athlete edit','athlete delete','athlete restore','share issued','share opened','share revoked') OR l.event LIKE 'assignment %' OR l.event LIKE 'created athlete %' OR l.event LIKE 'goal %' OR l.event LIKE 'session %' OR l.event LIKE 'report %')))
 ORDER BY l.seq DESC LIMIT 41`,id,before,id,+(a.perms.medical||a.perms.injuries||a.perms.nutrition))
 const more=rows.length>40
 if(more)rows.pop()
 if(!u.admin)for(let i=rows.length-1;i>=0;i--){
 const e=rows[i].event
 if((/^(nutrition|inbody)/.test(e)&&!a.perms.nutrition)||(/^injury/.test(e)&&!a.perms.medical&&!a.perms.injuries)||(/^(result|goal|session)/.test(e)&&!a.perms.performance))rows.splice(i,1)
 }
 if(!a.perms.medical)for(const row of rows)row.changed=row.changed?.split(',').filter(k=>k!=='medical').join(',')
 for(const row of rows){
 if(row.changes)row.changes=row.changes.filter(item=>permitted(item,a.perms,u.admin))
 if(!row.changes?.length)delete row.changes
 }
 res.json({rows,more})
})
api.get('/photo/:id',async({user:u,params},res)=>{
 const a=await access(u,params.id);check(r2&&a.photo,404)
 const file=await r2.send(new GetObjectCommand({Bucket:bucket,Key:a.photo}))
 const bytes=await file.Body.transformToByteArray()
 await access(u,params.id)
 res.type('jpeg').send(Buffer.from(bytes))
})
 const date=(s,future=false)=>{
 if(!s)return ''
 const d=new Date(s+'T00:00:00Z')
 check(/^\d{4}-\d{2}-\d{2}$/.test(s)&&d>=new Date('1900-01-01')&&(future||d<=new Date())&&d.toISOString().startsWith(s))
 return s
 }
function injuryFields(r){
 check(r&&typeof r==='object')
 const when=date(str(r.date??'',10,0)),returnDate=date(str(r.returnDate??'',10,0),true),time=str(r.time??'',5,0),pain=r.pain??''
 check(!returnDate||!when||returnDate>=when)
 check(!time||/^([01]\d|2[0-3]):[0-5]\d$/.test(time))
 check(['','yes','no'].includes(pain))
 return {date:when,returnDate,time,pain,name:str(r.name,150),location:str(r.location??'',150,0),mechanism:str(r.mechanism??'',1000,0)}
}
api.post('/athletes/:id/injuries',async({user:u,params:{id},body:b},res)=>res.json(await transaction(async()=>{
 const a=await access(u,id,true)
 check(a.perms.injuries,403)
 check(b&&['add','edit'].includes(b.action)&&Object.keys(b).every(k=>['action','version','revision','index','injury'].includes(k)),403)
 check(b.version===a.version&&b.revision===a.revision,409)
 const injuries=[...(a.health?.injuries||[])]
 const record=injuryFields(b.injury)
 if(b.action==='add'){
 check(injuries.length<150)
 injuries.push(record)
 }else{
 check(Number.isInteger(b.index)&&b.index>=0&&b.index<injuries.length)
 injuries[b.index]=record
 }
 await run('UPDATE athletes SET health=?,revision=revision+1 WHERE id=?',JSON.stringify({...a.health,injuries}),id)
 await audit(u.id,b.action==='add'?'injury added':'injury edited',id,a.name,null,null,diff('injury',b.action==='edit'?a.health.injuries[b.index]:{},record))
 return {ok:true}
})))
function fields(b,admin,previous){
 const text=(key,max=100)=>str(b[key]??'',max,0)
 const measure=k=>{const s=text(k,8);check(!s||(/^\d+(\.\d+)?$/.test(s)&&+s>0&&+s<=500));return s}
 const bio={dob:date(text('dob')),position:text('position'),foot:text('foot'),height:measure('height'),weight:measure('weight'),phone:text('phone',40),emergency:text('emergency',180),nationality:text('nationality'),number:text('number',8),email:text('email',254)}
 for(const key of ['state','city','secondaryPosition','gender','level','foot','previousClubs','trainingAge','secondPhone','observation','footballObservation','subscriptionStart']){
 const max=['previousClubs','observation','footballObservation'].includes(key)?1000:key==='secondPhone'?40:100
 bio[key]=key in b?text(key,max):previous?.bio?.[key]??''
 }
 check(['','Male','Female'].includes(bio.gender))
 check(['','Professional','Semi-Professional','Amateur','Academy'].includes(bio.level))
 check(!bio.trainingAge||(/^\d+(\.\d+)?$/.test(bio.trainingAge)&&Number(bio.trainingAge)<=100))
 bio.subscriptionStart=date(bio.subscriptionStart,true)
 bio.categories=b.categories??previous?.bio?.categories??[]
 check(Array.isArray(bio.categories)&&bio.categories.length<=2&&new Set(bio.categories).size===bio.categories.length&&bio.categories.every(x=>['U10','U12','U14','U16','U18','U20','U23','Senior'].includes(x)))
 bio.phoneCountry=text('phoneCountry',2)
 bio.phone=normalizePhone(bio.phone,bio.phoneCountry)
 check(bio.phone)
 if(bio.email)email(bio.email)
 const health={}
 if(admin){
 for(const k of ['allergies','conditions','medications'])health[k]=text(k,1500)
 const injuries=b.injuries??previous?.health?.injuries??[]
 check(Array.isArray(injuries)&&injuries.length<=150)
 health.injuries=injuries.map(injuryFields)
 const history=b.history??[]
 check(Array.isArray(history)&&history.length<=150)
 health.history=history.map(item=>{check(item?.date);return {date:date(str(item.date,10)),description:str(item.description,1500)}}).sort((a,b)=>b.date.localeCompare(a.date))
 }
 return [str(b.name),text('club'),text('note',3000),JSON.stringify(bio),JSON.stringify(health)]
}
api.post('/athletes',express.json({limit:'3mb'}),async({body:b,user:u},res)=>{
 check(b&&typeof b==='object')
 const id=b.id||randomUUID()
 let uploaded
 if(b.photoData){
 check(!b.id&&(u.admin||u.can_add),403)
 check(!b.nationality||nations.includes(b.nationality))
 check(r2,503)
 check(typeof b.photoData==='string'&&b.photoData.startsWith('data:image/jpeg;base64,'))
 const Body=Buffer.from(b.photoData.slice(23),'base64')
 check(Body.length<=2097152&&Body[0]===255&&Body[1]===216&&Body[2]===255&&Body.at(-2)===255&&Body.at(-1)===217)
 fields(b,!!u.admin)
 const Key='athletes/'+id+'/'+randomUUID()+'.jpg'
 await r2.send(new PutObjectCommand({Bucket:bucket,Key,Body,ContentType:'image/jpeg'}))
 uploaded=Key
 }
 let result
 try{
 result=await transaction(async()=>{
 const coach=u.admin?(b.coach===''||b.coach==null?null:b.coach):u.id
 if(!u.admin)check(!b.id&&(!b.coach||b.coach===u.id)&&!b.medical&&!b.note&&!b.history&&!b.injuries&&!b.allergies&&!b.conditions&&!b.medications,403)
 check(coach===null||typeof coach==='string')
 const c=coach===null?null:await one('SELECT name,can_add FROM users WHERE id=? AND enabled=1 AND admin=0 AND removed=0 FOR UPDATE',coach)
 check(coach===null?u.admin:c&&(u.admin||c.can_add),403)
 const medical=!!coach&&!!b.medical
 let assignmentChanges
 if(b.id){
 const prior=await access(u,id,true)
 check(prior.version===b.version,409)
 const previousCoach=prior.coach?await one('SELECT name FROM users WHERE id=?',prior.coach):null
 assignmentChanges=diff('assignment',{coach:previousCoach?.name??'',medicalAccess:!!prior.medical},{coach:c?.name??'',medicalAccess:medical})
 if(prior.coach!==coach){
 if(prior.coach)await audit(u.id,'unassigned',id,prior.name,prior.coach)
 await run('DELETE FROM specialists WHERE athlete=? AND (uid=? OR uid=?)',id,prior.coach,coach)
 }
 await run('UPDATE athletes SET coach=?,medical=?,version=version+1 WHERE id=?',coach,+medical,id)
  }else{
 check(!b.nationality||nations.includes(b.nationality))
 await run('INSERT INTO athletes(id,coach,medical,name,club,note,bio,health,photo) VALUES(?,?,?,?,?,?,?,?,?)',id,coach,+medical,...fields(b,!!u.admin),uploaded??null)
 if(uploaded)await audit(u.id,'photo',id,b.name)
 }
 if(!b.id&&b.active!==undefined)await setActivity(id,b.active)
 const player=await one('SELECT name FROM athletes WHERE id=?',id)
 await audit(u.id,(b.id?'assignment ':'created athlete ')+coach+' medical='+medical,id,player.name+' → '+(c?.name??'Unassigned'),null,null,assignmentChanges)
 return {ok:true,id}
 })
 }catch(err){
 if(uploaded)await r2.send(new DeleteObjectCommand({Bucket:bucket,Key:uploaded})).catch(()=>audit(u.id,'cleanup'))
 throw err
 }
 res.json(result)
})
async function setActivity(id,value){
 check(typeof value==='boolean')
 await run('UPDATE athletes SET active=? WHERE id=?',value,id)
}
async function requireEdit(u){
 if(!u.admin)check(await one('SELECT id FROM users WHERE id=? AND enabled=1 AND removed=0 AND can_edit=1 FOR UPDATE',u.id),403)
}
api.post('/athletes/:id',async({body:b,user:u,params:{id}},res)=>res.json(await transaction(async()=>{
 if(b.action==='status'){
 const a=await access(u,id,true)
 check(a.perms.edit,403)
 check(a.version===b.version&&a.revision===b.revision,409)
 check(typeof b.active==='boolean')
 if(a.active!==b.active){
 await run('UPDATE athletes SET active=?,revision=revision+1 WHERE id=?',b.active,id)
 await audit(u.id,'athlete edit',id,a.name,'active','personal',diff('profile',{active:a.active},{active:b.active}))
 }
 return {ok:true}
 }
 if(!u.admin){
 check(b.action==='edit'&&!['coach','medical','health','history','injuries','allergies','conditions','medications','note','photo','photoData'].some(k=>k in b),403)
 }
 let changed=null,changes
 if(b.action==='restore'){
 const owner=b.coach===''||b.coach==null?null:b.coach
 if(owner!==null)check(typeof owner==='string'&&await one('SELECT id FROM users WHERE id=? AND admin=0 AND enabled=1 AND removed=0 FOR UPDATE',owner))
 check(await run('UPDATE athletes SET archived=false,coach=?,medical=0,version=version+1 WHERE archived AND id=? AND version=?',owner,id,b.version),409)
 }else{
 const a=await access(u,id,true)
 check(a.perms.edit,403)
 check(a.version===b.version&&a.revision===b.revision,409)
 if(b.action==='delete'){
 for(const x of await all('SELECT uid FROM specialists WHERE athlete=?',id))if(x.uid!==a.coach)await audit(u.id,'unassigned',id,a.name,x.uid)
 await run('DELETE FROM specialists WHERE athlete=?',id)
 await run('UPDATE athletes SET archived=true,medical=0,version=version+1 WHERE id=?',id)
 }
 else{
 check(b.action==='edit')
 if(b.active!==undefined)await setActivity(id,b.active)
 check(!b.nationality||nations.includes(b.nationality)||b.nationality===a.bio.nationality)
 if(!u.admin){
 const [name,club,,bio]=fields(b,false,a)
 await run('UPDATE athletes SET name=?,club=?,bio=?,revision=revision+1 WHERE id=?',name,club,bio,id)
 }else await run('UPDATE athletes SET name=?,club=?,note=?,bio=?,health=?,revision=revision+1 WHERE id=?',...fields(b,true,a),id)
 const next=await one('SELECT * FROM athletes WHERE id=?',id)
 const keys=['name','club','active'].filter(k=>a[k]!==next[k])
 for(const k of Object.keys(next.bio))if((a.bio?.[k]??'')!==next.bio[k]&&k!=='phoneCountry')keys.push(k)
 if(a.note!==next.note||JSON.stringify(a.health)!==JSON.stringify(next.health))keys.push('medical')
 changes=playerDiff(a,next)
 changed=keys.join(',')
 }
 }
 await audit(u.id,'athlete '+b.action,id,(await one('SELECT name FROM athletes WHERE id=?',id)).name,changed,changed?.split(',').some(k=>['club','position','number','foot','secondaryPosition','level','categories','previousClubs','trainingAge','footballObservation'].includes(k))?'football':'personal',changes)
 return {ok:true}
})))
api.post('/photo/:id',express.raw({type:'image/jpeg',limit:'2mb'}),async({user:u,body,params},res)=>{
 check((await access(u,params.id)).perms.photo,403)
 const a=await access(u,params.id);check(r2,503)
 check(Buffer.isBuffer(body)&&body[0]===255&&body[1]===216&&body[2]===255&&body.at(-2)===255&&body.at(-1)===217)
 const Key='athletes/'+a.id+'/'+randomUUID()+'.jpg'
 await r2.send(new PutObjectCommand({Bucket:bucket,Key,Body:body,ContentType:'image/jpeg'}))
 try{
 await transaction(async()=>{
 const current=await access(u,a.id,true)
 check(current.perms.photo,403)
 check(current.version===a.version&&current.photo===a.photo,409)
 await run('UPDATE athletes SET photo=? WHERE id=?',Key,a.id)
 await audit(u.id,'photo',a.id,current.name)
 })
 }catch(err){
 await r2.send(new DeleteObjectCommand({Bucket:bucket,Key})).catch(()=>audit(u.id,'cleanup',Key))
 throw err
 }
 if(a.photo)await r2.send(new DeleteObjectCommand({Bucket:bucket,Key:a.photo})).catch(async()=>await audit(u.id,'cleanup',a.photo))
 res.json({ok:true})
})
api.use(async(req,res,next)=>{check(req.user.admin,403);next()})
api.post('/permissions/:id',async({user,params:{id},body:b},res)=>res.json(await transaction(async()=>{
 const c=await one('SELECT * FROM users WHERE id=? AND admin=0 AND removed=0 FOR UPDATE',id)
 check(c,404)
 const config=b.rights||{}
 check(typeof config==='object'&&!Array.isArray(config)&&Object.entries(config).every(([k,v])=>Object.hasOwn(permissions,k)&&typeof v==='boolean'))
 if(b.athlete){
 const a=await access(user,b.athlete,true)
 check(a.version===b.version,409)
 check(!('add' in config))
 if(b.remove)await run('DELETE FROM specialists WHERE uid=? AND athlete=?',id,a.id)
 else await run('INSERT INTO specialists(uid,athlete,overrides) VALUES(?,?,?) ON CONFLICT(uid,athlete) DO UPDATE SET overrides=excluded.overrides',id,a.id,JSON.stringify(config))
 await run('UPDATE athletes SET version=version+1 WHERE id=?',a.id)
 await run('DELETE FROM profile_links WHERE athlete=?',a.id)
 await audit(user.id,b.remove?'specialist removed':'specialist assigned',a.id,c.name,id)
 }else{
 check(Object.hasOwn(roles,b.role))
 const p=rights({...c,rights:config})
 await run('UPDATE users SET rights=?,role=?,can_add=?,can_edit=?,can_injuries=? WHERE id=?',JSON.stringify(config),b.role,+p.add,+p.edit,+p.injuries,id)
 await run('DELETE FROM profile_links WHERE issuer=?',id)
 await audit(user.id,'permissions',id,c.name)
 }
 return {ok:true}
})))
api.post('/coaches/:id/reset',accountLimit,async(req,res)=>{
 const salt=await confirmPassword(req)
 const id=req.params.id,raw=token()
 await transaction(async()=>{
 await lockAccount(req,salt)
 const c=await one('SELECT * FROM users WHERE id=? AND admin=0 AND enabled=1 AND removed=0 FOR UPDATE',id)
 check(c&&(c.pw||c.resetting),409)
 await run('UPDATE users SET pw=NULL,salt=NULL,resetting=true,invite=?,until=? WHERE id=?',hash(raw),Date.now()+1800000,id)
 await run('DELETE FROM sessions WHERE uid=?',id)
 await audit(req.user.id,'reset issued',id,c.name)
 })
 res.json({link:origin+'/#invite='+raw})
})
api.get('/activity',async(req,res)=>{
 const {before,actor,days}=req.query
 const filters=[],args=[]
 if(before){check(/^\d{1,17}$/.test(str(before,17)));filters.push('l.seq < ?');args.push(before)}
 if(actor){filters.push('l.actor=?');args.push(str(actor))}
 if(days){check(['1','7','30','90'].includes(days));filters.push('l.time>=?');args.push(Date.now()-Number(days)*86400000)}
 const rows=await all(`SELECT l.seq::text AS cursor,l.time,l.event,l.actor,
 COALESCE(l.who,u.name) AS who,COALESCE(l.subject,a.name,t.name,c.name) AS subject,
 CASE WHEN l.subject IS NULL THEN ra.name END AS athlete,CASE WHEN l.subject IS NULL THEN rt.name END AS test,
 CASE WHEN l.subject IS NULL THEN r.value END AS score,rt.unit,CASE WHEN l.subject IS NULL THEN assigned.name END AS coach
 FROM audit l LEFT JOIN users u ON u.id=l.actor
 LEFT JOIN users c ON c.id=l.target LEFT JOIN athletes a ON a.id=l.target
 LEFT JOIN tests t ON t.id=l.target LEFT JOIN results r ON r.id=l.target
 LEFT JOIN tests rt ON rt.id=r.test LEFT JOIN athletes ra ON ra.id=r.athlete
 LEFT JOIN users assigned ON assigned.id=CASE WHEN l.event LIKE 'assignment %' THEN split_part(l.event,' ',2)
 WHEN l.event LIKE 'created athlete %' THEN split_part(l.event,' ',3) END
 ${filters.length?'WHERE '+filters.join(' AND '):''} ORDER BY l.seq DESC LIMIT 26`,...args)
 res.json({items:rows.slice(0,25),next:rows.length>25?rows[24].cursor:null,
 actors:await all('SELECT id,name FROM users ORDER BY name')})
})
api.get('/archive',async(req,res)=>res.json(await all('SELECT id,name,club,version FROM athletes WHERE archived ORDER BY name')))
api.post('/coaches',async({body:b,user:u},res)=>{
 const id=randomUUID(),i=invite()
 await run('INSERT INTO users(id,name,email,invite,until) VALUES(?,?,?,?,?)',id,str(b.name),email(b.email),...i.args)
 await audit(u.id,'invite',id,str(b.name));res.json({link:i.link})
})
api.post('/coaches/:id',async({body:b,user:u,params:{id}},res)=>res.json(await transaction(async()=>{
 const c=await one('SELECT * FROM users WHERE id=? AND admin=0 AND removed=0 FOR UPDATE',id);check(c,404)
 let link
 if(b.action==='edit'){
 const addr=email(b.email)
 await run('UPDATE users SET name=?,email=? WHERE id=?',str(b.name),addr,id)
 if(c.email!==addr){
 await run('DELETE FROM sessions WHERE uid=?',id)
 if(c.resetting)await run('UPDATE users SET invite=NULL,until=NULL WHERE id=?',id)
 else if(!c.pw&&c.enabled){
 const i=invite();link=i.link
 await run('UPDATE users SET invite=?,until=? WHERE id=?',...i.args,id)
 }
 }
 }else if(b.action==='injuryPermission'){
 check(typeof b.allow==='boolean')
 await run('UPDATE users SET can_injuries=? WHERE id=?',+b.allow,id)
 }else if(b.action==='editPermission'){
 check(typeof b.allow==='boolean')
 await run('UPDATE users SET can_edit=? WHERE id=?',+b.allow,id)
 }else if(b.action==='permission'){
 check(typeof b.allow==='boolean')
 await run('UPDATE users SET can_add=? WHERE id=?',+b.allow,id)
 }else if(b.action==='delete'){
 check(!await one('SELECT id FROM athletes WHERE coach=? AND NOT archived LIMIT 1',id),409)
 await run('DELETE FROM devices WHERE uid=?',id)
 await run('DELETE FROM specialists WHERE uid=?',id)
 await run('UPDATE users SET removed=1,enabled=0,pw=NULL,salt=NULL,email=?,invite=NULL,until=NULL WHERE id=?','deleted:'+id,id)
 await run('DELETE FROM sessions WHERE uid=?',id)
 }else if(b.action==='invite'){
 check(!c.pw&&c.enabled&&!c.resetting,409)
 const i=invite();link=i.link
 await run('UPDATE users SET invite=?,until=? WHERE id=?',...i.args,id)
 }else{
 check(!b.action&&typeof b.enabled==='boolean')
 await run('UPDATE users SET enabled=?,invite=NULL WHERE id=?',+b.enabled,id)
 if(!b.enabled){
 await run('DELETE FROM devices WHERE uid=?',id)
 await run('DELETE FROM profile_links WHERE issuer=?',id)
 }
 await run('DELETE FROM sessions WHERE uid=?',id)
 await run('UPDATE athletes SET version=version+1 WHERE coach=? OR id IN (SELECT athlete FROM specialists WHERE uid=?)',id,id)
 }
 if(['permission','editPermission','injuryPermission'].includes(b.action)){
 const key={permission:'add',editPermission:'edit',injuryPermission:'injuries'}[b.action]
 const updated={...c.rights}
 if(key!=='injuries'||key in updated)updated[key]=b.allow
 await run('UPDATE users SET rights=? WHERE id=?',JSON.stringify(updated),id)
 await run('DELETE FROM profile_links WHERE issuer=?',id)
 }
 await audit(u.id,b.action==='injuryPermission'?'can_injuries='+b.allow:b.action==='editPermission'?'can_edit='+b.allow:b.action==='permission'?'can_add='+b.allow:b.action||(b.enabled?'enable':'disable'),id,b.action==='edit'&&c.name!==b.name?c.name+' → '+str(b.name):c.name)
 return {link}
})))
function testData(b){
 check(typeof b.up==='boolean'||b.up==='on'||b.up===undefined)
 return [str(b.name),str(b.unit,20),+!!b.up]
}
api.get('/athletes/:id/deleted-results',async({user,params},res)=>{
 const a=await access(user,params.id)
 res.json(await all('SELECT r.id,r.revision,r.value AS v,r.time,t.name,t.unit FROM results r JOIN tests t ON t.id=r.test WHERE r.athlete=? AND r.deleted ORDER BY r.time DESC',a.id))
})
api.post('/results/:id/:action',async({user,params,body},res)=>res.json(await transaction(async()=>{
 check(user.admin,403)
 const {action,id}=params
 check(['edit','restore','delete'].includes(action))
 const a=await access(user,body.athlete,true)
 check(a.version===body.version,409)
 const r=await one('SELECT * FROM results WHERE id=? AND athlete=? FOR UPDATE',id,a.id)
 check(r&&r.deleted===(action==='restore')&&r.revision===(body.revision??(action==='delete'?1:null)),409)
 const value=action==='edit'?body.v:r.value
 check(Number.isFinite(value)&&value>0&&value<=1e7)
 if(action==='edit')check(value!==r.value)
 await run('UPDATE results SET original_value=COALESCE(original_value,value),value=?,deleted=?,revision=revision+1 WHERE id=?',value,action==='delete',id)
 const test=await one('SELECT name,unit FROM tests WHERE id=?',r.test)
 await run('DELETE FROM profile_links WHERE athlete=? AND (visibility IS NULL OR visibility::jsonb @> ?::jsonb)',a.id,JSON.stringify(['results']))
 const event={edit:'result edited',restore:'result restored',delete:'result deleted'}[action]
 await audit(user.id,event,a.id,a.name+' · '+test.name+' · '+r.value+(action==='edit'?' → '+value:'')+' '+test.unit+' · '+new Date(r.time).toISOString(),null,r.test)
 return {ok:true}
})))
api.post('/tests',async({body:b,user:u},res)=>res.json(await transaction(async()=>{
 const id=randomUUID()
 await run('INSERT INTO tests(id,name,unit,up,updated) VALUES(?,?,?,?,?)',id,...testData(b),Date.now())
 await audit(u.id,'create test',id,str(b.name))
 return {ok:true,id}
})))
api.post('/tests/:id',async({params:{id},body:b,user:u},res)=>res.json(await transaction(async()=>{
 const old=await one('SELECT * FROM tests WHERE id=? FOR UPDATE',id)
 check(old,404)
 check(old.revision===b.revision,409)
 let next=id
 if(b.action==='restore'){
 check(old.archived,409)
 await run('UPDATE tests SET archived=false,name=?,revision=revision+1 WHERE id=?',str(b.name??old.name),id)
 }else{
 check(!old.archived,409)
 if(b.action==='delete')await run('UPDATE tests SET archived=true,revision=revision+1 WHERE id=?',id)
 else{
 check(b.action==='edit')
 const [name,unit,up]=testData(b)
 if(unit!==old.unit){
 next=randomUUID()
 await run('UPDATE tests SET archived=true,revision=revision+1 WHERE id=?',id)
 await run('INSERT INTO tests(id,name,unit,up,updated) VALUES(?,?,?,?,?)',next,name,unit,up,Date.now())
 }else await run('UPDATE tests SET name=?,up=?,revision=revision+1 WHERE id=?',name,up,id)
 }
 }
 if(next===id&&(b.action==='edit'||(b.action==='restore'&&b.name&&b.name!==old.name)))await run('UPDATE tests SET updated=? WHERE id=?',Date.now(),id)
 await audit(u.id,'test '+b.action,id,b.action==='edit'?old.name+' ('+old.unit+') → '+str(b.name)+' ('+str(b.unit,20)+')':old.name)
 return {ok:true,id:next}
})))
api.use((req,res)=>res.sendStatus(404))
app.use(express.static('dist'))
app.use((e,req,res,next)=>{
 const status=e.code==='23505'?409:e.status||500
 if(status>=500)console.error(e.name,e.code)
 res.status(status).json({error:status})
})
export const server=app.listen(port,'127.0.0.1',()=>console.log(origin))



// Keep origin sockets available beyond the upstream idle window.
server.keepAliveTimeout=100000
server.headersTimeout=110000

await start(server,origin,sid)
