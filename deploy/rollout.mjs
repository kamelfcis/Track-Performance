// Do not overwrite the live directory. An interrupted rollout always starts last good.
export async function rollout({preflight,stop,start,check,confirm,restore,commit}){
 await preflight()
 try{
  await stop()
  await start()
  await check()
  await confirm()
  await check()
  await commit()
 }catch(error){
  await restore()
  throw error
 }
}
