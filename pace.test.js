import test from 'node:test'
import assert from 'node:assert/strict'
import {runClock,personalPace,splitLabel,finish} from './pace.js'
import {crowd} from './remix.config.js'

test('lane times interpolate between steps and survive retreating across a line',()=>{
 const run=runClock()
 run.step(1,2)
 const first=run.splits[0]
 assert.equal(first,crowd.lanes[0]*2)
 run.step(.1,3)
 run.step(6.8,16)
 assert.equal(run.splits[0],first)
 assert.equal(run.splits.length,9)
 const best=personalPace(run.save(),16)
 assert.deepEqual(best.splits,run.splits)
 assert.equal(best.at(2),1/finish)
 assert.ok(best.at(2.25)<best.at(2))
 assert.equal(best.at(17),1)
})

test('the time and ghost stay matched even if the write was interrupted',()=>{
 const run=runClock()
 run.step(6.8,12.34)
 const data=JSON.parse(run.save())
 assert.ok(personalPace(run.save(),12.34).at(12.33)>.98)
 for(const raw of [null,'bad','null','{}',JSON.stringify({...data,splits:[1]}),
   JSON.stringify({...data,splits:data.splits.slice().reverse()})]){
   assert.equal(personalPace(raw,12.34),undefined)
 }
 assert.equal(personalPace(run.save(),12.33),undefined)
 assert.equal(personalPace(JSON.stringify({...data,trace:[-1]}),12.34).at(1),undefined)
 assert.equal(splitLabel(-.122),'0.12 s ahead')
 assert.equal(splitLabel(.301),'0.30 s behind')
 assert.equal(splitLabel(-.001),'Level with best')
})

test('a long crossing retains all nine splits without an unbounded recording',()=>{
 const run=runClock()
 run.step(0,400)
 run.step(6.8,420)
 const best=personalPace(run.save(),420)
 assert.equal(best.at(1),undefined)
 assert.equal(best.splits.length,9)
 assert.ok(run.save().length<512)
})
