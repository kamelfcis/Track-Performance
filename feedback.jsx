import React from 'react'
import {createRoot} from 'react-dom/client'
import {Dialog} from 'radix-ui'
import {CircleAlert,ShieldQuestion} from 'lucide-react'
import './feedback.css'

let active=false
function present(message,question){
 if(active)return Promise.resolve(false)
 active=true
 const ar=document.documentElement.lang==='ar'
 const el=document.createElement('div')
 document.body.append(el)
 const root=createRoot(el)
 return new Promise(resolve=>{
 let finished=false
 const finish=value=>{
 if(finished)return
 finished=true
 root.unmount()
 el.remove()
 active=false
 resolve(value)
 }
 root.render(<Dialog.Root open onOpenChange={val=>{if(!val)finish(false)}}><Dialog.Portal>
 <Dialog.Overlay className="askshade"/>
 <Dialog.Content className="askcard">
 <span>{question?<ShieldQuestion/>:<CircleAlert/>}</span>
 <Dialog.Title>{question?(ar?'تأكيد الإجراء':'Confirm action'):(ar?'تنبيه':'Please check')}</Dialog.Title>
 <Dialog.Description>{message}</Dialog.Description>
 <div>{question&&<button className="askcancel" onClick={()=>finish(false)}>{ar?'إلغاء':'Cancel'}</button>}
 <button className="primary askok" onClick={()=>finish(true)}>{question?(ar?'تأكيد':'Confirm'):(ar?'حسنًا':'Got it')}</button></div>
 </Dialog.Content></Dialog.Portal></Dialog.Root>)
 })
}
export const ask=message=>present(message,true)
export const notifyUser=message=>present(message,false)
