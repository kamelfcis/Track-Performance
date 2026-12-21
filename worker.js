const version='aa-'+assets.find(f=>f.endsWith('.js'))
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(assets)).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('aa-')&&k!==version).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{
 const u=new URL(e.request.url)
 if(u.origin===location.origin&&assets.includes(u.pathname))e.respondWith(caches.open(version).then(async c=>await c.match(u.pathname)||fetch(e.request)))
}
