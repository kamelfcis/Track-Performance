// Retry only reads, repeatable exports and nonce-bound link opens.
export async function request(url,options){
 const safe=options.method==='GET'||url==='/api/viewer/read'||url.startsWith('/api/reports/')||
 (url==='/api/viewer/open'&&JSON.parse(options.body).attempt)
 for(let n=0;;n++){
 try{
 const response=await fetch(url,options)
 if(!safe||n===2||![502,503,504].includes(response.status))return response
 await response.body?.cancel()
 }catch(error){
 if(!safe||n===2||error.name==='AbortError'||navigator.onLine===false)throw error
 }
 await new Promise(done=>setTimeout(done,400*3**n+Math.random()*350))
 }
}
