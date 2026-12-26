import BodyHistory from './BodyHistory.jsx'
import {SharedPlan} from './Nutrition.jsx'
import {Visibility} from './Visibility.jsx'
import {defaults,displayBlock,sections} from './visibility.mjs'
import {ask,notifyUser} from './feedback.jsx'
import React,{useState,useEffect} from 'react'
import {Share2,LockKeyhole,Copy,Clock3,LoaderCircle,ShieldCheck,MessageCircle,Plus} from 'lucide-react'
import {api} from './auth.jsx'
import './share.css'

import {whatsAppNumber,positionName} from './player-data.mjs'
export function Share({a,t,uid,log,report}){
 const [open,O]=useState(false),[minutes,M]=useState(15),[state,S]=useState({}),[busy,B]=useState(false),[error,E]=useState(''),[copied,C]=useState(false)
 const [visibility,setVisibility]=useState(defaults)
 const phone=whatsAppNumber(a.bio),{active,link}=state
 async function act(action){
 if(busy)return
 B(true);E('');C(false)
 try{const result=await api('share/'+a.id,{action,minutes,visibility,version:a.version,revision:a.revision},uid)
 S(result)
 if(result.active)M(result.active.minutes)
 }catch{E(t('Unable to update. Refresh the profile and retry.','تعذر التحديث. حدّث الملف وحاول تاني.'))}finally{B(false)}
 }
 useEffect(()=>{
 if(!open||!active)return
 const update=async()=>{try{
 const r=await api('share/'+a.id,{action:'status'},uid)
 S(prev=>prev.active===active&&(!r.active||r.active.expires!==active.expires||r.active.opened!==active.opened)?r:prev)
 }catch{}}
 const timer=setInterval(update,15000)
 window.addEventListener('focus',update)
 return ()=>{clearInterval(timer);window.removeEventListener('focus',update)}
 },[open,active,a.id,uid])
 const msg=t('Your private AA Performance profile. Open once within 24 hours. Viewing time: ','ملفك الخاص من AA Performance. افتحه مرة واحدة خلال ٢٤ ساعة. مدة العرض ')+minutes+t(' min.',' دقيقة.')+'\n'+link
 return <><div className="sharetools">
 {log&&<button className="primary" onClick={()=>log(a.i)}><Plus/>{t('Log result','سجّل نتيجة')}</button>}
 {a.perms?.share&&<button aria-expanded={open} onClick={()=>{if(!open&&!link)act('status');O(!open)}}>{phone?<MessageCircle className="waicon"/>:<Share2/>}{t('Share','مشاركة')}</button>}
 {a.perms?.pdf&&<button onClick={report}>{t('PDF report','تقرير PDF')}</button>}</div>
 {open&&<section className="sharebox">
 <strong><ShieldCheck/>{t('Private profile · Read only','ملف خاص · عرض فقط')}</strong>
 <small>{t('Opens once within 24 hours. Each link keeps its own selection.','يفتح مرة واحدة خلال ٢٤ ساعة. الاختيارات محفوظة مع الرابط.')}</small>
 {!link?<Visibility t={t} value={visibility} set={setVisibility} medical={!!a.perms?.medical} nutrition={!!a.perms?.nutrition} disabled={busy}/>:<small>{visibility.map(k=>t(...sections[k])).join(' · ')}</small>}
 {active&&<p>{active.opened?t('Viewing until ','المشاهدة حتى '):t('Unused · open by ','لم يُفتح · صالح حتى ')}{new Date(active.expires).toLocaleString()} · {active.minutes} {t('min','د')}</p>}
 {busy?<span role="status"><LoaderCircle className="spin"/></span>:link?<><input aria-label="Private URL" dir="ltr" value={link} readOnly onFocus={e=>e.target.select()}/>
 <div className="sharerow">{phone&&<a className="whats" target="_blank" rel="noopener noreferrer" href={'https://wa.me/'+phone+'?text='+encodeURIComponent(msg)}><MessageCircle/> WhatsApp <b dir="ltr">+{phone}</b></a>}
 <button onClick={async()=>{try{await navigator.clipboard.writeText(link);C(true)}catch{E(t('Select the link to copy manually','حدد الرابط لنسخه يدويًا'))}}}><Copy/>{copied?t('Copied','تم النسخ'):t('Copy','نسخ')}</button></div></>:<>
 <b>{t('Minutes after opening','دقائق المشاهدة بعد الفتح')}</b>
 <div className="sharetimes">{[5,15,30,60].map(n=><button key={n} aria-pressed={minutes===n} onClick={()=>M(n)}>{n}</button>)}</div>
 <button className="primary issue" disabled={!visibility.length} onClick={async()=>{if(!active||await ask(t('End previous access and create a new link?','إنهاء الوصول السابق وإصدار رابط جديد؟')))act('issue')}}><Share2/>{active?t('Replace link','استبدال الرابط'):t('Create one-time link','إنشاء رابط لمرة واحدة')}</button></>}
 {!phone&&<small>{t('Add a mobile number with country code for WhatsApp, or copy the link.','أضف رقم الموبايل بمفتاح الدولة لواتساب أو انسخ الرابط.')}</small>}
 {active&&<button disabled={busy} className="danger cancelshare" onClick={()=>act('revoke')}>{t('Revoke access','إلغاء الوصول')}</button>}
 {error&&<p role="alert">{error}</p>}</section>}</>
}

