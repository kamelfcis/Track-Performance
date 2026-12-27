import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {chromium} from 'playwright-core'
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aa-test-'))
process.env.ADMIN_EMAIL='admin@example.org';process.env.ADMIN_PASSWORD=crypto.randomUUID()
process.env.PORT='58741'
process.env.DATA_DIR=dir
process.env.APP_ORIGIN=''
process.env.NODE_ENV='test'
for(const key of ['R2_BUCKET','R2_ACCOUNT_ID','R2_ACCESS_KEY_ID','R2_SECRET_ACCESS_KEY'])delete process.env[key]
const {server}=await import('./server.mjs')
const origin='http://127.0.0.1:58741'
const admin={},c={}
const password=process.env.ADMIN_PASSWORD
async function req(user,url,body,status=200,source=origin){
 const r=await fetch(origin+'/api/'+url,{method:body?'POST':'GET',headers:{cookie:user.cookie||'',origin:source,'x-aa':'1','x-user':user.id||'','content-type':'application/json'},body:body?JSON.stringify(body):undefined})
 assert.equal(r.status,status,url+' expected '+status+' got '+r.status)
 if(r.headers.get('set-cookie'))user.cookie=r.headers.get('set-cookie').split(';')[0]
 return r.json()
}
async function activate(user,link,email){
 const token=link.split('=')[1]
 const info=await req(user,'setup',{token})
 await req(user,'activate',{email,password,token})
 user.id=(await req(user,'state')).user.id
 await req(user,'setup',{token},401)
 await req({},'login',{email,password:'bad-password-123'},401)
}
let browser
try{
admin.id='admin'
await req(admin,'login',{email:process.env.ADMIN_EMAIL,password})
const email='coach@example.org'
await activate(c,(await req(admin,'coaches',{name:'Coach',email})).link,email)
const {id}=await req(admin,'athletes',{name:'Player Demo',phoneCountry:'EG',phone:'01012345678',coach:c.id,medical:true})
const path='athletes/'+id
const player=async()=> (await req(admin,'state')).people.find(x=>x.id===id)
const status={action:'status',version:1,revision:(await player()).revision,active:false}
await req(c,path,status,403)
await req(admin,'coaches/'+c.id,{action:'editPermission',allow:true})
browser=await chromium.launch({channel:'chrome'})
const p=await browser.newPage({viewport:{width:390,height:810},serviceWorkers:'block'})
p.setDefaultTimeout(8000)
await p.addInitScript(()=>sessionStorage.setItem('tp-install-dismissed','1'))
await p.context().addCookies([{name:'aa_session',value:admin.cookie.split('=')[1],url:origin}])
await p.goto(origin)
await p.waitForSelector('.bellKey[data-live=true]')
await p.locator('.tpDock button').nth(1).click()
await p.waitForTimeout(1700)
for(const lang of ['en','ar']){
 if(lang==='ar')await p.getByText('عربي',{exact:true}).first().click()
 for(const width of [320,375,430,768,1280]){
 await p.setViewportSize({width,height:850})
 await p.waitForTimeout(180)
 const box=await p.locator('.rosterbox').boundingBox()
 const f=await p.locator('.rosterFilters button').first().boundingBox()
 const last=await p.locator('.rosterFilters button').last().boundingBox()
 const left=Math.min(f.x,last.x)-box.x,right=box.x+box.width-Math.max(f.x+f.width,last.x+last.width)
 console.log(lang,width,Math.round(left),Math.round(right))
 assert(Math.abs(left-right)<2&&left>=11)
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))

 }
 await p.setViewportSize({width:390,height:810})
}
await p.getByText('EN',{exact:true}).first().click()
const test=(await req(c,'state')).tests[0].id
await req(c,'results',{athlete:id,test,id:crypto.randomUUID(),version:1,time:Date.now(),v:2.14})
await p.click('.bellKey')
await p.locator('.inboxItem[data-kind=result]').first().click()
await p.waitForSelector('.resultLine.tpHighlight')
assert((await p.innerText('.alertContext')).includes('2.14'))
await p.click('.goBack')
const prior=(await req(c,'alerts')).items.length
assert(prior>0)
await p.click('.bellKey')
await p.getByText('Clear all',{exact:true}).click()
await p.click('.askok')
await p.getByText('No notifications',{exact:true}).waitFor()
assert.equal((await req(admin,'alerts')).items.length,0)
assert.equal((await req(c,'alerts')).items.length,prior)
assert((await req(admin,path+'/history')).rows.length)
console.log('PASS clear isolation and result highlight')
}finally{await browser?.close();server.close();fs.rmSync(dir,{recursive:true,force:true})}
process.exit(0)