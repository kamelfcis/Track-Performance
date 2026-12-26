import React,{useState} from 'react'
import {series,coordinates,change} from './body-trend.mjs'
import './body-history.css'
export default function BodyHistory({rows,t}){
 const [key,pick]=useState(''),[compare,select]=useState(null)
 const items=series(rows),metric=items.find(x=>x.key===key)||items[0]
 if(!metric)return <p>{t('No InBody measurements yet.','لم تُسجّل قياسات InBody بعد.')}</p>
 const {points,unit}=metric,n=points.length,xy=coordinates(points,320,125)
 const [start,end]=compare||[Math.max(0,n-2),n-1]
 const label=(p,i)=>p.day+(p.legacy?' *':'')+' · '+p.value+' '+unit+' (#'+(i+1)+')'
 const current=points[end]
 return <section className="bodyHistory">
 <div className="bodyHeading"><b>{t('InBody History','سجل InBody')}</b><small>{rows.length} {t('records','قياس')}</small></div>
 <select aria-label="InBody metric" value={metric.key} onChange={e=>{pick(e.target.value);select(null)}}>
 {items.map(x=><option value={x.key} key={x.key}>{t(x.en,x.ar)} ({x.unit})</option>)}</select>
 <div className="bodyHeading" dir="ltr"><strong>{current.value} {unit}</strong><b>{n>1?change(points[start].value,current.value):'—'}</b></div>
 {n>1?<><svg viewBox="0 0 320 125" role="img" aria-label={t(metric.en,metric.ar)} dir="ltr">
 {[10,45,80,115].map(y=><path key={y} d={'M10 '+y+'H310'} stroke="var(--line)" strokeDasharray="4 3"/>)}
 <polyline points={xy.join(' ')} fill="none" stroke="var(--blue)" strokeWidth="2.5" strokeLinejoin="round"/>
 {xy.map(([x,y],i)=><circle key={i} cx={x} cy={y} r={i===start||i===end?5:3} fill={i===start||i===end?'#0bb995':'var(--blue)'}><title>{label(points[i],i)}</title></circle>)}
 </svg>
 <div className="bodyHeading" dir="ltr"><small>{points[0].day}</small><small>{points[n-1].day}</small></div>
 <label>{t('Compare from','قارن من')}<select aria-label="InBody from" value={start} onChange={e=>select([+e.target.value,end])}>{points.map((p,i)=>i<end&&<option key={i} value={i}>{label(p,i)}</option>)}</select></label>
 <label>{t('To','إلى')}<select aria-label="InBody to" value={end} onChange={e=>select([start,+e.target.value])}>{points.map((p,i)=>i>start&&<option key={i} value={i}>{label(p,i)}</option>)}</select></label>
 </>:<small>{t('Add a second reading to compare.','سجّل قياسًا آخر للمقارنة.')}</small>}
 <div className="bodyRows">
 <div><small>{t('Date','التاريخ')}</small><small>{unit}</small><small>{t('vs previous','مقابل السابق')}</small></div>
 {points.map((p,i)=><div key={i}><bdi>{p.day}{p.legacy?' *':''}</bdi><b>{p.value}</b><bdi>{i?change(points[i-1].value,p.value):'—'}</bdi></div>).reverse()}
 </div>
 {points.some(x=>x.legacy)&&<small>{t('* Estimated date from last nutrition save.','* تاريخ تقريبي حسب آخر حفظ للتغذية.')}</small>}
 </section>
}
