import {metrics} from './nutrition-fields.mjs'
export const bodyDay=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Africa/Cairo'}).format(Date.now())
export function change(start,end){
 if(start==null||end==null||start===0)return '—'
 const n=Number(((end-start)*100/start).toFixed(2))
 return (n>0?'+':'')+n+'%'
}
export function series(rows){
 return metrics.map(([key,en,ar,unit])=>{
 const points=rows.filter(r=>r.values[key]!=null&&r.values[key]!=='').map(r=>({day:r.day,value:Number(r.values[key]),legacy:r.legacy}))
 return {key,en,ar,unit,points}
 }).filter(s=>s.points.length)
}
export function coordinates(points,w,h,pad=10){
 const first=Date.parse(points[0].day),span=Date.parse(points.at(-1).day)-first
 let min=Infinity,max=-Infinity
 for(const p of points){min=Math.min(min,p.value);max=Math.max(max,p.value)}
 return points.map((p,i)=>{
 const x=span?(Date.parse(p.day)-first)/span:i/Math.max(1,points.length-1)
 const y=max===min?0.5:(max-p.value)/(max-min)
 return [+(pad+(w-2*pad)*x).toFixed(2),+(pad+(h-2*pad)*y).toFixed(2)]
 })
}
