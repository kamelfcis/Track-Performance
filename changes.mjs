// Only the player history endpoint returns these values. Never include them in push payloads.
export function diff(scope,from={},to={}){
 const items=[]
 for(const field of new Set([...Object.keys(from),...Object.keys(to)])){
 const before=from[field]??'',after=to[field]??''
 if(JSON.stringify(before)!==JSON.stringify(after))items.push({scope,field,before,after})
 }
 return items
}
export function playerDiff(a,b){
 const profile=p=>({name:p.name,club:p.club,active:p.active,...p.bio})
 const medical=p=>{const {injuries,...rest}=p.health||{};return {...rest,note:p.note}}
 return [...diff('profile',profile(a),profile(b)),...diff('medical',medical(a),medical(b)),
 ...diff('injury',{injuries:a.health?.injuries||[]},{injuries:b.health?.injuries||[]})]
}
export function permitted({scope,field},p,admin){
 switch(scope){
 case 'assignment':return !!admin
 case 'profile':return ['active','name','club','dob','gender'].includes(field)||p.performance||p.edit||p.share||p.pdf
 case 'medical':return p.medical
 case 'injury':return p.medical||p.injuries
 case 'nutrition':return p.nutrition
 case 'session':return p.weekly
 case 'goal':return p.goals
 default:return false
 }
}
