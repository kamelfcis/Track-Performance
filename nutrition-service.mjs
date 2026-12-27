import {diff} from './changes.mjs'
import {bodyDay} from './body-trend.mjs'
import express from 'express'
import {randomUUID} from 'node:crypto'
import {PutObjectCommand,GetObjectCommand,DeleteObjectCommand} from '@aws-sdk/client-s3'
import {one,all,run,transaction} from './database.mjs'
import {metrics,nutritionText,calculateBMI} from './nutrition-fields.mjs'

export function nutritionService({api,check,access,str,audit,r2,bucket}){
 const base='/athletes/:id/nutrition'
 const key=(id,file)=>'nutrition/'+id+'/'+file
 async function permit(u,id,lock=false){
 const a=await access(u,id,lock)
 check(a.perms.nutrition,403)
 return a
 }
 async function authorize(u,id,version){
 const a=await permit(u,id,true)
 check(a.version===Number(version),409)
 return a
 }
 const readings=(id,from='1900-01-01',to='9999-12-31')=>all('SELECT day,measurements AS "values",legacy FROM body_readings WHERE athlete=? AND day BETWEEN ? AND ? ORDER BY day,seq',id,from,to)
 const list=id=>all('SELECT id,filename,mime,bytes,purpose FROM nutrition_files WHERE athlete=? ORDER BY created DESC',id)
 async function plan(id){
 const data=await one("SELECT details->>'plan' AS text FROM nutrition WHERE athlete=?",id)
 return {text:data?.text||'',files:await all("SELECT id,filename,mime,bytes FROM nutrition_files WHERE athlete=? AND purpose='plan' ORDER BY created,id",id)}
 }
 async function file(id,fileId,shared=false){
 check(r2,503)
 const f=await one('SELECT * FROM nutrition_files WHERE athlete=? AND id=?',id,str(fileId))
 check(f&&(!shared||f.purpose==='plan'),404)
 const obj=await r2.send(new GetObjectCommand({Bucket:bucket,Key:key(id,f.id)}))
 return {...f,body:Buffer.from(await obj.Body.transformToByteArray())}
 }
 function send(res,f){return res.attachment(f.filename).type(f.mime).send(f.body)}
 const revoke=id=>run("DELETE FROM profile_links WHERE athlete=? AND visibility @> '[\"plan\"]'::jsonb",id)
 api.get(base,async({user:u,params:{id}},res)=>{
 const a=await permit(u,id)
 const info=await one('SELECT details,revision,updated FROM nutrition WHERE athlete=?',id)
 const files=await list(id),history=await readings(id)
 check((await permit(u,id)).version===a.version,409)
 res.json({history,details:info?.details||{},revision:info?.revision||0,updated:Number(info?.updated)||null,files})
 })
 api.post(base,async({user:u,params:{id},body:b},res)=>res.json(await transaction(async()=>{
 const a=await authorize(u,id,b.version)
 const prev=await one('SELECT revision,details FROM nutrition WHERE athlete=?',id)
 check(b.revision===(prev?.revision||0),409)
 const d={}
 for(const [k] of metrics){
 if(k==='bmi')continue
 const v=str(b.details?.[k]??'',12,0)
 check(!v||(/^\d+(\.\d+)?$/.test(v)&&+v<=(k==='pbf'?100:1000)&&+v>=(k==='weight'||k==='height'?0.01:0)))
 d[k]=v
 }
 d.bmi=calculateBMI(d)
 for(const [k] of nutritionText)d[k]=str(b.details?.[k]??'',k==='plan'?12000:2000,0)
 check(a.perms.manage||a.perms.body,403)
 if(!a.perms.manage)check(nutritionText.every(([k])=>d[k]===(prev?.details[k]||'')),403)
 const updated=Date.now(),revision=b.revision+1
 const values=Object.fromEntries(metrics.map(([k])=>[k,d[k]]))
 const changed=metrics.some(([k])=>k!=='bmi'&&d[k]!== (prev?.details[k]||''))
 check(a.perms.body||(!b.measureDay&&!changed),403)
 if(b.measureDay||((b.measureDay===undefined||prev)&&changed&&Object.values(values).some(Boolean))){
 const day=b.measureDay||bodyDay()
 check(typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&day>='1900-01-01'&&day<=bodyDay()&&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().startsWith(day))
 check(Object.values(values).some(Boolean))
 await run('INSERT INTO body_readings(athlete,day,measurements,actor,created) VALUES(?,?,?,?,?)',id,day,JSON.stringify(values),u.id,updated)
 await audit(u.id,'inbody recorded',id,a.name,null,null,diff('nutrition',Object.fromEntries(metrics.map(([k])=>[k,prev?.details[k]??''])),values))
 await run("DELETE FROM profile_links WHERE athlete=? AND visibility @> '[\"inbody\"]'::jsonb",id)
 }
 const history=await readings(id)
 if(!history.length&&b.measureDay===null)for(const [k] of metrics)d[k]=''
 if(history.length)Object.assign(d,history.at(-1).values)
 await run('INSERT INTO nutrition(athlete,details,revision,updated,actor) VALUES(?,?,?,?,?) ON CONFLICT(athlete) DO UPDATE SET details=excluded.details,revision=excluded.revision,updated=excluded.updated,actor=excluded.actor',id,JSON.stringify(d),revision,updated,u.id)
 if((prev?.details.plan||'')!==d.plan)await revoke(id)
 await audit(u.id,'nutrition saved',id,a.name,null,nutritionText.find(([k])=>(prev?.details[k]||'')!==d[k])?.[0]||'weight',diff('nutrition',prev?.details,d).filter(x=>!metrics.some(([k])=>k===x.field)))
 return {revision,updated,details:d,history}
 })))
 api.get(base+'/files/:file',async({user:u,params:{id,file:fid}},res)=>{
 const a=await permit(u,id)
 const f=await file(id,fid)
 check((await permit(u,id)).version===a.version,409)
 send(res,f)
 })
 api.post(base+'/files',express.raw({type:['image/png','image/jpeg','application/pdf'],limit:'10mb'}),async({user:u,params:{id},body,query:q,headers},res)=>{
 check((await permit(u,id)).perms.manage,403)
 check(r2,503)
 check(['private','plan'].includes(q.purpose)&&Buffer.isBuffer(body))
 const mime=headers['content-type']
 const sig={'application/pdf':'255044462d','image/jpeg':'ffd8ff','image/png':'89504e470d0a1a0a'}[mime]
 check(sig&&body.subarray(0,sig.length/2).toString('hex')===sig)
 const ext=mime==='application/pdf'?'pdf':mime==='image/png'?'png':'jpg'
 const filename=str(q.name,180).replace(/\.[^.]*$/,'').replace(/[^\p{L}\p{M}\p{N} _-]/gu,'_').slice(0,110)+'.'+ext
 const fid=randomUUID(),Key=key(id,fid)
 await r2.send(new PutObjectCommand({Bucket:bucket,Key,Body:body,ContentType:mime}))
 try{
 await transaction(async()=>{
 const a=await authorize(u,id,q.version)
 check(a.perms.manage,403)
 const files=await list(id)
 check(files.length<50&&files.filter(f=>f.purpose==='plan').reduce((n,f)=>n+f.bytes,0)+(q.purpose==='plan'?body.length:0)<=20*1024*1024,413)
 await run('INSERT INTO nutrition_files(id,athlete,filename,mime,bytes,purpose,created,actor) VALUES(?,?,?,?,?,?,?,?)',fid,id,filename,mime,body.length,q.purpose,Date.now(),u.id)
 if(q.purpose==='plan')await revoke(id)
 await audit(u.id,'nutrition upload',id,a.name,null,q.purpose==='plan'?'plan':'files',diff('nutrition',{},{filename}))
 })
 }catch(e){await r2.send(new DeleteObjectCommand({Bucket:bucket,Key})).catch(()=>audit(u.id,'cleanup',Key));throw e}
 res.json({id:fid,filename,mime,bytes:body.length,purpose:q.purpose})
 })
 api.post(base+'/remove',async({user:u,params:{id},body:b},res)=>{
 check((await permit(u,id)).perms.manage,403)
 const fid=str(b.file)
 check(r2,503)
 await transaction(async()=>{
 const a=await authorize(u,id,b.version)
 const f=await one('DELETE FROM nutrition_files WHERE athlete=? AND id=? RETURNING purpose,filename',id,fid)
 check(f,404)
 if(f.purpose==='plan')await revoke(id)
 await audit(u.id,'nutrition removed',id,a.name,null,f.purpose==='plan'?'plan':'files',diff('nutrition',{filename:f.filename},{}))
 })
 const Key=key(id,fid)
 await r2.send(new DeleteObjectCommand({Bucket:bucket,Key})).catch(()=>audit(u.id,'cleanup',Key))
 res.json({ok:true})
 })
 return {plan,file,send,readings}
}
