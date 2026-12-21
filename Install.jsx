import React,{useEffect,useState} from 'react'
import {Dialog} from 'radix-ui'
import {Download,Share,PlusSquare,EllipsisVertical,X,Check,LoaderCircle,Smartphone,MonitorDown,ExternalLink} from 'lucide-react'
import './install.css'

const ua=navigator.userAgent
const ios=/iPhone|iPad|iPod/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
const android=/Android/i.test(ua)
const embedded=/FBAN|FBAV|Instagram|; wv\)|WhatsApp|Line\//i.test(ua)||(ios&&!/Safari|CriOS|FxiOS|EdgiOS/i.test(ua))
const standalone=matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)')
const installed=()=>standalone.matches||navigator.standalone===true
const dismissed='track.install.after'
const emit=()=>window.dispatchEvent(new Event('tp-install-state'))
let nativePrompt=null,finished=false
window.addEventListener('beforeinstallprompt',e=>{
 e.preventDefault()
 nativePrompt=e
 finished=false
 emit()
})
window.addEventListener('appinstalled',()=>{
 finished=true;nativePrompt=null;emit()
 try{localStorage.setItem(dismissed,String(Date.now()+90*86400000))}catch{}
})
standalone.addEventListener?.('change',emit)
function available(){return !finished&&!installed()}
function shouldOpen(){
 try{return available()&&Date.now()>Number(localStorage.getItem(dismissed)||0)&&!sessionStorage.getItem('tp-install-dismissed')}catch{return available()}
}
export function InstallButton({t,place}){
 const [visible,V]=useState(available)
 useEffect(()=>{
 const update=()=>V(available())
 window.addEventListener('tp-install-state',update)
 return ()=>window.removeEventListener('tp-install-state',update)
 },[])
 if(!visible)return null
 return <button type="button" className={place} onClick={()=>window.dispatchEvent(new Event('tp-install-open'))}><Download/>{t('Install app','تثبيت التطبيق')}</button>
}
export function InstallSheet({skip}){
 const [open,O]=useState(false),[busy,B]=useState(false),[manual,M]=useState(false),[native,N]=useState(!!nativePrompt)
 const [ar,A]=useState(localStorage.lang==='ar')
 const t=(en,arabic)=>ar?arabic:en
 function close(){
 O(false);M(false)
 try{sessionStorage.setItem('tp-install-dismissed','1');localStorage.setItem(dismissed,String(Date.now()+7*86400000))}catch{}
 }
 useEffect(()=>{
 const show=()=>{if(available()){A(localStorage.lang==='ar');M(false);O(true)}}
 const change=()=>{N(!!nativePrompt);if(!available())O(false)}
 window.addEventListener('tp-install-open',show)
 window.addEventListener('tp-install-state',change)
 const timer=!skip&&(ios||android)&&shouldOpen()?setTimeout(()=>{
 if(!document.querySelector('[role=dialog]')&&!document.activeElement?.matches('input,textarea,select')&&shouldOpen())show()
 },650):null
 return ()=>{clearTimeout(timer);window.removeEventListener('tp-install-open',show);window.removeEventListener('tp-install-state',change)}
 },[])
 async function install(){
 if(busy)return
 if(!nativePrompt){M(true);return}
 const prompt=nativePrompt;nativePrompt=null;B(true)
 try{
 await prompt.prompt()
 const choice=await prompt.userChoice
 if(choice?.outcome==='accepted'){finished=true;emit()}
 close()
 }catch{M(true);N(false)}finally{B(false)}
 }
 const phone=ios||android
 const instructions=embedded&&!native?[[ExternalLink,ios?t('Open this page in Safari.','افتح الصفحة في Safari.'):t('Open this page in Chrome.','افتح الصفحة في Chrome.')]]:ios?[
 [Share,t('Tap Share in Safari.','اضغط على «مشاركة» في Safari.')],
 [PlusSquare,t('Choose Add to Home Screen.','اختار «إضافة إلى الشاشة الرئيسية».')],
 [Check,t('Keep Open as Web App on if shown, then tap Add.','فعّل «فتح كتطبيق ويب» لو ظهرت، واضغط «إضافة».')]
 ]:android?[
 [EllipsisVertical,t('Open the Chrome menu.','افتح قائمة Chrome.')],
 [PlusSquare,t('Choose Add to Home screen or Install app.','اختار «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق».')],
 [Check,t('Tap Install or Add to confirm.','اضغط «تثبيت» أو «إضافة» للتأكيد.')]
 ]:[[MonitorDown,t('In Chrome or Edge, look for Install in the address bar or browser menu.','في Chrome أو Edge، اختار التثبيت من شريط العنوان أو قائمة المتصفح.')]]
 const steps=manual||ios||(!native&&embedded)
 return <Dialog.Root open={open} onOpenChange={v=>{if(!v&&!busy)close()}}><Dialog.Portal>
 <Dialog.Overlay className="tpShade"/>
 <Dialog.Content className="tpSheet" dir={ar?'rtl':'ltr'} onOpenAutoFocus={e=>e.preventDefault()}>
 <div className="tpCover">
 <button type="button" className="tpClose" aria-label={t('Dismiss installation','إغلاق التثبيت')} onClick={close}><X/></button>
 <img src="/app-192.png" width="80" height="80" alt=""/>
 <div dir="ltr"><strong>Track<span>Player</span></strong><small>AA PERFORMANCE</small></div>
 </div>
 <div className="tpBody">
 <Dialog.Title>{phone?t('Add to your home screen','أضف التطبيق لشاشتك الرئيسية'):t('Install TrackPlayer','تثبيت TrackPlayer')}</Dialog.Title>
 <Dialog.Description>{t('Open your players and log results in one tap, straight from the field.','افتح ملفات لاعبيك وسجّل النتائج من الملعب بضغطة واحدة.')}</Dialog.Description>
 {steps&&<ol>{instructions.map(([Icon,line],i)=><li key={i}><span><Icon/></span>{line}</li>)}</ol>}
 <button className="primary tpAction" type="button" disabled={busy} onClick={steps?close:install}>
 {busy?<LoaderCircle className="spin"/>:steps?<Check/>:native?<Download/>:<Smartphone/>}
 {busy?t('Opening…','جارٍ الفتح…'):steps?t('Got it','تمام'):native?t('Install now','تثبيت الآن'):t('Show install steps','خطوات التثبيت')}
 </button>
 {!steps&&<button type="button" className="tpLater" disabled={busy} onClick={close}>{t('Not now','مش دلوقتي')}</button>}
 </div>
 </Dialog.Content></Dialog.Portal></Dialog.Root>
}
