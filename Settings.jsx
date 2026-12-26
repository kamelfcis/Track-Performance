import {Preferences} from './Experience.jsx'
import React,{useEffect,useState} from 'react'
import {Camera,LoaderCircle,UserRound,LockKeyhole,History,RefreshCw,Eye,EyeOff,Copy,KeyRound,Check} from 'lucide-react'
import {api,upload} from './auth.jsx'
import {del} from 'idb-keyval'
import './settings.css'

function Secret({t,label,name='current'}){
 const [visible,V]=useState(false)
 return <label>{label||t('Current password','كلمة المرور الحالية')}<span className="entryfield"><LockKeyhole/><input dir="ltr" type={visible?'text':'password'} name={name} autoComplete={name==='current'?'current-password':'new-password'} required maxLength={256}/><button type="button" aria-label={visible?t('Hide password','إخفاء كلمة المرور'):t('Show password','إظهار كلمة المرور')} onClick={()=>V(!visible)}>{visible?<EyeOff/>:<Eye/>}</button></span></label>
}
function problem(e,t){
 if(e.status===403)return t('Check your current password.','راجع كلمة المرور الحالية.')
 if(e.status===429)return t('Too many attempts. Try again later.','محاولات كثيرة. حاول لاحقًا.')
 if(e.status===409)return t('Email already used or account changed. Refresh and retry.','البريد مستخدم أو الحساب اتغيّر. حدّث الصفحة وحاول مجددًا.')
 return t('Unable to save. Check your details and connection.','تعذر الحفظ. راجع البيانات والاتصال.')
}
export function ResetCoach({t,coach,uid,refresh}){
 const [link,L]=useState(''),[error,E]=useState(''),[busy,B]=useState(false),[copied,C]=useState(false)
 async function reset(e){
 e.preventDefault()
 if(busy)return
 B(true);E('')
 try{
 const {link}=await api('coaches/'+coach.id+'/reset',{current:new FormData(e.target).get('current')},uid)
 L(link);refresh()
 }catch(err){E(problem(err,t))}finally{B(false)}
 }
 return link?<div className="subform accountform"><b>{t('Private reset link','رابط خاص لتعيين كلمة المرور')}</b><p>{t('Valid once for 30 minutes. Share only with','صالح لمرة واحدة لمدة ٣٠ دقيقة. شاركه فقط مع')} {coach.name} · {coach.email}</p>
 <input dir="ltr" readOnly value={link} onFocus={e=>e.target.select()}/>
 <button className="primary" onClick={async()=>{try{await navigator.clipboard.writeText(link);C(true)}catch{E(t('Select the link and copy it manually.','حدد الرابط وانسخه يدويًا.'))}}}>{copied?<Check/>:<Copy/>}{copied?t('Copied','تم النسخ'):t('Copy link','نسخ الرابط')}</button>{error}</div>:
 <form className="subform accountform" onSubmit={reset}><b>{coach.name} · {coach.email}</b><p>{t('This signs the coach out and disables their password and earlier reset links immediately. Send the new link privately.','هيتم تسجيل خروج المدرب وإيقاف كلمة المرور والروابط السابقة فورًا. ابعت الرابط الجديد للمدرب بشكل خاص.')}</p>
 <Secret t={t} label={t('Your admin password','كلمة مرورك كمدير')}/>{error&&<span role="alert" className="danger">{error}</span>}
 <button className="primary" disabled={busy}>{busy?<LoaderCircle className='spin'/>:<KeyRound/>}{busy?t('Creating…','جارٍ الإنشاء…'):t('Create reset link','إنشاء رابط التعيين')}</button></form>
}


