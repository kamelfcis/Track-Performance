import {execFileSync} from 'node:child_process'
import {createHash,sign,createPrivateKey} from 'node:crypto'
import fs from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'
const ref='refs/heads/trackplayer-delivery'
const version=process.env.GITHUB_SHA
const run=Number(process.env.GITHUB_RUN_ID)
const attempt=Number(process.env.GITHUB_RUN_ATTEMPT)
const site='https://trackplayer.abdelrhmanabdelkhalek.com'
const key=createPrivateKey({key:Buffer.from(process.env.TP_RELEASE_SIGNING_KEY,'base64'),format:'der',type:'pkcs8'})
delete process.env.TP_RELEASE_SIGNING_KEY
function git(args,input){return execFileSync('git',args,{encoding:'utf8',input}).trim()}
const latest=()=>git(['ls-remote','origin','refs/heads/main']).split(/\s/)[0]
if(!/^[a-f0-9]{40}$/.test(version)||process.env.GITHUB_REF!=='refs/heads/main'||latest()!==version)throw Error('Not current main')
git(['config','user.name','github-actions[bot]'])
git(['config','user.email','41898282+github-actions[bot]@users.noreply.github.com'])
let parent=git(['ls-remote','origin',ref]).split(/\s/)[0]
if(parent)git(['fetch','--no-tags','--depth=1','origin',ref])
const sha256=createHash('sha256').update(fs.readFileSync('release.tgz')).digest('hex')
const blob=git(['hash-object','-w','release.tgz'])
function publish(action){
 const payload=JSON.stringify({version,run,attempt,action,sha256,created:Date.now()})
 const signature=sign(null,Buffer.from(payload),key).toString('base64')
 const manifest=git(['hash-object','-w','--stdin'],JSON.stringify({payload,signature}))
 const tree=git(['mktree'],'100644 blob '+manifest+'\tmanifest.json\n100644 blob '+blob+'\trelease.tgz\n')
 const commit=git(['commit-tree',tree,...(parent?['-p',parent]:[]),'-m',action+' '+version])
 git(['push','origin',commit+':'+ref])
 parent=commit
 console.log(action,version)
}
publish('stage')
let good=0
for(let i=0;i<66;i++){
 await sleep(8000)
 try{
  const r=await fetch(site+'/api/health?probe='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(6000)})
  const h=await r.json()
  if(!r.ok||!h.ok||h.version!==version||h.run!==run+'-'+attempt)throw Error('pending')
  const index=await fetch(site+'/?probe='+Date.now(),{signal:AbortSignal.timeout(8000)})
  const src=(await index.text()).match(/src="(\/assets\/index-[\w-]+\.js)"/)?.[1]
  if(!index.ok||!src)throw Error('invalid index')
  const js=await fetch(site+src,{signal:AbortSignal.timeout(12000)})
  if(!js.ok||createHash('sha256').update(Buffer.from(await js.arrayBuffer())).digest('hex')!==h.asset)throw Error('asset mismatch')
  good++
  console.log('Public health + bundle verified',good)
 }catch{good=0;if(i%6===0)console.log('Waiting for public health check')}
 if(good>=3){
  if(latest()!==version)throw Error('Superseded by a newer push')
  publish('confirm')
  for(let n=0;n<15;n++){
   await sleep(5000)
   const h=await fetch(site+'/api/health?confirmed='+Date.now(),{signal:AbortSignal.timeout(6000)}).then(r=>r.json()).catch(()=>null)
   if(h?.version===version&&h?.run===run+'-'+attempt&&h.confirmed){console.log('VPS confirmed release');process.exit(0)}
  }
  throw Error('VPS did not acknowledge confirmation')
 }
}
publish('cancel')
throw Error('Release failed public checks; rollback requested')
