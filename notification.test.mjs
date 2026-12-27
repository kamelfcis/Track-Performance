import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const handlers={}
let windows=[],shown,destination,msg
const origin='https://app.example.org'
const runtime={
 URL,assets:['/assets/index-test.js'],
 clients:{matchAll:async()=>windows,openWindow:async url=>{destination=url}},
 self:{location:{origin},addEventListener:(name,fn)=>handlers[name]=fn,
 registration:{showNotification:async(title,options)=>{shown=options}}}}
vm.runInNewContext(fs.readFileSync('worker.js','utf8'),runtime)
async function dispatch(type,event){
 let pending
 handlers[type]({...event,waitUntil:p=>pending=p})
 await pending
}
await dispatch('push',{data:{json:()=>({id:'42',secret:'private'})}})
assert.deepEqual(Object.keys(shown.data),['id'])
assert.ok(!JSON.stringify(shown).includes('private'))
const notification={...shown,close(){}}
await dispatch('notificationclick',{notification})
assert.equal(destination,origin+'/#alert=42')
windows=[{url:origin+'/#invite=x'},{url:origin+'/',focus:async()=>{},postMessage:m=>msg=m}]
destination=''
await dispatch('notificationclick',{notification})
assert.equal(destination,'')
assert.equal(msg.id,'42')
assert.equal(msg.type,'open-alert')
msg=null
windows[1].focus=async()=>{throw Error('focus unavailable')}
windows[1].visibilityState='visible'
await dispatch('notificationclick',{notification})
assert.equal(msg.id,'42')
assert.equal(destination,'')
windows=[]
await dispatch('notificationclick',{notification:{data:{id:'https://example.org'},close(){}}})
assert.equal(destination,origin+'/')
console.log('PASS worker push, cold and warm navigation, invite exclusion and invalid ID')
