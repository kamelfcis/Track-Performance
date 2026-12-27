import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {chromium} from 'playwright-core'
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aa-test-'))
process.env.ADMIN_EMAIL='admin@example.org';process.env.ADMIN_PASSWORD=crypto.randomUUID()
process.env.PORT='58739'
process.env.DATA_DIR=dir
process.env.APP_ORIGIN=''
process.env.NODE_ENV='test'
for(const key of ['R2_BUCKET','R2_ACCOUNT_ID','R2_ACCESS_KEY_ID','R2_SECRET_ACCESS_KEY'])delete process.env[key]
const {server}=await import('./server.mjs')
const origin='http://127.0.0.1:58739'
const {run,close}=await import('./database.mjs')
let ctx
async function launch(){
 ctx=await chromium.launchPersistentContext(dir,{channel:'chrome',serviceWorkers:'block'})
 const p=ctx.pages()[0]
 p.setDefaultTimeout(10000)
 return p
}
try{
 let p=await launch()
 const login=await ctx.request.post(origin+'/api/login',{headers:{origin,'x-aa':'1'},data:{email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD}})
 assert.equal(login.status(),200)
 const cookie=(await ctx.cookies())[0]
 assert(cookie.httpOnly&&cookie.sameSite==='Strict')
 assert(Math.abs(cookie.expires-Date.now()/1000-30*86400)<60)
 await p.goto(origin)
 await p.waitForSelector('.bellKey[data-live=true]')
 await ctx.close()
 await run('UPDATE sessions SET seen=?',Date.now()-8*86400000)
 p=await launch()
 await p.goto(origin)
 await p.waitForSelector('.bellKey[data-live=true]')
 assert.equal((await ctx.request.get(origin+'/api/state')).status(),200)
 console.log('PASS Chrome restart, simulated 8 days idle, 30-day persistent cookie and websocket')
 await run('UPDATE sessions SET persistent=false')
 assert.equal((await ctx.request.get(origin+'/api/state')).status(),401)
 await run('UPDATE sessions SET persistent=true,expires=?',Date.now()-1000)
 assert.equal((await ctx.request.get(origin+'/api/state')).status(),401)
 await run('UPDATE sessions SET expires=?',Date.now()+60000)
 await ctx.request.post(origin+'/api/logout',{headers:{origin,'x-aa':'1'},data:{}})
 assert.equal((await ctx.cookies()).some(c=>c.name==='aa_session'),false)
 assert.equal((await ctx.request.get(origin+'/api/state')).status(),401)
 console.log('PASS legacy idle, absolute expiry, sign out')
}finally{
 await ctx?.close()
 server.close()
 await close()
 fs.rmSync(dir,{recursive:true,force:true})
}
