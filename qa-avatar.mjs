import fs from 'node:fs'
import assert from 'node:assert/strict'
import {S3Client,GetObjectCommand,DeleteObjectCommand} from '@aws-sdk/client-s3'
const env=process.env,base='http://127.0.0.1:58759'
assert.equal(env.R2_BUCKET,'trackplayer-private')
Object.assign(env,{NODE_ENV:'test',DATABASE_URL:'',APP_ORIGIN:base,ADMIN_EMAIL:'isolated@example.org',ADMIN_PASSWORD:crypto.randomUUID(),PORT:'58759'})
const {server}=await import('./qa-server.mjs')
const {one,close}=await import('./qa-db.mjs')
const client=new S3Client({region:'auto',endpoint:'https://'+env.R2_ACCOUNT_ID+'.r2.cloudflarestorage.com',credentials:{accessKeyId:env.R2_ACCESS_KEY_ID,secretAccessKey:env.R2_SECRET_ACCESS_KEY}})
const keys=new Set()
try{
 const headers={origin:base,'x-aa':'1','x-user':'admin','content-type':'application/json'}
 const post=async(path,obj)=>{const res=await fetch(base+'/api/'+path,{method:'POST',headers,body:JSON.stringify(obj)});assert.equal(res.status,200);return res}
 const auth=await post('login',{email:env.ADMIN_EMAIL,password:env.ADMIN_PASSWORD})
 headers.cookie=auth.headers.get('set-cookie').split(';')[0]
 const {id}=await (await post('athletes',{name:'Local QA player',phoneCountry:'EG',phone:'٠١٠١٢٣٤٥٦٧٨',nationality:'SA',position:'GK',photoData:'data:image/jpeg;base64,'+fs.readFileSync('qa1.jpg').toString('base64')})).json()
 const {photo}=await one('SELECT photo FROM athletes WHERE id=?',id)
 assert.ok(photo.startsWith('athletes/'+id+'/'))
 keys.add(photo)
 const object=await client.send(new GetObjectCommand({Bucket:env.R2_BUCKET,Key:photo}))
 assert.ok(fs.readFileSync('qa1.jpg').equals(Buffer.from(await object.Body.transformToByteArray())))
 const state=async()=>await (await fetch(base+'/api/state',{headers})).json()
 assert.equal((await state()).people[0].coach,null)
 const qa=(await state()).people[0]
 assert.equal(qa.bio.phone,'+201012345678')
 assert.equal(qa.bio.nationality,'SA')
 assert.equal(qa.bio.position,'GK')
 assert.ok(qa.photo)
 console.log('PASS real R2 photo on player creation and international phone')
 const {link}=await (await post('share/'+id,{action:'issue',minutes:5,version:1,revision:1})).json()
 const {viewer}=await (await post('viewer/open',{key:link.split('=')[1]})).json()
 assert.equal((await (await post('viewer/read',{viewer})).json()).name,'Local QA player')
 console.log('PASS isolated admin, no coaches, player and link')
 for(const f of ['qa1.jpg','qa2.jpg']){
 const bytes=fs.readFileSync(f)
 const r=await fetch(base+'/api/account/avatar',{method:'POST',headers:{...headers,'content-type':'image/jpeg'},body:bytes})
 assert.equal(r.status,200)
 const {avatar}=await r.json()
 const Key='accounts/admin/'+avatar
 keys.add(Key)
 const direct=await client.send(new GetObjectCommand({Bucket:env.R2_BUCKET,Key}))
 assert.ok(bytes.equals(Buffer.from(await direct.Body.transformToByteArray())))
 assert.equal((await state()).user.avatar,avatar)
 const pic=await fetch(base+'/api/account/avatar?v='+avatar,{headers})
 assert.ok(bytes.equals(Buffer.from(await pic.arrayBuffer())))
 console.log('PASS real R2 avatar bytes, state, private read')
 }
}finally{
 const row=await one("SELECT avatar FROM users WHERE id='admin'")
 if(row?.avatar)keys.add(row.avatar)
 for(const Key of keys)await client.send(new DeleteObjectCommand({Bucket:env.R2_BUCKET,Key}))
 console.log('QA cleanup completed')
 server.close();server.closeAllConnections();await close()
}
