import React,{useState} from 'react'
import {Activity,Users,UserRoundCheck,Target,ClipboardList,Trophy,ChevronRight,ArrowRight,ChartNoAxesCombined,TrendingUp,TrendingDown,Timer,Zap,Shuffle,HeartPulse} from 'lucide-react'
import {summarize,series,change} from './metrics.mjs'
import {portrait} from './Athlete.jsx'
import './dashboard.css'

const value=n=>Number(n.toFixed(3))
function Line({test,athlete,t,ar}){
 const points=series(test,athlete)
 const [index,set]=useState(null)
 if(!points.length)return <div className="graphblank"><ChartNoAxesCombined/>{t('No results for this selection','مفيش نتائج للاختيار ده')}</div>
 const idx=index!==null&&points[index]?index:points.length-1
 const current=points[idx],diff=change(points,test.up)
 const format=(time,full=false)=>new Date(time).toLocaleString(ar?'ar-EG':'en-GB',{timeZone:'Africa/Cairo',day:'numeric',month:'short',...(full?{year:'numeric'}:{}),...(full&&athlete?{hour:'2-digit',minute:'2-digit'}:{})})
 const vs=points.map(p=>p.value),min=Math.min(...vs),max=Math.max(...vs)
 const duration=points.at(-1).time-points[0].time
 const x=i=>points.length===1?191:49+284*(duration?(points[i].time-points[0].time)/duration:i/(points.length-1))
 const y=v=>min===max?85:149-128*(v-min)/(max-min)
 const path=points.map((p,i)=>x(i)+','+y(p.value)).join(' ')
 return <>
 <div className="graphvalue"><div><small>{format(current.time,true)}{!athlete&&' · '+current.n+' '+t(current.n===1?'athlete':'athletes','لاعب')}</small>
 <strong dir="ltr">{value(current.value)} <small>{test.unit}</small></strong></div>
 {diff!==null&&<div className="delta"><b className={diff<0?'drop':''} dir="ltr">{diff<0?<TrendingDown/>:<TrendingUp/>}{diff>0?'+':''}{diff.toFixed(1)}%</b><small>{t('First to last','من أول لآخر نتيجة')}</small></div>}</div>
 <svg role="img" aria-label={test.name+' '+test.unit} className="dashline" viewBox="0 0 350 172" dir="ltr" onPointerMove={e=>{
 const box=e.currentTarget.getBoundingClientRect()
 const position=(e.clientX-box.left)*350/box.width
 set(points.reduce((best,_,i)=>Math.abs(x(i)-position)<Math.abs(x(best)-position)?i:best,0))
 }} onPointerLeave={e=>{if(e.pointerType==='mouse')set(null)}}>
 <defs><linearGradient id="bluearea" x1="0" y1="0" x2="0" y2="1"><stop stopColor="currentColor" stopOpacity=".24"/><stop offset="100%" stopColor="currentColor" stopOpacity=".01"/></linearGradient></defs>
 {(max===min?[.5]:[0,.25,.5,.75,1]).map(r=><g key={r}><path d={'M49 '+(21+r*128)+'H333'} stroke="var(--sub)" strokeWidth=".65" strokeDasharray="3 4" opacity=".32"/><text x="41" textAnchor="end" y={24+r*128} fontSize="10" fill="var(--sub)">{value(max-r*(max-min))}</text></g>)}
 <polygon points={'49,155 '+path+' 333,155'} fill="url(#bluearea)"/>
 <polyline points={path} stroke="currentColor" fill="none" strokeWidth="2.6" strokeLinejoin="round"/>
 <path d={'M'+x(idx)+' '+y(current.value)+'V155'} stroke="currentColor" strokeDasharray="4 3"/>
 {points.map((p,i)=>i===idx||points.length<=24?<circle key={i} cx={x(i)} cy={y(p.value)} r={i===idx?5.5:3.2} fill="currentColor" stroke="var(--card)" strokeWidth="2"/>:null)}
 </svg>
 <div className="dashaxis" dir="ltr"><span>{format(points[0].time)}</span>{duration>3*86400000&&<span>{format(points[0].time+duration/2)}</span>}{points.length>1&&<span>{format(points.at(-1).time)}</span>}</div>
 {points.length>1?<input aria-label={t('Explore results','استعراض النتائج')} type="range" min={0} max={points.length-1} value={idx} dir="ltr" onChange={e=>set(+e.target.value)}/>:<p>{t('One reading so far.','نتيجة واحدة حتى الآن.')}</p>}
 <small>{athlete?t('All attempts, in order.','كل المحاولات بالترتيب.'):t('Daily average of each participant’s last attempt, Cairo time. Participants may vary.','متوسط آخر محاولة لكل مشارك يوميًا بتوقيت القاهرة. عدد المشاركين ممكن يتغير.')}</small>
 </>
}

