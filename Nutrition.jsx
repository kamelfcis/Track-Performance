import BodyHistory from './BodyHistory.jsx'
import {bodyDay} from './body-trend.mjs'
import React,{useState,useEffect} from 'react'
import {Apple,Activity,NotebookPen,HeartPulse,Paperclip,Pill,Target,Utensils,Download,Trash2,Save} from 'lucide-react'
import {api} from './auth.jsx'
import {ask,notifyUser} from './feedback.jsx'
import {metrics,medicalNutrition,nutritionText,calculateBMI} from './nutrition-fields.mjs'
import './nutrition.css'

async function download(f,t,path,viewer){
 try{
 const r=await fetch(viewer?'/api/viewer/read':'/api/'+path+'/files/'+f.id,viewer?{method:'POST',headers:{'X-AA':'1','Content-Type':'application/json'},body:JSON.stringify({viewer,planFile:f.id})}:{cache:'no-store'})
 if(!r.ok)throw Error()
 const url=URL.createObjectURL(await r.blob()),link=document.createElement('a')
 link.href=url;link.download=f.filename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
 }catch{notifyUser(t('File unavailable. Check access and connection.','الملف غير متاح. تحقق من الصلاحية والاتصال.'))}
}
function FileRow({f,t,path,viewer,remove}){
 return <div className="nutFile"><button type="button" onClick={()=>download(f,t,path,viewer)}><Download size={17}/><bdi>{f.filename} · {Math.ceil(f.bytes/1024)} KB</bdi></button>
 {remove&&<button type="button" aria-label={t('Remove file','حذف ملف')} onClick={()=>remove(f)}><Trash2 size={16}/></button>}</div>
}
export function SharedPlan({plan,viewer,t}){
 return <section className="sharedPlan"><h2>{t('Nutrition Plan','النظام الغذائي')}</h2>
 {plan.text&&<p dir="auto">{plan.text}</p>}
 {plan.files.map(f=><FileRow key={f.id} {...{f,t,viewer}}/>)}
 {!plan.text&&!plan.files.length&&<small>{t('No plan yet','لم يُضف نظام بعد')}</small>}</section>
}
export default function Nutrition({focus,a,t,uid,storage,onPlanChange}){
 const [day,setDay]=useState(bodyDay),[record,recording]=useState(false)
 const path='athletes/'+a.id+'/nutrition'
 const [data,set]=useState(null),[busy,lock]=useState(false),[message,msg]=useState(''),[tick,reload]=useState(0),[dirty,mark]=useState(false)
 const dirtyRef=React.useRef(false);dirtyRef.current=dirty
 useEffect(()=>{
 let ignore=false
 msg('')
 api(path).then(r=>{
 if(ignore)return
 const details=r.revision?r.details:a.perms.body?{weight:a.bio?.weight||'',height:a.bio?.height||''}:{}
 set(current=>current&&current.revision>r.revision?current:current&&dirtyRef.current?{...current,files:r.files}:{...r,details})
 }).catch(()=>{if(!ignore)msg(t('Unable to load nutrition','تعذر تحميل بيانات التغذية'))})
 return ()=>{ignore=true}
 },[path,tick,a.stamp,a.perms.body])
 useEffect(()=>{
 if(!data||busy||a.nutRevision==null||data.revision>=a.nutRevision)return
 if(dirty)msg(t('Nutrition changed. Your draft is preserved.','حصل تعديل في التغذية. مسودتك محفوظة في الشاشة.'))
 },[a.nutRevision,busy,dirty,a.stamp])
 useEffect(()=>{
 if(!data||!focus)return
 const root=document.querySelector('.nutrition')
 const el=focus==='files'?root?.querySelector('.nutFiles'):root?.elements.namedItem(focus)
 const details=el?.closest?.('details')
 if(details){details.open=true;requestAnimationFrame(()=>details.scrollIntoView({block:'start'}))}
 },[!!data,focus])
 if(!data)return <div role="status">{message?<button onClick={()=>reload(tick+1)}>{message} · {t('Retry','إعادة المحاولة')}</button>:t('Loading…','جاري التحميل…')}</div>
 const d=data.details
 const bind=k=>({name:k,value:d[k]??'',onChange:e=>{if(metrics.some(([x])=>x===k))recording(true);set({...data,details:{...d,[k]:e.target.value}});mark(true);msg('')}})
 async function run(fn){
 if(busy)return
 lock(true);msg('')
 try{await fn()}catch(e){msg(e.status===409?t('Record changed. Reload before editing again.','تغير السجل. أعد تحميله قبل التعديل.'):e.status===413?t('Limit reached: 10 MB per file, 20 MB per plan, 50 files total.','الحد ١٠ ميجا للملف، و٢٠ ميجا للنظام، و٥٠ ملفًا إجمالًا.'):t('Check your access, connection and entries.','راجع الصلاحية والاتصال والبيانات.'))}
 finally{lock(false)}
 }
 function save(e){
 e.preventDefault()
 run(async()=>{
 const next=await api(path,{details:d,measureDay:record?day:null,revision:data.revision,version:a.version},uid)
 set({...data,...next});recording(false);setDay(bodyDay());mark(false);msg(t('Nutrition saved','تم حفظ التغذية'));onPlanChange()
 })
 }
 async function remove(f){
 if(!await ask(t('Remove this file? ','حذف هذا الملف؟ ')+f.filename))return
 run(async()=>{
 await api(path+'/remove',{version:a.version,file:f.id},uid)
 set({...data,files:data.files.filter(x=>x.id!==f.id)})
 if(f.purpose==='plan')onPlanChange()
 })
 }
 function upload(file,purpose){
 if(!file)return
 run(async()=>{
 if(file.size>10485760)throw {status:413}
 const r=await fetch('/api/'+path+'/files?'+new URLSearchParams({name:file.name,purpose,version:a.version}),{method:'POST',headers:{'X-AA':'1','X-User':uid,'Content-Type':file.type},body:file})
 if(!r.ok)throw {status:r.status}
 const f=await r.json()
 set({...data,files:[f,...data.files]});if(purpose==='plan')onPlanChange()
 msg(t('File uploaded','تم رفع الملف'))
 })
 }
 const files=purpose=><div className="nutFiles">
 {storage?<label><Paperclip size={17}/>{purpose==='plan'?t('Attach plan file','إرفاق ملف النظام'):t('Upload private file','رفع ملف خاص')}
 <input data-purpose={purpose} type="file" accept="image/png,image/jpeg,application/pdf" onChange={e=>{upload(e.target.files[0],purpose);e.target.value=''}}/></label>:<small>{t('Storage unavailable','التخزين غير متاح')}</small>}
 <small>JPG · PNG · PDF · 10 MB</small>{data.files.filter(f=>f.purpose===purpose).map(f=><FileRow key={f.id} {...{f,t,path,remove}}/>)}</div>
 const text=k=>{
 const [,en,ar]=nutritionText.find(f=>f[0]===k)
 return <label key={k}>{t(en,ar)}<textarea dir="auto" rows={k==='plan'?8:2} maxLength={k==='plan'?12000:2000} {...bind(k)}/></label>
 }
 const group=(Icon,title,content,open=false)=><details open={open||undefined}><summary><Icon size={18}/>{title}</summary><div>{content}</div></details>
 const h=a.health||{}
 const ref=[h.conditions,h.allergies,h.medications,...(h.injuries||[]).map(r=>r.name),...(h.history||[]).map(r=>r.description)].filter(Boolean)
 return <form data-unsaved={dirty} aria-busy={busy} onSubmit={save} className="nutrition">
 <fieldset disabled={busy}>
 {group(Activity,t('Body Composition (InBody)','تكوين الجسم (InBody)'),<>
 <BodyHistory key={data.history.length} rows={data.history} t={t}/>
 <fieldset disabled={!a.perms.body}><label>{t('Measurement date','تاريخ القياس')}<input type="date" name="measureDay" min="1900-01-01" max={bodyDay()} required value={day} onChange={e=>setDay(e.target.value)}/></label>
 <small>{t('Review all values before saving. Changes add a new record without replacing earlier readings.','راجع القيم قبل الحفظ. تعديل القياسات يضيف سجلًا جديدًا ولا يستبدل السابق.')}</small>
 <div className="nutMetrics">{metrics.map(([k,en,ar,unit])=><label key={k}>{t(en,ar)} · {unit}
 {k==='bmi'?<output>{calculateBMI(d)||'—'}</output>:<input type="number" step="any" min={['weight','height'].includes(k)?0.01:0} max={k==='pbf'?100:1000} inputMode="decimal" {...bind(k)}/>}</label>)}</div>
 <button className="primary" type="submit" disabled={!metrics.some(([k])=>k!=='bmi'&&d[k])} onClick={()=>recording(true)}>{t('Save new measurement','حفظ قياس جديد')}</button>
 <small>{t('Height and weight start from the profile. Changes here apply to InBody only.','الطول والوزن يبدأوا من الملف، والتعديل هنا خاص بقياسات InBody.')}</small></fieldset></>,true)}
 <fieldset disabled={!a.perms.manage}>
 {group(NotebookPen,t('Observations','الملاحظات'),text('observations'))}
 {group(HeartPulse,t('Medical Case & History','الحالة والتاريخ الطبي'),<>{ref.length>0&&<aside><b>{t('From player profile','من ملف اللاعب')}</b><p>{ref.join(' · ')}</p></aside>}{medicalNutrition.map(([k])=>text(k))}</>)}
 {group(Paperclip,t('Private files','الملفات الخاصة'),<><small>{t('Never included in player links or reports.','لا تظهر في الروابط أو التقارير.')}</small>{files('private')}</>)}
 {group(Pill,t('Supplements & Medications','المكملات والأدوية'),<>{text('supplements')}{text('medications')}</>)}
 {group(Apple,t('Food Preferences','التفضيلات الغذائية'),text('preferences'))}
 {group(Target,t('Nutritional Goals','الأهداف الغذائية'),text('goals'))}
 {group(Utensils,t('Nutrition Plan','النظام الغذائي'),<>{text('plan')}<small>{t('Only this text and the files below can be shared. Changes revoke existing plan links. Files upload immediately.','يمكن مشاركة هذا النص والملفات أدناه فقط. تعديلها يلغي روابط النظام السابقة. الملفات تُرفع فورًا.')}</small>{files('plan')}</>)}
 </fieldset>
 </fieldset><div className="nutSave"><span role="status">{message||(dirty?t('Unsaved changes','تعديلات غير محفوظة'):data.updated?new Date(data.updated).toLocaleDateString(t('en-GB','ar-EG')):'')}</span>
 {dirty&&data.revision<a.nutRevision&&<button type="button" disabled={busy} onClick={async()=>{if(await ask(t('Discard your draft and load the latest values?','تجاهل المسودة وتحميل أحدث القيم؟'))){mark(false);recording(false);setDay(bodyDay());reload(n=>n+1)}}}>{t('Load latest','تحميل الأحدث')}</button>}
 <button type="submit" disabled={busy||!a.perms.manage} className="primary"><Save size={16}/>{busy?t('Saving…','جاري الحفظ…'):t('Save nutrition','حفظ التغذية')}</button></div>
 </form>
}
