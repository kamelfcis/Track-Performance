import React,{useState,useSyncExternalStore} from 'react'
import {DropdownMenu} from 'radix-ui'
import {ChevronDown,Settings,SlidersHorizontal,LogOut,Volume2,Vibrate,Sun,Moon,Smartphone} from 'lucide-react'
import {InstallButton} from './Install.jsx'
import './experience.css'

const media=matchMedia('(prefers-color-scheme: dark)')
const setting=()=>localStorage.getItem('tp.appearance')||'system'
const darkMode=()=>setting()==='dark'||(setting()==='system'&&media.matches)
function paint(){
 const dark=darkMode()
 document.body.classList.toggle('dark',dark)
 document.body.classList.toggle('light',!dark)
 document.querySelector('meta[name=theme-color]').content=dark?'#071320':'#f4f7fb'
 window.dispatchEvent(new Event('tp-preferences'))
}
const subscribe=cb=>{window.addEventListener('tp-preferences',cb);return ()=>window.removeEventListener('tp-preferences',cb)}
export function useDark(){return useSyncExternalStore(subscribe,darkMode)}
export function chooseTheme(choice){localStorage.setItem('tp.appearance',choice);paint()}
media.addEventListener?.('change',paint)
window.addEventListener('storage',e=>{if(e.key?.startsWith('tp.'))paint()})
paint()

let audio,last=-Infinity
const enabled=k=>localStorage.getItem('tp.'+k)!=='off'
function tap(e){
 if(!e.isTrusted||!e.target.closest?.('button:enabled,a[href],[role=menuitem],[role=switch],select,input[type=checkbox],input[type=file],.installTrigger')||performance.now()-last<65)return
 last=performance.now()
 if(enabled('vibrate'))try{navigator.vibrate?.(9)}catch{}
 if(!enabled('sound'))return
 try{
 const Audio=window.AudioContext||window.webkitAudioContext
 if(!Audio)return
 if(!audio||audio.state==='closed')audio=new Audio()
 if(audio.state!=='running')audio.resume().catch(()=>{})
 const now=audio.currentTime,o=audio.createOscillator(),g=audio.createGain()
 o.type='sine';o.frequency.setValueAtTime(760,now);o.frequency.exponentialRampToValueAtTime(460,now+.042)
 g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(.038,now+.004);g.gain.exponentialRampToValueAtTime(.0001,now+.053)
 o.connect(g);g.connect(audio.destination)
 o.onended=()=>{o.disconnect();g.disconnect()};o.start(now);o.stop(now+.06)
 }catch{}
}
document.addEventListener('click',tap,true)
document.addEventListener('visibilitychange',()=>{if(document.hidden&&audio?.state==='running')audio.suspend().catch(()=>{})})

export function AccountMenu({user,t,open,children}){
 return <DropdownMenu.Root dir={t('ltr','rtl')}>
 <DropdownMenu.Trigger className="accountToggle" aria-label={t('Account menu','قائمة الحساب')}>
 {children}<ChevronDown className="accountArrow"/></DropdownMenu.Trigger>
 <DropdownMenu.Portal><DropdownMenu.Content className="accountPop" align="end" sideOffset={10} collisionPadding={12}>
 <DropdownMenu.Label><strong>{user.name}</strong><small>{user.email}</small></DropdownMenu.Label>
 <DropdownMenu.Item onSelect={()=>open(false)}><Settings/>{t('Account settings','إعدادات الحساب')}</DropdownMenu.Item>
 <DropdownMenu.Item onSelect={()=>open(true)}><SlidersHorizontal/>{t('Appearance & feedback','المظهر والتفاعل')}</DropdownMenu.Item>
 </DropdownMenu.Content></DropdownMenu.Portal></DropdownMenu.Root>
}

function Toggle({id,Icon,children}){
 const [on,set]=useState(()=>enabled(id))
 return <button className="prefToggle" type="button" role="switch" aria-checked={on} onClick={()=>{localStorage.setItem('tp.'+id,on?'off':'on');set(!on)}}><Icon/>{children}<i/></button>
}
export function Preferences({t,logout,offline,busy}){
 const mode=useSyncExternalStore(subscribe,setting)
 const [leaving,L]=useState(false)
 return <div className="prefPane" id="preferences">
 <h2>{t('Appearance & feedback','المظهر والتفاعل')}</h2>
 <div className="prefModes">{[['system',Smartphone,t('Device','الجهاز')],['light',Sun,t('Light','فاتح')],['dark',Moon,t('Dark','داكن')]].map(([id,Icon,label])=><button type="button" key={id} onClick={()=>chooseTheme(id)} aria-pressed={id===mode}><Icon/>{label}</button>)}</div>
 <Toggle id="sound" Icon={Volume2}>{t('Tap sounds','صوت الضغط')}</Toggle>
 {'vibrate' in navigator&&<Toggle id="vibrate" Icon={Vibrate}>{t('Touch vibration','اهتزاز عند الضغط')}</Toggle>}
 <InstallButton place="tpSettings" t={t}/>
 <button type="button" className="accountExit" disabled={offline||busy||leaving} onClick={async()=>{if(leaving)return;L(true);try{await logout()}finally{L(false)}}}><LogOut/>{leaving?t('Signing out…','جارٍ تسجيل الخروج…'):t('Sign out','تسجيل خروج')}</button>
 </div>
}
