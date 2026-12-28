import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {spawn,execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {once} from 'node:events'
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tp-smoke-'))
execFileSync('tar',['-xzf','release.tgz','-C',dir])
const app=spawn(process.execPath,['server.mjs'],{cwd:dir,stdio:'inherit',env:{...process.env,PORT:'58911',APP_ORIGIN:'',NODE_ENV:'test',ADMIN_EMAIL:'admin@example.org',ADMIN_PASSWORD:crypto.randomUUID(),TRACKPLAYER_RELEASE:'ci'}})
try{
 for(let i=0;i<60;i++){
  if(app.exitCode!==null)throw Error('Package failed to start')
  const r=await fetch('http://127.0.0.1:58911/api/health').catch(()=>null)
  if(r?.ok){
   assert.deepEqual(await r.json(),{ok:true,version:'ci',confirmed:false})
   assert((await fetch('http://127.0.0.1:58911/')).ok)
   console.log('Isolated package started successfully')
   break
  }
  if(i===59)throw Error('Package timeout')
  await new Promise(resolve=>setTimeout(resolve,500))
 }
}finally{
 if(app.exitCode===null){const ended=once(app,'exit');app.kill();await ended}
 fs.rmSync(dir,{force:true,recursive:true,maxRetries:4})
}
