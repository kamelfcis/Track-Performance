import {getCountries,getCountryCallingCode,parsePhoneNumberFromString} from 'libphonenumber-js/max'
export const regions=getCountries()
export const dial=code=>getCountryCallingCode(code)
export const nations=[...regions.filter(c=>!['AC','TA'].includes(c)),'AQ','BV','GS','HM','PN','TF','UM']
const display={ar:new Intl.DisplayNames('ar',{type:'region'}),en:new Intl.DisplayNames('en',{type:'region'})}
export const countryName=(code,lang='en')=>nations.includes(code)||regions.includes(code)?display[lang].of(code):code
export const sortedCountries=(list,lang)=>list.slice().sort((a,b)=>countryName(a,lang).localeCompare(countryName(b,lang),lang))
export function digits(value){
 return String(value??'').trim().replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[\s().-]/g,'').replace(/^00/,'+')
}
export function normalizePhone(raw,region){
 if(!regions.includes(region)||typeof raw!=='string'||raw.length>40)return ''
 const n=digits(raw)
 if(!/^\+?\d{5,17}$/.test(n))return ''
 const parsed=parsePhoneNumberFromString(n,{defaultCountry:region,extract:false})
 if(!parsed||parsed.country!==region||!parsed.isValid())return ''
 if(n.startsWith('+')&&parsed.number!==n)return ''
 return parsed.number
}
export function previousRegion(bio){
 if(regions.includes(bio?.phoneCountry))return bio.phoneCountry
 const n=digits(bio?.phone)
 if(!n)return ''
 if(/^01[0125]\d{8}$/.test(n))return 'EG'
 return parsePhoneNumberFromString(n.startsWith('+')?n:'+'+n)?.country||''
}
export function whatsAppNumber(bio){
 const country=previousRegion(bio)
 const phone=normalizePhone(bio?.phone,country)
 return phone.slice(1)
}
export const positions=[
 ['GK','Goalkeeper','حارس مرمى'],
 ['SW','Sweeper','ليبرو'],
 ['CB','Centre-back','قلب دفاع'],
 ['LCB','Left centre-back','قلب دفاع أيسر'],
 ['RCB','Right centre-back','قلب دفاع أيمن'],
 ['LB','Left-back','ظهير أيسر'],
 ['RB','Right-back','ظهير أيمن'],
 ['LWB','Left wing-back','ظهير جناح أيسر'],
 ['RWB','Right wing-back','ظهير جناح أيمن'],
 ['DM','Defensive midfielder','وسط دفاعي'],
 ['LDM','Left defensive midfielder','ارتكاز أيسر'],
 ['RDM','Right defensive midfielder','ارتكاز أيمن'],
 ['CM','Central midfielder','وسط مركزي'],
 ['LCM','Left central midfielder','وسط مركزي أيسر'],
 ['RCM','Right central midfielder','وسط مركزي أيمن'],
 ['LM','Left midfielder','وسط أيسر'],
 ['RM','Right midfielder','وسط أيمن'],
 ['AM','Attacking midfielder','وسط هجومي'],
 ['LAM','Left attacking midfielder','وسط هجومي أيسر'],
 ['RAM','Right attacking midfielder','وسط هجومي أيمن'],
 ['LW','Left winger','جناح أيسر'],
 ['RW','Right winger','جناح أيمن'],
 ['SS','Second striker','مهاجم ثانٍ'],
 ['CF','Centre forward','قلب هجوم'],
 ['LF','Left forward','مهاجم أيسر'],
 ['RF','Right forward','مهاجم أيمن'],
 ['ST','Striker','رأس حربة'],
 ['F9','False nine','مهاجم وهمي']
]
export const positionName=(value,lang)=>positions.find(([id])=>id===value)?.[lang==='ar'?2:1]||value
