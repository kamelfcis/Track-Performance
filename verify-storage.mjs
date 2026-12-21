import fs from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {S3Client,GetObjectCommand,HeadObjectCommand,DeleteObjectCommand} from '@aws-sdk/client-s3'
const env=process.env
assert.equal(env.R2_BUCKET,'trackplayer-private')
assert.ok(process.cwd().endsWith('reports-check'))
const trace=line=>fs.appendFileSync('evidence/status.log',line+'\n')
const site='http://127.0.0.1:58749'
Object.assign(env,{ADMIN_EMAIL:'storage@example.org',ADMIN_PASSWORD:crypto.randomUUID(),PORT:'58749',APP_ORIGIN:site,NODE_ENV:'test',DATABASE_URL:''})
const client=new S3Client({region:'auto',endpoint:'https://'+env.R2_ACCOUNT_ID+'.r2.cloudflarestorage.com',credentials:{accessKeyId:env.R2_ACCESS_KEY_ID,secretAccessKey:env.R2_SECRET_ACCESS_KEY}})
const objects=new Set()
let browser,db,pid,stage='init'
try{
 trace('Start isolated verification')
 await import('./server.mjs')
 db=await import('./database.mjs')
 stage='test fixtures'
 const {run}=db
 const c=crypto.randomUUID()
 pid=crypto.randomUUID()
 await run('INSERT INTO users(id,name,email) VALUES(?,?,?)',c,'Demo Coach','demo@example.org')
 await run('INSERT INTO athletes(id,name,club,coach) VALUES(?,?,?,?)',pid,'Storage Check','Demo FC',c)
 stage='browser'
 browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
 const page=await browser.newPage({viewport:{width:390,height:844}})
 page.setDefaultTimeout(15000)
 await page.goto(site)
 await page.fill('[name=email]',env.ADMIN_EMAIL)
 await page.fill('[name=password]',env.ADMIN_PASSWORD)
 await page.click('[type=submit]')
 await page.locator('nav button').nth(1).click()
 await page.getByText('Storage Check',{exact:true}).click()
 async function checkPhoto(path){
 const response=page.waitForResponse(r=>r.url().includes('/api/photo/')&&r.request().method()==='POST')
 await page.setInputFiles('.headshot input',path)
 const res=await response
 trace('API upload '+res.status())
 assert.equal(res.status(),200)
 const {photo:Key}=await db.one('SELECT photo FROM athletes WHERE id=?',pid)
 assert.ok(Key.startsWith('athletes/'+pid+'/'))
 objects.add(Key)
 const obj=await client.send(new GetObjectCommand({Bucket:env.R2_BUCKET,Key}))
 const data=Buffer.from(await obj.Body.transformToByteArray())
 const served=await page.request.get(site+'/api/photo/'+pid)
 assert.equal(served.status(),200)
 assert.ok(data.equals(await served.body()))
 assert.equal(obj.ContentType,'image/jpeg')
 await page.waitForFunction(()=>document.querySelector('.headshot img')?.naturalWidth>0)
 trace('PASS private R2 object matches image served · '+data.length+' bytes')
 return Key
 }
 stage='first upload'
 const old=await checkPhoto('dist/192.png')
 stage='replace photo'
 await page.waitForSelector('.headshot input:enabled')
 await checkPhoto('dist/512.png')
 const missing=async Key=>assert.rejects(client.send(new HeadObjectCommand({Bucket:env.R2_BUCKET,Key})),e=>e.$metadata?.httpStatusCode===404)
 await missing(old)
 objects.delete(old)
 trace('PASS old object removed')
 stage='report'
 await page.click('.pdfbutton')
 const response=page.waitForResponse(r=>r.url().includes('/api/reports/'),{timeout:40000})
 await page.click('.reportform [type=submit]')
 const r=await response
 trace('PDF '+r.status())
 assert.equal(r.status(),200)
 const pdf=await r.body()
 assert.ok(pdf.subarray(0,5).toString()==='%PDF-')
 fs.writeFileSync('evidence/photo.pdf',pdf)
 trace('PASS server PDF '+pdf.length+' bytes')
}catch(e){
 trace('FAILED '+stage+' '+e.name+' '+String(e.message).split('\n')[0].slice(0,130))
 process.exitCode=1
}finally{
 if(db&&pid){
 const key=(await db.one('SELECT photo FROM athletes WHERE id=?',pid))?.photo
 if(key?.startsWith('athletes/'+pid+'/'))objects.add(key)
 }
 for(const Key of objects){
 await client.send(new DeleteObjectCommand({Bucket:env.R2_BUCKET,Key}))
 await assert.rejects(client.send(new HeadObjectCommand({Bucket:env.R2_BUCKET,Key})),e=>e.$metadata?.httpStatusCode===404)
 trace('PASS deleted test object')
 }
 await browser?.close()
 trace('Done')
 process.exit(process.exitCode||0)
}
