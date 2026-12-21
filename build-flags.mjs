import fs from 'node:fs'
import {chromium} from 'playwright-core'
import {regions,nations} from './player-data.mjs'
const flags=[...new Set([...regions,...nations])].sort()
const icons=flags.map(code=>{
 const id=(['TA','AC'].includes(code)?'sh-':'')+code.toLowerCase()
 return 'data:image/svg+xml;base64,'+fs.readFileSync('node_modules/flag-icons/flags/4x3/'+id+'.svg','base64')
})
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage()
 const result=await page.evaluate(async icons=>{
 const c=document.createElement('canvas')
 c.width=16*80;c.height=16*60
 const ctx=c.getContext('2d')
 for(const [i,url] of icons.entries()){
 const img=new Image()
 img.src=url
 await img.decode()
 ctx.drawImage(img,i%16*80,Math.floor(i/16)*60,80,60)
 }
 return c.toDataURL('image/webp',.94).split(',')[1]
 },icons)
 fs.writeFileSync('flags.webp',Buffer.from(result,'base64'))
 fs.writeFileSync('flag-map.json',JSON.stringify(flags)+'\n')
 fs.copyFileSync('node_modules/flag-icons/LICENSE','public/flags-license.txt')
}finally{await browser.close()}
