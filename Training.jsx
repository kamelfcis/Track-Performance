import React,{useState,useEffect} from 'react'
import {ChevronLeft,ChevronRight,Pencil,Trash2,Plus,CheckCircle2} from 'lucide-react'
import {api} from './auth.jsx'
import {ask} from './feedback.jsx'
import './training.css'

const day=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
const shift=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n)
export default function Training({focus,a,data,t,date,weekly}){
 const [anchor,setAnchor]=useState(()=>/^\d{4}-\d\d-\d\d$/.test(focus)?new Date(focus+'T12:00:00'):new Date()),[rows,setRows]=useState(null),[draft,edit]=useState(null)
 const [error,warn]=useState(''),[busy,lock]=useState(false),[tick,reload]=useState(0)
 const year=anchor.getFullYear(),month=anchor.getMonth()
 const first=weekly?shift(anchor,-((anchor.getDay()+1)%7)):new Date(year,month,1)
 const last=weekly?shift(first,6):new Date(year,month+1,0)
 const from=day(first),to=day(last),kind=weekly?'session':'goal',path='athletes/'+a.id+'/training'
 const failed=t('Could not load data.','تعذر تحميل البيانات.')
 useEffect(()=>{
 let ignore=false
 if(!draft){setRows(null);warn('')}
 api(path+'?kind='+kind+'&from='+from+'&to='+to).then(r=>{if(!ignore)setRows(r)}).catch(()=>{if(!ignore)warn(failed)})
 return ()=>{ignore=true}
 },[path,from,to,tick,a.stamp])
 const week=rows?.[0],p=week?.payload
 const start=r=>{warn('');edit({id:r?.id,revision:r?.revision,completed:0,missed:0,reason:'',notes:'',test:'',text:'',target:'',done:false,...r?.payload})}
 const field=(name)=>({value:draft[name],onChange:e=>edit({...draft,[name]:e.target.value})})
 async function save(d,action='save'){
 if(busy||!a.active)return
 if(action==='remove'&&!await ask(t('Delete this entry?','حذف هذا السجل؟')))return
 lock(true);warn('')
 try{
 await api(path,{...d,kind,action,day:from,version:a.version,completed:Number(d.completed),missed:Number(d.missed),target:Number(d.target)},data.user.id)
 edit(null);reload(n=>n+1)
 }catch(e){warn(e.status===409?t('Entry already exists or changed. Reload to review.','السجل موجود أو اتغير. أعد التحميل للمراجعة.'):t('Check your entries and connection.','راجع البيانات والاتصال.'))}
 finally{lock(false)}
 }
 function tools(r){
 return a.active&&<div className="tools">
 <button disabled={busy} aria-label={t('Edit','تعديل')} onClick={()=>start(r)}><Pencil size={16}/></button>
 <button disabled={busy} aria-label={t('Delete','حذف')} onClick={()=>save(r,'remove')}><Trash2 size={16}/></button></div>
 }
 function goal(r){
 const v=r.payload,test=data.tests.find(x=>x.id===v.test)
 const scores=test?a.logs.filter(l=>l.test===v.test&&day(new Date(l.time))>=from&&day(new Date(l.time))<=to).map(l=>l.v):[]
 const best=scores.length?scores.reduce((x,y)=>test.up?Math.max(x,y):Math.min(x,y)):null
 const achieved=test?best!==null&&(test.up?best>=v.target:best<=v.target):v.done
 return <div className="item" key={r.id}>
 <div className="split"><b>{test?test.name:v.text}</b>{tools(r)}</div>
 {test?<><span>{t('Target','الهدف')} {test.up?'≥':'≤'} {v.target} {test.unit}</span>
 <small>{t('Best this month','أفضل نتيجة في الشهر')} · {best===null?'—':best+' '+test.unit}</small>
 {best!==null&&<progress max={1} value={Math.min(1,test.up?best/v.target:v.target/best)}/>}
 <span>{achieved?t('Achieved','تم تحقيق الهدف'):t('In progress','قيد التنفيذ')}</span></>:<label><input type="checkbox" style={{width:'auto'}} disabled={busy||!a.active} checked={v.done} onChange={()=>save({id:r.id,revision:r.revision,...v,done:!v.done})}/> {t('Completed','تم الإنجاز')}</label>}
 </div>
 }
 const move=n=>setAnchor(weekly?shift(first,n*7):new Date(year,month+n,1))
 const completed=t('Completed Sessions','الحصص المكتملة'),missed=t('Missed Sessions','الحصص الفائتة')
 const reason=t('Reasons for missed sessions','أسباب غياب الحصص'),notes=t('Weekly notes','ملاحظات الأسبوع')
 return <section className="training">
 <div className="period">
 <button disabled={busy||!!draft||from<='2000-01-01'} aria-label={t('Previous','السابق')} onClick={()=>move(-1)}><ChevronLeft/></button>
 <b>{weekly?date(first)+' – '+date(last):first.toLocaleDateString(t('en-GB','ar-EG'),{month:'long',year:'numeric'})}</b>
 <button disabled={busy||!!draft||to>='2099-12-31'} aria-label={t('Next','التالي')} onClick={()=>move(1)}><ChevronRight/></button>
 </div>
 {error&&<div role="alert">{error} <button onClick={()=>reload(n=>n+1)}>{t('Reload','تحديث')}</button></div>}
 {!rows&&!error&&<p role="status">{t('Loading…','جاري التحميل…')}</p>}
 {rows&&weekly&&<div className="summaryPair"><div><span>{completed}</span><strong>{p?.completed??'—'}</strong></div><div><span>{missed}</span><strong>{p?.missed??'—'}</strong></div></div>}
 {rows&&(!draft||!a.active)&&<>
 {weekly&&week&&<div className="item"><div className="split"><b>{t('Weekly summary','ملخص الأسبوع')}</b>{tools(week)}</div>
 {p.missed>0&&<><small>{reason}</small><p>{p.reason}</p></>}
 {p.notes&&<><small>{notes}</small><p>{p.notes}</p></>}</div>}
 {!weekly&&rows.map(goal)}
 {!rows.length&&<small>{weekly?t('No log for this week','لم يتم تسجيل هذا الأسبوع'):t('No goals this month','لا توجد أهداف لهذا الشهر')}</small>}
 {a.active&&(!weekly||!week)&&<button className="primary" disabled={busy} onClick={()=>start()}><Plus/>{weekly?t('Log week','تسجيل الأسبوع'):t('Add goal','إضافة هدف')}</button>}
 </>}
 {draft&&a.active&&<form onSubmit={e=>{e.preventDefault();save(draft)}}>
 {weekly?<>{[['completed',completed],['missed',missed]].map(([key,label])=><label key={key}>{label}<input required type="number" min="0" max="999" name={key} inputMode="numeric" {...field(key)}/></label>)}
 {Number(draft.missed)>0&&<label>{reason} *<textarea required name="reason" maxLength={1000} {...field('reason')}/></label>}
 <label>{notes}<textarea name="notes" maxLength={1000} {...field('notes')}/></label></>:<>
 <label>{t('Goal type','نوع الهدف')}<select name="test" {...field('test')}><option value="">{t('Written goal','هدف مكتوب')}</option>
 {data.tests.filter(x=>!x.archived||x.id===draft.test).map(x=><option key={x.id} value={x.id} disabled={rows.some(r=>r.id!==draft.id&&r.payload.test===x.id)}>{x.name} ({x.unit})</option>)}</select></label>
 {draft.test?<label>{t('Target value','القيمة المستهدفة')}<input type="number" required min="0.001" max="10000000" step="any" inputMode="decimal" name="target" {...field('target')}/></label>:<label>{t('Goal','الهدف')}<textarea required name="text" maxLength={300} {...field('text')}/></label>}
 </>}
 <div className="split"><button type="button" disabled={busy} onClick={()=>{edit(null);warn('')}}>{t('Cancel','إلغاء')}</button><button type="submit" className="primary" disabled={busy}><CheckCircle2/>{busy?t('Saving…','جاري الحفظ…'):t('Save','حفظ')}</button></div>
 </form>}
 </section>
}
