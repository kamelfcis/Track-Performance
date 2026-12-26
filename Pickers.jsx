import React,{useId,useRef,useState,useLayoutEffect} from 'react'
import {Popover} from 'radix-ui'
import {CheckCircle2,Check,ChevronDown,Globe2,Search,Shield,X} from 'lucide-react'
import {nations,regions,sortedCountries,countryName,positions,normalizePhone,previousRegion,dial,digits} from './player-data.mjs'
import {parsePhoneNumberFromString} from 'libphonenumber-js/max'
import flags from './flag-map.json'
import './picker.css'

const icons=new Map(flags.map((code,i)=>[code,i]))
function Flag({code}){
 const i=icons.get(code)
 return i===undefined?<Globe2/>:<span aria-hidden="true" className="flagIcon" style={{backgroundPosition:(i%16*100/15)+'% '+(Math.floor(i/16)*100/15)+'%'}}/>
}
function fold(raw){
 return digits(raw).normalize('NFD').toLowerCase().replace(/\p{M}|ـ/gu,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه')
}
const cache={}
function choices(kind,lang){
 const key=kind+lang
 if(cache[key])return cache[key]
 if((kind==='position'||kind==='secondaryPosition')){
 return cache[key]=positions.map(([id,en,ar])=>({id,label:lang==='ar'?ar:en,tag:id,search:fold([id,en,ar].join('|'))}))
 }
 const phone=kind==='phoneCountry'
 return cache[key]=sortedCountries(phone?regions:nations,lang).map(id=>{
 const tag=phone?'+'+dial(id):''
 const aliases={US:'usa|امريكا',GB:'uk|بريطانيا',AE:'uae|الامارات',SA:'ksa|السعودية',EG:'egy|مصر'}
 return {id,tag,label:countryName(id,lang),search:fold([id,countryName(id,'en'),countryName(id,'ar'),aliases[id],tag].join('|'))}
 })
}
function Picker({kind,value,choose,t,title,placeholder}){
 const phone=kind==='phoneCountry',position=(kind==='position'||kind==='secondaryPosition')
 const language=t('en','ar')
 const [open,O]=useState(false),[query,Q]=useState(''),[index,I]=useState(0)
 const uid=useId(),input=useRef(null),list=useRef(null),panel=useRef(null)
 useLayoutEffect(()=>{
 if(!open)return
 const viewport=window.visualViewport
 const resize=()=>{
 const wrap=panel.current?.parentElement
 if(!wrap)return
 wrap.style.setProperty('--picker-top',(viewport?.offsetTop||0)+'px')
 wrap.style.setProperty('--picker-height',(viewport?.height||innerHeight)+'px')
 }
 const frame=requestAnimationFrame(resize)
 viewport?.addEventListener('resize',resize)
 viewport?.addEventListener('scroll',resize)
 return ()=>{cancelAnimationFrame(frame);viewport?.removeEventListener('resize',resize);viewport?.removeEventListener('scroll',resize)}
 },[open])
 let rows=choices(kind,language)
 const current=rows.find(r=>r.id===value)
 const other={id:'other',label:t('Other','أخرى'),search:fold('Other|أخرى')}
 if(position)rows=[...rows,other]
 const selected=position&&value==='other'?other:current
 const needle=fold(query)
 const matches=needle?rows.filter(r=>r.search.includes(needle)):rows
 function select(code){choose(code);O(false)}
 function highlight(i){
 I(i)
 list.current?.children[i]?.scrollIntoView({block:'nearest'})
 }
 function keydown(e){
 if(e.nativeEvent.isComposing)return
 const n=matches.length
 if(e.key==='Enter'){
 e.preventDefault()
 if(matches[index])select(matches[index].id)
 }
 if(n&&['ArrowUp','ArrowDown'].includes(e.key)){
 e.preventDefault()
 highlight((index+(e.key==='ArrowDown'?1:n-1))%n)
 }
 }
 const label=selected?.label||value||placeholder
 return <div className={'pickField '+(phone?'phoneFlag':'')}>
 <input type="hidden" name={position&&value==='other'?'positionList':kind} value={value}/>
 <Popover.Root modal open={open} onOpenChange={next=>{O(next);Q('');I(0)}}>
 <Popover.Trigger type="button" className="pickTrigger" data-picker={kind} aria-label={title+' · '+label}>
 {position?<Shield/>:<Flag code={value}/>}
 <span className={value?'pickLabel':'pickLabel emptyPick'}>{phone?(selected?.tag||t('Code','المفتاح')):label}</span>
 {position&&selected?.tag&&<bdi className="posTag">{selected.tag}</bdi>}
 <ChevronDown className="pickChevron"/>
 </Popover.Trigger>
 <Popover.Portal>
 <Popover.Content ref={panel} className="pickPanel" dir={t('ltr','rtl')} align="start" sideOffset={7} collisionPadding={12}
 aria-label={title} onOpenAutoFocus={e=>{e.preventDefault();input.current?.focus({preventScroll:true})}}>
 <div className="pickTitle"><b>{title}</b>
 {!phone&&value&&<button type="button" onClick={()=>select('')}>{t('Clear','مسح')}</button>}
 <Popover.Close type="button" aria-label={t('Close list','إغلاق القائمة')}><X/></Popover.Close></div>
 <div className="pickSearch"><Search/><input ref={input} type="search" role="combobox" aria-label={title} aria-expanded="true" aria-autocomplete="list" aria-controls={uid}
 aria-activedescendant={matches[index]?uid+'-'+matches[index].id:undefined}
 dir={t("ltr","rtl")} autoComplete="off" value={query} onKeyDown={keydown}
 placeholder={phone?t('Country or calling code','اسم الدولة أو مفتاح الاتصال'):position?t('Position or abbreviation','المركز أو الاختصار'):t('Search countries','ابحث عن دولة')}
 onChange={e=>{Q(e.target.value);I(0);if(list.current)list.current.scrollTop=0}}/></div>
 <div ref={list} id={uid} role="listbox" aria-label={title} className="pickList">
 {matches.map((row,i)=><button key={row.id} role="option" id={uid+'-'+row.id} type="button" tabIndex={-1} aria-selected={value===row.id}
 data-code={row.id} data-active={index===i} onMouseDown={e=>e.preventDefault()} onClick={()=>select(row.id)}>
 {position?<bdi className="posTag">{row.tag||'…'}</bdi>:<Flag code={row.id}/>}
 <span className="pickName">{row.label}</span>
 {phone&&<bdi dir="ltr" className="callingCode">{row.tag}</bdi>}
 {value===row.id&&<Check className="pickCheck"/>}
 </button>)}
 </div>
 {!matches.length&&<p role="status">{t('No matches. Try another spelling.','مفيش نتائج. جرّب كتابة مختلفة.')}</p>}
 </Popover.Content>
 </Popover.Portal>
 </Popover.Root></div>
}
function normalizedNational(parsed,region){return normalizePhone(parsed.formatNational(),region)===parsed.number}
export function PlayerPhone({bio,t}){
 const [region,R]=useState(()=>previousRegion(bio))
 const [phone,P]=useState(()=>{
 const raw=bio?.phone||''
 const parsed=region&&parsePhoneNumberFromString(digits(raw),region)
 return parsed&&normalizedNational(parsed,region)?parsed.formatNational():raw
})
 const [touched,T]=useState(false)
 const normalized=normalizePhone(phone,region)
 const title=t('Phone country','دولة الرقم')
 return <div className="contactPair">
 <label htmlFor="player-number">{t('WhatsApp number *','رقم واتساب *')}</label>
 <div className="phoneLine" dir="ltr">
 <Picker kind="phoneCountry" title={title} placeholder={t('Choose country','اختر الدولة')} value={region} choose={R} t={t}/>
 <input id="player-number" dir="ltr" type="tel" name="phone" autoComplete="tel" maxLength={40} required value={phone}
 aria-describedby="phoneHint" onBlur={()=>T(true)} onChange={e=>P(e.target.value)}
 placeholder={region==='EG'?'01xxxxxxxxx':t('Mobile number','رقم الموبايل')}/>
 </div>
 <small id="phoneHint" aria-live="polite" className={normalized?'phoneOK':touched&&phone?'phoneBad':''}>
 {normalized?<><CheckCircle2/>{t('Saved as','سيُحفظ كالتالي')} <bdi dir="ltr">{normalized}</bdi></>:!region?t('Choose the country code first.','اختر مفتاح الدولة أولًا.'):t('Enter a valid local or international number.','أدخل رقمًا محليًا أو دوليًا صحيحًا.')}</small></div>
}
export function Nationality({value='',t}){
 const existing=nations.find(id=>value&&[countryName(id,'en'),countryName(id,'ar')].some(v=>fold(v)===fold(value)))
 const [code,set]=useState(existing||value)
 const title=t('Nationality','الجنسية')
 return <div className="choiceLabel">{title}
 <Picker kind="nationality" title={title} placeholder={t('Choose nationality','اختر الجنسية')} value={code} choose={set} t={t}/></div>
}
export function Position({value='',t,secondary=false}){
 const preset=positions.find(([code,en,ar])=>[code,en,ar].includes(value))?.[0]
 const [pos,S]=useState(preset||(value?'other':''))
 const kind=secondary?'secondaryPosition':'position'
 const title=secondary?t('Secondary position','المركز الثانوي'):t('Primary position','المركز الأساسي')
 return <div className="positionField choiceLabel">{title}
 <Picker kind={kind} title={title} placeholder={t('Choose position','اختر المركز')} value={pos} choose={S} t={t}/>
 {pos==='other'&&<label>{t('Custom position *','اكتب المركز *')}<input required pattern=".*\S.*" name={kind} defaultValue={preset?'':value} maxLength={100}/></label>}</div>
}