const key=new URLSearchParams(location.hash.slice(1)).get('view')
export const guest=location.hostname==='view.trackplayer.abdelrhmanabdelkhalek.com'||key!==null||location.hash==='#profile'
if(guest)history.replaceState(null,'','/#profile')
const attempt=guest?Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join(''):null
export function Guest({Performance}){
 const [ar,A]=useState((localStorage.lang||navigator.language).startsWith('ar')),[viewer,V]=useState(key===null?sessionStorage.tpview:null),[data,D]=useState(null),[busy,B]=useState(false),[error,E]=useState(false),[left,L]=useState(0),[photo,P]=useState('')
 const t=(en,arabic)=>ar?arabic:en
 function end(){sessionStorage.removeItem('tpview');D(null);P('');V(null);E(true)}
 async function start(){
 B(true)
 try{const {viewer}=await api('viewer/open',{key,attempt});sessionStorage.tpview=viewer;V(viewer)}catch{end()}finally{B(false)}
 }
 useEffect(()=>{
 document.documentElement.dir=ar?'rtl':'ltr'
 document.documentElement.lang=ar?'ar':'en'

 },[ar])
 useEffect(()=>{
 if(!viewer)return
 let stopped=false,until=0,url,last=Date.now()
 const check=async(light=false)=>{
 try{
 const r=await api('viewer/read',{viewer,check:light})
 if(stopped)return
 last=Date.now();until=last+r.remaining;L(Math.ceil(r.remaining/1000))
 if(!light){
 D(r)
 if(r.photo)fetch('/api/viewer/read',{method:'POST',headers:{'Content-Type':'application/json','X-AA':'1'},body:JSON.stringify({viewer,photo:true})}).then(r=>r.ok?r.blob():null).then(blob=>{if(blob&&!stopped){url=URL.createObjectURL(blob);P(url)}}).catch(()=>{})
 }
 }catch{if(!stopped)end()}
 }
 check()
 const timer=setInterval(()=>{if(until){const remain=Math.ceil((until-Date.now())/1000);if(remain<=0||Date.now()-last>25000)end();else L(remain)}},1000)
 const poll=setInterval(()=>check(true),12000)
 const resume=()=>{if(document.visibilityState==='visible'){if(until&&Date.now()>=until)end();else check(true)}}
 document.addEventListener('visibilitychange',resume)
 window.addEventListener('offline',end)
 return ()=>{stopped=true;clearInterval(timer);clearInterval(poll);document.removeEventListener('visibilitychange',resume);window.removeEventListener('offline',end);if(url)URL.revokeObjectURL(url)}
 },[viewer])
 const tests=[],logs=data?.logs.map((l,id)=>{let j=tests.findIndex(x=>x[5]===l.test);if(j<0)j=tests.push([l.name,l.unit,l.up,false,null,l.test])-1;return {...l,id,j}})
 return <div className="guest"><div className="guestbrand"><img src="/192.png" width="38" alt=""/>AA Performance<button onClick={()=>A(!ar)}>{ar?'EN':'عربي'}</button></div>
 {data?<><div className="playerbanner">{photo&&<img src={photo} alt=""/>}<div><h2>{data.name||t('Player','لاعب')}</h2>{[data.code,data.number&&'#'+data.number,positionName(data.position,t('en','ar')),data.club].filter(Boolean).join(' · ')}</div></div>
 <div className="guestbar"><Clock3/><strong dir="ltr">{Math.floor(left/60)}:{String(left%60).padStart(2,'0')}</strong>{t('remaining','متبقي')}<button onClick={()=>{api('viewer/close',{viewer}).catch(()=>{});end()}}>{t('Close','إغلاق')}</button></div>
 {data.inbody&&<BodyHistory rows={data.inbody} t={t}/>}
 {data.plan&&<SharedPlan plan={data.plan} viewer={viewer} t={t}/>}
 {data.blocks?.length>0&&<div className="guestFields">{data.blocks.map((block,i)=><section key={i}><b>{t(...sections[block.key])}</b>{displayBlock(block,t).map(([label,value])=><div key={label}><small>{label}</small><bdi>{value}</bdi></div>)}</section>)}</div>}
 {(!data.visibility||data.visibility.includes('results'))&&<><h2>{t('Your performance','تطور أدائك')}</h2>
 {logs.length?<Performance a={{logs}} ts={tests} t={t} chart={()=>null} date={x=>new Date(x).toLocaleDateString(ar?'ar-EG':'en-GB')}/>:<p>{t('No results yet','لم تُسجل نتائج بعد')}</p>}</>}<SharedTraining rows={data.training||[]} t={t} visibility={data.visibility}/></>:<section className="guestintro"><LockKeyhole/>
 {error||(!key&&!viewer)?<><h2>{t('Access ended','انتهى الوصول')}</h2><p>{t('This session is unavailable. Ask your coach for a new link.','الجلسة غير متاحة. اطلب رابطًا جديدًا من مدربك.')}</p></>:viewer?<LoaderCircle className="spin"/>:<><h2>{t('Your performance profile','ملف أدائك الرياضي')}</h2><p>{t('A private, read-only view of your results. This link works once. Your timer starts when you open the profile.','شاهد نتائجك وتطورك بشكل خاص. الرابط لمرة واحدة والوقت بيبدأ لما تضغط عرض ملفي.')}</p><button className="primary" disabled={busy} onClick={start}>{busy?<LoaderCircle className="spin"/>:<ShieldCheck/>}{t('View my profile','عرض ملفي')}</button></>}
 </section>}</div>
}
function SharedTraining({rows,t,visibility}){
 const [mode,set]=useState(visibility&&!visibility.includes('goals')?'session':'goal')
 const [period,select]=useState('')
 const list=rows.filter(x=>x.kind===mode)
 const dates=[...new Set(list.map(x=>x.day))]
 const format=(day,month=false)=>new Date(day+'T12:00Z').toLocaleDateString(t('en-GB','ar-EG'),{month:'short',year:'numeric',day:month?undefined:'numeric',timeZone:'UTC'})
 const label=x=>mode==='goal'?format(x,true):format(x)+' – '+format(list.find(v=>v.day===x).end)
 if(visibility&&!visibility.includes('goals')&&!visibility.includes('weekly'))return null
 return <section className="training sharedTraining">
 <div className="athnav">{[['goal',t('Monthly Goals','الأهداف الشهرية')],['session',t('Weekly Training Log','سجل التدريب الأسبوعي')]].filter(([key])=>!visibility||visibility.includes(key==='goal'?'goals':'weekly')).map(([key,title])=><button key={key} aria-pressed={key===mode} onClick={()=>{set(key);select('')}}>{title}</button>)}</div>
 {!dates.length?<small>{t('No entries yet','لا توجد سجلات بعد')}</small>:<select aria-label={t('Period','الفترة')} value={period||dates[0]} onChange={e=>select(e.target.value)}>{dates.map(d=><option key={d} value={d}>{label(d)}</option>)}</select>}
 {list.filter(r=>r.day===(period||dates[0])).map((r,i)=><div className="item" key={i}>
 {mode==='goal'?<><b>{r.text||r.name}</b>{r.target!=null&&<span>{t('Target','الهدف')} {r.up?'≥':'≤'} {r.target} {r.unit} {r.best!==undefined&&<>· {t('Best','الأفضل')} {r.best??'—'} {r.unit}</>}</span>}<small>{r.done===undefined?null:r.done?t('Achieved','تم تحقيق الهدف'):t('In progress','قيد التنفيذ')}</small></>:<>
 <div className="summaryPair"><div>{t('Completed Sessions','الحصص المكتملة')}<strong>{r.completed}</strong></div><div>{t('Missed Sessions','الحصص الفائتة')}<strong>{r.missed}</strong></div></div>
 {r.reason&&<p><b>{t('Reasons','أسباب الغياب')}</b> · {r.reason}</p>}{r.notes&&<p><b>{t('Weekly notes','ملاحظات الأسبوع')}</b> · {r.notes}</p>}</>}
 </div>)}
 </section>
}
