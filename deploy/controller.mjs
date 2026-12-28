import {spawn,execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {setTimeout as sleep} from 'node:timers/promises'
import {createHash,verify} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {once} from 'node:events'
import fs from 'node:fs'
import path from 'node:path'
import {rollout} from './rollout.mjs'

const exec=promisify(execFile)
const home=fileURLToPath(new URL('.',import.meta.url))
const root=process.cwd(),work=path.join(home,'data')
const key=fs.readFileSync(path.join(home,'release.pub'))
const org='kamelfcis/Track-Performance'
const port=58322
const sha=b=>createHash('sha256').update(b).digest('hex')
const file=n=>path.join(work,n)
const read=n=>fs.existsSync(file(n))?JSON.parse(fs.readFileSync(file(n))):null
function write(n,v){
 fs.writeFileSync(file(n+'.new'),JSON.stringify(v))
 fs.renameSync(file(n+'.new'),file(n))
}
function log(...msg){
 const f=file('deploy.log')
 if(fs.existsSync(f)&&fs.statSync(f).size>2000000)fs.renameSync(f,f+'.old')
 fs.appendFileSync(f,new Date().toISOString()+' '+msg.join(' ')+'\n')
}
let current=read('stable.json'),child,busy=false,checking=false
const runId=v=>v.run+'-'+v.attempt
function folder(v){
 if(!v)return root
 if(!/^\d+-\d+$/.test(runId(v)))throw Error('Invalid run ID')
 return file('release-'+runId(v))
}
function launch(v,p=port){
 const c=spawn(process.execPath,['--env-file='+path.join(root,'.env'),'server.mjs'],{
  cwd:folder(v),windowsHide:true,stdio:'ignore',
  env:{...process.env,PORT:String(p),TRACKPLAYER_RELEASE:v?.version||'baseline',TP_RUN:v?runId(v):'',TP_ASSET:v?.asset||''}
 })
 c.on('error',e=>log('spawn error',e.code))
 c.on('exit',(code,signal)=>log('stopped',p,code,signal))
 return c
}
async function stop(c){
 if(!c||c.exitCode!=null||c.signalCode!=null)return
 const exit=once(c,'exit')
 c.kill()
 await Promise.race([exit,sleep(10000).then(()=>{throw Error('stop timeout')})])
}
async function probe(v,p=port){
 const base='http://127.0.0.1:'+p
 const get=x=>fetch(base+x,{signal:AbortSignal.timeout(4000),headers:{connection:'close'}})
 if(!v)return (await get('/')).ok
 const r=await get('/api/health')
 if(!r.ok)return false
 const h=await r.json()
 return h.ok&&h.version===v.version&&h.run===runId(v)&&h.asset===v.asset
}
async function ready(c,v,p=port){
 for(let i=0;i<24;i++){
  if(c.exitCode!=null||c.signalCode!=null)throw Error('process exited')
  if(await probe(v,p).catch(()=>false))return
  await sleep(750)
 }
 throw Error('health timeout')
}
async function refs(){
 const {stdout}=await exec('C:\\Program Files\\Git\\cmd\\git.exe',['ls-remote','https://github.com/'+org+'.git','refs/heads/main','refs/heads/trackplayer-delivery'],{timeout:20000,windowsHide:true,env:{...process.env,GIT_TERMINAL_PROMPT:'0',GCM_INTERACTIVE:'never'}})
 const get=name=>stdout.split(/\r?\n/).find(x=>x.endsWith('refs/heads/'+name))?.split(/\s/)[0]
 return {main:get('main'),ref:get('trackplayer-delivery')}
}
async function raw(ref,name){
 if(!/^[a-f0-9]{40}$/.test(ref))throw Error('Invalid ref')
 const res=await fetch('https://raw.githubusercontent.com/'+org+'/'+ref+'/'+name,{signal:AbortSignal.timeout(90000)})
 if(!res.ok)throw Error('raw '+res.status)
 return Buffer.from(await res.arrayBuffer())
}
async function message(ref){
 const {payload,signature}=JSON.parse(await raw(ref,'manifest.json'))
 if(!verify(null,Buffer.from(payload),key,Buffer.from(signature,'base64')))throw Error('Invalid signature')
 const v=JSON.parse(payload)
 if(!Number.isSafeInteger(v.run)||!Number.isSafeInteger(v.attempt)||!Number.isFinite(v.created)||Math.abs(Date.now()-v.created)>1200000)throw Error('Invalid or expired release')
 return v
}
async function release(v,ref){
 const dir=folder(v)
 if(fs.existsSync(dir))throw Error('Already staged')
 log('download',v.version,runId(v))
 const bytes=await raw(ref,'release.tgz')
 if(sha(bytes)!==v.sha256)throw Error('Digest mismatch')
 fs.mkdirSync(dir)
 fs.writeFileSync(file('pending.tgz'),bytes)
 await exec('tar.exe',['xzf',file('pending.tgz'),'-C',dir],{timeout:180000,windowsHide:true})
 const html=fs.readFileSync(path.join(dir,'dist/index.html'),'utf8')
 const asset=html.match(/src="\/assets\/(index-[\w-]+\.js)"/)?.[1]
 if(!asset)throw Error('Index missing')
 v.asset=sha(fs.readFileSync(path.join(dir,'dist/assets',asset)))
 const previous=current
 await rollout({
  async preflight(){
   log('preflight',runId(v))
   const trial=launch(v,58329)
   try{await ready(trial,v,58329)}finally{await stop(trial)}
   const now=await refs()
   if(now.main!==v.version||now.ref!==ref)throw Error('Superseded')
  },
  stop:()=>stop(child),
  start(){child=launch(v)},
  check:()=>ready(child,v),
  async confirm(){
   log('waiting for public verification',runId(v))
   const until=Date.now()+180000
   while(Date.now()<until){
    await sleep(6000)
    if(!await probe(v).catch(()=>false))throw Error('Lost health')
    const latest=await refs().catch(()=>null)
    if(!latest||latest.ref===ref)continue
    const decision=await message(latest.ref)
    if(decision.action!=='confirm'||latest.main!==v.version||decision.version!==v.version||decision.sha256!==v.sha256||runId(decision)!==runId(v))throw Error('Rejected or superseded')
    return
   }
   throw Error('No confirmation')
  },
  commit(){
   fs.writeFileSync(path.join(dir,'.confirmed'),'ok')
   write('previous.json',previous)
   write('stable.json',v)
   current=v
  },
  async restore(){
   log('rolling back to',previous?.version||'baseline')
   await stop(child)
   child=launch(previous)
   await ready(child,previous)
   log('rollback healthy')
  }
 })
 log('confirmed',v.version)
 for(const n of fs.readdirSync(work)){
  if(!/^release-\d+-\d+$/.test(n)||[dir,folder(previous)].includes(file(n)))continue
  if(!fs.lstatSync(file(n)).isSymbolicLink())fs.rmSync(file(n),{recursive:true,force:true,maxRetries:2})
 }
}
let last='',fails=0
async function poll(){
 if(busy||checking)return
 checking=true
 try{
  const {main,ref}=await refs()
  if(!ref||last===ref)return
  const v=await message(ref)
  last=ref
  if(v.action!=='stage'||main!==v.version||fs.existsSync(folder(v)))return
  busy=true
  await release(v,ref)
 }catch(e){log('delivery',e.message.slice(0,160))}
 finally{busy=false;checking=false}
}
async function monitor(){
 if(busy)return
 if(await probe(current).catch(()=>false)){fails=0;return}
 if(++fails<3||busy)return
 busy=true
 try{
  log('restarting unhealthy process')
  await stop(child)
  child=launch(current)
  await ready(child,current)
 }catch(e){log('restart',e.message)}
 finally{busy=false;fails=0}
}
if(process.argv.includes('--check')){
 console.log(await refs())
 console.log('Github access', (await raw((await refs()).main,'package.json')).length)
}else{
 child=launch(current)
 log('controller started',current?.version||'baseline')
 setInterval(monitor,15000)
 setInterval(poll,30000)
 await poll()
}
