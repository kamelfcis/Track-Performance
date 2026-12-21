import {pdfReport} from './report-pdf.mjs'
import {groupResults,dayOf} from './report-template.mjs'
import fs from 'node:fs'
const from='2026-09-01',to='2026-12-18'
const rows=[['10m Sprint','s',0,[1.89,1.82,1.83,1.76,1.72,1.65]],['Vertical jump','cm',1,[38,42,41,45,46]],['5-10-5 Agility','s',0,[4.22,4.31,4.25,4.28]]].flatMap(([name,unit,up,values],test)=>values.map((v,i)=>({name,unit,up,v,test,time:Date.parse(from+'T07:30Z')+(i*19+test*4)*86400000,recorder:'Omar Ali'})))
fs.mkdirSync('output/pdf',{recursive:true})
for(const lang of ['en','ar']){
const athlete={name:lang==='ar'?'كريم منصور':'Karim Mansour',club:'Cairo FC',bio:{position:lang==='ar'?'وسط ملعب':'Midfielder',number:8,dob:'2004-02-18',nationality:lang==='ar'?'مصري':'Egyptian',height:'182',weight:'75',foot:lang==='ar'?'اليمنى':'Right'}}
const pdf=await pdfReport({athlete,coach:'Omar Ali',from,to,lang,groups:groupResults(rows,from,to)})
fs.writeFileSync('output/pdf/TrackPlayer-'+lang+'.pdf',pdf)
}
