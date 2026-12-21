import assert from 'node:assert/strict'
const email='load@example.org',password=crypto.randomUUID()
Object.assign(process.env,{NODE_ENV:'test',PORT:'58679',APP_ORIGIN:'',ADMIN_EMAIL:email,ADMIN_PASSWORD:password})
const {server}=await import('./server.mjs')
const {close}=await import('./database.mjs')
const origin='http://127.0.0.1:58679'
async function batch(n,path,cookie=''){
 const start=performance.now()
 const results=await Promise.all(Array.from({length:n},async()=>{
 const r=await fetch(origin+'/api/'+path,{headers:{origin,cookie,'x-aa':'1','content-type':'application/json'},...(cookie?{}:{method:'POST',body:JSON.stringify({email,password})})})
 assert.equal(r.status,200)
 await r.json()
 return {ms:Math.round(performance.now()-start),cookie:r.headers.get('set-cookie')?.split(';')[0]}
 }))
 results.sort((a,b)=>a.ms-b.ms)
 console.log(path,n,'p95 ms',results[Math.ceil(n*.95)-1].ms,'max ms',results.at(-1).ms)
 return results[0].cookie
}
try{await batch(100,'state',await batch(20,'login'))}finally{server.close();server.closeAllConnections();await close()}
