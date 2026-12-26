import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {crowd} from './crowd.js'
import {wet} from './road.js'
import {styleCount} from './shoes.js'
import {footwear,squashed,progress,crossed,arcadeTime} from './story.js'
import {texts} from './remix.config.js'

// The real crowd without a screen. Pictures play no part in where a sole lands.
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1})
const file=name=>{const b=readFileSync('public/'+name);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}
const model=async name=>(await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(file(name),'')).scene
const street=new T.Scene(),blob=()=>Object.assign(new T.Object3D(),{material:{opacity:0}})
const quiet={dodge(){},step(){},splash(){}}
const walkers=crowd(street,await model('civilians.glb'),file('walk.bin'),blob,quiet,file('rush.bin'),await model('footwear.glb'))
const rings=street.children.filter(o=>o.geometry?.type==='RingGeometry')

test('edge warning tracks the near landing and clears outside play',()=>{
 const p=new T.Vector3(0,0,-.73)
 let seen=false
 for(let frame=0;frame<600;frame++){
   walkers.advance(frame/120,p,true,1)
   const {sign,strength}=walkers.warning
   if(strength<.35)continue
   assert.ok(sign===-1||sign===1)
   assert.ok(rings.some(r=>r.visible&&Math.abs(r.position.x-p.x)<.24&&Math.abs(r.position.z-p.z)<.15))
   seen=true
   break
 }
 assert.ok(seen)
 walkers.advance(5,p,false,1)
 assert.equal(walkers.warning.strength,0)
})

// Wait, then walk straight on and never look, as far as `stop`, and stand there.
function blindRun(stage,wait,stop=6.8,seconds=16){
 const p=new T.Vector3(),pace=1+Math.min(.75,(stage-1)*.12),dt=1/120
 let sim=stage*.57+.28,hit=false,t=0,there=false
 walkers.advance(sim,p,false,pace)
 for(;t<seconds&&!hit;t+=dt){
   there||=-p.z>=stop
   if(there&&stop===6.8)break
   if(t>wait&&!there)p.z-=(wet(p.x,p.z)?.41:.535)*dt
   hit=walkers.advance(sim+=dt,p,true,pace)
 }
 return {hit,p,t}
}

test('whatever crushes the roach still wears its orange ring at that moment',()=>{
 const kinds=new Set()
 for(const stage of [1,3])for(let wait=0;wait<5;wait+=.25){
   const {hit}=blindRun(stage,wait)
   if(!hit)continue
   kinds.add(hit.standing)
   const marks=rings.filter(r=>r.visible&&Math.abs(r.position.x-hit.x)<.2&&Math.abs(r.position.z-hit.z)<.06)
   assert.ok(marks.some(r=>r.material.opacity>.4),'crossing '+stage+', set off after '+wait+' s')
 }
 assert.deepEqual([...kinds].sort(),[false,true])
})

test('a planted shoe that slides off its mark shoves the roach and does not crush it',()=>{
 // Crossing 3, 8.4 s in. A walker steps back into the lane behind the runner with the sole on the ground.
 const {hit,p}=blindRun(3,.7,3.02,10)
 assert.equal(hit,false)
 assert.ok(p.z> -3.01&&p.z< -2.95,'pushed back to '+p.z)
})

// The names and texts come from remix.config.js, so that these tests also hold for a remix.
const {goal,ring}=texts,first=name=>name[0].toUpperCase()+name.slice(1)

test('the panel names every shoe, where it came from and what would have helped',()=>{
 assert.equal(footwear.length,styleCount)
 const hit={style:1,sign:1,runner:false,standing:false},dry={wet:false,moving:true}
 assert.equal(squashed(hit,dry),first(footwear[1])+' came down from the left. Stop short of '+ring[0]+'.')
 assert.ok(squashed({...hit,style:11,sign:-1},{wet:false,moving:false}).startsWith(first(footwear[11])+' came down from the right. Dash away'))
 assert.match(squashed(hit,{wet:true,moving:true}),/dash through it\.$/)
 assert.ok(squashed({...hit,runner:true},dry).startsWith(first(texts.runner)+' '))
 assert.equal(squashed({...hit,standing:true},dry),'You ran into '+footwear[1]+' that was still standing. Go when '+ring[1]+' fades.')
})

test('the panel says how far the apple was and whether that was the best run',()=>{
 assert.equal(progress(5.6,0,0),'5.60 m to '+goal)
 assert.equal(progress(2.5,5.6,0),'2.50 m to '+goal+', your best run yet')
 assert.equal(progress(6.28,5.6,0),'6.28 m to '+goal+', best run 5.60 m')
 assert.equal(progress(6.28,5.6,15),'6.28 m to '+goal)
 assert.ok(crossed(14.98,0).startsWith('14.98 s to '+goal+'.'))
 assert.match(crossed(14.5,14.98),/^14\.50 s, your best by 0\.48 s\./)
 assert.match(crossed(15.6,14.98),/^15\.60 s, 0\.62 s behind your best\./)
 assert.match(crossed(14.981,14.98),/level with your best/)
 assert.match(crossed(14.98,14.98),/level with your best/)
 assert.match(crossed(14.979,14.98),/^14\.98 s, your best by a hair\./)
})

test('every crossing sends its time to a board of its own',()=>{
 assert.deepEqual(arcadeTime(1,14.9816),[14982,{unit:'ms',board:'crossing-1'}])
 assert.deepEqual(arcadeTime(12,20),[20000,{unit:'ms',board:'crossing-12'}])
})
