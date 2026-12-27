import React,{useRef,useState} from 'react'
import {Pencil,Trash2,RotateCcw,ArrowUpRight,ArrowDownRight,Users,Plus,Search,Timer,Zap,Shuffle,HeartPulse,Check,CloudOff} from 'lucide-react'
import {api} from './auth.jsx'
import {portrait} from './Athlete.jsx'
import './tests.css'

export function Catalog({initialArchive=false,data,date,t,people,admin,offline,avatar,log,edit,batch,message}){
 const [archived,set]=useState(initialArchive),[q,Q]=useState('')
 const hasActive=people.some(a=>a.active)
 const latest=new Map()
 for(const p of people)for(const l of p.logs)latest.set(l.test,Math.max(latest.get(l.test)||0,l.time))
 const list=data.tests.map((test,j)=>({...test,j})).filter(x=>x.archived===archived&&(x.name+' '+x.unit).toLowerCase().includes(q.trim().toLowerCase()))
 return <>
 {message&&<div className="batchnote" role="status"><Check/>{message}</div>}
 <div className="catalogtools">
 <label className="finder"><Search/><input placeholder={t('Find a test','ابحث عن اختبار')} value={q} onChange={e=>Q(e.target.value)}/></label>
 {admin&&<button className="link" onClick={()=>{set(!archived);Q('')}}>{archived?t('Active tests','الاختبارات المتاحة'):t('Deleted tests','الاختبارات المحذوفة')}</button>}</div>
 <div className="catalog">{list.map(x=>{
 const Icon=[Zap,Timer,Shuffle,HeartPulse][x.j%4]
 const count=people.filter(a=>a.logs.some(l=>l.test===x.id)).length
 return <div className="box testcard" data-test-id={x.id} key={x.id}>
 <div className="testtitle"><span className={'avatar tone'+x.j%4}><Icon/></span>
 <div><h2>{x.name}</h2><small>{x.unit} · {x.up?t('Higher is better','الأعلى أفضل'):t('Lower is better','الأقل أفضل')}</small></div></div>
 {!offline&&<div className="coverage"><div><span>{t('Players tested','اللاعبون المختبرون')}</span><b>{count} / {people.length}</b></div><div className="meter"><div style={{width:100*count/(people.length||1)+'%'}}/></div></div>}
 <div className="testDates"><small>{t('Last result','آخر نتيجة')} · {latest.has(x.id)?date(latest.get(x.id)):offline?t('Offline','غير متصل'):'—'}</small><small>{t('Test updated','تحديث الاختبار')} · {x.updated?date(Number(x.updated)):'—'}</small></div>
 <div className="testbtns">
 {!archived&&<><button className="primary" disabled={!people.some(a=>a.active&&(admin||a.perms?.group))} onClick={()=>batch(x)}><Users/>{t('Group entry','تسجيل جماعي')}</button>
 <button className="link" disabled={!people.some(a=>a.active&&(admin||a.perms?.results))} onClick={()=>log(undefined,x.j)}><Plus/>{t('Single result','نتيجة فردية')}</button></>}
 </div>
 {admin&&<div className="testmanage">{archived?<button disabled={offline} onClick={()=>edit(x,'restore')}><RotateCcw/>{t('Restore','استرجاع')}</button>:<>
 <button disabled={offline} onClick={()=>edit(x,'edit')}><Pencil/>{t('Edit','تعديل')}</button>
 <button className="danger" disabled={offline} onClick={()=>edit(x,'delete')}><Trash2/>{t('Delete','حذف')}</button></>}</div>}
 </div>
 })}</div>
 {!list.length&&<p>{t('No tests found','لا توجد اختبارات')}</p>}
 {!hasActive&&!archived&&<p>{t('Activate or add a player before recording results.','فعّل لاعبًا أو أضف لاعبًا نشطًا لتسجيل النتائج.')}</p>}
 </>
}

