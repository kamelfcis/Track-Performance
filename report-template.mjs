import {series,coordinates,change} from './body-trend.mjs'
import {displayBlock,sections,defaults} from './visibility.mjs'
import {countryName,positionName} from './player-data.mjs'
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'})
const dayOf=ms=>calendar.format(ms)
function validRange(from,to){
 const valid=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().startsWith(v)&&v>='1900-01-01'
 return valid(from)&&valid(to)&&from<=to&&to<=dayOf(Date.now())
}
function groupResults(rows,from,to){
 const map=new Map()
 for(const l of rows){
 const day=dayOf(l.time)
 if(day<from||day>to)continue
 if(!map.has(l.test))map.set(l.test,{...l,rows:[]})
 map.get(l.test).rows.push(l)
 }
 return [...map.values()].map(g=>{
 const first=g.rows[0].v,last=g.rows.at(-1).v
 const best=g.rows.reduce((v,l)=>g.up?Math.max(v,l.v):Math.min(v,l.v),first)
 return {...g,first,last,best,delta:g.rows.length<2?null:(last-first)*100/first*(g.up?1:-1)}
 })
}
function renderReport({athlete:a,coach,from,to,lang,groups,inbody,plan,training=[],blocks=[],visibility=defaults,photo,logo,style}){
 const ar=lang==='ar',t=(en,arabic)=>ar?arabic:en
 const date=v=>new Date(v+'T12:00Z').toLocaleDateString(ar?'ar-EG-u-nu-latn':'en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
 const time=v=>new Date(v).toLocaleTimeString('en-GB',{timeZone:'Africa/Cairo',hour:'2-digit',minute:'2-digit'})
 const bio={...a.bio,position:positionName(a.bio?.position,lang),nationality:countryName(a.bio?.nationality,lang)},pages=[]
 const period=`<span>${date(from)} &nbsp; / &nbsp; ${date(to)}</span>`
 const delta=g=>g.delta===null?'—':`<b dir="ltr" class="${g.delta<0?'minus':g.delta>0?'plus':'neutral'}">${g.delta>0?'+':''}${g.delta.toFixed(1)}%</b>`
 const val=(x,g)=>`<bdi>${x} ${esc(g.unit)}</bdi>`
 const label=g=>`<bdi>${esc(g.name)}</bdi>${g.archived?' · '+t('Archived','مؤرشف'):''}`
 const total=groups.reduce((n,g)=>n+g.rows.length,0)
 const stat=(title,n)=>`<div><small>${title}</small><strong>${n}</strong></div>`
 const field=(title,x)=>`<div><small>${title}</small><bdi>${esc(x||'—')}</bdi></div>`
 const title=t('Player performance','تقرير أداء اللاعب')
 const profile=`<div class="heading"><h1>${title}</h1>${period}</div>
 <div class="hero">${photo?`<img src="${photo}">`:`<div class="initials">${esc(a.name.split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase())}</div>`}
 <div><h2 dir="auto">${esc(a.name)}</h2><span>${[a.code,bio.number&&'#'+bio.number,bio.position,a.club].filter(Boolean).map(esc).join(' &nbsp; · &nbsp; ')}</span></div></div>
 ${visibility.includes('results')?`
 <div class="stats">${stat(t('Tests recorded','الاختبارات'),groups.length)}${stat(t('Results','النتائج'),total)}${stat(t('Tests improved','اختبارات تحسّنت'),groups.filter(g=>g.delta>0).length)}</div>` : ''}`
 const table=(cols,lines)=>`<table><thead><tr>${cols.map(c=>`<th>${c}</th>`).join('')}</tr></thead><tbody>${lines.map(row=>`<tr>${row.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`
 const note=t('Change compares the first and last results in this period. Positive values indicate improvement. One result has no percentage.','التطور يقارن أول وآخر نتيجة خلال الفترة. النسبة الموجبة تعني تحسن الأداء. لا تُحسب نسبة لنتيجة واحدة.')
 if(!visibility.includes('results'))pages.push(profile)
 else for(let i=0;i<groups.length||i===0;i+=6){
 const rows=groups.slice(i,i+6)
 pages.push((i?'':profile)+`<h3>${t('Test summary','ملخص الاختبارات')}</h3>`+(rows.length?table([t('Test','الاختبار'),t('First','الأولى'),t('Latest','الأخيرة'),t('Best','الأفضل'),t('Change','التطور')],rows.map(g=>[label(g),val(g.first,g),val(g.last,g),val(g.best,g),delta(g)]))+`<p>${note}</p>`:`<p>${t('No results were recorded in this period.','لم تُسجّل نتائج خلال الفترة المحددة.')}</p>`))
 }
 let details='',size=0
 for(const block of blocks){
 const lines=displayBlock(block,t)
 const n=70+lines.reduce((sum,[k,v])=>sum+34+Math.floor(String(v).length/42)*22,0)
 if(details&&size+n>780){pages.push(details);details='';size=0}
 details+='<h3>'+t(...sections[block.key])+'</h3>'+lines.map(([k,v])=>'<div style="display:flex;justify-content:space-between;gap:20px;padding:5px;border-bottom:1px solid #cadce8"><span>'+k+'</span><bdi style="max-width:65%">'+esc(v)+'</bdi></div>').join('')
 size+=n
 }
 if(details)pages.push(details)
 function plot(g){
 const rows=g.rows,start=rows[0].time,span=rows.at(-1).time-start
 const low=rows.reduce((n,r)=>Math.min(n,r.v),Infinity),high=rows.reduce((n,r)=>Math.max(n,r.v),0)
 const xy=rows.map((r,i)=>[60+550*(span?(r.time-start)/span:i/Math.max(1,rows.length-1)),high===low?65:113-96*(r.v-low)/(high-low)])
 const grid=(high===low?[.5]:[0,.5,1]).map(f=>`<path d="M60 ${17+96*f}H610" stroke="#d5e3ec" stroke-dasharray="4 4"/><text x="52" y="${21+96*f}" text-anchor="end">${+(high-(high-low)*f).toFixed(3)}</text>`).join('')
 const graph=rows.length<2?`<div class="single">${t('Only one reading in this period','نتيجة واحدة فقط خلال الفترة')} · ${val(g.last,g)}</div>`:`<svg dir="ltr" viewBox="0 0 630 133">${grid}<polygon points="60,119 ${xy.join(' ')} 610,119" fill="#0097d9" opacity=".09"/><polyline points="${xy.join(' ')}" fill="none" stroke="#0074b7" stroke-width="2.8" stroke-linejoin="round"/>${xy.map(([x,y],i)=>i===0||i===xy.length-1||xy.length<=32?`<circle cx="${x}" cy="${y}" r="4" stroke="white" stroke-width="1.5" fill="#0074b7"/>`:'').join('')}</svg>`
 return `<div class="plot"><div class="heading"><h4>${label(g)}</h4>${delta(g)}</div>
 <div class="heading"><small>${g.up?t('Higher is better','الأعلى أفضل'):t('Lower is better','الأقل أفضل')} · ${esc(g.unit)}</small><small>${t('Best','الأفضل')} ${val(g.best,g)} &nbsp; · &nbsp; ${t('Latest','الأخيرة')} ${val(g.last,g)}</small></div>
 ${graph}<div class="heading" dir="ltr"><small>${date(dayOf(start))}</small><small>${date(dayOf(rows.at(-1).time))}</small></div></div>`
 }
 for(let i=0;i<groups.length;i+=3)pages.push(`<h3>${t('Performance trends','تطور الأداء')}</h3>`+groups.slice(i,i+3).map(plot).join(''))
 const all=groups.flatMap(g=>g.rows.map(r=>({g,r}))).sort((x,y)=>y.r.time-x.r.time)
 for(let i=0;i<all.length;i+=15)pages.push(`<h3>${t('Result history','سجل النتائج')}</h3><p>${t('Most recent first · Cairo time','الأحدث أولًا · بتوقيت القاهرة')}</p>`+table([t('Test','الاختبار'),t('Date','التاريخ'),t('Time','الوقت'),t('Result','النتيجة'),t('Recorded by','سجّلها')],all.slice(i,i+15).map(({g,r})=>[label(g),date(dayOf(r.time)),time(r.time),val(r.v,g),`<bdi>${esc(r.recorder)}</bdi>`])))
 for(const kind of ['goal','session']){
 const goal=kind==='goal'
 const heading=goal?t('Monthly Goals','الأهداف الشهرية'):t('Weekly Training Log','سجل التدريب الأسبوعي')
 const hint=goal?t('Best result within the selected part of each month.','أفضل نتيجة خلال الجزء المحدد من كل شهر.'):t('Full weekly totals for weeks overlapping the report period.','إجماليات الأسبوع بالكامل لكل أسبوع يتقاطع مع فترة التقرير.')
 const items=training.filter(x=>x.kind===kind)
 let content='',used=0
 function flush(){
 if(content)pages.push('<h3>'+heading+'</h3><p>'+hint+'</p>'+content)
 content='';used=0
 }
 for(const r of items){
 const when=goal?new Date(r.day+'T12:00Z').toLocaleDateString(ar?'ar-EG':'en-GB',{month:'long',year:'numeric'}):date(r.day)+' – '+date(r.end)
 const summary=goal?(r.done===undefined?'':r.done?t('Achieved','تم تحقيق الهدف'):t('In progress','قيد التنفيذ')):t('Completed','مكتملة')+' '+r.completed+' · '+t('Missed','فائتة')+' '+r.missed
 const lines=goal?[r.text||r.name,r.target!=null?t('Target','الهدف')+' '+(r.up?'≥':'≤')+' '+r.target+' '+r.unit+(r.best===undefined?'':' · '+t('Best','الأفضل')+' '+(r.best??'—')+' '+r.unit):'']:[r.reason&&t('Reasons','أسباب الغياب')+' · '+r.reason,r.notes&&t('Weekly notes','ملاحظات الأسبوع')+' · '+r.notes]
 const text=lines.filter(Boolean).map(x=>esc(x.replace(/\s+/g,' '))).join('<br>')
 const height=84+Math.ceil(text.length/62)*23
 if(used+height>785)flush()
 content+='<div style="border:1px solid #cadce8;border-radius:12px;padding:14px;margin-bottom:12px;overflow-wrap:anywhere"><div class="heading"><b>'+when+'</b><b style="color:#087692">'+summary+'</b></div><div dir="auto">'+text+'</div></div>'
 used+=height
 }
 flush()
 }

 if(inbody){
 const trends=series(inbody)
 if(!trends.length)pages.push('<h3>InBody</h3><p>'+t('No readings in this period.','لا توجد قياسات في هذه الفترة.')+'</p>')
 for(const {en,ar,unit,points} of trends){
 const xy=coordinates(points,660,165)
 const graph=points.length<2?'':'<svg viewBox="0 0 660 165" style="width:100%;background:#f0f7fc"><polyline fill="none" stroke="#0074b7" stroke-width="3" points="'+xy.join(' ')+'"/>'+xy.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="4" fill="#0ba98a"/>').join('')+'</svg>'
 const title='<h3>InBody · '+t(en,ar)+' ('+unit+')</h3>'
 const summary=points.length<2?'':'<p dir="ltr">'+points[0].day+' → '+points.at(-1).day+' · '+change(points[0].value,points.at(-1).value)+'</p>'
 for(let i=0;i<points.length;i+=10){
 const slice=points.slice(i,i+10)
 pages.push(title+(i?'':summary+graph)+table([t('Date','التاريخ'),unit,t('vs previous','مقابل السابق')],slice.map((p,j)=>[date(p.day)+(p.legacy?' *':''),p.value,i+j?'<bdi>'+change(points[i+j-1].value,p.value)+'</bdi>':'—']))+(slice.some(r=>r.legacy)?'<small>'+t('* Last nutrition save, estimated date.','* تاريخ تقريبي حسب آخر حفظ للتغذية.')+'</small>':''))
 }
 }
 }
 if(plan){
 const chunks=plan.text.match(/[\s\S]{1,1050}/gu)||[]
 for(const chunk of chunks)pages.push('<h3>'+t('Nutrition Plan','النظام الغذائي')+'</h3><div style="white-space:pre-wrap;line-height:1.7" dir="auto">'+esc(chunk)+'</div>')
 for(let i=0;i<plan.files.length;i+=12)pages.push('<h3>'+t('Nutrition plan files','مرفقات النظام الغذائي')+'</h3><p>'+t('Open Attachments in your PDF reader to access these files.','افتح قائمة المرفقات في قارئ PDF للوصول إلى الملفات.')+'</p>'+plan.files.slice(i,i+12).map((f,j)=>'<p><bdi>'+(i+j+1)+'-'+esc(f.filename)+'</bdi></p>').join(''))
 }
 return `<!doctype html><html lang="${lang}" dir="${ar?'rtl':'ltr'}"><head><meta charset="utf-8"><title>TrackPlayer · ${title}</title><style>${style}</style></head><body>`+pages.map((body,i)=>`<section>
 <header dir="ltr"><img src="${logo}"><div>AA Performance<small>ABDELRHMAN ABDELKHALEK</small></div><b>TRACK<i>PLAYER</i></b></header>
 <main>${i?`<div class="heading repeat"><bdi>${esc(a.name)}</bdi>${period}</div>`:''}${body}</main>
 <footer><span>${t('Private player report','تقرير خاص باللاعب')} &nbsp; · &nbsp; ${date(dayOf(Date.now()))}</span><b dir="ltr">${i+1} / ${pages.length}</b></footer></section>`).join('')+'</body></html>'
}
export {dayOf,validRange,groupResults,renderReport}

