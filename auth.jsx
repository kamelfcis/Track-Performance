import {request} from './transport.mjs'
import {ask,notifyUser} from './feedback.jsx'
import React,{useEffect,useState} from 'react'
import {get,set,del,entries,setMany,delMany} from 'idb-keyval'
import {Mail,LockKeyhole,Eye,EyeOff,LoaderCircle,ArrowRight,Languages} from 'lucide-react'
export async function api(path,data,uid){
 const photo=data instanceof Blob
 const r=await request('/api/'+path,{method:data?'POST':'GET',cache:'no-store',headers:{'X-AA':'1','X-User':uid||'','Content-Type':photo?'image/jpeg':'application/json'},body:data?(photo?data:JSON.stringify(data)):undefined})
 if(!r.ok)throw Object.assign(Error(),{status:r.status,field:path==='login'?(await r.json().catch(()=>({}))).field:undefined})
 return r.json()
}
export async function compressPhoto(file){
 const img=await createImageBitmap(file)
 const c=document.createElement('canvas'),scale=Math.min(1,800/Math.max(img.width,img.height))
 c.width=img.width*scale;c.height=img.height*scale
 c.getContext('2d').drawImage(img,0,0,c.width,c.height)
 img.close()
 const body=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.87))
 if(!body)throw Error()
 return body
}
export async function upload(file,id,uid){
 const body=await compressPhoto(file)
 return api(id===null?'account/avatar':'photo/'+id,body,uid)
}
import {InstallButton} from './Install.jsx'
let invite=new URLSearchParams(location.hash.slice(1)).get('invite')
export const isInvitation=!!invite
if(invite)history.replaceState(null,'','/')
localStorage.removeItem('aa')
function Login({ready}){
 const [info,F]=useState(null),[error,E]=useState(''),[busy,B]=useState(false)
 const [show,S]=useState(false),[ar,A]=useState(localStorage.lang==='ar')
 const t=(a,b)=>ar?b:a
 useEffect(()=>{document.documentElement.dir=ar?'rtl':'ltr';document.documentElement.lang=localStorage.lang=ar?'ar':'en'},[ar])
 useEffect(()=>{if(invite)api('setup',{token:invite}).then(F).catch(()=>E(t('Invitation unavailable. Reopen a valid link.','الدعوة غير متاحة. افتح رابطًا صالحًا.')))},[])
 async function submit(e){
 e.preventDefault();if(busy)return
 const form=e.currentTarget
 const warn=async(field,message)=>{
 E(message)
 form.elements[field]?.setAttribute('aria-invalid','true')
 await notifyUser(message)
 form.elements[field]?.focus()
 }
 const mail=form.elements.email
 if(!mail.value.trim())return warn('email',t('Enter your email address.','اكتب البريد الإلكتروني.'))
 if(!mail.validity.valid||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail.value))return warn('email',t('Use an email like coach@example.com.','اكتب بريد إلكتروني صحيح زي coach@example.com'))
 if(!form.elements.password.value)return warn('password',t('Enter your password.','اكتب كلمة المرور.'))
 B(true);E('')
 try{
 const response=await api(invite?'activate':'login',{...Object.fromEntries(new FormData(e.target)),token:invite})
 invite=null
 ready(response.state)
 }catch(err){
 B(false)
 if(err.field==='email')return warn('email',t('No active account uses this email. Check the address or contact your admin.','الإيميل ده مش مسجّل بحساب نشط. راجع الإيميل أو تواصل مع الأدمن.'))
 if(err.field==='password')return warn('password',t('Incorrect password. Try again or ask your admin to reset it.','كلمة المرور غير صحيحة. جرّب تاني أو اطلب من الأدمن إعادة تعيينها.'))
 if(err.field==='locked')return warn('password',t('Account temporarily locked. Try again in 10 minutes.','الحساب مقفول مؤقتًا. جرّب بعد ١٠ دقائق.'))
 return warn('',err.status===429?t('Too many attempts. Try later.','محاولات كتير. جرّب بعد شوية.'):invite?t('Check your invitation and try again.','راجع رابط الدعوة وحاول تاني.'):t('Could not sign in. Check your connection and retry.','تعذّر تسجيل الدخول. راجع الاتصال وحاول تاني.'))
 }
 }
 return <div className="entry">
 <div className="stadium">
 <div className="signature" dir="ltr"><img src="/192.png"/><div>AA Performance<small>ABDELRHMAN ABDELKHALEK</small></div></div>
 <div className="wordmark" dir="ltr">TRACK<span>PLAYER</span></div>
 <svg className="lanes" viewBox="0 0 640 560" aria-hidden="true">
 {Array.from({length:10},(_,i)=><path key={i} d={'M-90 '+(510-i*46)+' Q '+(480-i*43)+' '+(510-i*46)+' '+(645-i*46)+' -50'} stroke={i===3?'#43dbff':'#b6ebff'} strokeOpacity={i===3?1:.52} strokeWidth={i===3?7:2} fill="none"/>)}
 <g fill="#e3f9ff" fontFamily="Arial" fontWeight="900" fontSize="38" transform="translate(22 452) rotate(-6) skewX(-24)"><text>01</text><text y="-46">02</text><text y="-92">03</text></g></svg>
 </div>
 <div className="entrybody"><button className="lang" onClick={()=>A(!ar)}><Languages/>{ar?'English':'العربية'}</button>
 <div className="entryform"><h1>{info?.reset?t('Set a new password','تعيين كلمة مرور جديدة'):invite?t('Join your team','انضم لفريقك'):t('Welcome back','أهلًا بعودتك')}</h1>
 <p>{invite?t('Choose a password for your coaching account.','اختار كلمة مرور لحساب المدرب.'):t('Sign in to your coaching dashboard.','سجّل دخولك للوحة التدريب.')}</p>
 {invite&&!info&&!error&&<LoaderCircle className="spin"/>}
 {(!invite||info)&&<form noValidate onInput={e=>{e.target.removeAttribute('aria-invalid');E('')}} onSubmit={submit} aria-busy={busy}>{busy&&<div className="tpbar" aria-hidden="true"/>}
 <label>{t('Email address','البريد الإلكتروني')}<span className="entryfield"><Mail/><input name="email" type="email" dir="ltr" autoComplete="username" defaultValue={info?.email||''} readOnly={!!info?.email} placeholder="coach@example.com" required/></span></label>
 <label>{t('Password','كلمة المرور')}<span className="entryfield"><LockKeyhole/><input name="password" type={show?'text':'password'} dir="ltr" autoComplete={invite?'new-password':'current-password'} maxLength={256} placeholder="••••••••••••" required/><button type="button" aria-label={show?t('Hide password','إخفاء كلمة المرور'):t('Show password','عرض كلمة المرور')} onClick={()=>S(!show)}>{show?<EyeOff/>:<Eye/>}</button></span></label>
 <button type="submit" className="primary" disabled={busy} aria-live="polite">{busy?<><LoaderCircle className="spin"/>{invite?t('Activating…','جارٍ التفعيل…'):t('Signing in…','جارٍ تسجيل الدخول…')}</>:<>{info?.reset?t('Save new password','حفظ كلمة المرور الجديدة'):invite?t('Activate account','تفعيل الحساب'):t('Sign in','تسجيل الدخول')}<ArrowRight/></>}</button></form>}
 {!invite&&<InstallButton t={t} place="tpLogin"/>}{error&&<p role="alert">{error}</p>}{invite&&error&&!info&&<a className="link" href="/">{t('Back to sign in','العودة لتسجيل الدخول')}</a>}</div></div></div>
}
const queued=async uid=>(await entries()).filter(([key])=>key.startsWith('q:'+uid+':'))
export function Gate({children}){
 const [data,D]=useState(null),[login,L]=useState(!!invite),[pending,P]=useState(0),[blocked,C]=useState([]),[offline,O]=useState(false),[error,E]=useState('')
 const ar=localStorage.lang==='ar',t=(a,b)=>ar?b:a
 const ref=React.useRef({}),r=ref.current
 async function expire(){
 r.stop=true;D(null);L(true);await del('roster')
 }
 async function refresh(initial){
 if(r.stop||invite)return
 if(r.busy){r.again=true;return}
 r.busy=true
 try{
 let db=initial?.user?initial:await api('state')
 if(r.stop)return
 const uid=db.user.id
 if(r.uid&&uid!==r.uid){location.reload();return}
 r.uid=uid
 const rejected=[]
 let changed=false
 const queue=await queued(uid)
 for(let i=0;i<queue.length;i+=40){
 if(r.stop)return
 const part=queue.slice(i,i+40)
 const {statuses}=await api('results/batch',{items:part.map(([,item])=>item)},uid)
 const done=[]
 part.forEach(([key,item],j)=>{
 if(statuses[j]===200)done.push(key)
 else rejected.push([key,item])
 })
 if(done.length){await delMany(done);changed=true}
 }
 if(changed)db=await api('state')
 if(r.stop||db.user.id!==uid)return
 const until=Math.min(Date.now()+1800000,db.user.expires)
 await set('roster',{...db,user:{...db.user,phone:undefined,email:undefined,avatar:null},until,coaches:db.coaches.map(({email,...coach})=>coach),people:db.people.map(({id,name,code,club,coach,version,perms,active})=>({id,name,code,club,coach,version,perms,active,logs:[],photo:false}))})
 if(r.stop){await del('roster');return}
 C(rejected);O(false);D(db);P((await queued(uid)).length);E('')
 }catch(e){
 if(e.status===401||e.status===403)return expire()
 const cached=await get('roster')
 if(!cached||Date.now()>=cached.until||r.uid&&cached.user.id!==r.uid){
 if(!r.stop){D(null);E(t('Unable to connect. Retrying…','تعذر الاتصال. بنحاول تاني…'))}
 return
 }
 if(r.stop)return
 r.uid=cached.user.id
 const items=await queued(r.uid)
 for(const [,l] of items)cached.people.find(a=>a.id===l.athlete)?.logs.unshift({...l,by:cached.user.name})
 D(cached);O(true);P(items.length)
 }finally{r.busy=false;if(r.again){r.again=false;refresh()}}
 }
 useEffect(()=>{
 refresh()
 const timer=setInterval(refresh,15000)
 function touch(){
 if(r.stop||!r.uid||!navigator.onLine||Date.now()-(r.touch||0)<60000)return
 r.touch=Date.now()
 api('touch',{},r.uid).catch(e=>{if(e.status===401)expire()})
 }
 window.addEventListener('pointerdown',touch)
 window.addEventListener('keydown',touch)
 window.addEventListener('online',refresh);window.addEventListener('offline',refresh);window.addEventListener('focus',refresh)
 return()=>{clearInterval(timer);window.removeEventListener('pointerdown',touch);window.removeEventListener('keydown',touch);for(const e of ['online','offline','focus'])window.removeEventListener(e,refresh)}
 },[])
 async function result(item){
 const list=Array.isArray(item)?item:[item]
 await setMany(list.map(l=>['q:'+data.user.id+':'+l.id,l]))
 P(n=>n+list.length)
 }
 async function logout(){
 if(pending&&!await ask(t('Pending results stay on this device until you sign in again. Continue?','النتائج المعلقة هتفضل على الجهاز لحد ما تدخل تاني. متابعة؟')))return
 try{
 if('serviceWorker' in navigator&&'PushManager' in window)try{
 const reg=await navigator.serviceWorker.getRegistration()
 const sub=await reg?.pushManager.getSubscription()
 if(sub){await api('alerts',{action:'unsubscribe',endpoint:sub.endpoint},data.user.id);await sub.unsubscribe()}
 }catch{}
 await api('logout',{});await expire();location.replace('/')}catch{E(t('Reconnect to sign out securely.','اتصل بالإنترنت لتسجيل الخروج.'))}
 }
 if(login)return <Login ready={db=>{r.stop=false;r.uid=db?.user.id;C([]);O(false);E('');L(false);D(db);refresh(db)}}/>
 if(!data)return <div className="tpboot" role="status"><img width="72" height="72" src="/app-192.png" alt=""/>TrackPlayer<span/><small>{error||t("Loading workspace…","جارٍ تحميل البيانات…")}</small>{error&&<button type="button" onClick={()=>refresh()}>{t('Retry now','حاول الآن')}</button>}</div>
 return <>{offline&&<div className="notice">{t('Offline · limited roster','بدون اتصال · قائمة محدودة')} · {pending} {t('pending','معلقة')}</div>}
 {error&&<div className="notice">{error}</div>}
 {blocked.map(([k,l])=><div key={k} className="notice">{t('Not saved. Access or data changed. Review with the admin.','لم تُحفظ النتيجة. راجع البيانات والصلاحيات مع المدير.')} {data.people.find(a=>a.id===l.athlete)?.name} · {data.tests.find(a=>a.id===l.test)?.name} · {new Date(l.time).toLocaleString()} · {l.v}
 <button onClick={async()=>{if(await ask(t('Discard this local result permanently?','حذف النتيجة المحلية نهائيًا؟'))){await del(k);refresh()}}}>{t('Discard','حذف')}</button></div>)}
 {children({data,pending:pending||0,refresh,result,logout,offline})}</>
}
