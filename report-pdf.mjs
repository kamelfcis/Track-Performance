import fs from 'node:fs'
import {chromium} from 'playwright-core'
import {renderReport} from './report-template.mjs'

function font(family,prefix){
 const file=fs.readdirSync('dist/assets').find(n=>n.startsWith(prefix)&&n.endsWith('.woff2'))
 return '@font-face{font-family:'+family+';font-weight:100 1000;src:url(data:font/woff2;base64,'+fs.readFileSync('dist/assets/'+file,'base64')+') format("woff2")}'
}
let engines=0
export async function pdfReport(data){
 if(engines>=2)throw Object.assign(Error('busy'),{status:429})
 engines++
 let browser
 try{
 const style=font('Manrope','manrope-latin-wght-')+font('Cairo','cairo-arabic-wght-')+fs.readFileSync('report.css','utf8')
 const logo='data:image/png;base64,'+fs.readFileSync('dist/192.png','base64')
 const html=renderReport({...data,logo,style})
 browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,timeout:18000})
 const page=await browser.newPage({javaScriptEnabled:false,offline:true,serviceWorkers:'block'})
 await page.route('**/*',route=>route.abort())
 await page.setContent(html,{waitUntil:'load',timeout:15000})
 await page.evaluate(async()=>{
 await document.fonts.ready
 for(const section of document.querySelectorAll('section')){
 const main=section.querySelector('main'),footer=section.querySelector('footer')
 const limit=footer.getBoundingClientRect().top-15
 if(main.getBoundingClientRect().bottom>limit){
 const factor=(limit-main.getBoundingClientRect().top)/main.offsetHeight
 main.style.transform='scale('+factor+')'
 main.style.transformOrigin='top center'
 }
 }
 })
 const bytes=await page.pdf({format:'A4',preferCSSPageSize:true,printBackground:true})
 if(!data.attachments?.length)return bytes
 const {PDFDocument}= (await import('./vendor/pdf-lib/pdf-lib-1.17.1.cjs')).default
 const doc=await PDFDocument.load(bytes)
 for(const [i,f] of data.attachments.entries())await doc.attach(f.body,(i+1)+'-'+f.filename,{mimeType:f.mime})
 return Buffer.from(await doc.save())
 }finally{engines--;await browser?.close()}
}
