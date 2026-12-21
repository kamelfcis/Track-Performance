import React,{useState} from 'react'
import {Camera,CheckCircle2,LoaderCircle,X} from 'lucide-react'
import {compressPhoto} from './auth.jsx'
import {nations,regions,sortedCountries,countryName,positions,normalizePhone,previousRegion,dial} from './player-data.mjs'
import './player-form.css'

const ordered={}
function options(kind,lang){
 const key=kind+lang
 return ordered[key]??=sortedCountries(kind==='country'?regions:nations,lang).map(code=>
 <option key={code} value={code}>{countryName(code,lang)}{kind==='country'?' (+'+dial(code)+')':''}</option>)
}
export function PlayerPhone({bio,t}){
 const [region,R]=useState(()=>previousRegion(bio))
 const [phone,P]=useState(bio?.phone||'')
 const [touched,T]=useState(false)
 const normalized=normalizePhone(phone,region)
 return <div className="contactPair">
 <label>{t('Phone country *','دولة الرقم *')}
 <select required name="phoneCountry" value={region} onChange={e=>R(e.target.value)} autoComplete="off">
 <option value="">{t('Choose country','اختر الدولة')}</option>
 {options('country',t('en','ar'))}</select></label>
 <label>{t('WhatsApp number *','رقم واتساب *')}
 <input dir="ltr" type="tel" name="phone" autoComplete="tel" maxLength={40} required value={phone}
 aria-describedby="phoneHint" onBlur={()=>T(true)} onChange={e=>P(e.target.value)}
 placeholder={region==='EG'?'01xxxxxxxxx':t('Mobile number','رقم الموبايل')}/></label>
 <small id="phoneHint" aria-live="polite" className={normalized?'phoneOK':touched&&phone?'phoneBad':''}>
 {normalized?<><CheckCircle2/>{t('Saved as','سيُحفظ كالتالي')} <bdi dir="ltr">{normalized}</bdi></>:!region?t('Select the country of the phone number.','اختر دولة رقم الهاتف.'):t('Use a valid local number or include +','أدخل رقمًا محليًا صحيحًا أو استخدم المفتاح +')+dial(region)}
 </small></div>
}
export function Nationality({value='',t}){
 const old=value&&!nations.includes(value)
 return <label>{t('Nationality','الجنسية')}
 <select name="nationality" defaultValue={value}>
 <option value="">{t('Choose nationality','اختر الجنسية')}</option>
 {old&&<option value={value}>{value}</option>}
 {options('nation',t('en','ar'))}</select></label>
}
export function Position({value='',t}){
 const preset=positions.find(([code,en,ar])=>[code,en,ar].includes(value))?.[0]
 const [pos,S]=useState(preset||(value?'other':''))
 return <div className="positionField"><label>{t('Position','المركز')}
 <select name={pos==='other'?'positionList':'position'} aria-label={t('Football position','مركز كرة القدم')} value={pos} onChange={e=>S(e.target.value)}>
 <option value="">{t('Choose position','اختر المركز')}</option>
 {positions.map(([code,en,ar])=><option key={code} value={code}>{t(en,ar)} · {code}</option>)}
 <option value="other">{t('Other','أخرى')}</option></select></label>
 {pos==='other'&&<label>{t('Custom position *','اكتب المركز *')}<input required pattern=".*\S.*" name="position" defaultValue={preset?'':value} maxLength={100}/></label>}</div>
}
export function PlayerPhoto({t,photo,setPhoto,busy,pending,setPending}){
 const [error,E]=useState(false)
 async function select(e){
 const file=e.target.files?.[0];e.target.value=''
 if(!file)return
 setPending(true);E(false)
 try{
 const jpeg=await compressPhoto(file)
 if(!jpeg||jpeg.size>2097152)throw Error()
 const url=await new Promise((resolve,reject)=>{
 const reader=new FileReader()
 reader.onload=()=>resolve(reader.result)
 reader.onerror=reject
 reader.readAsDataURL(jpeg)
 })
 setPhoto(url)
 }catch{E(true)}finally{setPending(false)}
 }
 return <div className="uploadBox">
 <label><span>{pending?<LoaderCircle className="spin"/>:photo?<img src={photo} alt={t('Preview','معاينة')}/>:<Camera/>}</span>
 <div><b>{photo?t('Change photo','تغيير الصورة'):t('Add player photo','إضافة صورة اللاعب')}</b><small>{t('Optional · Camera or gallery','اختياري · الكاميرا أو المعرض')}</small></div>
 <input type="file" aria-label={t('Player photo','صورة اللاعب')} disabled={busy||pending} accept="image/jpeg,image/png,image/webp" onChange={select}/></label>
 {photo&&<button type="button" disabled={busy||pending} aria-label={t('Remove photo','إزالة الصورة')} onClick={()=>{setPhoto('');E(false)}}><X/></button>}
 {error&&<small role="alert">{t('Cannot read image. Try JPG, PNG or WebP.','تعذر قراءة الصورة. جرّب JPG أو PNG أو WebP.')}</small>}
 </div>
}
