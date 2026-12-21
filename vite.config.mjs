import tailwind from '@tailwindcss/vite'
import fs from 'node:fs'
export default {plugins:[tailwind(),{name:'offline',closeBundle(){
 const files=fs.readdirSync('dist/assets').map(f=>'/assets/'+f)
 fs.writeFileSync('dist/sw.js', 'const assets='+JSON.stringify(['/', '/track.svg','/192.png','/512.png','/app.webmanifest','/app-192.png','/app-512.png','/app-mask.png','/apple-touch-icon.png',...files])+';\n'+fs.readFileSync('worker.js','utf8'))
}}]}

