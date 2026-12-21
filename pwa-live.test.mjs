import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
const url='https://trackplayer.abdelrhmanabdelkhalek.com/'
const browser=await chromium.launchPersistentContext('',{channel:'chrome',headless:!process.env.TP_WINDOW,viewport:null,args:process.env.CHECK_EDGE_IP?['--host-resolver-rules=MAP trackplayer.abdelrhmanabdelkhalek.com '+process.env.CHECK_EDGE_IP]:[]})
const page=browser.pages()[0]
const cdp=await browser.newCDPSession(page)
const id={manifestId:url}
let installed=false
try{
 await browser.addInitScript(()=>{
 window.test={v:[],audio:[],prompt:false}
 const observe=new MutationObserver(()=>{
 const launch=document.querySelector('#launch')
 if(launch&&launch.getBoundingClientRect().height>0){
 window.test.splash=true
 observe.disconnect()
 }
 })
 observe.observe(document,{childList:true,subtree:true})
 addEventListener('beforeinstallprompt',e=>window.test.prompt=e.isTrusted)
 if(navigator.vibrate){
 const vibrate=navigator.vibrate.bind(navigator)
 navigator.vibrate=ms=>{const ok=vibrate(ms);window.test.v.push([ms,ok]);return ok}
 }
 const connect=AudioNode.prototype.connect
 AudioNode.prototype.connect=function(target,...args){
 if(target===this.context.destination){
 const analyser=this.context.createAnalyser()
 analyser.fftSize=8192
 connect.call(this,analyser)
 const a=new Float32Array(analyser.fftSize)
 setTimeout(()=>{analyser.getFloatTimeDomainData(a);window.test.audio.push({peak:Math.max(...a),state:this.context.state})},100)
 }
 return connect.call(this,target,...args)
 }
 })
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000})
 await page.waitForSelector('.entryform')
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:20000})
 const manifest=await cdp.send('Page.getAppManifest')
 console.log('Manifest',manifest.errors,JSON.parse(manifest.data).display)
 console.log('Chrome install checks',await cdp.send('Page.getInstallabilityErrors'))
 await page.click('.lang')
 await page.waitForFunction(()=>window.test.audio.length,null,{timeout:5000})
 console.log('Real Chrome input',await page.evaluate(()=>window.test))
 await cdp.send('PWA.install',process.env.TP_FROM_URL?{...id,installUrlOrBundleUrl:url}:id)
 installed=true
 console.log('Installed via Chrome')
 
 await page.waitForTimeout(1300)
 const before=new Set(browser.pages())
 console.log('pages before launch',before.size)
 if(process.env.TP_EXPLICIT)await cdp.send('PWA.changeAppUserSettings',{...id,displayMode:'standalone'})
 const result=await cdp.send('PWA.launch',id)
 console.log('launch response',result)
 const targetId=result.targetId??result.targetID
 let app
 for(let i=0;i<100&&!app;i++){
 for(const p of browser.pages()){
 const s=await browser.newCDPSession(p)
 const actual=(await s.send('Target.getTargetInfo')).targetInfo
 if(i===1)console.log('target',actual.targetId,actual.url)
 if(!before.has(p)&&p.url()===url)app=p
 await s.detach()
 }
 if(!app)await new Promise(r=>setTimeout(r,100))
 }
 assert.ok(app)
 await app.waitForSelector('.entryform')
 await app.waitForSelector('#launch',{state:'detached'})
 await app.waitForTimeout(900)
 const state=await app.evaluate(()=>({splash:window.test.splash,width:[outerWidth,innerWidth],height:[outerHeight,innerHeight],modes:['browser','minimal-ui','fullscreen','window-controls-overlay'].filter(m=>matchMedia('(display-mode: '+m+')').matches),standalone:matchMedia('(display-mode: standalone)').matches,installControls:document.querySelectorAll('.tpLogin,.tpSheet').length,worker:!!navigator.serviceWorker.controller}))
 console.log('App launch',state)
 for(const win of browser.pages())console.log('window',win.url().split('#')[0],await win.evaluate(()=>matchMedia('(display-mode: standalone)').matches))
 assert.equal(state.splash,true)
 assert.equal(state.standalone,true)
 assert.equal(state.installControls,0)
 await app.click('.lang')
 await app.waitForFunction(()=>window.test.audio.length,null,{timeout:5000})
 const feedback=await app.evaluate(()=>window.test)
 console.log('Installed app feedback',feedback)
 assert.ok(feedback.audio[0].peak>0&&feedback.audio[0].state==='running')
 assert.ok(feedback.splash)
 await app.evaluate(()=>{localStorage.setItem('tp.sound','off');localStorage.setItem('tp.vibrate','off')})
 await app.click('.lang')
 await app.waitForTimeout(200)
 assert.equal(await app.evaluate(()=>window.test.audio.length),1)
 assert.equal(await app.evaluate(()=>window.test.v.length),feedback.v.length)
 console.log('PASS disabled feedback')
 await app.close()
}finally{
 if(installed)await cdp.send('PWA.uninstall',id).catch(e=>console.log(e.message))
 await browser.close()
}
