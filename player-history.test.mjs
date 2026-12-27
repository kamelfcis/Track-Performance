import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {chromium} from 'playwright-core'
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aa-test-'))
process.env.ADMIN_EMAIL='admin@example.org';process.env.ADMIN_PASSWORD=crypto.randomUUID()
process.env.PORT='58737'
process.env.DATA_DIR=dir
process.env.APP_ORIGIN=''
process.env.NODE_ENV='test'
for(const key of ['R2_BUCKET','R2_ACCOUNT_ID','R2_ACCESS_KEY_ID','R2_SECRET_ACCESS_KEY'])delete process.env[key]
const {server}=await import('./server.mjs')
const origin='http://127.0.0.1:58737'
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
async function open(u){
 const p=await browser.newPage({viewport:{width:390,height:780},serviceWorkers:'block'})
 p.on('pageerror',err=>console.error(err.message))
 p.setDefaultTimeout(5500)
 await p.addInitScript(()=>sessionStorage.setItem('tp-install-dismissed','1'))
 await p.context().addCookies([{name:'aa_session',value:u.cookie.split('=')[1],url:origin}])
 await p.goto(origin)
 await p.locator('.tpDock button').nth(1).click()
 await p.locator('button.row').first().click()
 await p.waitForSelector('button.playerStatus')
 return p
}
const A=await open(admin),C=await open(c)
await A.click('button.playerStatus')
await C.waitForSelector('button.playerStatus[data-active=false]')
await req(admin,path,status,409)
await C.click('button.playerStatus')
await A.waitForSelector('button.playerStatus[data-active=true]')
console.log('PASS live admin and coach toggles, denied edit and stale status')
await A.locator('.athnav button').nth(2).click()
await A.waitForSelector('.delta:has-text("Inactive")')
await C.locator('.athnav button').nth(3).click()
const weight=C.locator('input[name=weight]')
await weight.fill('80')
await C.click('.nutSave button')
await A.waitForSelector('.delta:has-text("80")')
await weight.fill('75')
await C.click('.nutSave button')
await A.waitForSelector('.delta:has-text("80"):has-text("75")')
assert.deepEqual((await req(admin,path+'/nutrition')).history.map(x=>x.values.weight),['80','75'])
console.log('PASS live history 80 to 75')
await A.locator('.athnav button').nth(3).click()
await A.waitForSelector('input[name=weight]')
const update=(plan,revision)=>req(admin,path+'/nutrition',{details:{weight:'75',plan},version:1,revision})
await update('Secret plan A',2)
await C.waitForFunction(()=>document.querySelector('textarea[name=plan]')?.value==='Secret plan A')
await weight.fill('73')
await update('Secret plan B',3)
await C.waitForFunction(()=>document.body.textContent.includes('draft is preserved'))
assert.equal(await weight.inputValue(),'73')
let rows=(await req(c,path+'/history')).rows
assert(rows.some(r=>r.changes?.some(d=>d.before==='Secret plan A'&&d.after==='Secret plan B')))
await req(admin,'athletes',{id,coach:c.id,medical:false,version:1})
assert(!JSON.stringify(await req(c,path+'/history')).includes('Secret plan'))
await C.waitForSelector('.nutrition',{state:'detached'})
console.log('PASS text diff, draft preserved, permission revocation')
}finally{await browser?.close();server.close();fs.rmSync(dir,{recursive:true,force:true})}
process.exit(0)
