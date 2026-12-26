import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {voiceDeck,dialogue} from './audio.js'
import {pressure,imprint} from './impact.js'
import {street,wet} from './road.js'
import {dress,waterFX} from './dressing.js'
import {appleHeight} from './remix.config.js'
import {reflectCamera,smoothing} from './optics.js'
import {LOOKS} from './phone.js'
import * as T from 'three'

test('both HDR views use 4× when supported and stay at display size on constrained phones',()=>{
 const four=new Int32Array([4,2]),two=new Int32Array([2]),none=new Int32Array()
 for(const look of Object.values(LOOKS)){
   assert.deepEqual(smoothing(look,four,four),{samples:4,scale:1,fxaa:false})
 }
 for(const formats of [[four,two],[two,four],[two,two]]){
   assert.deepEqual(smoothing(LOOKS.phone,...formats),{samples:2,scale:1,fxaa:true})
 }
 for(const formats of [[four,none],[none,four],[two,new Int32Array([4])]]){
   assert.deepEqual(smoothing(LOOKS.phone,...formats),{samples:0,scale:1,fxaa:true})
   assert.deepEqual(smoothing(LOOKS.full,...formats),{samples:0,scale:2,fxaa:false})
 }
})

test('the tilted fruit rests on its skin at the configured height',()=>{
 const scene=new T.Scene(),fruit=new T.Mesh(new T.SphereGeometry(1,24,16))
 const prop=new T.Mesh(new T.BoxGeometry())
 dress(scene,[new T.Group(),fruit,prop,prop,prop],()=>new T.Object3D())
 const box=new T.Box3().setFromObject(scene.children[0],true)
 assert.ok(Math.abs(box.min.y)<1e-6)
 assert.ok(Math.abs(box.max.y-appleHeight)<1e-6)
})

test('a contact point on the water stays under its foot through turns and roll',()=>{
 for(const aspect of [16/9,9/16])for(const roll of [-.11,0,.06]){
   const main=new T.PerspectiveCamera(64,aspect,.004,65),mirror=new T.PerspectiveCamera()
   main.position.set(-.1,.135,.19);main.lookAt(.02,.01,-.13)
   main.rotateZ(roll);main.updateMatrixWorld()
   reflectCamera(main,mirror,new T.Vector3())
   mirror.updateMatrixWorld()
   for(const x of [-.2,.05,.31]){
     const point=new T.Vector3(x,0,-.48)
     const a=point.clone().project(main),b=point.project(mirror)
     assert.ok(Math.abs(a.x-b.x)<1e-6&&Math.abs(a.y+b.y)<1e-6)
   }
 }
})

test('every voice clip exists, decks survive reload and never echo across a shuffle',()=>{
 const saved=new Map()
 globalThis.localStorage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)}
 try{
   for(const [key,lines] of Object.entries(dialogue)){
     let last
     for(let cycle=0;cycle<5;cycle++){
       const played=new Set()
       for(const _ of lines){
         const deck=voiceDeck(key,lines),name=deck.peek()
         assert.equal(name,deck.peek())
         assert.notEqual(name,last)
         assert.ok(readFileSync('public/'+name+'.mp3').length>1000)
         played.add(name);last=name;deck.advance()
       }
       assert.equal(played.size,lines.length)
     }
   }
 }finally{delete globalThis.localStorage}
})

test('strike follows the posed shell and resets without deforming the live mesh',()=>{
 const scene=new T.Scene(),body=new T.Group(),bug=new T.Group()
 scene.add(body);body.add(bug)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute([0,.01,.022,0,.01,-.022,.012,.01,0],3))
 const skin=new T.Mesh(geo,new T.MeshStandardMaterial())
 skin.isSkinnedMesh=true
 bug.add(skin)
 const action=imprint(scene,bug),dent=scene.children[1]
 body.position.set(.2,0,-3)
 const hit={x:.2,z:-2.95,length:.1,width:.05,sign:1}
 for(const side of [0,1]){
   body.rotation.y=side*Math.PI
   action.stamp(hit,body.position)
   action.animate(.5)
   const positions=dent.geometry.attributes.position
   assert.ok(positions.getY(side)>.004&&positions.getY(side)<.007)
   action.animate(1)
   assert.ok(positions.getY(side)<.001)
   assert.ok(positions.getY(1-side)>.009)
   assert.equal(dent.visible,true)
   action.reset()
   assert.ok(bug.visible&&!dent.visible)
   assert.ok(geo.attributes.position.getY(side)>.009)
 }
 assert.ok(pressure(.2,-2.95,hit)>pressure(.31,-2.95,hit))
})

test('all sole patches are inside the measured shoe and grow from heel to midstance',()=>{
 for(const styles of Object.values(JSON.parse(readFileSync('soles.json')))){
   for(const frames of styles){
     for(const pair of frames)for(const [x,,z,w,l,a,b,c,d] of pair){
       assert.ok(a<=b&&a>=z-l/2-.0002&&b<=z+l/2+.0002)
       assert.ok(c<=d&&c>=x-w/2-.0002&&d<=x+w/2+.0002)
     }
     for(const foot of [0,1]){
       const heel=frames[foot*50][foot],flat=frames[foot*50+15][foot]
       assert.ok(flat[6]-flat[5]>heel[6]-heel[5])
     }
   }
 }
})

test('water sprays outward from both shoe edges and settles',()=>{
 const scene=new T.Scene(),water=waterFX(scene),drops=scene.children[0]
 water.burst(.015,-.348,true,1,.048)
 water.tick(.01)
 const m=new T.Matrix4(),sides=new Set()
 for(let i=0;i<drops.count;i++){
   drops.getMatrixAt(i,m)
   const [x,y,z]=m.elements.slice(12,15)
   assert.ok(wet(x,z)&&y>0&&Math.abs(z+.348)>.04)
   sides.add(Math.sign(z+.348))
 }
 assert.equal(sides.size,2)
 water.tick(1)
 assert.equal(drops.count,0)
})

test('mirror clipping includes distorted samples even during camera roll',()=>{
 const mirror=new T.WebGLRenderTarget(3440,1692)
 const road=street(new T.Scene(),Array.from({length:4},()=>new T.Texture()),mirror)
 const camera=new T.PerspectiveCamera(64,3440/1692,.004,65)
 camera.position.set(0,.13,.18)
 camera.lookAt(0,.01,-.13);camera.rotateZ(.04);camera.updateMatrixWorld()
 road.splash(.015,-.348,0,true,0)
 road.update(0,3440,1692);road.clipMirror(camera)
 assert.ok(mirror.scissor.y>0)
 for(let i=-10;i<=10;i++)for(let j=-10;j<=10;j++){
   const q=new T.Vector3(i/10,j/10,1).unproject(camera)
   if(q.y<0)assert.ok((.5-j/20-.31*.293)*1692>=mirror.scissor.y)
 }
})

test('the start screen says who built the game, and a run hides it',()=>{
 const maker=readFileSync('index.html','utf8').match(/<a id="maker"[^>]*>.*?<\/a>/)?.[0]
 assert.ok(maker)
 assert.match(maker,/href="https:\/\/mergestorm\.ai\//)
 assert.equal(maker.replace(/<[^>]*>/g,''),'Built by Mergestorm')
 assert.match(readFileSync('main.js','utf8'),/for\(const q of \[[^\]]*'#maker'[^\]]*\]\)\$\(q\)\.hidden=playing/)
})
