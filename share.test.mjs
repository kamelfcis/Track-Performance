import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
const password=crypto.randomUUID(),other=crypto.randomUUID(),next='7632'
const email='owner@example.org',coachEmail='coach@example.org'
Object.assign(process.env,{NODE_ENV:'test',PORT:'58678',APP_ORIGIN:'',ADMIN_EMAIL:email,ADMIN_PASSWORD:password})
const {server}=await import('./server.mjs')
const {one,run,close}=await import('./database.mjs')
const base='http://127.0.0.1:58678'
const admin={id:'admin'},coach={}
async function send(user,path,body,status=200){
 const r=await fetch(base+'/api/'+path,{method:body?'POST':'GET',headers:{cookie:user.cookie||'',origin:base,'x-user':user.id||'','x-aa':'1','content-type':'application/json'},body:body?JSON.stringify(body):undefined})
 assert.equal(r.status,status,path+' actual '+r.status)
 if(r.headers.has('set-cookie'))user.cookie=r.headers.get('set-cookie').split(';')[0]
 return r.json()
}
let browser
try{
 await send(admin,'login',{email,password})
 const {link}=await send(admin,'coaches',{name:'Omar Ali',email:coachEmail})
 coach.id=(await send(coach,'activate',{token:link.split('=')[1],password:other})).state.user.id
 const second={}
 const invite=await send(admin,'coaches',{name:'Other Coach',email:'other@example.org'})
 second.id=(await send(second,'activate',{token:invite.link.split('=')[1],password:other})).state.user.id
 const {id}=await send(admin,'athletes',{name:'Ali Player',phoneCountry:'EG',phone:'٠١٠١٢٣٤٥٦٧٨',coach:coach.id,club:'FC',note:'private-note',allergies:'private-health'})
 const test=(await send(admin,'state')).tests[0].id
 for(let v of [10,11])await send(coach,'results',{id:crypto.randomUUID(),v,version:1,athlete:id,test,time:Date.now()})
 const path='share/'+id,issue={action:'issue',minutes:5,version:1,revision:1}
 await send(second,path,issue,403)
 await send({},path,issue,401)
 await send(admin,path,{...issue,minutes:200},400)
 await send(coach,'athletes/'+id+'/training',{kind:'session',version:1,day:'2026-12-26',action:'save',completed:3,missed:1,reason:'Travel',notes:'Review'})
 await send(coach,'athletes/'+id+'/training',{kind:'goal',version:1,day:'2026-12-01',action:'save',text:'Focus',done:true})
 const create=async()=> (await send(coach,path,issue)).link.split('=')[1]
 const old=await create(),key=await create()
 await send({},'viewer/open',{key:old},410)
 const responses=await Promise.all([0,1].map(()=>fetch(base+'/api/viewer/open',{method:'POST',headers:{origin:base,'x-aa':'1','content-type':'application/json'},body:JSON.stringify({key})})))
 assert.deepEqual(responses.map(r=>r.status).sort(),[200,410])
 const {viewer}=await responses.find(r=>r.ok).json()
 const data=await send({},'viewer/read',{viewer})
 assert.equal(data.training.length,2)
 assert.equal(data.training[0].reason,'Travel')
 assert.equal(data.training[1].text,'Focus')
 assert.equal(data.logs.length,2)
 assert.equal(data.remaining<=300000,true)
 assert.deepEqual(Object.keys(data).sort(),['club','code','logs','name','number','photo','position','remaining','training'])
 await send(admin,path,{action:'revoke'})
 await send({},'viewer/read',{viewer},410)
 const expired=await create()
 await run('UPDATE profile_links SET expires=1')
 await send({},'viewer/open',{key:expired},410)
 const session=await send({},'viewer/open',{key:await create()})
 await run('UPDATE profile_links SET expires=1')
 await send({},'viewer/read',session,410)
 console.log('PASS scope, race, replacement, redaction, expiration, revocation')
 browser=await chromium.launch({channel:'chrome'})
 const ui=await browser.newPage({viewport:{width:390,height:844}})
 ui.setDefaultTimeout(8000)
 ui.on('pageerror',e=>console.log(e.message))
 await ui.context().addCookies([{url:base,name:'aa_session',value:coach.cookie.split('=')[1],httpOnly:true}])
 await ui.goto(base)
 await ui.locator('nav button').nth(1).click()
 await ui.locator('button.row').first().click()
 await ui.click('.sharetools [aria-expanded]')
 await ui.click('.issue')
 const url=await ui.inputValue('[aria-label="Private URL"]')
 const wa=new URL(await ui.getAttribute('.whats','href'))
 assert.equal(wa.pathname,'/201012345678')
 assert.ok(wa.searchParams.get('text').includes(url))
 await ui.screenshot({path:'private/share-check.png'})
 const guest=await browser.newPage({viewport:{width:360,height:780}})
 guest.setDefaultTimeout(8000)
 guest.on('pageerror',e=>console.log(e.message))
 await guest.goto(url)
 await guest.waitForSelector('.guestintro button')
 assert.equal((await send(admin,path,{action:'status'})).active.opened,false)
 await guest.click('.guestintro button')
 await guest.waitForSelector('.progressgraph')
 await guest.click('.guestbrand button')
 await guest.screenshot({path:'private/view-check.png'})
 assert.equal(await guest.locator('nav,.plot button.primary').count(),0)
 assert.ok(await guest.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await guest.reload()
 await guest.waitForSelector('.progressgraph')
 const saved=await guest.evaluate(()=>sessionStorage.tpview)
 await send(admin,'athletes',{id,coach:second.id,version:1})
 await send({},'viewer/read',{viewer:saved},410)
 await send(coach,path,issue,403)
 await guest.waitForSelector('.guestintro',{timeout:17000})
 console.log('PASS mobile, WhatsApp URL, preview, graph, RTL, reload, transfer invalidation')
}finally{await browser?.close();server.close();server.closeAllConnections();await close()}
