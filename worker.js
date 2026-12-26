const version='aa-'+assets.find(f=>f.endsWith('.js'))
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(assets)).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('aa-')&&k!==version).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{
 const u=new URL(e.request.url)
 if(u.origin===location.origin&&assets.includes(u.pathname))e.respondWith(caches.open(version).then(async c=>await c.match(u.pathname)||fetch(e.request)))
}

self.addEventListener('push',e=>e.waitUntil(self.registration.showNotification('TrackPlayer',{body:'New update · لديك تحديث جديد',icon:'/app-192.png',tag:'trackplayer-update'})))
self.addEventListener('notificationclick',e=>{
 e.notification.close()
 e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(w=>w[0]?w[0].focus():clients.openWindow('/')))
})
