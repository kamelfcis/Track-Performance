import React,{useState} from 'react'
import {Camera,LoaderCircle,X} from 'lucide-react'
import {compressPhoto} from './auth.jsx'
import './player-form.css'
export {PlayerPhone,Nationality,Position} from './Pickers.jsx'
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


