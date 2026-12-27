const version='aa-'+assets.find(f=>f.endsWith('.js'))
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(assets)).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('aa-')&&k!==version).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{
 const u=new URL(e.request.url)
 if(u.origin===location.origin&&assets.includes(u.pathname))e.respondWith(caches.open(version).then(async c=>await c.match(u.pathname)||fetch(e.request)))
}

function alertId(value){
 return /^[1-9][0-9]{0,17}$/.test(String(value))?String(value):''
}
self.addEventListener('push',event=>{
 let id=''
 try{id=alertId(event.data.json().id)}catch{}
 event.waitUntil(self.registration.showNotification('TrackPlayer',{
 body:'New update · لديك تحديث جديد',icon:'/app-192.png',tag:'tp-'+id,data:{id}
 }))
})
self.addEventListener('notificationclick',event=>{
 const id=alertId(event.notification.data?.id)
 event.notification.close()
 event.waitUntil((async()=>{
 const url=new URL(id?'/#alert='+id:'/',self.location.origin).href
 const tabs=await clients.matchAll({type:'window',includeUncontrolled:true})
 const tab=tabs.find(c=>{const u=new URL(c.url);return u.origin===self.location.origin&&u.pathname==='/'&&!/^#(view|invite|profile)/.test(u.hash)})
 if(tab){
 try{
 if(id)tab.postMessage({type:'open-alert',id})
 if(!tab.focused)await tab.focus()
 return
 }catch{
 if(tab.visibilityState==='visible')return
 }
 }
 return clients.openWindow(url)
 })())
})
