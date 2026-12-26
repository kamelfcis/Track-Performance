import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {chromium} from 'playwright-core'
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aa-test-'))
process.env.ADMIN_EMAIL='admin@example.org';process.env.ADMIN_PASSWORD=crypto.randomUUID()
process.env.PORT='58681'
process.env.DATA_DIR=dir
process.env.APP_ORIGIN=''
process.env.NODE_ENV='test'
Object.assign(process.env,{R2_BUCKET:'test',R2_ACCOUNT_ID:'test',R2_ACCESS_KEY_ID:'test',R2_SECRET_ACCESS_KEY:'test'})
const {S3Client,PutObjectCommand,GetObjectCommand,DeleteObjectCommand}=await import('@aws-sdk/client-s3')
const files=new Map()
S3Client.prototype.send=async function(cmd){
 const {Key,Body}=cmd.input
 if(cmd instanceof PutObjectCommand)files.set(Key,Body)
 else if(cmd instanceof GetObjectCommand)return {Body:{transformToByteArray:async()=>files.get(Key)}}
 else if(cmd instanceof DeleteObjectCommand)files.delete(Key)
 else throw Error('Unexpected command')
}
const {server}=await import('./server.mjs')
const origin='http://127.0.0.1:58681'
const admin={},c={},other={}
const password=crypto.randomUUID()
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
 await req({},'state',null,401)
 browser=await chromium.launch({channel:'chrome',args:['--no-proxy-server']})
 const ui=await browser.newPage({viewport:{width:390,height:844}})
 ui.setDefaultTimeout(8000)
 ui.on('pageerror',e=>console.error(e.message))
 await ui.goto(origin)
 await ui.screenshot({path:'private/login-mobile.png'})
 await ui.fill('[name=email]','admin@example.org')
 await ui.fill('[name=password]',process.env.ADMIN_PASSWORD)
 await ui.click('form button[type=submit]')
 assert.ok(await ui.locator('form[aria-busy=true] button[type=submit]').isDisabled())
 await ui.waitForSelector('.tpDock')
 await ui.locator('.tpDock button').nth(1).click()
 await ui.waitForSelector('.emptylist')
 admin.id='admin'
 admin.cookie='aa_session='+(await ui.context().cookies()).find(c=>c.name==='aa_session').value
 assert.equal((await req(admin,'state')).coaches.length,0)
 await ui.getByText('Add player',{exact:true}).click()
 assert.equal(await ui.inputValue('.athform [name=coach]'),'')
 await ui.fill('.athform [name=name]','Independent Player')
 await ui.fill('[name=phone]','01012345678')
 await ui.click('.athform [type=submit]')
 await ui.waitForSelector('.pickPanel')
 assert.equal(await ui.locator('.pickList button').count(),245)
 await ui.fill('.pickSearch input','+٢٠')
 await ui.screenshot({path:'private/flag-'+await ui.evaluate(()=>document.documentElement.lang)+'.png',animations:'disabled'})
 await ui.click('[data-code=EG]')
 await ui.click('[data-picker=nationality]')
 assert.equal(await ui.locator('.pickList button').count(),250)
 await ui.fill('.pickSearch input','السعوديه')
 await ui.click('[data-code=SA]')
 await ui.click('[data-picker=position]')
 assert.equal(await ui.locator('.pickList button').count(),29)
 await ui.fill('.pickSearch input','goalkeeper')
 await ui.keyboard.press('Enter')
 assert.equal(await ui.inputValue('[name=position]'),'GK')
 await ui.click('[data-picker=position]')
 await ui.click('.pickTitle button:first-of-type')
 await ui.click('[data-picker=nationality]')
 await ui.click('.pickTitle button:first-of-type')
 assert.equal((await req(admin,'state')).people.length,0)
 await ui.fill('[name=phone]','123')
 await ui.click('.athform [type=submit]')
 await ui.click('.askok')
 await ui.fill('[name=phone]','01012345678')
 await ui.setInputFiles('.uploadBox input','public/192.png')
 await ui.waitForSelector('.uploadBox img')
 await ui.locator('.dialog').evaluate(d=>d.scrollTop=0)
 await ui.screenshot({path:'private/add-player.png'})
 await ui.click('[data-picker=nationality]')
 await ui.fill('.pickSearch input','egy')
 await ui.screenshot({path:'private/pick-country.png',animations:'disabled'})
 await ui.keyboard.press('Escape')
 await ui.waitForSelector('.pickPanel',{state:'detached'})
 await ui.click('[aria-label="Remove photo"]')
 await req(admin,'athletes',{name:'Missing phone'},400)
 await req(admin,'athletes',{name:'Mismatch',phoneCountry:'EG',phone:'+12025550123'},400)
 await req(admin,'athletes',{name:'Bad image',phoneCountry:'EG',phone:'01012345678',photoData:'notjpeg'},400)
 await ui.click('.athform [type=submit]')
 await ui.locator('button.row').filter({hasText:'Independent Player'}).waitFor()
 const a=(await req(admin,'state')).people[0]
 assert.equal(a.coach,null)
 assert.equal(a.medical,0)
 await req(admin,'athletes',{id:a.id,coach:'admin',version:1},403)
 await ui.click('header .accountToggle');await ui.locator('.accountPop [role=menuitem]').first().click()
 for(const image of ['public/192.png','public/512.png']){
 await ui.setInputFiles('.picedit input',image)
 await ui.waitForFunction(()=>!document.querySelector('.picedit input').disabled&&document.querySelectorAll('img.userpic').length>=2&&Array.from(document.querySelectorAll('img.userpic')).every(i=>i.naturalWidth>0&&i.clientWidth>0))
 assert.equal(files.size,1)
 }
 await ui.reload()
 await ui.waitForFunction(()=>document.querySelector('header img.userpic')?.naturalWidth>0)
 await ui.click('header .accountToggle');await ui.locator('.accountPop [role=menuitem]').first().click()
 await ui.waitForSelector('.settingshead img.userpic')
 await ui.screenshot({path:'private/admin-check.png'})
 const {link}=await req(admin,'coaches',{name:'New Coach',email:'new@example.org'})
 await activate(c,link,'new@example.org')
 const av=(await req(admin,'state')).user.avatar
 assert.ok(av.endsWith('.jpg'))
 assert.equal((await fetch(origin+'/api/account/avatar?v='+av,{headers:{cookie:c.cookie}})).status,404)
 assert.equal((await fetch(origin+'/api/account/avatar',{method:'POST',headers:{cookie:c.cookie,origin,'x-aa':'1','x-user':c.id,'content-type':'image/jpeg'},body:Buffer.from([255,216,255,0,255,217])})).status,403)
 const count=async()=> (await req(c,'state')).people.length
 assert.equal(await count(),0)
 await req(c,'share/'+a.id,{action:'status'},403)
 await req(admin,'athletes',{id:a.id,coach:c.id,version:1})
 assert.equal(await count(),1)
 await req(admin,'athletes',{id:a.id,coach:null,version:2,medical:true})
 assert.equal(await count(),0)
 await req(admin,'athletes/'+a.id,{action:'delete',version:3,revision:1})
 await req(admin,'athletes/'+a.id,{action:'restore',version:4,coach:''})
 assert.equal((await req(admin,'state')).people[0].coach,null)
 await ui.locator('.tpDock button').nth(1).click()
 await ui.getByText('عربي',{exact:true}).click()
 await ui.getByText('إضافة لاعب',{exact:true}).click()
 await ui.setViewportSize({width:360,height:740})
 await ui.click('[data-picker=phoneCountry]')
 await ui.fill('.pickSearch input','+966')
 await ui.click('[data-code=SA]')
 await ui.fill('[name=phone]','٠٥٠١٢٣٤٥٦٧')
 assert.ok((await ui.textContent('#phoneHint')).includes('+966501234567'))
 await ui.click('[data-picker=nationality]')
 await ui.setViewportSize({width:360,height:378})
 await ui.fill('.pickSearch input','Egypt')
 await ui.screenshot({path:'private/flag-'+await ui.evaluate(()=>document.documentElement.lang)+'.png',animations:'disabled'})
 await ui.click('[data-code=EG]')
 await ui.setViewportSize({width:360,height:740})
 assert.equal(await ui.inputValue('[name=nationality]'),'EG')
 await ui.click('[data-picker=position]')
 await ui.fill('.pickSearch input','ظهير')
 await ui.click('[data-code=RB]')
 await ui.locator('.dialog').evaluate(d=>d.scrollTop=0)
 await ui.screenshot({path:'private/arabic-picker.png',animations:'disabled'})
 await ui.click('[data-picker=nationality]')
 await ui.fill('.pickSearch input','مصر')
 assert.equal(await ui.locator('.pickList button').count(),1)
 assert.ok(await ui.locator('.pickPanel').evaluate(p=>p.getBoundingClientRect().left>=0&&p.getBoundingClientRect().right<=innerWidth))
 await ui.keyboard.press('Escape')
 await ui.click('[data-picker=position]')
 await ui.screenshot({path:'private/arabic-position.png',animations:'disabled'})
 assert.equal(await ui.locator('.dialog').evaluate(p=>p.scrollWidth<=p.clientWidth),true)
 console.log('PASS Arabic selectors and mobile fit')
 console.log('PASS admin without coaches, player visibility, assignment, unassignment, restore, profile images, persistence and access (mock S3)')
}finally{await browser?.close();server.close();server.closeAllConnections()}
