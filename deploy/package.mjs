import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'

const out='release-files'
fs.mkdirSync(out)
const copy=file=>fs.cpSync(file,path.join(out,file),{recursive:true})
for(const file of ['dist','server.mjs','database.mjs','metrics.mjs','report-template.mjs','report-pdf.mjs','report.css','body-trend.mjs','changes.mjs','nutrition-fields.mjs','nutrition-service.mjs','player-data.mjs','visibility.mjs','rights.mjs','tests.json','vendor/pdf-lib','live/events.mjs','live/package.json'])copy(file)

// Resolve the hoisted, locked production graph without bundling the workspace or test data.
const seen=new Set()
function include(name,from='.',optional=false){
 let dir=path.resolve(from),file
 while(dir.startsWith(process.cwd())){
  file=path.join(dir,'node_modules',name)
  if(fs.existsSync(path.join(file,'package.json')))break
  dir=path.dirname(dir)
  if(dir===path.dirname(dir))break
 }
 if(!fs.existsSync(path.join(file,'package.json'))){
  if(optional)return
  throw Error('Missing runtime dependency '+name)
 }
 if(seen.has(file))return
 seen.add(file)
 const rel=path.relative(process.cwd(),file)
 if(rel.startsWith('..')||fs.lstatSync(file).isSymbolicLink())throw Error('Use a hoisted install')
 fs.cpSync(file,path.join(out,rel),{recursive:true,filter:p=>path.basename(p)!=='node_modules'&&!fs.lstatSync(p).isSymbolicLink()})
 const meta=JSON.parse(fs.readFileSync(path.join(file,'package.json')))
 for(const n of Object.keys({...meta.dependencies,...meta.optionalDependencies}))include(n,file,n in (meta.optionalDependencies||{}))
}
for(const n of ['express','express-rate-limit','helmet','pg','playwright-core','libphonenumber-js','@aws-sdk/client-s3','@electric-sql/pglite'])include(n)
for(const n of ['socket.io','web-push'])include(n,'live')
execFileSync('tar',['-czf','release.tgz','-C',out,'.'],{stdio:'inherit'})
if(fs.statSync('release.tgz').size>70*1024*1024)throw Error('Release too large')
console.log('Packaged',seen.size,'dependencies')