export default function Dashboard({data,people,t,ar,admin,avatar,show,go,chart,date,offline}){
 const [days,period]=useState(0),[filter,scope]=useState(''),[testId,choose]=useState(''),[person,focus]=useState('')
 const coach=admin&&data.coaches.some(c=>c.id===filter)?filter:''
 const {roster,tests,distribution,results,tested}=summarize(people,data.tests,data.coaches,days,coach)
 const staff=data.coaches
 const active=staff.filter(c=>c.active&&c.enabled).length
 const selected=tests.find(x=>x.id===testId)||tests.find(x=>x.records.length)||tests[0]
 const athlete=roster.some(a=>a.id===person)?person:''
 const coverage=roster.length?Math.round(100*tested/roster.length):0
 const stats=[
 [Users,t('Players','اللاعبون'),roster.length,t('Active players','اللاعبون النشطون'),1],
 admin&&!coach?[UserRoundCheck,t('Active coaches','المدربون النشطون'),active,t('Total','الإجمالي')+' · '+staff.length,2]:[ClipboardList,t('Tests used','اختبارات مسجّلة'),tests.filter(x=>x.records.length).length,t('Available','المتاح')+' · '+tests.length,3],
 [Activity,t('Results','النتائج'),results.length,t('Active tests','الاختبارات المتاحة'),3],
 [Target,t('Test coverage','نسبة المختبرين'),coverage+'%',tested+' / '+roster.length+' '+t('tested','تم اختبارهم'),1]]
 if(offline)return <div className="box dashpanel offlinepanel"><h2>{t('Available offline','المتاح بدون إنترنت')}</h2><p>{people.length} {t('players · Reconnect for rankings and trends.','لاعب · اتصل بالإنترنت لعرض الترتيب والتطور.')}</p><button className="link" onClick={()=>go(3)}>{t('Group entry','تسجيل جماعي')}<ArrowRight/></button></div>
 function selectCoach(id){scope(id);focus('');window.scrollTo({top:0,behavior:'smooth'})}
 return <div className="dashboard">
 <div className="dashfilters">
 {admin?<select aria-label="Coach filter" value={coach} onChange={e=>selectCoach(e.target.value)}><option value="">{t('All coaches','كل المدربين')}</option>{data.coaches.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>:<b>{t('My players','لاعبيني')}</b>}
 <div>{[7,30,90,0].map(n=><button key={n} aria-pressed={days===n} onClick={()=>period(n)}>{n?n+t('D',' ي'):t('All','الكل')}</button>)}</div>
 </div>
 <div className="dashstats">{stats.map(([Icon,title,n,note,page],i)=><button className="box" key={title} onClick={()=>go(page)}><span className={'avatar tone'+i}><Icon/></span><span>{title}</span><strong>{n}</strong><small>{note}</small></button>)}</div>
 <div className="dashgrid">
 <div className="box dashpanel progresspanel"><h2>{t('Performance trends','تطور الأداء')}</h2>
 {selected?<><div className="dashpick">
 <select aria-label="Performance test" value={selected.id} onChange={e=>choose(e.target.value)}>{tests.map(x=><option key={x.id} value={x.id}>{x.name} · {x.unit}</option>)}</select>
 <select aria-label="Performance player" value={athlete} onChange={e=>focus(e.target.value)}><option value="">{t('Team average','متوسط المجموعة')}</option>{roster.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select>
 </div><Line key={[selected.id,athlete,coach,days].join('/')} test={selected} {...{athlete,t,ar}}/></>:<p>{t('Add a test to begin.','أضف اختبارًا للبدء.')}</p>}
 </div>
 <div className="box dashpanel leaders"><h2><Trophy/>{t('Best results','أفضل النتائج')}</h2><small>{t('Best attempt per test in the selected period','أفضل محاولة لكل اختبار خلال الفترة المختارة')}</small>
 {tests.map((test,j)=>{
 const Icon=[Zap,Timer,Shuffle,HeartPulse][j%4]
 return <div className="leader" key={test.id}>
 <button className="leadtitle" onClick={()=>{choose(test.id);focus('');document.querySelector('.progresspanel')?.scrollIntoView({behavior:'smooth',block:'center'})}}><span className={'avatar tone'+j%4}><Icon/></span><b>{test.name}</b><strong dir="ltr">{test.leaders[0]?.v??'—'} <small>{test.unit}</small></strong></button>
 {test.leaders.length?test.leaders.map(l=><button className="winner" key={l.a.id} onClick={()=>show(l.a.i)}>{portrait(l.a,avatar)}<span>{l.a.name}</span><small>{date(l.time)}</small><ChevronRight/></button>):<small>{t('No results','لا توجد نتائج')}</small>}
 </div>})}
 </div>
 </div>
 <div className="box dashpanel distribution">
 <h2>{t('Test participation','المشاركة في الاختبارات')}</h2>
 <small>{t('Distinct players per test','عدد اللاعبين المختلفين في كل اختبار')}</small>
 {tests.map(x=><button key={x.id} onClick={()=>{choose(x.id);focus('');document.querySelector('.progresspanel')?.scrollIntoView({behavior:'smooth',block:'center'})}}><span>{x.name}</span><span className="dashbar"><i style={{width:100*x.tested.size/(roster.length||1)+'%'}}/></span><b dir="ltr">{x.tested.size} / {roster.length}</b></button>)}
 </div>
 {admin&&<div className="box dashpanel coachreport"><div className="dashheading"><h2>{t('Coach overview','إحصائيات المدربين')}</h2><button className="link" onClick={()=>go(2)}>{t('Manage','إدارة')}<ArrowRight/></button></div>
 <small>{t('All coaches · Results for their current players in this period','كل المدربين · نتائج لاعبيهم الحاليين خلال الفترة')}</small>
 <div className="coachline"><span>{t('Coach','المدرب')}</span><span>{t('Tested / roster','المختبرون / الكل')}</span><span>{t('Results','النتائج')}</span></div>
 {distribution.map((c,i)=><button className="coachline" aria-pressed={coach===c.id} onClick={()=>selectCoach(coach===c.id?'':c.id)} key={c.id}><span>{avatar(c.name,i)}<span>{c.name}<small>{!c.enabled?t('Disabled','موقوف'):c.active?t('Active','نشط'):t('Pending','بانتظار التفعيل')}</small></span></span><span dir="ltr">{c.covered} / {c.size}<span className="dashbar"><i style={{width:100*c.covered/(c.size||1)+'%'}}/></span></span><b>{c.count}</b></button>)}
 </div>}
 <div className="box latest"><div className="line"><h2>{t('Recent results','أحدث النتائج')}</h2><button className="link" onClick={()=>go(1)}>{t('All players','كل اللاعبين')}<ArrowRight/></button></div>
 {results.slice(0,6).map(({a,v,j,time,id,test})=><button className="row" key={id} onClick={()=>show(a.i)}><span className="flex items-center gap-3">{portrait(a,avatar)}<div><b>{a.name}</b><small>{a.club}</small></div></span><span>{data.coaches[a.c]?.name||t('Unassigned','بدون مدرب')}</span><span>{data.tests[j].name}</span><b>{v} {data.tests[j].unit}</b><span>{chart(a.logs.filter(l=>l.test===test&&l.time<=time),j)}</span><span>{date(time)}</span><ChevronRight/></button>)}
 {!results.length&&<p>{t('No results in this period.','لا توجد نتائج في الفترة دي.')}</p>}
 </div></div>
}
