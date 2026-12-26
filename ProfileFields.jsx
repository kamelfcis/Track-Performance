import React,{useState} from 'react'
import {Plus,Trash2} from 'lucide-react'
import {Nationality,Position} from './PlayerForm.jsx'
export const extra=[
 ['gender','Gender','النوع'],['state','State / Governorate','الولاية / المحافظة'],['city','City','المدينة'],['secondPhone','Second phone (optional)','هاتف ثانٍ (اختياري)'],['subscriptionStart','Subscription start date','تاريخ بداية الاشتراك'],['observation','Personal observation','ملاحظات شخصية'],
 ['secondaryPosition','Secondary position','المركز الثانوي'],['level','Player level','مستوى اللاعب'],['categories','Age categories','الفئات العمرية'],['previousClubs','Previous clubs','الأندية السابقة'],['trainingAge','Fitness training age (years)','سن التدريب البدني بالسنوات'],['footballObservation','Football observation','ملاحظات كروية']]
const options={gender:[['Male','ذكر'],['Female','أنثى']],foot:[['Right','اليمنى'],['Left','اليسرى']],level:[['Professional','محترف'],['Semi-Professional','شبه محترف'],['Amateur','هاوٍ'],['Academy','أكاديمية']]}
export function displayValue(k,v,t){
 const o=options[k]?.find(([name])=>name===v)
 return o?t(...o):Array.isArray(v)?v.join(' · '):v
}
export function ProfileFields({a,t,values:v,basic,today,age}){
 const [cats,set]=useState(v.categories||[]),[dob,birth]=useState(v.dob||'')
 function field(k){
 const [,en,ar,type]=[...basic,...extra].find(x=>x[0]===k)
 const opt=options[k],area=['previousClubs','observation','footballObservation'].includes(k)
 return <label key={k}>{t(en,ar)}
 {opt?<select name={k} defaultValue={v[k]||''}><option value="">—</option>{v[k]&&!opt.some(o=>o[0]===v[k])&&<option>{v[k]}</option>}{opt.map(o=><option value={o[0]} key={o[0]}>{t(...o)}</option>)}</select>:
 area?<textarea name={k} maxLength={1000} defaultValue={v[k]||''}/>:<input name={k} type={({secondPhone:'tel',subscriptionStart:'date',trainingAge:'number'})[k]||type||'text'} defaultValue={v[k]??''} maxLength={({number:8,email:254,emergency:180,secondPhone:40})[k]||100} {...(k==='dob'?{min:'1900-01-01',max:today,onChange:e=>birth(e.target.value)}:k==='trainingAge'?{min:0,max:100,step:'any'}:type==='number'?{step:'0.1',min:0.1,max:500}:{})}/>}
 {k==='dob'&&dob&&<small>{t('Age','العمر')} · {age(dob)}</small>}</label>
 }
 return <>
 <div className="fields">{field('dob')}{field('gender')}<Nationality t={t} value={v.nationality}/>{['email','secondPhone','state','city','subscriptionStart','emergency'].map(field)}</div>
 {field('observation')}
 <h2>{t('Football Information','البيانات الكروية')}</h2>
 <div className="fields">{field('club')}{field('number')}<Position t={t} value={v.position}/><Position secondary t={t} value={v.secondaryPosition}/>{['foot','level','height','weight','trainingAge'].map(field)}</div>
 <fieldset><legend>{t('Age categories · up to two','الفئات العمرية · اختار فئتين بحد أقصى')}</legend>
 <div className="categoryGrid">{['U10','U12','U14','U16','U18','U20','U23','Senior'].map(x=><button type="button" key={x} aria-pressed={cats.includes(x)} disabled={cats.length>=2&&!cats.includes(x)} onClick={()=>set(cats.includes(x)?cats.filter(y=>y!==x):[...cats,x])}>{x}</button>)}</div>
 <input type="hidden" name="categories" value={JSON.stringify(cats)}/></fieldset>
 {field('previousClubs')}{field('footballObservation')}
 </>
}
const injuryFields=[['name','Injury name','اسم الإصابة'],['location','Injury location','مكان الإصابة'],['date','Date of injury','تاريخ الإصابة','date'],['time','Time of injury','وقت الإصابة','time'],['mechanism','Mechanism of injury','كيفية حدوث الإصابة','textarea'],['returnDate','Return to play date','تاريخ العودة للعب','date'],['pain','Current pain','ألم حالي','select']]
export function Injuries({items=[],set,t,today,single=false,onEdit,heading=true}){
 if(!set&&!items.length)return null
 return <>{heading&&<h2>{t('Injury History','سجل الإصابات')}</h2>}
 {items.map((r,i)=><fieldset className="injury" key={i}><legend>{t('Injury','إصابة')} {!single&&i+1}</legend>
 <div className="fields">{injuryFields.map(([k,en,ar,type])=>{
 const props={value:r[k]||'',onChange:e=>set(items.map((x,j)=>i===j?{...x,[k]:e.target.value}:x))}
 return set?<label key={k}>{t(en,ar)}{type==='select'?<select {...props}><option value="">—</option><option value="yes">{t('Yes','نعم')}</option><option value="no">{t('No','لا')}</option></select>:type==='textarea'?<textarea {...props} maxLength={1000}/>:<input {...props} type={type||'text'} required={k==='name'} maxLength={150} min={k==='returnDate'?r.date||'1900-01-01':undefined} max={k==='date'?today:undefined}/>}</label>:<div key={k}><small>{t(en,ar)}</small><div>{k==='pain'&&r[k]?r[k]==='yes'?t('Yes','نعم'):t('No','لا'):r[k]||'—'}</div></div>
 })}</div>
 {onEdit&&<button className="link" type="button" onClick={()=>onEdit(i)}>{t('Edit injury','تعديل الإصابة')}</button>}
 {set&&!single&&<button className="danger" type="button" onClick={()=>set(items.filter((_,j)=>j!==i))}><Trash2 size={16}/>{t('Remove injury','إزالة الإصابة')}</button>}</fieldset>)}
 {set&&!single&&<button className="link" type="button" onClick={()=>set([...items,{}])}><Plus/>{t('Add injury','إضافة إصابة')}</button>}</>
}
