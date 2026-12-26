import React,{useEffect,useRef,useState} from 'react'
import {LayoutDashboard,Users,Plus,ClipboardList,Ellipsis,UserPlus,Timer,Scale,HeartPulse,FileText,Settings,History,LogOut,Trash2,UserRoundCheck,ArrowLeft,ChevronRight,ChevronLeft,Search,CloudOff,CloudCheck,RefreshCw} from 'lucide-react'
import {ask} from './feedback.jsx'
import './navigation.css'

export function useLeave(t,modal,busy,dirtyGroup,dismiss){
 const current=useRef(null)
 const dirty=()=>dirtyGroup.current||document.querySelector('form[data-modified="yes"],form[data-unsaved="true"]')
 async function leave(fn){
 if(busy||document.querySelector('form[aria-busy="true"]'))return
 if(dirty()&&!await ask(t('Discard unsaved changes?','تجاهل التعديلات غير المحفوظة؟')))return
 dirtyGroup.current=false
 document.querySelectorAll('form[data-modified]').forEach(f=>delete f.dataset.modified)
 fn()
 }
 current.current={dismiss,dirty,modal}
 useEffect(()=>{
 const mark=e=>{
 const f=e.target.form
 if(f&&!f.matches('.reportform,.nutrition,.fieldform')&&!e.target.matches('[type=search]')&&!f.closest('.sharetools'))f.dataset.modified='yes'
 }
 const unload=e=>{if(current.current.dirty()){e.preventDefault();e.returnValue=''}}
 const pop=()=>{if(current.current.modal){
 window.history.pushState({tpPlayer:true},'')
 const panel=document.querySelector('.dockPanel .line button');if(panel)panel.click();else if(!document.querySelector('.askcard'))current.current.dismiss(false)
 }}
 document.addEventListener('input',mark)
 window.addEventListener('beforeunload',unload)
 window.addEventListener('popstate',pop)
 return ()=>{document.removeEventListener('input',mark);window.removeEventListener('beforeunload',unload);window.removeEventListener('popstate',pop)}
 },[])
 useEffect(()=>{
 if(modal&&!window.history.state?.tpPlayer)window.history.pushState({tpPlayer:true},'')
 if(!modal&&window.history.state?.tpPlayer)window.history.back()
 },[!!modal])
 return leave
}

export function Connection({pending,offline,t,busy}){
 const Icon=offline?CloudOff:pending||busy?RefreshCw:CloudCheck
 return <span role="status" className={'tpConnection '+(offline||pending?'waiting':'')}><Icon size={16}/>{offline?t('Offline','غير متصل'):pending?pending+' '+t('pending','معلّقة'):busy?t('Saving','جارٍ الحفظ'):t('Synced','متزامن')}</span>
}
export function PlayerTop({t,back,move,pos,total,actions,setActions,connection}){
 return <div className="playerTop">
 <button type="button" className="goBack" onClick={back}><ArrowLeft size={18}/>{t('Back','رجوع')}</button>
 {connection}
 <div className="playerSteps">
 <button aria-label={t('Previous player','اللاعب السابق')} disabled={pos<=0} onClick={()=>move(-1)}><ChevronLeft/></button>
 <small dir="ltr">{pos+1} / {total}</small>
 <button aria-label={t('Next player','اللاعب التالي')} disabled={pos<0||pos>=total-1} onClick={()=>move(1)}><ChevronRight/></button>
 </div>
 <button className="playerOptions" aria-expanded={actions} aria-label={t('Player actions','خيارات اللاعب')} onClick={()=>setActions(!actions)}><Ellipsis/></button>
 </div>
}