export function AccountImage({user,avatar}){
 const [bad,fail]=useState('')
 return user.avatar&&bad!==user.avatar?<img className="avatar userpic" src={'/api/account/avatar?v='+user.avatar} onError={()=>fail(user.avatar)} alt={user.name}/>:avatar(user.name,0)
}
const actions={
 avatar:['Updated profile photo','تغيير صورة الحساب'],
 'share issued':['Shared profile','إنشاء رابط الملف'],'share opened':['Opened shared profile','فتح الملف المشترك'],'share revoked':['Revoked profile access','إلغاء رابط الملف'],
 login:['Signed in','تسجيل دخول'],logout:['Signed out','تسجيل خروج'],'login failed':['Failed sign-in attempt','محاولة دخول فاشلة'],'verification failed':['Password verification failed','فشل التحقق من كلمة المرور'],
 activated:['Activated account','تفعيل الحساب'],'reset issued':['Issued password reset','إنشاء رابط إعادة تعيين'],'reset complete':['Set a new password','تعيين كلمة مرور جديدة'],'password changed':['Changed password','تغيير كلمة المرور'],
 invite:['Invited coach','دعوة مدرب'],reinvite:['Replaced invitation','تجديد دعوة'],enable:['Enabled coach','تفعيل مدرب'],disable:['Disabled coach','إيقاف مدرب'],edit:['Edited coach','تعديل بيانات مدرب'],delete:['Deleted coach','حذف مدرب'],
 'goal added':['Goal added','إضافة هدف'],'goal edited':['Goal updated','تعديل هدف'],'goal removed':['Goal removed','حذف هدف'],
 'session added':['Training week recorded','تسجيل أسبوع تدريب'],'session edited':['Training week updated','تعديل أسبوع تدريب'],'session removed':['Training week removed','حذف أسبوع تدريب'],
 'inbody recorded':['InBody measurement added','تسجيل قياسات InBody'],
 'nutrition saved':['Nutrition updated','تحديث التغذية'],'nutrition upload':['Nutrition file uploaded','رفع ملف تغذية'],'nutrition removed':['Nutrition file removed','حذف ملف تغذية'],
 'injury added':['Injury added','إضافة إصابة'],'injury edited':['Injury updated','تعديل إصابة'],
 'can_injuries=true':['Allowed injury updates','السماح بتعديل الإصابات'],'can_injuries=false':['Blocked injury updates','إيقاف تعديل الإصابات'],
 'can_edit=true':['Allowed player edits','السماح بتعديل اللاعبين'],'can_edit=false':['Blocked player edits','منع تعديل اللاعبين'],
 'can_add=true':['Allowed player creation','السماح بإضافة لاعبين'],'can_add=false':['Blocked player creation','منع إضافة لاعبين'],
 'athlete edit':['Edited player','تعديل لاعب'],'athlete delete':['Archived player','حذف لاعب'],'athlete restore':['Restored player','استرجاع لاعب'],
 photo:['Uploaded player photo','رفع صورة لاعب'],cleanup:['Photo cleanup pending','صورة قديمة بانتظار الحذف'],
 'result edited':['Result corrected','تعديل نتيجة'],'result restored':['Result restored','استرجاع نتيجة'],'result deleted':['Result deleted','حذف نتيجة'],result:['Recorded result','تسجيل نتيجة'],test:['Created test','إضافة اختبار'],'create test':['Created test','إضافة اختبار'],'test edit':['Edited test','تعديل اختبار'],'test delete':['Archived test','حذف اختبار'],'test restore':['Restored test','استرجاع اختبار']}
