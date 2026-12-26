import React,{useState} from 'react'
import {permissions,roles,preset,rights} from './rights.mjs'
import {api} from './auth.jsx'
import './permissions.css'
export function Permissions({coach:c,people,t,busy,task,uid,offline}){
 const [pid,select]=useState(''),a=people.find(x=>x.id===pid)
 const assigned=a?.specialists?.find(x=>x.uid===c.id)
 const primary=a?.coach===c.id
 const local=assigned?.overrides||{}
 const effective=rights(c,primary?a:{},local)
 const send=(config,role='custom',remove=false)=>task(()=>api('permissions/'+c.id,{rights:config,role,athlete:a?.id,version:a?.version,remove},uid))
 const toggle=k=>{
 const val=!effective[k],next={...(a?local:c.rights),[k]:val}
 if(val&&['manage','body'].includes(k))next.nutrition=true
 if(k==='nutrition'&&val){
 if(!('manage' in next))next.manage=false
 if(!('body' in next))next.body=false
 }
 if(k==='nutrition'&&!val)next.manage=next.body=false
 if(k==='edit'&&!('photo' in next))next.photo=val
 send(next)
 }
 return <section className="rightsPanel">
 <h3>{t('Permissions','الصلاحيات')}</h3>
 <label>{t('Apply to','نطاق الصلاحيات')}<select aria-label="Permission scope" value={pid} disabled={busy||offline} onChange={e=>select(e.target.value)}>
 <option value="">{t('Coach defaults','صلاحيات المدرب العامة')}</option>
 {people.map(p=><option key={p.id} value={p.id}>{p.name} · {p.code} {p.coach===c.id||p.specialists?.some(x=>x.uid===c.id)?'✓':''}</option>)}</select></label>
 {!a?<label>{t('Role','الدور')}<select aria-label="Role" value={c.role} disabled={busy||offline} onChange={e=>{const role=e.target.value;send(role==='custom'?c.rights:preset(role),role)}}>{Object.entries(roles).map(([k,v])=><option key={k} value={k}>{t(...v)}</option>)}</select></label>:<p>{primary?t('Primary coach','المدرب الأساسي'):assigned?t('Additional specialist','متخصص إضافي'):t('Assign without changing the primary coach.','إسناد إضافي بدون تغيير المدرب الأساسي.')}</p>}
 {a&&!assigned&&!primary?<button className="primary" disabled={busy||offline} onClick={()=>send({})}>{t('Assign specialist','إسناد المتخصص')}</button>:<>
 {!a&&<small>{t('Choose a player above to check actual access. Unset medical and nutrition permissions follow existing player access.','اختار اللاعب بالأعلى لمراجعة صلاحياته الفعلية. لو مفيش تخصيص، الوصول الطبي والتغذية بيتبعوا إعداد اللاعب السابق.')}</small>}
 {Object.entries(permissions).filter(([k])=>!a||k!=='add').map(([k,v])=><div className="permission" key={k}><b>{t(...v)}{a&&k in local?' •':''}</b>
 <button data-permission={k} role="switch" aria-checked={!!effective[k]} aria-label={k==='add'?t('Allow adding players','السماح بإضافة لاعبين'):k==='edit'?t('Allow editing players','السماح بتعديل اللاعبين'):k==='injuries'?t('Allow injury updates','السماح بإضافة وتعديل الإصابات'):t(...v)} disabled={busy||offline} onClick={()=>toggle(k)}><span/></button></div>)}
 {a&&assigned&&<div className="actions"><button disabled={busy||offline} onClick={()=>send({},'custom',primary)}>{t('Reset to defaults','استعادة الصلاحيات العامة')}</button>{!primary&&<button className="danger" disabled={busy||offline} onClick={()=>send({},'custom',true)}>{t('Remove specialist','إلغاء إسناد المتخصص')}</button>}</div>}
 </>}
 </section>
}
