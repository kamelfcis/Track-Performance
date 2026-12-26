import React from 'react'
import {sections} from './visibility.mjs'
import './visibility.css'
export function Visibility({t,value,set,medical,disabled}){
 function toggle(k){
 let next=value.includes(k)?value.filter(x=>x!==k):[...value,k]
 if(!next.includes('weekly'))next=next.filter(x=>x!=='notes')
 set(next)
 }
 return <fieldset className="visibility" disabled={disabled}>
 <legend>{t('Visible to the player','ما يظهر للاعب')} · {value.length}</legend>
 <div>{Object.entries(sections).map(([key,label])=><label key={key}>
 <input type="checkbox" data-section={key} checked={value.includes(key)} disabled={(['plan','injuries','inbody'].includes(key)&&!medical)||(key==='notes'&&!value.includes('weekly'))} onChange={()=>toggle(key)}/>
 {t(...label)}</label>)}</div>
 {!medical&&<small>{t('InBody, nutrition plans and injuries require medical access.','مشاركة InBody والنظام الغذائي والإصابات تتطلب إذنًا طبيًا.')}</small>}
 {value.some(k=>['personal','contact','injuries','notes','plan','inbody'].includes(k))&&<small>{t('Review sensitive details before sharing.','راجع البيانات الحساسة المحددة قبل المشاركة.')}</small>}
 {!value.length&&<small>{t('Choose at least one section.','اختر قسمًا واحدًا على الأقل.')}</small>}
 </fieldset>
}
