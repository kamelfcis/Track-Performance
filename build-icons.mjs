import fs from 'node:fs'
import {chromium} from 'playwright-core'
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage()
 const src='data:image/svg+xml;base64,'+fs.readFileSync('public/track-icon.svg').toString('base64')
 for(const [name,size,factor] of [['app-192',192,1],['app-512',512,1],['app-mask',512,.80],['apple-touch-icon',180,1]]){
 const encoded=await page.evaluate(async({src,size,factor})=>{
 const img=new Image();img.src=src;await img.decode()
 const c=document.createElement('canvas');c.width=c.height=size
 const ctx=c.getContext('2d')
 ctx.fillStyle='#071e3b';ctx.fillRect(0,0,size,size)
 const margin=size*(1-factor)/2
 ctx.drawImage(img,margin,margin,size*factor,size*factor)
 return c.toDataURL().split(',')[1]
 },{src,size,factor})
 fs.writeFileSync('public/'+name+'.png',Buffer.from(encoded,'base64'))
 }
}finally{await browser.close()}
