import React from 'react'
import {Users,UserCheck,UserMinus} from 'lucide-react'
import './status.css'

export function PlayerStatus({active,t,toggle,busy}){
 if(toggle)return <button type="button" className="playerStatus" role="switch" aria-checked={active} aria-label={t('Active player','اللاعب نشط')} disabled={busy} data-active={active} onClick={toggle}>
 {active?t('Active','نشط'):t('Inactive','غير نشط')}<i aria-hidden="true"/></button>
 return <span className="playerStatus" data-active={active}>{active?t('Active','نشط'):t('Inactive','غير نشط')}</span>
}

export function RosterFilters({people,value,onChange,t}){
 const total=people.length,active=people.filter(p=>p.active).length
 return <div className="rosterFilters" role="group" aria-label={t('Player status','حالة اللاعب')}>
 {[[Users,t('All','الكل'),total],[UserCheck,t('Active','نشط'),active],[UserMinus,t('Inactive','غير نشط'),total-active]].map(([Icon,label,count],i)=>
 <button key={label} type="button" aria-pressed={value===i} onClick={()=>onChange(i)}><Icon size={18}/><strong>{count}</strong><span>{label}</span></button>)}
 </div>
}
