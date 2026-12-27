import {metrics,nutritionText} from './nutrition-fields.mjs'
import Nutrition from './Nutrition.jsx'
import {ProfileFields,Injuries,extra,displayValue} from './ProfileFields.jsx'
import Training from './Training.jsx'
import {PlayerStatus} from './PlayerStatus.jsx'
import {PlayerPhone,Nationality,Position,PlayerPhoto} from './PlayerForm.jsx'
import {countryName,positionName,normalizePhone} from './player-data.mjs'
import {ask,notifyUser} from './feedback.jsx'
import {Share} from './Share.jsx'
import React,{useState} from 'react'
import {ChevronDown,Camera,Pencil,Trash2,ArrowLeftRight,Plus,HeartPulse,Timer,Zap,Shuffle,ArrowLeft,X,RotateCcw} from 'lucide-react'
import {api,upload} from './auth.jsx'
import './athlete.css'

const basic=[
 ['name','Full name','الاسم الكامل'],['dob','Date of birth','تاريخ الميلاد','date'],['nationality','Nationality','الجنسية'],['club','Club / Team','النادي / الفريق'],['position','Primary position','المركز الأساسي'],['number','Shirt number','رقم القميص'],['height','Height (cm)','الطول (سم)','number'],['weight','Weight (kg)','الوزن (كجم)','number'],['foot','Preferred foot','القدم المفضلة'],['phone','WhatsApp','واتساب','tel'],['email','Email','البريد الإلكتروني','email'],['emergency','Emergency contact','جهة اتصال للطوارئ']
]
const medical=[['conditions','Medical conditions','الحالات المرضية'],['allergies','Allergies','الحساسية'],['medications','Medications','الأدوية'],['note','Medical notes','ملاحظات طبية']]
function age(dob){
 if(!dob)return '—'
 const d=new Date(),birth=new Date(dob+'T00:00:00')
 return d.getFullYear()-birth.getFullYear()-Number(d.getMonth()<birth.getMonth()||d.getMonth()===birth.getMonth()&&d.getDate()<birth.getDate())
}
export function portrait(a,avatar){
 return a.photo?<Portrait key={a.id+a.portrait} a={a} avatar={avatar}/>:avatar(a.name,a.i||0)
}
function Portrait({a,avatar}){
 const [broken,fail]=useState(false)
 return broken?avatar(a.name,a.i||0):<img className="portrait" src={'/api/photo/'+a.id+'?v='+a.portrait} alt={a.name} loading="lazy" onError={()=>fail(true)}/>
}
export function AthleteForm({startInjury,a,admin,t,data,task,busy,close,target}){
 const [photo,setPhoto]=useState(''),[pending,setPending]=useState(false)
 const [injuries,updateInjuries]=useState(a?.health?.injuries||[])
 const [records,setRecords]=useState(a?.health?.history||[])
 const [owner,assign]=useState(data.coaches[target]?.id??'')
 const original=React.useRef(a).current
 const values={...original,...original?.bio,...original?.health}
 const today=new Date().toISOString().slice(0,10)
 async function submit(e){
 e.preventDefault()
 if(pending||busy)return
 const form=e.currentTarget
 const f=Object.fromEntries(new FormData(form))
 if(!f.phoneCountry){form.querySelector('[data-picker=phoneCountry]').click();return}
 const phone=normalizePhone(f.phone,f.phoneCountry)
 if(!phone){
 form.elements.phone.focus()
 await notifyUser(t('Enter a valid phone number for the selected country.','أدخل رقم هاتف صحيحًا للدولة المختارة.'))
 return
 }
 f.categories=JSON.parse(f.categories)
 f.active=f.active==='true'
 f.phone=phone
 delete f.positionList
 if(photo)f.photoData=photo
 task(async()=>{
 const body=admin?{...f,history:records,injuries}:f
 if(a)await api('athletes/'+a.id,{...body,action:'edit',revision:original.revision,version:original.version},data.user.id)
 else await api('athletes',body,data.user.id)
 close()
 })
 }
 React.useEffect(()=>{if(startInjury){document.querySelector('.athform .injuryStart>button.link')?.click();requestAnimationFrame(()=>document.querySelector('.injuryStart fieldset:last-of-type input')?.focus())}},[])
 return <form className="athform" onSubmit={submit}>
 {a&&original&&(a.revision!==original.revision||a.version!==original.version)&&<p role="alert">{t("This profile changed. Your draft is still here. Reopen before saving.","الملف اتغيّر. مسودتك لسه موجودة. افتح الملف تاني قبل الحفظ.")}</p>}
 {a?.photo&&<div className="uploadBox"><img style={{width:72,height:72,borderRadius:'50%',objectFit:'cover'}} src={'/api/photo/'+a.id+'?v='+a.portrait} alt={t('Player photo','صورة اللاعب')}/><b>{a.name}</b></div>}
 {!a&&data.storage&&<PlayerPhoto {...{photo,setPhoto,t,busy,pending,setPending}}/>}
 <h2>{t('Personal Information','البيانات الشخصية والتواصل')}</h2>
 <small>Player ID · {a?.code||t('Generated automatically','يُنشأ تلقائيًا')}</small>
 <label>{t('Full name *','الاسم الكامل *')}<input name="name" pattern=".*\S.*" required maxLength={100} defaultValue={a?.name||''}/></label>
 <label>{t('Player status','حالة اللاعب')}<select name="active" defaultValue={String(a?.active!==false)}><option value="true">{t('Active','نشط')}</option><option value="false">{t('Inactive','غير نشط')}</option></select></label>
 <PlayerPhone t={t} bio={a?.bio}/>
 <h2 className="optionalLabel">{t('Optional details','بيانات اختيارية')}</h2>
 <ProfileFields {...{a,t,values,basic,today,age}}/>
 {admin&&!a&&<><label>{t('Coach','المدرب')}<select name="coach" value={owner} onChange={e=>assign(e.target.value)}><option value="">{t('Unassigned','بدون مدرب')}</option>{data.coaches.filter(c=>c.enabled).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>{owner&&<label><input type="checkbox" name="medical"/> {t('Allow coach to view medical history','السماح للمدرب بقراءة التاريخ الطبي')}</label>}</>}
 {admin&&<><h2>{t('Medical history','التاريخ الطبي')}</h2><div className="fields">{medical.map(([k,en,ar])=><label key={k}>{t(en,ar)}<textarea name={k} maxLength={k==='note'?3000:1500} defaultValue={values[k]||''}/></label>)}</div>
 <div className="injuryStart"><Injuries items={injuries} set={updateInjuries} {...{t,today}}/></div>
 {records.map((record,i)=><div className="eventedit" key={i}>
 <input aria-label="Event date" type="date" min="1900-01-01" max={today} required value={record.date} onChange={e=>setRecords(records.map((v,j)=>j===i?{...v,date:e.target.value}:v))}/>
 <textarea required aria-label="Event details" maxLength={1500} placeholder={t('Injury, treatment or recovery notes','تفاصيل الإصابة أو العلاج أو التعافي')} value={record.description} onChange={e=>setRecords(records.map((v,j)=>j===i?{...v,description:e.target.value}:v))}/>
 <button type="button" className="danger" aria-label="Remove event" onClick={()=>setRecords(records.filter((_,j)=>j!==i))}><X/></button></div>)}
 <button className="link" type="button" onClick={()=>setRecords([...records,{date:today,description:''}])}><Plus/>{t('Add medical event','إضافة حدث طبي')}</button></>}
 <button type="submit" className="primary" disabled={busy||pending}>{pending?t('Preparing photo…','جارٍ تجهيز الصورة…'):busy?t('Saving…','جارٍ الحفظ…'):t('Save','حفظ')}</button>
 </form>
}
export function Performance({initialTest,a,t,ts,date,log,chart,remove,correct,busy,editor}){
 const [idx,select]=useState(initialTest??a.logs[0]?.j??ts.findIndex(x=>!x[3])),[range,filter]=useState(0),[chosen,pick]=useState(null)
 const current=ts[idx]&&(!ts[idx][3]||a.logs.some(l=>l.j===idx))?idx:ts.findIndex(x=>!x[3])
 if(current<0)return <p>{t('No active tests','لا توجد اختبارات متاحة')}</p>
 const [name,unit,up,archived]=ts[current]
 const rows=a.logs.filter(l=>l.j===current&&(!range||Date.now()-l.time<=range*86400000))
 const points=rows.slice().reverse(),values=points.map(l=>l.v)
 const low=Math.min(...values),high=Math.max(...values),best=up?high:low
 const start=points[0]?.time,span=rows[0]?.time-start
 const coords=points.map(({time,v},i)=>[42+266*(span?(time-start)/span:i/Math.max(1,points.length-1)),high===low?78:138-120*(v-low)/(high-low)])
 const active=rows.find(l=>l.id===chosen)||rows[0]
 const percent=values.length>1?(rows[0].v-values[0])/values[0]*100*(up?1:-1):null
 return <div className="performance">
 <div className="metrics">{ts.map(([title,u],j)=>{
 if(ts[j][3]&&!a.logs.some(l=>l.j===j))return null
 const Icon=[Zap,Timer,Shuffle,HeartPulse][j%4],ls=a.logs.filter(l=>l.j===j)
 return <button key={j} aria-pressed={j===idx} onClick={e=>{select(j);pick(null);const plot=e.currentTarget.closest('.performance').querySelector('.plot');requestAnimationFrame(()=>plot.scrollIntoView({behavior:'smooth'}))}}><span className={'avatar tone'+j%4}><Icon/></span><b>{title}{ts[j][3]&&<small>{t('Archived','مؤرشف')}</small>}</b><strong>{ls[0]?.v??'—'} <small>{u}</small></strong>{ls.length>1&&chart(ls,j)}<small>{ls.length?t('Last result','آخر نتيجة')+' · '+date(ls[0].time):t('No results','بدون نتائج')}</small>{ts[j][4]&&<small>{t('Test updated','تحديث الاختبار')} · {date(Number(ts[j][4]))}</small>}</button>
 })}</div>
 <div className="plot"><div className="line"><h2>{name}</h2><select aria-label="Time range" value={range} onChange={e=>{filter(+e.target.value);pick(null)}}><option value={0}>{t('All time','كل المدة')}</option><option value={30}>{t('30 days','٣٠ يوم')}</option><option value={90}>{t('90 days','٩٠ يوم')}</option></select></div>
 {!!rows.length&&<div className="vitals"><div>{t('Latest','الأحدث')}<strong>{rows[0].v}</strong></div><div>{t('Best','الأفضل')}<strong>{best}</strong></div><div>{t('Improvement','التحسن')}<strong dir="ltr" className={percent<0?'bad':'gain'}>{percent===null?'—':(percent>0?'+':'')+percent.toFixed(1)+'%'}</strong></div></div>}
 {points.length>1?<><svg className="progressgraph" dir="ltr" role="img" aria-label={name+' '+unit} viewBox="0 0 326 158">
 <defs><linearGradient id="fade" x1="0" x2="0" y1="0" y2="1"><stop stopColor="currentColor" stopOpacity=".22"/><stop offset="100%" stopColor="currentColor" stopOpacity=".01"/></linearGradient></defs>
 {(high===low?[0.5]:[0,.5,1]).map(r=><g key={r}><path d={'M42 '+(18+r*120)+'h266'} stroke="currentColor" strokeDasharray="3 3" opacity=".24"/><text x="35" textAnchor="end" y={22+r*120} fill="var(--sub)" fontSize="10">{+(high-(high-low)*r).toFixed(3)}</text></g>)}
 <polygon points={'42,148 '+coords.join(' ')+' 308,148'} fill="url(#fade)"/>
 <polyline points={coords.join(' ')} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"/>
 {coords.map(([x,y],i)=><circle key={i} cx={x} cy={y} r={points[i]===active?6:3.5} stroke="var(--card)" strokeWidth="2" fill="currentColor" onClick={()=>pick(points[i].id)}><title>{date(points[i].time)+' · '+points[i].v+' '+unit}</title></circle>)}</svg>
 <div className="axis" dir="ltr"><small>{date(start)}</small><small>{date(rows[0].time)}</small></div></>:<p>{t('Two results are needed to show a trend.','محتاج نتيجتين لعرض تطور الأداء.')}</p>}
 <div className="line"><small>{t('Change since first result in range','التغير من أول نتيجة في الفترة')} · {up?t('Higher is better','الأعلى أفضل'):t('Lower is better','الأقل أفضل')}</small>{log&&!archived&&<button className="primary" onClick={()=>log(a.i,current)}><Plus/>{t('Log result','سجّل نتيجة')}</button>}</div>
 {rows.map((l,k)=><React.Fragment key={l.id||k}><div className="resultLine" data-result-id={l.id}><button className={'record '+(l===active?'selected':'')} onClick={()=>pick(l.id)}><span>{date(l.time)} · {new Date(l.time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}<small>{l.by}</small></span><b>{l.v} {unit}</b></button>{correct&&<button type="button" className="editResult" disabled={busy} aria-label={t('Edit result','تعديل النتيجة')+' '+l.v+' '+unit} onClick={()=>correct(l,unit)}><Pencil size={17}/></button>}{remove&&<button type="button" disabled={busy} className="danger removeResult" aria-label={t('Delete result','حذف النتيجة')+' '+l.v+' '+unit} onClick={()=>remove(l,unit)}><Trash2 size={17}/></button>}</div>{editor?.(l)}</React.Fragment>)}
 </div></div>
}
export function Athlete({destination,options,intent,leave,report,a,data,t,avatar,ts,date,chart,result,admin,offline,task,busy,edit,transfer,close}){
 const [entry,openEntry]=useState(null)
 React.useEffect(()=>{if(!a.active)openEntry(null)},[a.active])
 function log(_,j=data.tests.findIndex(x=>!x.archived)){
 if(j<0)return notifyUser(t('No active test available','لا يوجد اختبار متاح'))
 openEntry(data.tests[j].id)
 }
 const [draftResult,correct]=useState(null),[deleted,showDeleted]=useState(null)
 async function changeResult(row,action,v){
 await api('results/'+row.id+'/'+action,{athlete:a.id,version:a.version,revision:row.revision,v},data.user.id)
 resetShare(n=>n+1)
 correct(null)
 if(action==='restore')showDeleted(items=>items?.filter(x=>x.id!==row.id)??null)
 else showDeleted(null)
 }
 async function removeResult(row,unit){
 const label=a.name+' · '+ts[row.j][0]+' · '+row.v+' '+unit+' · '+date(row.time)
 if(await ask(t('Delete this result? ','حذف النتيجة دي؟ ')+label))
 task(()=>changeResult(row,'delete'))
 }
 function record(e){
 e.preventDefault()
 const fields=new FormData(e.currentTarget)
 task(async()=>{
 await result({id:crypto.randomUUID(),athlete:a.id,version:a.version,test:fields.get('test'),v:Number(fields.get('value')),time:Date.now()})
 openEntry(null)
 })
 }
 const can=a.perms||{performance:true,results:true}
 const [tab,set]=useState(intent==='body'||(!admin&&!can.performance&&can.nutrition)?3:['personal','injury','medical'].includes(intent)||(!admin&&!can.performance)?1:0),[section,choose]=useState(intent==="goal"?1:intent==="session"?2:can.results||can.group?0:can.goals?1:2)
 const coach=data.coaches[a.c],bio={...a.bio,nationality:countryName(a.bio?.nationality,t('en','ar')),secondaryPosition:positionName(a.bio?.secondaryPosition,t('en','ar')),position:positionName(a.bio?.position,t('en','ar'))},health=a.health
 const actions=!!(admin||can.edit)&&!offline
 const [linkKey,resetShare]=useState(0)
 const tabs=[t('Performance','الأداء'),t('Details','البيانات'),t('Activity history','سجل النشاط'),...(can.nutrition?[t('Nutrition','التغذية')]:[])]
 React.useEffect(()=>{
 if(intent?.startsWith('log'))log()
 if((intent==='personal'||intent==='medical')&&destination?.focus!=='active'&&destination?.kind!=='photo'){
 const section=document.querySelector('[data-detail="'+(intent==='medical'?'injuries':destination?.focus==='football'?'football':'personal')+'"]')
 if(section){section.open=true;requestAnimationFrame(()=>section.scrollIntoView({block:'start'}))}
 }
 if(intent==='injury'){
 const btn=document.querySelector('.coachInjuries>.primary')
 if(btn){btn.closest('details').open=true;btn.click();requestAnimationFrame(()=>document.querySelector('.coachInjuries input')?.focus())}
 }
 },[intent])
 function photo(e){const file=e.target.files[0];if(file)task(()=>upload(file,a.id,data.user.id));e.target.value=''}
 const info=(fields,values)=><dl className="facts">{fields.map(([k,en,ar])=><div key={k}><dt>{t(en,ar)}</dt><dd>{displayValue(k,values[k],t)||'—'}</dd></div>)}</dl>
 return <>
 {destination&&<div className="alertContext" role="status"><b>{destination.label} · {destination.author}</b><small>{destination.description||new Date(destination.stamp).toLocaleString(t("en-GB","ar-EG"))}</small></div>}
 <div className="playerbanner"><div className="headshot">{portrait(a,avatar)}
 {can.photo&&!offline&&data.storage&&<label title={t('Change photo','تغيير الصورة')}><Camera/><input type="file" disabled={busy} aria-label="Upload portrait" accept="image/jpeg,image/png,image/webp" onChange={photo}/></label>}</div>
 <div><h2>{a.name}</h2><bdi className="playerCode">{a.code}</bdi> <PlayerStatus active={a.active} t={t} busy={busy||offline} toggle={can.edit?()=>task(()=>api('athletes/'+a.id,{action:'status',version:a.version,revision:a.revision,active:!a.active},data.user.id)):null}/><span>{[bio.number&&'#'+bio.number,bio.position,a.club].filter(Boolean).join(' · ')}</span><small>{t('Coach','المدرب')} · {coach?.name||t('Unassigned','بدون مدرب')}</small></div></div>
 {a.active&&entry!==null&&<form className="inlineResult" onSubmit={record}>
 <h2>{t('Log result','سجّل نتيجة')} · {a.name}</h2>
 <select aria-label={t('Test','الاختبار')} name="test" defaultValue={entry} required>{data.tests.filter(x=>!x.archived).map(x=><option key={x.id} value={x.id}>{x.name} ({x.unit})</option>)}</select>
 <input autoFocus required type="number" inputMode="decimal" min="0.001" step="any" name="value" placeholder={t('Result','النتيجة')}/>
 <div><button type="button" disabled={busy} onClick={()=>leave(()=>openEntry(null))}>{t('Cancel','إلغاء')}</button><button className="primary" disabled={busy}>{t('Save','حفظ')}</button></div>
 </form>}
 <div hidden={entry!==null}>
 {!admin&&(can.edit||can.injuries||can.nutrition)&&<div className="directCoach">
 {can.edit&&<button onClick={edit}><Pencil size={15}/>{t('Edit player','تعديل اللاعب')}</button>}
 {can.injuries&&<button onClick={()=>leave(()=>{set(1);requestAnimationFrame(()=>{const el=document.querySelector('.coachInjuries>.primary');if(el){el.closest('details').open=true;el.click();requestAnimationFrame(()=>document.querySelector('.coachInjuries input')?.focus())}})})}><Plus size={15}/>{t('Add injury','إضافة إصابة')}</button>}
 {can.nutrition&&tab!==3&&<button onClick={()=>leave(()=>set(3))}>{t('Nutrition','التغذية')}</button>}
 </div>}
 <div className={options?"profileTools expanded":"profileTools"}>
 {!offline&&<Share key={a.id+a.revision+'-'+linkKey} a={a} t={t} uid={data.user.id} log={a.active&&can.results?log:null} report={report}/>}
 {actions&&<div className="actions"><button disabled={busy} onClick={edit}><Pencil/>{t('Edit profile','تعديل الملف')}</button>{admin&&<><button disabled={busy} onClick={transfer}><ArrowLeftRight/>{t('Transfer & access','النقل والصلاحيات')}</button><button disabled={busy} className="danger" onClick={async()=>{if(await ask(t('Delete '+a.name+'? The profile and results will move to Deleted players.','حذف '+a.name+'؟ هتقدر تسترجع الملف والنتائج من اللاعبين المحذوفين.')))task(async()=>{await api('athletes/'+a.id,{action:'delete',version:a.version,revision:a.revision},data.user.id);close()})}}><Trash2/>{t('Delete','حذف')}</button></>}</div>}
 </div>
 {!offline&&<div className="vitals">{[[t('Age','العمر'),age(bio.dob)],[t('Height · cm','الطول · سم'),bio.height],[t('Weight · kg','الوزن · كجم'),bio.weight],[t('Results','النتائج'),a.logs.length]].map(([label,v])=><div key={label}>{label}<strong>{v===''||v==null?'—':v}</strong></div>)}</div>}
 {offline?a.active&&<button className="primary mt-3" onClick={()=>log(a.i)}><Plus/>{t('Log result','سجّل نتيجة')}</button>:<>
 <div className="athnav">{tabs.map((label,i)=>(i!==0||admin||can.performance)&&<button key={i} aria-pressed={i===tab} onClick={()=>i!==tab&&leave(()=>set(i))}>{label}</button>)}</div>
 {tab===0&&(admin||can.performance)&&<>
 <div className="performanceNav">{[t('Tests','الاختبارات'),t('Monthly Goals','الأهداف الشهرية'),t('Weekly Training Log','سجل التدريب الأسبوعي')].map((label,i)=>(admin||[can.results||can.group,can.goals,can.weekly][i])&&<button key={i} aria-pressed={section===i} onClick={()=>i!==section&&leave(()=>choose(i))}>{label}</button>)}</div>
 {admin&&section===0&&<div className="resultTools">
 <button type="button" className="link" disabled={busy} aria-expanded={deleted!==null} onClick={async()=>{
 if(deleted)return showDeleted(null)
 try{showDeleted(await api('athletes/'+a.id+'/deleted-results'))}catch{notifyUser(t('Could not load results','تعذّر تحميل النتائج'))}
 }}><RotateCcw size={16}/>{t('Deleted results','النتائج المحذوفة')}</button>
 {deleted&&<div className="deletedResults">{!deleted.length&&<p>{t('No deleted results','لا توجد نتائج محذوفة')}</p>}
 {deleted.map(row=><div className="line" key={row.id}><span>{row.name} · {row.v} {row.unit}<small>{date(row.time)}</small></span>
 <button disabled={busy} onClick={async()=>{if(await ask(t('Restore this result? ','استرجاع النتيجة دي؟ ')+row.name+' · '+row.v+' '+row.unit))task(()=>changeResult(row,'restore'))}}>{t('Restore','استرجاع')}</button></div>)}</div>}
 </div>}
 {section===0?<Performance initialTest={a.logs.find(x=>x.test===destination?.focus)?.j} editor={l=>admin&&draftResult?.id===l.id&&<form className="correctResult" onSubmit={e=>{
 e.preventDefault()
 const v=Number(e.currentTarget.elements.corrected.value)
 if(v!==draftResult.v)task(()=>changeResult(draftResult,'edit',v))
 else correct(null)
 }}>
 <label>{t('Correct result','تعديل النتيجة')} · {draftResult.v} {draftResult.unit}
 <input name="corrected" type="number" inputMode="decimal" step="any" min="0.000000001" max="10000000" required autoFocus defaultValue={draftResult.v}/></label>
 <button className="primary" disabled={busy}>{t('Save','حفظ')}</button><button type="button" disabled={busy} onClick={()=>leave(()=>correct(null))}>{t('Cancel','إلغاء')}</button>
 </form>} correct={admin&&!offline?(row,unit)=>correct({...row,unit}):null} remove={admin&&!offline?removeResult:null} busy={busy} {...{a,t,ts,date,log:a.active&&can.results?log:null,chart}}/>:<Training focus={destination?.focus} key={a.id+'-'+section} {...{a,t,data,date}} weekly={section===2}/>}
 </>}
 {tab===1&&<><DetailSection area="personal" title={t('Personal Information','البيانات الشخصية والتواصل')}>
 {info([['code','Player ID','رقم اللاعب'],basic[0],basic[1],['age','Age','العمر'],extra[0],basic[2],...basic.slice(9,11),...extra.slice(1,6),basic[11]],{...a,...bio,age:age(bio.dob)})}
 </DetailSection><DetailSection area="football" title={t('Football Information','البيانات الكروية')}>
 {info([...basic.slice(3,5),extra[6],...basic.slice(5,9),...extra.slice(7)],{...a,...bio})}</DetailSection></>}
 {tab===3&&can.nutrition&&<Nutrition focus={destination?.focus} key={a.id} a={a} uid={data.user.id} t={t} storage={data.storage} onPlanChange={()=>resetShare(n=>n+1)}/>}
 {tab===2&&<PlayerHistory key={JSON.stringify([a.id,a.stamp,a.logs.length,a.perms])} id={a.id} t={t} date={date}/>}
 {tab===1&&health&&<>{can.medical&&<DetailSection title={t('Medical history','التاريخ الطبي')}>{info(medical,{...health,note:a.note})}</DetailSection>}<DetailSection area="injuries" title={t('Injury History','سجل الإصابات')}>{!health.injuries?.length&&<p>{t('No injuries recorded','لا توجد إصابات مسجلة')}</p>}{!admin&&can.injuries?<CoachInjuries key={a.id+a.revision} {...{a,t,busy,task}} uid={data.user.id}/>:<Injuries heading={false} items={health.injuries} t={t}/>}</DetailSection>{can.medical&&<DetailSection title={t('Medical timeline','السجل الطبي')}>{!health.history?.length&&<p>{t('No events recorded','لا توجد أحداث مسجلة')}</p>}{health.history?.map((h,i)=><div className="eventrow" key={i}><small>{h.date}</small>{h.description}</div>)}</DetailSection>}</>}
 </>}
 </div>
 </>
}
export function Archive({items,data,t,task,busy,close}){
 return <>{!items.length&&<p>{t('No deleted players','لا يوجد لاعبون محذوفون')}</p>}{items.map(a=><form className="restore" key={a.id} onSubmit={e=>{e.preventDefault();const coach=new FormData(e.currentTarget).get('coach');task(async()=>{await api('athletes/'+a.id,{action:'restore',version:a.version,coach},data.user.id);close()})}}><b>{a.name} · {a.club}</b><select name="coach" defaultValue=""><option value="">{t('Unassigned','بدون مدرب')}</option>{data.coaches.filter(c=>c.enabled).map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select><button className="primary" disabled={busy}><RotateCcw/>{t('Restore without medical access','استرجاع بدون صلاحية طبية')}</button></form>)}</>
}


function DetailSection({title,children,area}){
 return <details className="playerSection" data-detail={area}>
 <summary><span>{title}</span><ChevronDown size={20} aria-hidden="true"/></summary>
 <div className="playerSectionBody">{children}</div>
 </details>
}

function PlayerHistory({id,t,date}){
 const [rows,setRows]=useState([]),[more,setMore]=useState(false),[phase,setPhase]=useState('loading')
 const events={
 'inbody recorded':['InBody measurement added','تسجيل قياسات InBody'],
 'nutrition saved':['Nutrition updated','تحديث التغذية'],'nutrition upload':['Nutrition file uploaded','رفع ملف تغذية'],'nutrition removed':['Nutrition file removed','حذف ملف تغذية'],
 'injury added':['Injury added','إضافة إصابة'],'injury edited':['Injury updated','تعديل إصابة'],

 'goal added':['Goal added','إضافة هدف'],'goal edited':['Goal updated','تعديل هدف'],'goal removed':['Goal removed','حذف هدف'],
 'session added':['Training week recorded','تسجيل أسبوع تدريب'],'session edited':['Training week updated','تعديل أسبوع تدريب'],'session removed':['Training week removed','حذف أسبوع تدريب'],
 created:['Player added','إضافة اللاعب'],assignment:['Assignment or access changed','تغيير المدرب أو الصلاحيات'],
 'athlete edit':['Profile updated','تعديل البيانات'],'athlete delete':['Player archived','أرشفة اللاعب'],
 'athlete restore':['Player restored','استرجاع اللاعب'],photo:['Photo updated','تحديث الصورة'],
 'result deleted':['Result deleted','حذف نتيجة'],'result edited':['Result corrected','تعديل نتيجة'],'result restored':['Result restored','استرجاع نتيجة'],result:['Result recorded','تسجيل نتيجة'],'share issued':['Link created','إنشاء رابط مشاهدة'],
 'share opened':['Link opened','فتح رابط المشاهدة'],'share revoked':['Link revoked','إلغاء رابط المشاهدة']
 }
 const fields=Object.fromEntries([...basic,...extra,['active','Player status','حالة اللاعب'],['medical','Medical history','التاريخ الطبي']].map(([k,en,ar])=>[k,t(en,ar)]))
 async function load(){
 setPhase('loading')
 try{
 const cursor=rows.at(-1)?.cursor
 const response=await api('athletes/'+id+'/history'+(cursor?'?before='+cursor:''))
 setRows([...rows,...response.rows]);setMore(response.more);setPhase('ready')
 }catch{setPhase('error')}
 }
 React.useEffect(()=>{load()},[id])
 return <section className="playerHistory"><ol>{rows.map(r=><li key={r.cursor}>
 <b>{t(...(events[r.event]||['PDF report generated','إصدار تقرير PDF']))}</b>
 {r.detail&&<span dir="auto">{r.detail}</span>}
 {r.test&&<span>{r.test} · {r.value} {r.unit}</span>}
 {r.changes?.map(c=><Delta key={c.scope+c.field} c={c} fields={fields} t={t}/>)}
 {!r.changes?.length&&r.changed&&<span>{r.changed.split(',').map(k=>fields[k]).filter(Boolean).join(' · ')}</span>}
 <small>{r.who||'—'} · {date(Number(r.time))} · {new Date(Number(r.time)).toLocaleTimeString(t('en-GB','ar-EG'),{hour:'2-digit',minute:'2-digit'})}</small>
 </li>)}</ol>
 {phase==='loading'?<p role="status">{t('Loading…','جاري التحميل…')}</p>:phase==='error'?<button onClick={load}>{t('Retry loading history','إعادة تحميل السجل')}</button>:more?<button onClick={load}>{t('Show older activity','عرض نشاط أقدم')}</button>:!rows.length&&<p>{t('No activity yet','لا يوجد نشاط بعد')}</p>}
 </section>
}

function CoachInjuries({a,t,busy,task,uid}){
 const [draft,setDraft]=useState(null)
 const rows=a.health.injuries||[]
 function submit(e){
 e.preventDefault()
 task(async()=>{
 await api('athletes/'+a.id+'/injuries',{version:a.version,revision:a.revision,index:draft.index,action:draft.index==null?'add':'edit',injury:draft.item},uid)
 setDraft(null)
 })
 }
 if(!draft)return <div className="coachInjuries">
 <Injuries heading={false} items={rows} t={t} onEdit={index=>setDraft({index,item:rows[index]})}/>
 <button className="primary" disabled={busy} onClick={()=>setDraft({item:{}})}><Plus/>{t('Add injury','إضافة إصابة')}</button>
 </div>
 return <form className="athform coachInjuries" onSubmit={submit}>
 <Injuries heading={false} single items={[draft.item]} t={t} today={new Date().toISOString().slice(0,10)} set={items=>setDraft({...draft,item:items[0]})}/>
 <div className="line"><button disabled={busy} type="button" onClick={()=>setDraft(null)}>{t('Cancel','إلغاء')}</button>
 <button type="submit" className="primary" disabled={busy}>{t('Save injury','حفظ الإصابة')}</button></div>
 </form>
}

const labels=[['coach','Coach','المدرب'],['medicalAccess','Medical access','صلاحية البيانات الطبية'],...medical,...metrics,...nutritionText,['filename','File','الملف'],['completed','Completed','المكتملة'],['missed','Missed','الفائتة'],['reason','Reason','السبب'],['notes','Notes','الملاحظات'],['text','Goal','الهدف'],['target','Target','المستهدف'],['test','Test','الاختبار'],['done','Achieved','تحقق الهدف'],['date','Date','التاريخ'],['time','Time','الوقت'],['location','Location','المكان'],['returnDate','Return to play','العودة للعب'],['pain','Pain','الألم'],['mechanism','Mechanism','آلية الإصابة'],['description','Description','الوصف'],['phoneCountry','Phone country','دولة الهاتف']]
function Delta({c,fields,t}){
 const label=k=>{
 if(k==='name'&&c.scope==='injury')return t('Injury','الإصابة')
 if(k==='injuries'&&c.scope==='injury')return t('Injuries','الإصابات')
 const spec=labels.find(([key])=>key===k)
 return spec&&(c.scope==='nutrition'||!fields[k])?t(spec[1],spec[2])+(spec[3]?' ('+spec[3]+')':''):fields[k]||k
 }
 const format=v=>{
 if(typeof v==='boolean')return c.field==='active'?(v?t('Active','نشط'):t('Inactive','غير نشط')):(v?t('Yes','نعم'):t('No','لا'))
 if(Array.isArray(v))return v.map(format).join(' · ')||'—'
 if(v&&typeof v==='object')return Object.entries(v).filter(([,x])=>x).map(([k,x])=>label(k)+' · '+format(x)).join(' / ')
 return String(v??'')||'—'
 }
 const before=format(c.before),after=format(c.after)
 const values=<><span>{t('Before','قبل')} · <bdi>{before}</bdi></span><span>{t('After','بعد')} · <bdi>{after}</bdi></span></>
 return before.length+after.length>120?<details className="delta"><summary>{label(c.field)}</summary>{values}</details>:<div className="delta"><strong>{label(c.field)}</strong>{values}</div>
}