function describe(row,t){
 const s=row.event
 if(s.startsWith('profile '))return t('Updated','تعديل')+' · '+s.slice(8).split(',').map(f=>({name:t('Name','الاسم'),email:t('Email','الإيميل'),phone:t('Phone','الهاتف')})[f]).join('، ')
 if(s.startsWith('report '))return t('Generated PDF','إصدار تقرير')+' · '+s.slice(7)
 if(s.startsWith('assignment ')||s.startsWith('created athlete '))return (s.startsWith('assignment ')?t('Changed assignment or access','تعديل الإسناد أو الصلاحيات'):t('Added player','إضافة لاعب'))+' · '+(s.endsWith('true')?t('Medical access on','السجل الطبي متاح'):t('Medical access off','السجل الطبي محجوب'))
 return actions[s]?t(...actions[s]):t('Account activity','نشاط الحساب')
}
function ActivityLog({t,ar,avatar}){
 const [items,set]=useState([]),[actors,A]=useState([]),[actor,U]=useState(''),[days,D]=useState(''),[cursor,C]=useState(''),[more,N]=useState(null),[tick,T]=useState(0),[busy,B]=useState(true),[error,E]=useState(false)
 function reset(){C('');set([]);N(null);B(true);T(n=>n+1)}
 useEffect(()=>{
 let alive=true
 B(true);E(false)
 api('activity?'+new URLSearchParams({actor,days,before:cursor})).then(r=>{
 if(!alive)return
 set(old=>cursor?[...old,...r.items]:r.items);A(r.actors);N(r.next)
 }).catch(()=>alive&&E(true)).finally(()=>alive&&B(false))
 return()=>{alive=false}
 },[cursor,days,actor,tick])
 return <div className="auditbox">
 <div className="auditfilters"><select aria-label="Actor" value={actor} onChange={e=>{U(e.target.value);reset()}}><option value="">{t('Everyone','كل المستخدمين')}</option>{actors.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select>
 <select aria-label="Period" value={days} onChange={e=>{D(e.target.value);reset()}}><option value="">{t('All time','كل المدة')}</option>{[1,7,30,90].map(n=><option key={n} value={n}>{n===1?t('24 hours','٢٤ ساعة'):n+t(' days',' يوم')}</option>)}</select>
 <button className="link" aria-label="Refresh log" disabled={busy} onClick={reset}><RefreshCw className={busy?'spin':''}/></button></div>
 <small>{t('Newest first · Cairo time','الأحدث أولًا · بتوقيت القاهرة')}</small>
 {items.map(r=><div className="auditrow" key={r.cursor}>{avatar(r.who||'AA',0)}<div><b>{r.who||t('Unknown','غير معروف')}</b><span>{describe(r,t)}</span><small>{[r.subject,r.coach,r.athlete,r.test,r.score!=null?r.score+' '+r.unit:null].filter(Boolean).join(' · ')}</small></div><time>{new Date(r.time).toLocaleString(ar?'ar-EG':'en-GB',{timeZone:'Africa/Cairo',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'})}</time></div>)}
 {error?<p className="danger">{t('Could not load activity. Refresh to retry.','تعذر تحميل السجل. حاول التحديث.')}</p>:!items.length&&!busy&&<div className="emptylist">{t('No activity for this selection','لا يوجد نشاط لهذا الاختيار')}</div>}
 {more&&!error&&<button disabled={busy} className="link morelog" onClick={()=>C(more)}>{t('Load more','عرض المزيد')}</button>}</div>
}
export default function Settings({leave,initialTab=0,data,t,ar,refresh,offline,avatar,logout}){
 const user=data.user
 const [uploading,U]=useState(false),[photoError,PE]=useState(false)
 async function picture(e){
 const file=e.target.files?.[0];e.target.value=''
 if(!file||uploading)return
 U(true);PE(false)
 try{
 const {avatar}=await upload(file,null,user.id)
 const image=new Image();image.src='/api/account/avatar?v='+avatar;await image.decode()
 await refresh()
 }catch{PE(true)}finally{U(false)}
 }
 const [tab,S]=useState(initialTab),[busy,B]=useState(false),[error,E]=useState(''),[done,F]=useState(false)
 async function save(e){
 e.preventDefault()
 if(busy)return
 const form=e.currentTarget,values=Object.fromEntries(new FormData(form))
 E('');F(false)
 if(tab===1&&values.password!==values.confirm)return E(t('Passwords do not match.','كلمتا المرور غير متطابقتين.'))
 if(tab===1&&values.password===values.current)return E(t('Choose a different password.','اختر كلمة مرور مختلفة.'))
 B(true)
 try{
 delete values.confirm
 await api('account',{action:tab===1?'password':'profile',...values},user.id)
 if(tab===1){await del('roster');location.replace('/');return}
 form.elements.current.value=''
 await refresh();delete form.dataset.modified;F(true)
 }catch(err){E(problem(err,t))}finally{B(false)}
 }
 if(offline)return <div className="box settings">{t('Reconnect to manage your account.','اتصل بالإنترنت لإدارة حسابك.')}<Preferences {...{t,logout,offline,busy}}/></div>
 return <div className="box settings">
 <div className="settingshead"><div className="picwrap"><AccountImage user={user} avatar={avatar}/>{!!user.admin&&data.storage&&<label className="picedit">{uploading?<LoaderCircle className="spin"/>:<Camera/>}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading||busy} aria-label={t('Change profile photo','تغيير صورة الحساب')} onChange={picture}/></label>}</div><div><h2>{user.name}</h2><small>{user.admin?t('Super admin','مدير النظام'):t('Coach','مدرب')} · {user.email}</small></div></div>
 {photoError&&<p role="alert">{t('Photo unavailable. Choose a JPG, PNG or WebP and retry.','تعذر عرض الصورة. جرّب صورة JPG أو PNG أو WebP.')}</p>}
 <button className="link" onClick={()=>window.dispatchEvent(new Event('alertsettings'))}>{t('Notification preferences','إعدادات الإشعارات')}</button><div className="settingtabs">{[[UserRound,t('Profile','حسابي')],[LockKeyhole,t('Security','الأمان')],[History,t('Activity log','سجل النشاط')]].map(([Icon,name],i)=>(i<2||!!user.admin)&&<button key={i} aria-pressed={tab===i} disabled={busy} onClick={()=>i!==tab&&leave(()=>{S(i);E('');F(false)})}><Icon/>{name}</button>)}</div>
 {tab===2?<ActivityLog {...{t,ar,avatar}}/>:<form className="accountform" onSubmit={save} key={tab}>
 {tab===0?<><label>{t('Full name','الاسم الكامل')}<input name="name" autoComplete="name" defaultValue={user.name} required maxLength={100}/></label>
 <label>{t('Sign-in email','بريد تسجيل الدخول')}<input dir="ltr" type="email" name="email" autoComplete="username" defaultValue={user.email} required maxLength={254}/></label>
 <label>{t('Phone number','رقم الهاتف')}<input name="phone" type="tel" dir="ltr" autoComplete="tel" defaultValue={user.phone} maxLength={40}/></label>
 <small>{t('Changing your email signs you out on other devices.','تغيير الإيميل هيسجّل خروجك من الأجهزة التانية.')}</small>
 <Secret t={t}/></>:<>
 <Secret t={t}/><Secret name="password" t={t} label={t('New password','كلمة المرور الجديدة')}/><Secret name="confirm" t={t} label={t('Confirm new password','تأكيد كلمة المرور')}/>
 <small>{t('You will sign in again on every device.','هتحتاج تسجّل دخول من جديد على كل الأجهزة.')}</small></>}
 {error&&<b role="alert" className="danger">{error}</b>}{done&&<b className="link" role="status">{t('Saved successfully','تم الحفظ بنجاح')}</b>}
 <button className="primary" disabled={busy}>{busy&&<LoaderCircle className="spin"/>}{busy?t('Saving…','جارٍ الحفظ…'):tab?t('Change password','تغيير كلمة المرور'):t('Save changes','حفظ التعديلات')}</button>
 </form>}<Preferences {...{t,logout,offline,busy:busy||uploading}}/></div>
}
