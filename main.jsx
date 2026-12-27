import {Notifications} from './Notifications.jsx'
import {Dock,Connection,PlayerTop,useLeave} from './Navigation.jsx'
import {RosterFilters} from './PlayerStatus.jsx'
import {ask,notifyUser} from './feedback.jsx'
import Settings,{AccountImage} from './Settings.jsx'
import {Settings as Gear} from 'lucide-react'
import Reports,{Empty} from './Reports.jsx'
import {FileText} from 'lucide-react'
import Dashboard from './Dashboard.jsx'
import {Catalog,GroupEntry,TestForm} from './Tests.jsx'
import {guest,Guest} from './Share.jsx'
import {Performance,Athlete,AthleteForm,Archive,portrait} from './Athlete.jsx'
import Coaches from './Coaches.jsx'
import React,{useState as state,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {LayoutDashboard,Users,ClipboardList,UserRoundCheck,Plus,Moon,Sun,Search,ArrowRight,ChevronRight,CloudCheck,CloudOff,Activity,X,Zap,Timer,Shuffle,HeartPulse,Download} from 'lucide-react'
import {Dialog} from 'radix-ui'
import '@fontsource-variable/manrope'
import '@fontsource-variable/cairo'
import './style.css'
import './account.css'
import './reports-ui.css'

import {Gate,api} from './auth.jsx'
import {InstallSheet,InstallButton} from './Install.jsx'
import {useDark,chooseTheme,AccountMenu} from './Experience.jsx'
import {isInvitation} from './auth.jsx'
const launch=document.getElementById('launch')
const dismissLaunch=()=>{
 if(!launch||launch.classList.contains('out'))return
 launch.classList.add('out')
 setTimeout(()=>launch.remove(),280)
}
const ready=new MutationObserver(()=>{
 if(document.querySelector('#root .entry,#root main,#root .guest')){
 ready.disconnect()
 setTimeout(dismissLaunch,Math.max(0,(guest?0:850)-performance.now()))
 }
})
ready.observe(document.getElementById('root'),{childList:true,subtree:true})
setTimeout(()=>{ready.disconnect();dismissLaunch()},4500)
if(!guest&&'serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js')
function App({data,pending,refresh,result,logout,offline}){
const coaches=data.coaches.map(c=>c.name),uid=data.user.id,admin=!!data.user.admin,role=data.coaches.findIndex(c=>c.id===uid)
const db=React.useMemo(()=>{
 const testIndex=new Map(data.tests.map((t,i)=>[t.id,i]))
 const coachIndex=new Map(data.coaches.map((c,i)=>[c.id,i]))
 return {tests:data.tests.map(t=>[t.name,t.unit,t.up,t.archived,t.updated]),people:data.people.map((p,i)=>({...p,active:p.active!==false,i,c:coachIndex.get(p.coach)??-1,logs:p.logs.map(l=>({...l,j:testIndex.get(l.test)??-1}))}))}
},[data.tests,data.people,data.coaches])
const [ar,A]=state(localStorage.lang==='ar'),dark=useDark(),[page,P]=state(0),[modal,M]=state(''),[playerKey,selectPlayer]=state(null),[test,T]=state(0),[q,Q]=state(''),[link,H]=state(''),[busy,B]=state(false)
const t=(a,b)=>ar?b:a,people=db.people,id=people.findIndex(x=>x.id===playerKey),p=people[id]||{logs:[]},ts=db.tests
const I=index=>selectPlayer(people[index]?.id??null)
useEffect(()=>{document.documentElement.lang=localStorage.lang=ar?'ar':'en';document.documentElement.dir=ar?'rtl':'ltr'},[ar,dark])

const saving=React.useRef(false)
async function task(fn){
 if(busy||saving.current)return
 saving.current=true
 B(true)
 try{await fn();await refresh()}catch(e){notifyUser(e.status===409?t('Already exists or changed. Refresh and retry.','البيانات اتغيرت أو موجودة قبل كده.'):t('Could not save. Check connection, permissions and fields.','تعذر الحفظ. راجع الاتصال والصلاحيات والبيانات.'))}finally{saving.current=false;B(false)}
}
const [target,setTarget]=state(-1)
const activePlayers=people.filter(a=>a.active&&(admin||a.perms?.results))
const groupPlayers=people.filter(a=>a.active&&(admin||a.perms?.group))
const reports=people.filter(a=>admin||a.perms?.pdf)
const specialist=!admin&&['nutritionist','physio'].includes(data.user.role)&&!people.some(x=>x.perms?.performance)
useEffect(()=>{if(modal===add)M('')},[JSON.stringify(activePlayers.map(a=>a.id))])
const canAdd=admin||!!data.user.can_add
useEffect(()=>{if([profile,change,edit,labels[4]].includes(modal)&&!p.id)close()},[p.id,modal])
function create(i=-1){returnModal('');setIntent('');
 if(offline)return notifyUser(t('Reconnect to add players','اتصل بالإنترنت لإضافة اللاعبين'))

 setTarget(i);M(newP)
}
function save(e){
 e.preventDefault()
 const f=Object.fromEntries(new FormData(e.target))
 task(async()=>{
 if(modal===add){
 const a=activePlayers.find(p=>p.id===f.id);if(!a)throw Error()
 await result({id:crypto.randomUUID(),athlete:a.id,version:a.version,test:data.tests[f.test].id,v:+f.value,time:Date.now()})
 }else if(modal===invite){
 const out=await api('coaches',f,uid);H(out.link);return
 }
 else if(!admin)return
 else await api('athletes',{...f,coach:f.c==='-1'?null:data.coaches[f.c].id,...(modal===edit?{id:p.id,version:p.version}:{})},uid)
 M('')
 })
}

const labels=[t('Overview','الرئيسية'),t('Players','اللاعبون'),t('Coaches','المدربون'),t('Tests','الاختبارات'),t('Reports','التقارير'),t('Settings','الإعدادات')]
const invite=t('Invite coach','دعوة مدرب'),add=t('Log result','سجّل نتيجة'),newP=t('Add player','إضافة لاعب'),newT=t('New test','اختبار جديد'),edit=t('Manage access','إدارة الصلاحيات'),profile=t('Player profile','ملف اللاعب'),history=t('Test history','سجل الاختبار')
const date=n=>new Date(n).toLocaleDateString(ar?'ar-EG':'en-GB',{day:'numeric',month:'short',year:'numeric'})
const [status,filterStatus]=state(0)
const visible=people.filter(a=>(!status||a.active===(status===1))&&[a.name,a.code].some(v=>v?.toLowerCase().includes(q.trim().toLowerCase())))
useEffect(()=>{if(specialist&&(page===0||page===3))P(1)},[specialist,page])
const [preset,setPreset]=state(0),[options,setOptions]=state(false),[intent,setIntent]=state('')
const [returnTo,returnModal]=state('')
function go(i,start=0){dest(null);setPreset(start);returnModal('');if(i!==page){filterStatus(0);Q('');window.scrollTo(0,0)}P(i);M('')}
function child(next){leave(()=>{returnModal(profile);M(next)})}
const [destination,dest]=state(null)
function jumpTo(n){
 if(!n.athlete){
 const test=n.kind==='test'&&data.tests.find(x=>x.id===n.focus)
 go(n.kind==='test'&&!specialist?3:1,test?.archived?1:0)
 dest(n)
 notifyUser(n.description||n.label+' · '+n.author)
 return
 }
 returnModal('');setOptions(false);dest(n);selectPlayer(n.athlete)
 setIntent(({inbody:'body',nutrition:'body',injury:'medical',player:'personal',photo:'personal'})[n.kind]||n.kind)
 M(profile)
 document.querySelector('.profileScroll')?.scrollTo(0,0)
}
useEffect(()=>{
 if(!destination)return
 const n=destination
 const key=CSS.escape(String(n.focus||''))
 let target,tries=0
 function find(){
 const q=s=>document.querySelector(s)
 if(n.kind==='test')return q('[data-test-id="'+key+'"]')||q('.catalogtools')
 if(!n.athlete)return q('.rosterFilters')
 if(n.kind==='photo')return q('.playerbanner .headshot')
 if(n.kind==='player'&&n.focus==='active')return q('.playerbanner .playerStatus')
 if(n.kind==='player'||n.kind==='injury')return q('.playerSection[open] .playerSectionBody')||q('.playerSection[open]')
 if(n.kind==='goal'||n.kind==='session')return q('.training .item')||q('.training .period')
 if(n.kind==='inbody')return q('.nutMetrics [name="'+key+'"]')?.closest('label')||q('.nutMetrics')
 if(n.kind==='nutrition')return (key==='files'?q('.nutFiles'):q('.nutrition [name="'+key+'"]'))||q('.nutMetrics')
 if(n.kind==='result')return n.resultId?q('[data-result-id="'+CSS.escape(n.resultId)+'"]')||q('.metrics [aria-pressed=true]'):q('.metrics [aria-pressed=true]')
 return q('.playerbanner')
 }
 const timer=setInterval(()=>{
 target=find()
 if(!target&&++tries<35)return
 clearInterval(timer)
 if(!target)return
 const section=target.closest('details')
 if(section)section.open=true
 target.classList.add('tpHighlight')
 target.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 },120)
 const clear=setTimeout(()=>target?.classList.remove('tpHighlight'),6500)
 return ()=>{clearInterval(timer);clearTimeout(clear);target?.classList.remove('tpHighlight')}
},[destination])
function show(i,action=''){dest(null);document.querySelector(".profileScroll")?.scrollTo(0,0);setIntent(action);setOptions(false);I(i);M(profile)}
function log(i,j=data.tests.findIndex(x=>!x.archived)){if(j<0||data.tests[j]?.archived)return notifyUser(t('No active test available','لا يوجد اختبار متاح'));if(!activePlayers.length)return notifyUser(t('No active players','لا يوجد لاعبون نشطون'));I(i??activePlayers[0].i);T(j);M(add)}
const avatar=(name,i)=><span className={'avatar tone'+i%4}>{name.split(' ').slice(0,2).map(w=>w[0])}</span>
const button=(title,fn)=> <button className="primary" onClick={fn}><Plus size={18}/>{title}</button>
function chart(ls,j){
if(ls.length<2)return '—'
const values=ls.slice(0,8).reverse().map(l=>l.v),min=Math.min(...values),max=Math.max(...values)
const diff=(ls[0].v-ls[1].v)*(ts[j][2]?1:-1)/ls[1].v*100
return <span dir="ltr" className={'trend '+(diff<0?'bad':'')}><svg viewBox="0 0 92 32"><polyline points={values.map((v,k)=>[2+k*88/(values.length-1),4+24*(ts[j][2]?max-v:v-min)/(max-min||1)].join(',')).join(' ')} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round"/></svg>{diff>0?'+':''}{diff.toFixed(1)}%</span>}
const change=t('Edit player','تعديل اللاعب'),archive=t('Deleted players','اللاعبون المحذوفون')
const [items,setItems]=state([])
const close=()=>{dest(null);setIntent('');returnModal('');M('')}
const [selected,choose]=state(null),[mode,modeSet]=state(''),[message,notice]=state('')
const group=t('Group entry','تسجيل جماعي')
const dirtyGroup=React.useRef(false)
async function dismiss(open){
 if(open)return
 leave(()=>{if(returnTo){M(returnTo);returnModal('');setOptions(false);setIntent('')}else close()})
}
const leave=useLeave(t,modal,busy,dirtyGroup,dismiss)
const pool=page===1&&visible.some(a=>a.id===p.id)?visible:people
const pos=pool.findIndex(x=>x.id===p.id)
function move(step){if(pool[pos+step])leave(()=>{show(pool[pos+step].i);document.querySelector('.profileScroll')?.scrollTo(0,0)})}
function focusPlayer(x,action){
 if(action==='injury'&&admin){I(x.i);setIntent('injury');returnModal(profile);M(change)}
 else show(x.i,action)
}
const connection=<Connection {...{offline,pending,t,busy}}/>
const dock=<Dock {...{page,t,leave,admin,offline,canAdd,labels,create,logout,focusPlayer,go}} disabled={busy} profile={modal===profile} tests={data.tests} players={people} specialist={specialist} allowReports={admin||!!reports.length} allowLog={!!activePlayers.length} allowGroup={!!groupPlayers.length} medical={!offline&&(admin||people.some(x=>x.perms?.nutrition))} injury={!offline&&(admin||people.some(x=>x.perms?.injuries))} archive={()=>task(async()=>{setItems(await api('archive'));M(archive)})} log={()=>{if(modal===profile&&(!p.active||!p.perms?.results))return notifyUser(t('This player is inactive','اللاعب غير نشط'));if(modal===profile&&p.active){setOptions(false);setIntent('log'+Date.now())}else log()}} batch={x=>{choose(x);notice('');M(group)}}/>
function configure(x,action){
 choose(x);modeSet(action);notice('')
 M(({create:newT,edit:t('Edit test','تعديل الاختبار'),delete:t('Delete test','حذف الاختبار'),restore:t('Restore test','استرجاع الاختبار')})[action])
}
const testOpen=modal&&[newT,t('Edit test','تعديل الاختبار'),t('Delete test','حذف الاختبار'),t('Restore test','استرجاع الاختبار')].includes(modal)
useEffect(()=>{
 if(modal===change&&!admin&&!p.perms?.edit)close()
 if(modal===newP&&!canAdd)close()
 if(modal===labels[4]&&!admin&&!p.perms?.pdf)close()
 },[data])
const profileProps={data,admin,t,task,busy,close}
return <>
<aside><div className="brand"><img src="/192.png"/><div>AA Performance<small>ABDELRHMAN ABDELKHALEK</small></div></div>
<nav>{[LayoutDashboard,Users,UserRoundCheck,ClipboardList,FileText,Gear].map((Icon,i)=>((admin||i!==2)&&(!specialist||![0,3].includes(i))&&(i!==4||admin||reports.length>0))&&<button key={i} className={page===i?'active':''} onClick={()=>leave(()=>go(i))}><Icon/>{labels[i]}</button>)}</nav>
<InstallButton t={t} place="install"/></aside>
<main><header><img src="/192.png"/><b>{labels[page]}</b><div className="grow"/>{connection}<Notifications {...{uid,t,refresh,leave,ar}} openPlayer={jumpTo}/><button onClick={()=>A(!ar)}>{ar?'EN':'عربي'}</button><button aria-label="Theme" onClick={()=>chooseTheme(dark?'light':'dark')}>{dark?<Sun/>:<Moon/>}</button><AccountMenu user={data.user} t={t} open={prefs=>leave(()=>{go(5);if(prefs)requestAnimationFrame(()=>document.getElementById('preferences')?.scrollIntoView({block:'start'}))})}><AccountImage user={data.user} avatar={avatar}/><div>{data.user.name}<small>{admin?t('Super admin','مدير النظام'):t('Coach','مدرب')}</small></div></AccountMenu></header>
<section>
{page===0?<><article><small>{date(Date.now())}</small><h1>{t('Welcome back, ','أهلًا، ')}{data.user.name.split(' ')[0]}</h1>{!people.length&&canAdd?button(newP,()=>create()):activePlayers.length?button(add,()=>log()):null}</article>
<Dashboard {...{data,people:people.filter(a=>a.active),t,ar,admin,avatar,show,go,chart,date,offline}}/></>:<div className="line"><h1>{labels[page]}</h1>{page>=4?null:page===2?button(invite,()=>{H('');M(invite)}):page===1&&canAdd?button(newP,()=>create()):page===3&&admin?!offline&&button(newT,()=>configure(null,'create')):activePlayers.length?button(add,()=>log()):null}</div>}
{page===0?null:page===5?<Settings leave={leave} key={preset} initialTab={preset} {...{data,t,ar,refresh,offline,avatar,logout}}/>:page===4?<Reports {...{people:reports,t,ar,data,pending,offline}}/>:page===1?<div className="box rosterbox"><RosterFilters people={people} value={status} onChange={filterStatus} t={t}/>
<div className="line"><h2>{page?[t('All players','كل اللاعبين'),t('Active players','اللاعبون النشطون'),t('Inactive players','اللاعبون غير النشطين')][status]:t('Recent results','أحدث النتائج')}</h2>{page?<label className="search"><Search/><input placeholder={t('Name or Player ID','الاسم أو رقم اللاعب')} value={q} onChange={e=>Q(e.target.value)}/></label>:<button className="link" onClick={()=>go(1)}>{t('All players','كل اللاعبين')}<ArrowRight/></button>}</div>
<div className="row headings"><span>{t('Player','اللاعب')}</span><span>{t('Coach','المدرب')}</span><span>{t('Latest test','آخر اختبار')}</span><span>{t('Result','النتيجة')}</span><span>{t('Trend','التطور')}</span><span>{t('Date','التاريخ')}</span></div>
{(visible.map(a=>({...a.logs[0],a}))).map(({a,j,v,time},k)=><button className="row" key={a.id} onClick={()=>show(a.i)}><span className="flex items-center gap-3">{portrait(a,avatar)}<div><b>{a.name}</b><small>{[a.code,a.club].filter(Boolean).join(' · ')}</small></div></span><span>{coaches[a.c]||t('Unassigned','بدون مدرب')}</span><span>{ts[j]?.[0]||'—'}</span><b>{v} {ts[j]?.[1]}</b><span>{chart(a.logs.filter(l=>l.j===j&&l.time<=time),j)}</span><span>{time&&date(time)}</span><ChevronRight/></button>)}
{!visible.length&&<Empty t={t} search={!!q.trim()||!!status} hint={!people.length&&!canAdd?t('Ask your admin to assign players.','اطلب من المدير إسناد لاعبين.'):''}/>}</div>:page===2?<Coaches {...{data,refresh,people,t,avatar,task,busy,show,create,offline}} assign={i=>{I(i);M(edit)}} issue={url=>{H(url);M(invite)}}/>:<Catalog key={preset+(destination?.kind==="test"?":"+destination.id:"")} initialArchive={preset===1} {...{data,date,t,people,admin,offline,avatar,log,message}} edit={configure} batch={x=>{choose(x);notice('');M(group)}}/>}
{page===1&&admin&&!offline&&<button className="archiveBtn" disabled={busy} onClick={()=>task(async()=>{setItems(await api('archive'));M(archive)})}>{archive}</button>}{pending&&<footer>{t('Unsynced results or offline','نتائج معلقة أو بدون اتصال')}</footer>}
</section></main>{!modal&&dock}
<Dialog.Root open={!!modal} onOpenChange={dismiss}><Dialog.Portal><Dialog.Overlay className="overlay"/><Dialog.Content aria-describedby={undefined} key={modal} onOpenAutoFocus={e=>{if(modal===add){e.preventDefault();e.target.querySelector('[name=value]')?.focus()}}} className={'dialog '+(modal===profile?'profilePage ':'')+([profile,change,newP].includes(modal)?'player':'')}>{modal===profile&&<PlayerTop {...{t,pos,move,connection,setActions:value=>{setOptions(value);document.querySelector(".profileScroll")?.scrollTo(0,0)},actions:options}} total={pool.length} back={()=>dismiss(false)}/>}<div className="line dialogHeading"><Dialog.Title>{modal}</Dialog.Title><Dialog.Close aria-label="Close"><X/></Dialog.Close></div>
{modal===labels[4]?<Reports {...{people:reports,t,ar,data,pending,offline}} initial={p.id}/>:testOpen?<TestForm test={selected} action={mode} {...{t,data}} close={()=>{close();refresh()}}/>:
modal===group?<GroupEntry test={selected} {...{t,people:groupPlayers,offline,avatar,result,dirtyGroup}} finish={n=>{dirtyGroup.current=false;close();notice(selected.name+' · '+n+' '+t('saved on device','تم حفظها على الجهاز'));refresh()}}/>:
modal===invite&&link?<><p>{t('Private one-time link · 24 hours. Share directly with this coach.','رابط خاص لمرة واحدة صالح ليوم واحد. شاركه مع المدرب فقط.')}</p><input readOnly value={link} onFocus={e=>e.target.select()}/><button className="link" onClick={()=>navigator.clipboard.writeText(link)}>{t('Copy','نسخ')}</button></>:
modal===archive?<Archive {...profileProps} items={items}/>:
modal===profile&&p.id?<><div className="profileScroll"><Athlete destination={destination} key={p.id+intent+JSON.stringify(p.perms)+(destination?.id||"")} {...{intent,options,leave}} report={()=>child(labels[4])} {...profileProps} {...{a:{...p,i:id},offline,avatar,ts,date,result,chart}} edit={()=>{setIntent("");child(change)}} transfer={()=>child(edit)}/></div>{dock}</>:
modal===change||modal===newP?<AthleteForm startInjury={modal===change&&intent==='injury'} {...profileProps} a={modal===change?p:null} target={target}/>:<form key={modal} onSubmit={save}>
{modal===add?<>{!people.length&&t('No assigned players','لا يوجد لاعبون مسندون')}<select required aria-label="Player" name="id" defaultValue={p.id}>{activePlayers.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select><select aria-label="Test" name="test" defaultValue={test}>{ts.map(([n,u,,archived],i)=>!archived&&<option key={i} value={i}>{n} ({u})</option>)}</select><input autoFocus inputMode="decimal" required type="number" step="any" min="0.001" name="value" placeholder={t('Result','النتيجة')}/></>:<>
{modal!==edit&&<input name="name" placeholder={t('Name','الاسم')} required pattern=".*\S.*"/>}
{modal===invite?<input name="email" type="email" placeholder="Email" required/>:<>
<h2>{p.name}</h2>{admin&&<><select required name="c" aria-label="Coach" onChange={e=>{if(modal===edit){e.target.form.elements.medical.checked=false;e.target.form.elements.medical.disabled=e.target.value==='-1'}}} defaultValue={modal===edit?p.c:target>=0?target:data.coaches.findIndex(c=>c.enabled)}><option value="-1">{t('Unassigned','بدون مدرب')}</option>{coaches.map((n,i)=><option disabled={!data.coaches[i].enabled} key={i} value={i}>{n}</option>)}</select><label><input type="checkbox" name="medical" disabled={p.c===-1} defaultChecked={!!p.medical}/> {t('Coach can view medical notes','السماح للمدرب بقراءة الملاحظات الطبية')}</label></>}</>}</>}
<button disabled={busy} className="primary">{busy?t("Saving…","جارٍ الحفظ…"):t('Save','حفظ')}</button></form>}
</Dialog.Content></Dialog.Portal></Dialog.Root></>}
createRoot(document.getElementById('root')).render(guest?<Guest Performance={Performance}/> :<><InstallSheet skip={isInvitation}/><Gate>{props=><App key={props.data.user.id} {...props}/>}</Gate></>)



