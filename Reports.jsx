import {request} from './transport.mjs'
import {Visibility} from './Visibility.jsx'
import {defaults} from './visibility.mjs'
import React,{useState} from 'react'
import {Download,FileText,LoaderCircle,Users} from 'lucide-react'
const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'})
const date=ms=>day.format(ms)
export function Empty({t,search=false,hint}){
 return <div className="emptylist"><Users/><b>{search?t('No matching players','لا توجد نتائج للبحث'):t('No players yet','لا يوجد لاعبون')}</b>{hint&&<small>{hint}</small>}</div>
}
export default function Reports({people,t,ar,data,offline,initial,pending}){
 const [id,I]=useState(initial||''),[range,R]=useState(30),[lang,L]=useState(ar?'ar':'en'),[busy,B]=useState(false),[error,E]=useState('')
 const [visibility,setVisibility]=useState(defaults)
 const today=date(Date.now())
 const back=n=>new Date(Date.parse(today)-(n-1)*86400000).toISOString().slice(0,10)
 const [start,S]=useState(back(30)),[end,F]=useState(today)
 const a=people.find(p=>p.id===id)
 const from=range===-1?start:range?back(range):visibility.includes('inbody')?'1900-01-01':a?.logs.length?date(a.logs.at(-1).time):today
 const to=range===-1?end:today
 const valid=from&&to&&from<=to&&to<=today
 const logs=a?.logs.filter(l=>date(l.time)>=from&&date(l.time)<=to)||[]
 async function submit(e){
 e.preventDefault()
 if(!a||busy||offline||!valid)return
 B(true);E('')
 try{
 const r=await request('/api/reports/'+a.id,{method:'POST',headers:{'X-AA':'1','X-User':data.user.id,'Content-Type':'application/json'},body:JSON.stringify({from,to,lang,visibility}),cache:'no-store'})
 if(!r.ok||!r.headers.get('content-type')?.includes('application/pdf'))throw Error(String(r.status))
 const url=URL.createObjectURL(await r.blob()),link=document.createElement('a')
 link.href=url;link.download='TrackPlayer-'+(visibility.includes('identity')?a.name:'report').replace(/[^\p{L}\p{N}-]/gu,'_')+'-'+from+'-'+to+'.pdf'
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
 }catch(err){E(['401','403','409'].includes(err.message)?t('Access changed. Refresh your roster.','الصلاحيات اتغيرت. حدّث قائمة اللاعبين.'):t('Unable to generate the report. Try again shortly.','تعذر إصدار التقرير. حاول مرة تانية.'))}finally{B(false)}
 }
 if(!people.length)return <div className="box"><Empty t={t}/></div>
 return <div className="reportwrap">
 <form onSubmit={submit} className="reportform">
 {!initial&&<label>{t('Player','اللاعب')}<select required name="athlete" value={a?.id||''} onChange={e=>{I(e.target.value);setVisibility(defaults);E('')}}><option value="">{t('Choose a player','اختر لاعبًا')}</option>{people.map(p=><option value={p.id} key={p.id}>{p.name} · {p.club}</option>)}</select></label>}
 <div><b>{t('Report period','فترة التقرير')}</b><div className="reportperiod">{[30,90,0,-1].map(n=><button type="button" key={n} aria-pressed={range===n} onClick={()=>R(n)}>{n>0?n+t(' days',' يوم'):n===0?t('All time','كل المدة'):t('Custom','مخصص')}</button>)}</div></div>
 {range===-1&&<div className="daterange"><label>{t('From','من')}<input required min="1900-01-01" max={today} type="date" name="from" value={start} onChange={e=>S(e.target.value)}/></label><label>{t('Through','إلى')}<input required min={start} max={today} type="date" name="to" value={end} onChange={e=>F(e.target.value)}/></label></div>}
 <label>{t('PDF language','لغة التقرير')}<select name="language" value={lang} onChange={e=>L(e.target.value)}><option value="en">English</option><option value="ar">العربية</option></select></label>
 <div className="reportsummary"><FileText/><div><b>{a?.name||'AA Performance'}</b><small dir="ltr">{from} — {to}</small>{a&&valid&&<small>{logs.length} {t('results','نتيجة')} · {new Set(logs.map(l=>l.test)).size} {t('tests','اختبار')}</small>}</div></div>
 {a&&<Visibility t={t} value={visibility} set={setVisibility} medical={!!a.perms?.medical} nutrition={!!a.perms?.nutrition} disabled={busy}/>}
 <small>{t('Selected weeks include full totals. Dates use Cairo time.','الأسابيع المتداخلة تشمل الإجماليات بالكامل. التواريخ بتوقيت القاهرة.')}</small>
 {visibility.includes('results')&&a&&valid&&!logs.length&&!offline&&<small>{t('No results in this period. Any goals and weekly logs will still appear.','لا توجد نتائج في الفترة دي. الأهداف وسجلات التدريب المتاحة هتظهر في التقرير.')}</small>}
 {offline?<b>{t('Reconnect to download.','اتصل بالإنترنت لتحميل التقرير.')}</b>:pending&&<small>{t('Some results have not synced yet.','بعض النتائج لم تتم مزامنتها بعد.')}</small>}
 {!valid&&<span className="danger">{t('Check the date range.','راجع تاريخ البداية والنهاية.')}</span>}
 <button className="primary" type="submit" disabled={offline||busy||!a||!valid||!visibility.length}>{busy?<><LoaderCircle className="spin"/>{t('Preparing PDF…','جارٍ تجهيز التقرير…')}</>:<><Download/>{t('Download PDF','تحميل التقرير PDF')}</>}</button>
 {error&&<p role="alert" className="danger">{error}</p>}
 </form></div>
}
