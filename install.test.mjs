import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const base=process.env.TP_LIVE?'https://trackplayer.abdelrhmanabdelkhalek.com':'http://127.0.0.1:58683'
let server,db
if(!process.env.TP_LIVE){
 Object.assign(process.env,{NODE_ENV:'test',PORT:'58683',APP_ORIGIN:'',ADMIN_EMAIL:'local@example.org',ADMIN_PASSWORD:crypto.randomUUID()})
 server=(await import('./server.mjs')).server
 db=await import('./database.mjs')
}
const browser=await chromium.launch({channel:'chrome',args:process.env.CHECK_EDGE_IP?['--host-resolver-rules=MAP trackplayer.abdelrhmanabdelkhalek.com '+process.env.CHECK_EDGE_IP]:[]})
const android='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/133.0 Mobile Safari/537.36'
const ios='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'
async function phone(ua,mode='dark',ar=false){
 const p=await browser.newPage({userAgent:ua,viewport:{width:375,height:812},hasTouch:true,isMobile:true,colorScheme:mode})
 p.setDefaultTimeout(process.env.TP_LIVE?25000:9000)
 p.on('pageerror',e=>console.error(e.message))
 await p.addInitScript(ar=>{
 if(ar)localStorage.lang='ar'
 window.buzz=[]
 Object.defineProperty(navigator,'vibrate',{value:v=>window.buzz.push(v)})
 },ar)
 return p
}
try{
 const p=await phone(android)
 await p.goto(base,{waitUntil:'domcontentloaded'})
 await p.screenshot({path:'private/splashUX.png'})
 await p.waitForSelector('.tpSheet')
 assert.ok(await p.locator('body.dark').count())
 assert.equal(await p.evaluate(()=>window.buzz.length),0)
 await p.evaluate(()=>{const ev=new Event('beforeinstallprompt',{cancelable:true});ev.prompt=()=>window.prompted=true;ev.userChoice=Promise.resolve({outcome:'accepted'});window.dispatchEvent(ev)})
 await p.getByText('Install now',{exact:true}).waitFor()
 await p.waitForSelector('#launch',{state:'detached'})
 await p.screenshot({path:'private/androidUX.png'})
 await p.click('.tpAction')
 assert.equal(await p.evaluate(()=>window.prompted),true)
 await p.waitForSelector('.tpSheet',{state:'detached'})
 assert.equal(await p.evaluate(()=>window.buzz[0]),9)
 await p.emulateMedia({colorScheme:'light'})
 await p.waitForSelector('body.light')
 console.log('PASS Android install event simulation, click vibration, system dark/light')
 const i=await phone(ios,'light',true)
 await i.goto(base)
 await i.waitForSelector('.tpSheet ol')
 await i.waitForSelector('#launch',{state:'detached'})
 await i.screenshot({path:'private/iosUX.png'})
 assert.equal(await i.locator('.tpSheet li').count(),3)
 await i.click('.tpClose')
 await i.reload()
 await i.waitForSelector('#launch',{state:'detached'})
 assert.equal(await i.locator('.tpSheet').count(),0)
 await i.click('.tpLogin')
 await i.waitForSelector('.tpSheet')
 console.log('PASS iOS Safari instructions, RTL, dismissal and reopening')
 const manifest=await p.evaluate(async()=>await(await fetch('/app.webmanifest')).json())
 for(const icon of manifest.icons){
 const w=await p.evaluate(async src=>{const img=new Image();img.src=src;await img.decode();return img.naturalWidth},icon.src)
 assert.equal(w,parseInt(icon.sizes))
 }
 console.log('PASS manifest with 3 verified icons')
 if(server){
 await p.fill('[name=email]',process.env.ADMIN_EMAIL)
 await p.fill('[name=password]',process.env.ADMIN_PASSWORD)
 await p.click('form button[type=submit]')
 await p.waitForSelector('.tpDock')
 assert.equal(await p.locator('.accountExit,footer button').count(),0)
 await p.click('.accountToggle')
 await p.waitForSelector('.accountPop')
 await p.locator('.accountPop').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));await p.screenshot({path:'private/menuUX.png'})
 await p.locator('.accountPop [role=menuitem]').last().click()
 await p.locator('.prefModes button').last().click()
 await p.waitForSelector('body.dark')
 await p.locator('.prefToggle').last().click()
 const before=await p.evaluate(()=>window.buzz.length)
 await p.locator('.prefToggle').first().click()
 assert.equal(await p.evaluate(()=>window.buzz.length),before)
 await p.screenshot({path:'private/preferencesUX.png'})
 await p.reload()
 await p.waitForSelector('body.dark')
 await p.locator('.tpDock button').last().click();await p.locator('.dockPanel').getByText('Settings',{exact:true}).click()
 assert.equal(await p.locator('.accountExit').count(),1)
 await p.click('.accountExit')
 await p.waitForSelector('.entryform')
 console.log('PASS dropdown, appearance, feedback preference, logout')
 }
}finally{await browser.close();if(server){server.close();server.closeAllConnections();await db.close()}}

