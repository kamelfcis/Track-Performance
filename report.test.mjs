import assert from 'node:assert/strict'
import {groupResults,validRange,renderReport} from './report-template.mjs'
const from='2025-07-15',to=from
assert.ok(validRange(from,to))
assert.ok(!validRange(from,'2025-07-14'))
assert.ok(!validRange('2024-02-30',to))
const list=[
 ['2025-07-14T20:59:59Z',85],['2025-07-14T21:00Z',2],
 ['2025-07-15T11:00Z',1.5],['2025-07-15T20:59:59Z',1.8],['2025-07-15T21:00Z',9]
].map(([at,v])=>({test:1,name:'Sprint',unit:'s',up:0,v,time:Date.parse(at)}))
const groups=groupResults([...list,...list.map(r=>({...r,test:2,up:1})),{...list[2],test:3}],from,to)
assert.equal(groups[0].rows.length,3)
assert.equal(groups[0].best,1.5)
assert.equal(groups[0].last,1.8)
assert.equal(Math.round(groups[0].delta),10)
assert.equal(Math.round(groups[1].delta),-10)
assert.equal(groups[1].best,2)
assert.equal(groups[2].delta,null)
assert.equal(groupResults(list,'2025-08-15','2025-08-16').length,0)
const html=renderReport({athlete:{name:'<b>Test</b>',note:'PRIVATE',health:{allergies:'PRIVATE'},bio:{phone:'PRIVATE',emergency:'PRIVATE'}},coach:'Demo',from,to,lang:'en',groups})
assert.ok(!html.includes('PRIVATE')&&!html.includes('<b>Test</b>')&&html.includes('&lt;b&gt;Test'))
console.log('PASS Cairo summer date bounds, direction, missing results, private fields and escaping')
