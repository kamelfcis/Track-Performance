import React,{useEffect,useRef,useState} from 'react'
import {Bell,X,CheckCheck,Settings2,Trash2} from 'lucide-react'
import {io} from './live/client.js'
import {api} from './auth.jsx'
import {ask,notifyUser} from './feedback.jsx'
function captureAlert(id){
 if(!/^[1-9][0-9]{0,17}$/.test(String(id)))return
 sessionStorage.tpAlert=String(id)
 window.dispatchEvent(new Event('tp-open-alert'))
}
function readHash(){
 const m=location.hash.match(/^#alert=([1-9][0-9]{0,17})$/)
 if(m){history.replaceState(history.state,'',location.pathname+location.search);captureAlert(m[1])}
}
readHash()
window.addEventListener('hashchange',readHash)
navigator.serviceWorker?.addEventListener('message',e=>{
 if(e.data?.type==='open-alert')captureAlert(e.data.id)
})
const topics={assignment:['Player assigned','إسناد لاعب'],removed:['Player removed','سحب لاعب'],permissions:['Access updated','تحديث الصلاحيات'],player:['Player updated','تحديث لاعب'],test:['Test updated','تحديث اختبار'],result:['Test results','نتائج الاختبارات'],injury:['Injury update','تحديث الإصابات'],nutrition:['Nutrition update','تحديث التغذية'],inbody:['InBody recorded','قياس InBody'],goal:['Monthly goals','الأهداف الشهرية'],session:['Weekly log','السجل الأسبوعي'],photo:['Player photo','صورة اللاعب']}
export function Notifications({uid,t,refresh,openPlayer,leave,ar}){
 const [data,set]=useState({items:[],muted:[]}),[open,show]=useState(false),[prefs,config]=useState(false),[online,connect]=useState(false)
 const [kind,K]=useState(''),[author,A]=useState(''),[day,D]=useState(''),[busy,B]=useState(false),[sub,S]=useState(null)
 const [sound,enable]=useState(localStorage['sound-'+uid]!=='off')
 const latest=useRef();latest.current={refresh,sound}
 const seq=useRef(0)
 const load=()=>{const id=++seq.current;return api('alerts').then(r=>{if(id===seq.current)set(r)}).catch(()=>{})}
 useEffect(()=>{
 const socket=io({transports:['websocket'],reconnectionDelayMax:10000})
 let timer,last=0
 const update=()=>{clearTimeout(timer);timer=setTimeout(()=>{latest.current.refresh();load()},150)}
 socket.on('connect',()=>{connect(true);load();if(last)update();last=1})
 socket.on('disconnect',()=>connect(false))
 socket.on('refresh',update)
 socket.on('bell',()=>{
 update()
 if(latest.current.sound&&!document.hidden)try{
 const c=new AudioContext(),o=c.createOscillator(),g=c.createGain()
 o.frequency.value=730;g.gain.value=.045;g.gain.exponentialRampToValueAtTime(.0001,c.currentTime+.16);o.connect(g).connect(c.destination);o.start();o.stop(c.currentTime+.18);setTimeout(()=>c.close(),450)
 }catch{}
 })
 const poll=setInterval(()=>{if(!document.hidden&&!socket.connected)load()},15000)
 const settings=()=>{config(true);show(true)}
 window.addEventListener('alertsettings',settings)
 load()
 if('serviceWorker' in navigator&&'PushManager' in window)navigator.serviceWorker.ready.then(r=>r.pushManager.getSubscription()).then(S).catch(()=>{})
 return()=>{socket.disconnect();clearTimeout(timer);clearInterval(poll);window.removeEventListener('alertsettings',settings)}
 },[uid])
 const post=body=>api('alerts',body,uid)
 async function save(body){if(busy)return;B(true);try{await post(body);await load()
 if(body.action==='clear'){
 const reg=await navigator.serviceWorker?.getRegistration().catch(()=>null)
 const shown=await reg?.getNotifications?.().catch(()=>[])
 for(const notification of shown||[])if(/^tp-\d+$/.test(notification.tag)&&BigInt(notification.tag.slice(3))<=BigInt(body.id))notification.close()
 }
 }catch{notifyUser(t('Could not save','تعذر الحفظ'))}finally{B(false)}}
 async function push(){
 if(busy)return
 B(true)
 try{
 if(sub){await post({action:'unsubscribe',endpoint:sub.endpoint});await sub.unsubscribe();S(null);return}
 if(await Notification.requestPermission()!=='granted')throw Error()
 const reg=await navigator.serviceWorker.ready
 const s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:data.publicKey})
 await post({action:'subscribe',subscription:s.toJSON()});S(s)
 }catch{notifyUser(t('Enable notifications for TrackPlayer in your browser settings.','اسمح بإشعارات TrackPlayer من إعدادات المتصفح.'))}finally{B(false)}
 }
 const jump=useRef()
 jump.current=async()=>{
 const id=sessionStorage.tpAlert
 if(!id||!navigator.onLine)return
 try{
 const response=await api('alerts?id='+id)
 if(sessionStorage.tpAlert!==id)return
 const item=response.items[0]
 if(!item){
 delete sessionStorage.tpAlert
 show(true);config(false);load()
 notifyUser(t('This update is no longer available.','التحديث لم يعد متاحًا.'))
 return
 }
 await refresh()
 if(sessionStorage.tpAlert!==id)return
 delete sessionStorage.tpAlert
 leave(()=>{show(false);openPlayer({...item,label:t(...topics[item.kind])});save({action:'read',id})})
 }catch(error){
 if(error.status===401)refresh()
 else notifyUser(t('Reconnect to open this notification.','أعد الاتصال لفتح الإشعار.'))
 }
 }
 useEffect(()=>{
 const run=()=>jump.current()
 window.addEventListener('tp-open-alert',run)
 window.addEventListener('online',run)
 run()
 return ()=>{window.removeEventListener('tp-open-alert',run);window.removeEventListener('online',run)}
 },[uid])
 const unread=data.items.filter(x=>!x.seen).length
 const filtered=data.items.filter(x=>(!kind||x.kind===kind)&&(!author||author===x.actor)&&(!day||new Date(x.stamp).toLocaleDateString('sv-SE')===day))
 const title=t('Notifications','الإشعارات')
 return <><button className="bellKey" data-live={online} onClick={()=>{show(true);config(false);load()}} aria-label={title}><Bell size={20}/>{!!unread&&<b>{unread>99?'99+':unread}</b>}</button>
 {open&&<div className="inboxShade" onClick={()=>show(false)}><section role="dialog" aria-label={title} className="inboxSheet" onClick={e=>e.stopPropagation()}>
 <div className="line"><strong>{title}</strong><small>{online?t('Live','مباشر'):t('Reconnecting','إعادة الاتصال')}</small>
 <button aria-label={t('Preferences','التفضيلات')} onClick={()=>config(!prefs)}><Settings2/></button><button aria-label={t('Close alerts','إغلاق الإشعارات')} onClick={()=>show(false)}><X/></button></div>
 {prefs?<><button disabled={busy||!data.publicKey||!('PushManager' in window)} className="primary" onClick={push}>{sub?t('Disable device notifications','تعطيل إشعارات الجهاز'):t('Enable device notifications','تفعيل إشعارات الجهاز')}</button>
 <label><input type="checkbox" checked={sound} onChange={()=>{localStorage['sound-'+uid]=sound?'off':'on';enable(!sound)}}/>{t('Notification sound','صوت الإشعارات')}</label>
 {Object.entries(topics).map(([k,v])=><label key={k}><input type="checkbox" disabled={busy} checked={!data.muted.includes(k)} onChange={()=>save({action:'mute',muted:data.muted.includes(k)?data.muted.filter(x=>x!==k):[...data.muted,k]})}/>{t(...v)}</label>)}</>:<>
 <div className="inboxFilters"><select value={kind} onChange={e=>K(e.target.value)}><option value="">{t('All types','كل الأنواع')}</option>{Object.entries(topics).map(([k,v])=><option key={k} value={k}>{t(...v)}</option>)}</select>
 <select value={author} onChange={e=>A(e.target.value)}><option value="">{t('Everyone','الجميع')}</option>{[...new Map(data.items.map(x=>[x.actor,x.author]))].map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><input type="date" value={day} onChange={e=>D(e.target.value)}/></div>
 <div className="inboxActions">{!!data.items.length&&<button type="button" disabled={busy} onClick={async()=>{
 const id=data.items[0].id
 if(await ask(t('Clear all notifications for your account? Activity history will stay available.','مسح كل إشعارات حسابك؟ سجل النشاط هيفضل موجود.'))){
 await save({action:'clear',id});K('');A('');D('')
 }
 }}><Trash2 size={16}/>{t('Clear all','مسح الكل')}</button>}
 {!!unread&&<button disabled={busy} className="link" onClick={()=>save({action:'read',all:true,id:data.items[0].id})}><CheckCheck/>{t('Mark all read','تحديد الكل كمقروء')}</button>}</div>
 {!filtered.length&&<p>{t('No notifications','لا توجد إشعارات')}</p>}
 {filtered.map(n=><button key={n.id} className="inboxItem" data-kind={n.kind} data-read={n.seen} onClick={()=>captureAlert(n.id)}>
 <b>{t(...topics[n.kind])} {n.amount>1?'× '+n.amount:''}</b><span>{n.author} {n.player?' · '+n.player:''}</span><small>{new Date(n.stamp).toLocaleString(ar?'ar-EG':'en-GB')}</small></button>)}</>}
 </section></div>}</>
}