export function TestForm({test,action,t,data,close}){
 const [unit,U]=useState(test?.unit||''),[up,H]=useState(!!test?.up),[error,E]=useState(''),[busy,B]=useState(false)
 const remove=action==='delete',restore=action==='restore'
 async function submit(e){
 e.preventDefault()
 if(busy)return
 const name=new FormData(e.currentTarget).get('name')?.trim()
 if(!remove&&(!name||!unit.trim()))return E(t('Enter a name and unit.','اكتب الاسم ووحدة القياس.'))
 B(true);E('')
 try{
 await api(test?'tests/'+test.id:'tests',{action,revision:test?.revision,name,unit:unit.trim(),up},data.user.id)
 close()
 }catch(e){E(e.status===409?t('Name already used or test changed. Choose a different name or reopen the test.','الاسم مستخدم أو بيانات الاختبار اتغيرت. غيّر الاسم أو افتح الاختبار تاني.'):t('Could not save. Check your connection.','تعذر الحفظ. راجع الاتصال.'));B(false)}
 }
 return <form onSubmit={submit} className="testform">
 {remove?<><h2>{test.name} · {unit}</h2><p>{t('This stops new entries. Past results stay in player profiles. You can restore this test later.','هيتوقف تسجيل نتائج جديدة. النتائج القديمة هتفضل في ملفات اللاعبين وتقدر تسترجع الاختبار لاحقًا.')}</p></>:<>
 <label>{t('Test name','اسم الاختبار')}<input required name="name" maxLength={100} defaultValue={test?.name} placeholder={t('e.g. Vertical jump','مثال: الوثب العمودي')}/></label>
 {!restore&&<><label>{t('Measurement unit','وحدة القياس')}<input name="unit" value={unit} onChange={e=>U(e.target.value)} required maxLength={20} placeholder={t('e.g. cm, s, kg, reps','مثال: سم، ثانية، كجم، تكرار')}/></label>
 <div className="unitlist">{['s','cm','m','kg','reps','lvl','%'].map(v=><button key={v} type="button" aria-pressed={v===unit} onClick={()=>U(v)}>{v}</button>)}</div>
 <b>{t('Better performance means','الأداء الأفضل يعني')}</b>
 <div className="testdir">{[false,true].map(v=><button type="button" key={String(v)} aria-pressed={up===v} onClick={()=>H(v)}>{v?<ArrowUpRight/>:<ArrowDownRight/>}{v?t('Higher is better','الأعلى أفضل'):t('Lower is better','الأقل أفضل')}</button>)}</div>
 {test&&unit.trim()!==test.unit?<p>{t('Changing the unit starts a new series. Existing results keep their original unit.','تغيير الوحدة يبدأ سلسلة جديدة مع الاحتفاظ بالنتائج القديمة بوحدتها الأصلية.')}</p>:test&&up!==!!test.up&&<p>{t('Past results will also use this scoring direction.','هيتم تقييم النتائج السابقة بنفس الاتجاه الجديد.')}</p>}
 </>}
 </>}
 {error&&<p className="danger" role="alert">{error}</p>}
 <button type="submit" className={remove?'primary removeTest':'primary'} disabled={busy}>{busy?t('Saving…','جارٍ الحفظ…'):remove?t('Confirm deletion','تأكيد الحذف'):restore?t('Restore','استرجاع'):t('Save','حفظ')}</button>
 </form>
}

export function GroupEntry({test,t,people,offline,avatar,result,finish,dirtyGroup}){
 const [rows]=useState(()=>people.map(a=>({id:a.id,version:a.version})))
 const [values,V]=useState({}),[q,Q]=useState(''),[error,E]=useState(''),[busy,B]=useState(false)
 const refs=useRef({})
 const roster=rows.map(r=>people.find(a=>a.id===r.id&&a.version===r.version)).filter(Boolean)
 const selected=roster.filter(a=>values[a.id]?.trim())
 const filled=Object.values(values).filter(v=>v.trim()).length
 React.useEffect(()=>{dirtyGroup.current=filled>0},[filled,dirtyGroup])
 const visible=roster.filter(a=>(a.name+' '+a.club).toLowerCase().includes(q.toLowerCase().trim()))
 const valid=v=>/^(?:\d+\.?\d*|\.\d+)$/.test(v.trim())&&+v>0&&+v<=1e7
 const wrong=selected.find(a=>!valid(values[a.id]))
 async function save(e){
 e.preventDefault()
 if(busy||!selected.length||wrong)return
 B(true)
 const time=Date.now()
 try{
 await result(selected.map(a=>({id:crypto.randomUUID(),athlete:a.id,group:true,test:test.id,version:a.version,time,v:+values[a.id]})))
 finish(selected.length)
 }catch{E(t('Could not save on this device. Keep the form open and check free space.','تعذر الحفظ على الجهاز. تأكد من المساحة قبل إغلاق النموذج.'));B(false)}
 }
 return <form className="fieldform" onSubmit={save}>
 <div className="fieldtop"><h2>{test.name} · {test.unit}</h2>{offline&&<CloudOff/>}</div>
 <small>{t('Leave absent players blank. Enter moves to the next player.','سيب الغائبين بدون نتيجة. زر الإدخال ينقلك للاعب التالي.')}</small>
 <label className="finder"><Search/><input type="search" value={q} onChange={e=>Q(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')e.preventDefault()}} placeholder={t('Search name or club','بحث بالاسم أو النادي')}/></label>
 <div className="fieldrows">{visible.map((a,i)=>{
 const v=values[a.id]||'',last=a.logs.find(l=>l.test===test.id)
 return <label className="fieldrow" key={a.id}>{portrait(a,avatar)}<span>{a.name}<small>{a.club} {last&&' · '+t('Last','السابق')+' '+last.v+' '+test.unit}</small></span>
 <input ref={n=>refs.current[a.id]=n} aria-label={a.name} dir="ltr" inputMode="decimal" autoComplete="off" enterKeyHint="next" placeholder="—" value={v} aria-invalid={!!v.trim()&&!valid(v)} onChange={e=>V({...values,[a.id]:e.target.value.replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-1632)).replace(/[,٫]/g,'.')})} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();const next=refs.current[visible[i+1]?.id];if(next)next.focus();else e.target.blur()}}}/></label>
 })}{!visible.length&&<p>{t('No matches','لا توجد نتائج')}</p>}</div>
 <div className="fieldbottom">
 {filled>selected.length&&<p className="danger">{t('Roster changed. Excluded scores','اتغيرت صلاحيات اللاعبين. عدد النتائج المستبعدة')} · {filled-selected.length}</p>}
 {wrong&&<p className="danger">{wrong.name} · {t('Enter a positive number up to 10,000,000.','أدخل رقمًا موجبًا حتى ١٠ ملايين.')}</p>}
 {error&&<p role="alert">{error}</p>}
 <button type="submit" disabled={busy||!!wrong||!selected.length} className="primary"><Check/>{busy?t('Saving…','جارٍ الحفظ…'):t('Save results','حفظ النتائج')} ({selected.length} / {roster.length})</button>
 </div></form>
}