export function Dock({page,t,go,leave,admin,offline,canAdd,labels,create,log,batch,tests,medical,injury,players,focusPlayer,logout,archive,profile,specialist,allowReports,allowLog,allowGroup,disabled}){
 const [panel,set]=useState(''),[query,Q]=useState('')
 const run=fn=>leave(()=>{set('');Q('');fn()})
 const more=t('More','المزيد'),quick=t('Quick actions','إجراءات سريعة')
 const choices=panel==='more'?[
 admin&&[UserRoundCheck,labels[2],()=>go(2)],allowReports&&[FileText,labels[4],()=>go(4)],
 admin&&!offline&&[History,t('Activity log','سجل النشاط'),()=>go(5,2)],
 [Settings,labels[5],()=>go(5)],admin&&!offline&&[Trash2,t('Deleted players','اللاعبون المحذوفون'),archive],
 admin&&[Trash2,t('Deleted tests','الاختبارات المحذوفة'),()=>go(3,1)],[LogOut,t('Sign out','تسجيل الخروج'),logout]
 ]:panel==='quick'?[
 [Search,t('Find player','بحث عن لاعب'),'find'],
 canAdd&&!offline&&[UserPlus,t('Add player','إضافة لاعب'),()=>create()],
 allowLog&&[Timer,t('Log result','سجّل نتيجة'),log],
 allowGroup&&[Users,t('Group entry','تسجيل جماعي'),'batch'],
 medical&&[Scale,t('InBody','قياسات InBody'),'body'],
 injury&&[HeartPulse,t('Add injury','إضافة إصابة'),'injury']
 ]:null
 const matches=panel==='batch'?tests.filter(x=>!x.archived):players.filter(p=>panel==='find'||admin||(panel==='body'?p.perms?.nutrition:p.perms?.injuries))
 const filtered=matches.filter(x=>(x.name+' '+(x.code||'')).toLowerCase().includes(query.trim().toLowerCase()))
 const toggle=v=>{Q('');set(panel===v?'':v)}
 useEffect(()=>{if(!panel)return
 const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();set('')}}
 document.addEventListener('keydown',key,true)
 return ()=>document.removeEventListener('keydown',key,true)
 },[panel])
 return <>
 {panel&&<div className="dockShade" onClick={()=>set('')}><div className="dockPanel" onClick={e=>e.stopPropagation()}>
 <div className="line"><strong>{panel==='more'?more:panel==='quick'?quick:panel==='batch'?t('Choose test','اختر الاختبار'):t('Choose player','اختر اللاعب')}</strong><button onClick={()=>set('')}>{t('Close','إغلاق')}</button></div>
 {choices?choices.filter(Boolean).map(([Icon,title,fn])=><button key={title} onClick={()=>typeof fn==='string'?toggle(fn):run(fn)}><Icon/>{title}</button>):<>
 <input autoFocus type="search" placeholder={panel==='batch'?t('Test name','اسم الاختبار'):t('Name or Player ID','الاسم أو رقم اللاعب')} value={query} onChange={e=>Q(e.target.value)}/>
 {filtered.map(x=><button key={x.id} onClick={()=>run(()=>panel==='batch'?batch({...x,j:tests.indexOf(x)}):focusPlayer(x,panel))}>{x.name}<small>{x.code||x.unit}</small></button>)}
 {!filtered.length&&<p>{t('No matches','لا توجد نتائج')}</p>}</>}
 </div></div>}
 <div className="tpDock" style={specialist?{gridTemplateColumns:"repeat(3,1fr)"}:undefined} role="navigation" aria-label={t('Navigation','التنقل')}>
 {[[LayoutDashboard,labels[0],0],[Users,labels[1],1],[Plus,quick,'quick'],[ClipboardList,labels[3],3],[Ellipsis,more,'more']].filter(([,label,k])=>!specialist||![0,3].includes(k)).map(([Icon,label,k])=><button key={k} disabled={disabled} aria-label={label} aria-expanded={typeof k==='string'?panel===k:undefined} className={k==='quick'?'quickKey':(profile?1:page)===k||k==='more'&&[2,4,5].includes(page)&&!profile?'current':''} onClick={()=>typeof k==='string'?toggle(k):run(()=>go(k))}><Icon/>{k!=='quick'&&label}</button>)}
 </div></>
}
