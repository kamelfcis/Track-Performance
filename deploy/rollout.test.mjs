import assert from 'node:assert/strict'
import {rollout} from './rollout.mjs'
for(const fail of ['preflight','start','check','confirm','commit','none']){
 let current='stable',saved='stable'
 const step=name=>{if(fail===name)throw Error(name)}
 const attempt=rollout({
 preflight(){step('preflight')},stop(){current=null},start(){current='candidate';step('start')},
 check(){step('check')},confirm(){step('confirm')},commit(){step('commit');saved=current},
 restore(){current=saved}
 })
 if(fail==='none')await attempt
 else await assert.rejects(attempt,new RegExp(fail))
 assert.equal(current,fail==='none'?'candidate':'stable')
 assert.equal(saved,current)
}
console.log('PASS preflight, failed switch, probe, missing approval, commit rollback and success')
