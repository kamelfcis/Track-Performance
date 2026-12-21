import assert from 'node:assert/strict'
import {summarize,series,change} from './metrics.mjs'
const tests=[{id:'speed',up:0},{id:'jump',up:1},{id:'old',archived:true}]
const coaches=[{id:'A'},{id:'B'}]
const now=Date.parse('2026-12-20T12:00Z')
const entry=(v,days,test='speed')=>({v,test,time:now-days*86400000})
const players=[
 {id:1,coach:'A',logs:[entry(2,0),entry(1,0.1),entry(3,1),entry(0.2,14),entry(35,1,'jump'),entry(25,0,'jump'),entry(80,0,'old')]},
 {id:2,coach:'A',logs:[entry(4,0),entry(35,1,'jump')]},
 {id:3,coach:'B',logs:[entry(0.1,0),entry(70,0,'jump')]},
 {id:4,coach:'A',logs:[]}
]
const view=summarize(players,tests,coaches,7,'A',now)
assert.equal(view.results.length,7)
assert.equal(view.tested,2)
assert.equal(view.roster.length,3)
assert.equal(view.tests.length,2)
assert.equal(view.tests[0].leaders[0].v,1)
assert.equal(view.tests[1].leaders.length,2)
assert.deepEqual(series(view.tests[0],'').map(x=>x.value),[3,3])
const individual=series(view.tests[0],1)
assert.deepEqual(individual.map(x=>x.value),[3,1,2])
assert.equal(Math.round(change(individual,0)),33)
assert.equal(Math.round(change(individual,1)),-33)
assert.equal(change([],0),null)
assert.equal(summarize(players,tests,coaches,0,'A',now).tests[0].leaders[0].v,0.2)
assert.equal(summarize([],tests,coaches).tested,0)
assert.equal(summarize(players,tests,coaches,0,'',now).tests[1].leaders[0].v,70)
const aroundMidnight=[{a:{id:1},time:Date.parse('2026-12-18T21:55Z'),v:1},{a:{id:1},time:Date.parse('2026-12-18T22:05Z'),v:2}]
assert.equal(series({records:aroundMidnight},'').length,2)
console.log('PASS daily Cairo averages, repeated attempts, direction, scope, period, ties, archive, empty state')
