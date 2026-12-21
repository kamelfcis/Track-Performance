const dayKey=new Intl.DateTimeFormat('sv-SE',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'})
export function summarize(people,tests,coaches,days=0,coach='',now=Date.now()){
 const roster=people.filter(a=>!coach||a.coach===coach)
 const active=tests.filter(x=>!x.archived)
 const byTest=new Map(active.map(x=>[x.id,{...x,records:[],leaders:[],tested:new Set()}]))
 const results=[],tested=new Set()
 const start=days?now-days*86400000:0
 for(const a of roster){
 for(const l of a.logs){
 const test=byTest.get(l.test)
 if(!test||l.time<start)continue
 const r={...l,a}
 results.push(r)
 tested.add(a.id)
 test.records.push(r)
 test.tested.add(a.id)
 const best=test.leaders[0]?.v
 if(best===undefined||(test.up?r.v>best:r.v<best))test.leaders=[r]
 else if(r.v===best&&!test.leaders.some(x=>x.a.id===a.id))test.leaders.push(r)
 }
 }
 const distribution=coaches.map(c=>{
 const members=people.filter(a=>a.coach===c.id)
 let count=0,covered=0
 for(const a of members){
 const n=a.logs.filter(l=>byTest.has(l.test)&&l.time>=start).length
 count+=n
 if(n)covered++
 }
 return {...c,count,covered,size:members.length}
 }).sort((a,b)=>b.count-a.count||b.size-a.size)
 return {roster,tests:[...byTest.values()],distribution,results:results.sort((a,b)=>b.time-a.time),tested:tested.size}
}
export function series(test,athlete){
 const records=test.records.filter(r=>!athlete||r.a.id===athlete).sort((a,b)=>a.time-b.time)
 if(athlete)return records.map(r=>({time:r.time,value:r.v,n:1}))
 const days=new Map()
 for(const r of records){
 const key=dayKey.format(r.time)
 if(!days.has(key))days.set(key,new Map())
 days.get(key).set(r.a.id,r)
 }
 return [...days.values()].map(day=>{
 const rows=[...day.values()]
 return {time:rows.at(-1).time,value:rows.reduce((sum,r)=>sum+r.v,0)/rows.length,n:rows.length}
 })
}
export function change(points,up){
 if(points.length<2)return null
 const first=points[0].value
 return (points.at(-1).value-first)/first*100*(up?1:-1)
}
