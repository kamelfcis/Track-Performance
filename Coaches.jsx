import {ask,notifyUser} from './feedback.jsx'
import {ResetCoach} from './Settings.jsx'
import {KeyRound} from 'lucide-react'
import React,{useState} from 'react'
import {ChevronRight,UserPlus,Pencil,Trash2,UserRoundCheck,Users,ArrowLeft,Search,Power,Link2,Plus,Activity} from 'lucide-react'
import {api} from './auth.jsx'

export default function Coaches({data,people,t,avatar,task,busy,show,assign,create,issue,offline,refresh}){
 const [selected,select]=useState(''),[mode,setMode]=useState(''),[query,search]=useState('')
 const coaches=data.coaches
 const i=coaches.findIndex(c=>c.id===selected),coach=coaches[i]
 const roster=people.filter(a=>a.coach===selected)
 const resultCount=roster.reduce((s,a)=>s+a.logs.length,0)
 const status=c=>!c.enabled?t('Disabled','موقوف'):c.resetting?t('Reset pending','بانتظار تعيين كلمة المرور'):c.active?t('Active','نشط'):c.until>Date.now()?t('Invited','تمت الدعوة'):t('Invite expired','الدعوة منتهية')
 const matches=(...fields)=>fields.join(' ').toLowerCase().includes(query.trim().toLowerCase())
 const change=m=>{setMode(m);search('')}
 const open=id=>{select(id);change('')}
 const filter=placeholder=><label className="finder"><Search/><input value={query} onChange={e=>search(e.target.value)} placeholder={placeholder}/></label>
 const identity=(c,index)=><div className="identity">{avatar(c.name,index)}<div><h2>{c.name}</h2><small dir="ltr">{c.email}</small></div></div>
 const badge=c=><span className={'badge '+(!c.enabled?'off':c.active?'on':'')}>{status(c)}</span>
 if(!coach){
 const list=coaches.filter(c=>matches(c.name,c.email))
 return <>{filter(t('Search coaches by name or email','ابحث باسم المدرب أو الإيميل'))}
 <div className="coachgrid">{list.map(c=>{
 const count=people.filter(a=>a.coach===c.id).length
 return <button className="box coachcard" key={c.id} onClick={()=>open(c.id)}>
 {identity(c,coaches.indexOf(c))}<div className="summary">{badge(c)}<span><Users/>{count} {t('players','لاعب')}</span></div>
 <div className="cardfoot">{t('Manage coach','إدارة المدرب')}<ChevronRight/></div></button>})}</div>
 {!list.length&&<p>{t('No coaches found','لا يوجد مدربون')}</p>}</>
 }
 const update=body=>task(async()=>{
 const out=await api('coaches/'+selected,body,data.user.id)
 change('')
 if(body.action==='delete')open('')
 if(out.link)issue(out.link)
 })
 const edit=t('Edit coach','تعديل المدرب'),remove=t('Delete coach','حذف المدرب'),move=t('Assign player','إسناد لاعب')
 const candidates=people.filter(a=>a.coach!==selected&&matches(a.name,a.club))
 return <div className="coachdetail">
 <button className="link back" onClick={()=>open('')}><ArrowLeft/>{t('All coaches','كل المدربين')}</button>
 <div className="box coachinfo">
 {identity(coach,i)}
 <div className="summary">{badge(coach)}<span><Users/>{roster.length} {t(roster.length===1?'athlete':'athletes','لاعب')}</span><span><Activity/>{resultCount} {t(resultCount===1?'result':'results','نتيجة')}</span></div>
 <div className="permission"><div><b>{t('Allow adding players','السماح بإضافة لاعبين')}</b><small>{t('New players go directly to this coach.','اللاعب الجديد بيتضاف لقائمة المدرب مباشرة.')}</small></div><button role="switch" aria-label={t('Allow adding players','السماح بإضافة لاعبين')} aria-checked={!!coach.can_add} disabled={offline||busy} onClick={()=>update({action:'permission',allow:!coach.can_add})}><span/></button></div>
 <div className="permission"><div><b>{t('Allow editing players','السماح بتعديل اللاعبين')}</b><small>{t('Edit assigned players’ details and photos only.','تعديل بيانات وصور لاعبي المدرب فقط.')}</small></div><button role="switch" aria-label={t('Allow editing players','السماح بتعديل اللاعبين')} aria-checked={!!coach.can_edit} disabled={offline||busy} onClick={()=>update({action:'editPermission',allow:!coach.can_edit})}><span/></button></div>
 <div className="permission"><div><b>{t('Allow injury updates','السماح بإضافة وتعديل الإصابات')}</b><small>{t('Requires medical access for each assigned player. Only admins can delete injuries.','يشترط السماح بعرض التاريخ الطبي للاعب. الحذف للأدمن فقط.')}</small></div><button role="switch" aria-label={t('Allow injury updates','السماح بإضافة وتعديل الإصابات')} aria-checked={!!coach.can_injuries} disabled={offline||busy} onClick={()=>update({action:'injuryPermission',allow:!coach.can_injuries})}><span/></button></div>
 <div className="actions">
 <button disabled={offline||busy} onClick={()=>change('edit')}><Pencil/>{edit}</button>
 <button disabled={offline||busy} onClick={async()=>{if(!coach.enabled||await ask(t('Disable this coach and sign them out?','إيقاف المدرب وتسجيل خروجه؟')))update({enabled:!coach.enabled})}}><Power/>{coach.enabled?t('Disable','إيقاف'):t('Enable','تفعيل')}</button>
 {(coach.active||coach.resetting)&&!!coach.enabled&&<button disabled={busy||offline} onClick={()=>change('reset')}><KeyRound/>{t('Reset password','إعادة تعيين كلمة المرور')}</button>}
 {!coach.active&&!coach.resetting&&!!coach.enabled&&<button disabled={offline||busy} onClick={()=>update({action:'invite'})}><Link2/>{t('Replace invitation','تجديد الدعوة')}</button>}
 <button className="danger" disabled={offline||busy} onClick={()=>change('delete')}><Trash2/>{remove}</button>
 </div>
 {mode==='reset'&&<ResetCoach key={selected} {...{t,coach,uid:data.user.id,refresh}}/>}
 {mode==='edit'&&<form className="subform" onSubmit={e=>{e.preventDefault();update({action:'edit',...Object.fromEntries(new FormData(e.target))})}}>
 <label>{t('Name','الاسم')}<input required maxLength={100} name="name" defaultValue={coach.name}/></label>
 <label>{t('Email','البريد الإلكتروني')}<input name="email" type="email" required defaultValue={coach.email}/></label>
 <small>{t('Changing the email ends active sessions and replaces any pending invitation.','تغيير البريد ينهي الجلسات الحالية ويستبدل أي دعوة معلقة.')}</small>
 <button className="primary" disabled={busy}>{t('Save changes','حفظ التعديلات')}</button></form>}
 {mode==='delete'&&<div className="subform"><p>{roster.length?t('Transfer all players below before deleting this coach.','انقل كل اللاعبين من القائمة أدناه قبل حذف المدرب.'):t('This removes access permanently. Previous results keep the coach’s name.','هيتم حذف الحساب نهائيًا من قائمة المدربين مع الاحتفاظ بالاسم على النتائج السابقة.')}</p>
 {!roster.length&&<button className="danger" disabled={busy} onClick={()=>update({action:'delete'})}>{t('Confirm deletion','تأكيد الحذف')}</button>}</div>}
 {(mode==='edit'||mode==='delete'||mode==='reset')&&<button className="link mt-3" onClick={()=>change('')}>{t('Cancel','إلغاء')}</button>}
 </div>
 <div className="box coachinfo"><h2>{t('Assigned players','اللاعبون المسندون')} ({roster.length})</h2>
 {!!coach.enabled&&<div className="actions"><button disabled={offline} onClick={()=>create(i)}><Plus/>{t('New player','لاعب جديد')}</button><button disabled={offline} onClick={()=>change(mode==='assign'?'':'assign')}><UserPlus/>{mode==='assign'?t('Cancel','إلغاء'):move}</button></div>}
 {mode==='assign'&&<div className="subform">{filter(t('Find an existing player','ابحث عن لاعب موجود'))}
 {candidates.map(a=><button key={a.id} className="member" disabled={busy} onClick={async()=>{if(await ask(t('Transfer '+a.name+' to '+coach.name+'? Medical access will be off.','نقل '+a.name+' إلى '+coach.name+'؟ سيتم إيقاف صلاحية البيانات الطبية.')))task(async()=>{await api('athletes',{id:a.id,version:a.version,coach:selected,medical:false},data.user.id);change('')})}}>
 <div>{a.name}<small>{data.coaches[a.c]?.name||t('Unassigned','بدون مدرب')}</small></div><UserRoundCheck/></button>)}
 {!candidates.length&&<p>{t('No other players available','لا يوجد لاعبون آخرون')}</p>}</div>}
 {roster.map(a=><div className="member" key={a.id}><button onClick={()=>show(a.i)}>{avatar(a.name,a.i)}<div>{a.name}<small>{a.club||'—'} · {a.logs.length} {t('results','نتيجة')}</small></div></button><button className="link" disabled={offline} onClick={()=>assign(a.i)}>{t('Manage','إدارة')}<ChevronRight/></button></div>)}
 {!roster.length&&<p>{t('No assigned players yet.','لا يوجد لاعبون مسندون بعد.')}</p>}</div></div>
}
