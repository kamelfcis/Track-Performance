import {chromium} from 'playwright-core'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const base='https://trackplayer.abdelrhmanabdelkhalek.com'
const credentials=Object.fromEntries(fs.readFileSync('private/trackplayer-admin.env','utf8').trim().split(/\r?\n/).map(l=>l.split('=')))
const args=process.env.CHECK_EDGE_IP?['--host-resolver-rules=MAP trackplayer.abdelrhmanabdelkhalek.com '+process.env.CHECK_EDGE_IP]:[]
const browser=await chromium.launch({channel:'chrome',args})
const page=async()=>{const p=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});p.setDefaultTimeout(30000);await p.goto(base,{waitUntil:'domcontentloaded',timeout:60000});return p}
async function api(p,path,body,uid='',expected=200){
 const r=await p.evaluate(async({path,body,uid})=>{
 const res=await fetch('/api/'+path,{method:body?'POST':'GET',headers:{'x-aa':'1','x-user':uid,'content-type':'application/json'},body:body?JSON.stringify(body):undefined})
 return [res.status,await res.json()]
 },{path,body,uid})
 assert.equal(r[0],expected,path+' status '+r[0])
 return r[1]
}
const tag=crypto.randomUUID().slice(0,8),email='qa-'+tag+'@example.org',name='QA Guest '+tag
let admin,coach,player
try{
 admin=await page()
 const auth=await api(admin,'login',{email:credentials.ADMIN_EMAIL,password:credentials.ADMIN_PASSWORD})
 assert.equal(auth.state.user.admin,1)
 const ui=await page(),guest=await page(),again=await page()
 const invite=await api(admin,'coaches',{name:'QA Coach '+tag,email},'admin')
 coach=(await api(ui,'activate',{token:invite.link.split('=')[1],password:crypto.randomUUID()})).state.user.id
 player=(await api(ui,'athletes',{name,club:'QA',phoneCountry:'US',phone:'+12025550123'},coach)).id
 console.log('QA created',tag)
 await ui.reload({waitUntil:'domcontentloaded'})
 await ui.locator('nav button').nth(1).click()
 await ui.locator('button.row').filter({hasText:name}).click()
 await ui.click('.sharetools [aria-expanded]')
 await ui.locator('.sharetimes button').first().click()
 await ui.click('.issue')
 const url=await ui.inputValue('[aria-label="Private URL"]')
 assert.equal(new URL(url).hostname,'view.trackplayer.abdelrhmanabdelkhalek.com')
 const wa=new URL(await ui.getAttribute('.whats','href'))
 assert.ok(wa.hostname==='wa.me'&&wa.pathname==='/12025550123'&&wa.searchParams.get('text').includes(url))
 console.log('PASS coach issued, WhatsApp draft')
 await guest.goto('about:blank')
 await guest.goto(url,{waitUntil:'domcontentloaded'})
 await guest.waitForSelector('.guestintro button')
 const status=()=>api(ui,'share/'+player,{action:'status'},coach)
 assert.equal((await status()).active.opened,false)
 const started=Date.now()
 await guest.click('.guestintro button')
 await guest.waitForSelector('.guestbar')
 assert.equal(await guest.textContent('.playerbanner h2'),name)
 const viewer=await guest.evaluate(()=>sessionStorage.tpview)
 const check=()=>api(guest,'viewer/read',{viewer,check:true})
 const {remaining}=await check()
 assert.ok(remaining>240000&&remaining<=300000)
 const deadline=Date.now()+remaining
 console.log('PASS preview, athlete opened, seconds left',Math.round(remaining/1000))
 await again.goto('about:blank')
 await again.goto(url,{waitUntil:'domcontentloaded'})
 const response=again.waitForResponse(r=>r.url().endsWith('/viewer/open'))
 await again.click('.guestintro button')
 assert.equal((await response).status(),410)
 console.log('PASS second browser blocked 410')
 const wait=async ms=>new Promise(resolve=>setTimeout(resolve,Math.max(0,ms)))
 for(const seconds of [240,180,120,60,10]){
 await wait(deadline-Date.now()-seconds*1000)
 if(Date.now()>deadline-2000)break
 assert.ok(await guest.isVisible('.guestbar'))
 console.log('Remaining seconds',Math.round((await check()).remaining/1000),'UI',await guest.textContent('.guestbar strong'))
 }
 await wait(deadline-Date.now()+1500)
 await guest.waitForSelector('.guestintro')
 assert.equal(await guest.locator('.playerbanner').count(),0)
 assert.equal(await guest.evaluate(()=>sessionStorage.getItem('tpview')),null)
 await api(guest,'viewer/read',{viewer},'',410)
 console.log('PASS expired viewer HTTP 410');await api(guest,'viewer/open',{key:url.split('=')[1]},'',410)
 console.log('PASS original link HTTP 410');assert.equal((await status()).active,null)
 console.log('PASS natural expiry, session and link rejected 410, elapsed seconds',Math.round((Date.now()-started)/1000))
}catch(e){console.error(e.message.replace(/[a-f0-9]{32,}/g,'[redacted]').slice(0,300));process.exitCode=1}
finally{
 try{
 if(admin){
 const state=await api(admin,'state')
 const c=state.coaches.find(c=>c.email===email)
 const a=state.people.find(a=>a.name===name&&a.coach===c?.id)
 if(a){
 await api(admin,'share/'+a.id,{action:'revoke'},'admin')
 await api(admin,'athletes/'+a.id,{action:'delete',version:a.version,revision:a.revision},'admin')
 }
 if(c)await api(admin,'coaches/'+c.id,{action:'delete'},'admin')
 const after=await api(admin,'state')
 assert.ok(!after.people.some(a=>a.name===name)&&!after.coaches.some(c=>c.email===email))
 await api(admin,'logout',{},'admin')
 console.log('PASS no active QA data')
 }
 }finally{await browser.close()}
}


