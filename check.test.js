import {styleCount} from './shoes.js'
import {canePose} from './commuter.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'
import {assetName} from './vite.config.js'

test('Windows and POSIX builds use the same asset URLs',()=>{
 for(const name of ['phone/basis/basis_transcoder.js','phone/basis/basis_transcoder.wasm','phone/textures/food_apple_01_diff_1k.ktx2','scans/london.webp','city.mp3']){
   const file=name.startsWith('scans/')?name:'public/'+name
   assert.equal(assetName(file),name)
   assert.equal(assetName(file.replaceAll('/','\\')),name)
 }
})

test('the directional field covers the street, with both canopy shade and direct sun', () => {
  const bytes = readFileSync('public/crossing.bin')
  const count = 33 * 9 * 33
  assert.equal(bytes.length, count * 8)
  let darkest = 255, brightest = 0
  for (let z = 3; z <= 31; z++) {
    for (let y = 0; y < 9; y++) {
      for (let x = 6; x <= 26; x++) {
        const i = 4 * (x + 33 * (y + 9 * z))
        const strength = bytes[i + 3]
        assert.ok(strength > 0)
        const direction = Array.from(bytes.subarray(i,i+3), n => n/127.5 - 1)
        assert.ok(Math.abs(Math.hypot(...direction) - 1) < .008)
        const [r,g,b] = bytes.subarray(count*4 + i,count*4 + i + 3)
        assert.ok(Math.abs(.2126*r + .7152*g + .0722*b - strength) < 2)
        darkest = Math.min(darkest, strength)
        brightest = Math.max(brightest, strength)
      }
    }
  }
  assert.ok(brightest > darkest * 3)
})

import {gunzipSync} from 'node:zlib'
for(const [name,file] of Object.entries(JSON.parse(readFileSync('dist/manifest.json')))){
 test(name+' reconstructs byte for byte',()=>{
   assert.ok(!name.includes('\\'))
   const bytes=Buffer.concat(file.parts.map(([path,length])=>{
     assert.ok(!path.includes('\\'))
     const part=readFileSync('dist/'+path)
     assert.equal(part.length,length)
     assert.ok(length<=2*1024*1024)
     return part
   }))
   const original=readFileSync(name.startsWith('scans/')?name:'public/'+name)
   assert.ok((file.gzip?gunzipSync(bytes):bytes).equals(original))
 })
}

test('all shoes plant flat and stay planted without skating through midstance',()=>{
 const soles=JSON.parse(readFileSync('soles.json'))
 for(const rig of ['man','woman']){
   assert.equal(soles[rig].length,styleCount)
   for(const samples of soles[rig]){
     for(let k=0;k<2;k++){
       const planted=samples.slice(50*k+12,50*k+36)
       for(const [i,pair] of planted.entries()){
         assert.ok(Math.abs(pair[k][1])<.001)
         assert.ok(Math.abs(pair[k][2]+i*1.276478/100-planted[0][k][2])<.001)
       }
       assert.ok(samples[70-50*k][k][1]>.025)
     }
   }
 }
})

import {itinerary,pathZ,rushX,travel,strides,wrap,streetLength} from './traffic.js'

test('the running commuter has an airborne phase and planted dress shoes',()=>{
 const samples=JSON.parse(readFileSync('soles.json')).runner[0]
 assert.ok(samples.some(pair=>pair.every(foot=>foot[1]>.014)))
 for(const foot of [0,1]){
   const start=50*foot+8
   for(let i=0;i<16;i++){
     const [,h,z]=samples[start+i][foot]
     assert.ok(Math.abs(h)<.001)
     assert.ok(Math.abs(z+i*.015-samples[start][foot][2])<.001)
   }
 }
})

test('a pedestrian waits on two feet for the commuter, then resumes',()=>{
 const walker=itinerary(3,0,.96)
 const distance=travel(walker,2.45)
 for(const t of [2.1,2.45,2.8]){
   assert.ok(Math.abs(travel(walker,t)-distance)<1e-6)
   assert.ok(Math.abs(strides(walker,travel(walker,t))-.032)<1e-6)
 }
 assert.ok(Math.abs(walker.sign*distance-rushX(2.45))<.01)
 assert.ok(travel(walker,3.75)>distance+.25)
 const other=itinerary(3,1,.96)
 const runners=[4,5].map(j=>itinerary(3,j,1.04,true))
 const gap=t=>Math.min(...runners.map(r=>Math.abs(wrap(other.sign*travel(other,t)-travel(r,t)))))
 let passing=false,apart=false
 for(let t=0;t<10;t+=.02){
   const z=pathZ(other,travel(other,t),t)
   if(gap(t)<.5){assert.ok(z< -3.14);passing=true}
   if(gap(t)>3.6){assert.ok(z> -3);apart=true}
 }
 assert.ok(passing&&apart)
})

test('individual rhythms preserve order and clearance around the street loop',()=>{
 for(let lane=0;lane<9;lane++){
   const people=Array.from({length:lane===3?4:6},(_,j)=>
     itinerary(lane,j,((j+lane)%2===0?.89:.96)+.12*((lane*6+j)*7%13)/13))
   const rates=people.map(a=>travel(a,.1)-travel(a,0))
   assert.ok(Math.max(...rates)-Math.min(...rates)>.005)
   for(let i=0;i<2400;i++){
     const t=i*.05
     const positions=people.map(a=>travel(a,t))
     for(const [j,d] of positions.entries()){
       const step=travel(people[j],t+.05)-d
       assert.ok(step>=-1e-9&&step<.12)
       assert.ok(Math.abs(wrap(positions[(j+1)%people.length]-d))>1)
     }
   }
 }
})

import {launch,renderer,deadline} from './startup.js'

test('a failed import cannot leave its Reload button labelled Loading 96%',async()=>{
 let progress,signal,button
 await launch({
   download(_urls,s,report){signal=s;progress=report;return new Promise(()=>{})},
   game:async()=>{throw Error('module unavailable')},
   report:message=>{button=message},
   failed:()=>{button='Reload'}
 })
 progress('Loading 96%')
 assert.equal(signal.aborted,true)
 assert.equal(button,'Reload')
})

for(const failure of ['error','stall']){
 test('retry renderer once on '+failure+' without downloading the street twice',async()=>{
   const requests=[]
   let downloads=0,starts=0,release
   const attempt=async url=>{
     requests.push(url)
     if(requests.length===1){
       if(failure==='error')throw Error('offline')
       await new Promise(resolve=>{release=resolve})
     }
     return {load(){starts++}}
   }
   await launch({
     download(){downloads++},
     game:s=>renderer('https://example.org/build/main.js',s,attempt,15),
     report(){},failed:assert.fail
   })
   release?.()
   await new Promise(resolve=>setImmediate(resolve))
   assert.equal(downloads,1)
   assert.equal(starts,1)
   assert.deepEqual(requests,['https://example.org/build/main.js','https://example.org/build/main.js?retry=1'])
 })
}

test('a silent operation cannot block startup indefinitely',async()=>{
 await assert.rejects(deadline(new Promise(()=>{}),10,'decode'),/decode timed out/)
})

test('the production renderer retains its load export',async()=>{
 const module=readdirSync('dist/assets').find(name=>/^main-.*\.js$/.test(name))
 assert.ok(module)
 assert.match(readFileSync('dist/assets/'+module,'utf8'),/export\{[^}]*\bload\b/)
})

test('disabled WebGL gives an actionable error before downloading the street',async()=>{
 let downloads=0,error
 await launch({
   canvas:{getContext(){return null}},
   download(){downloads++},game(){downloads++},
   report:assert.fail,failed:e=>{error=e}
 })
 assert.match(error.message,/WebGL 2/)
 assert.equal(downloads,0)
})

test('a planted walking stick stays put until it swings',()=>{
 for(let k=0;k<=50;k++){
   const {reach,lift}=canePose(.5+k/100)
   assert.ok(Math.abs(reach+1.276478*k/100-.39)<1e-6)
   assert.equal(lift,0)
 }
 assert.ok(canePose(.27).lift>.07)
})

test('pump heel and forefoot have separate load bearing surfaces',()=>{
 const samples=JSON.parse(readFileSync('soles.json'))
 for(const style of [10,12])for(const side of [0,1]){
   const foot=samples.woman[style][50*side+20][side]
   assert.ok(Math.abs(foot[9])<.001&&Math.abs(foot[14])<.001)
   assert.ok(foot[10]-foot[16]>.085)
   assert.ok(foot[18]-foot[17]<.02)
 }
})

test('all nine imported pairs retain UVs and separate color, normal and roughness inputs',()=>{
 const bytes=readFileSync('public/footwear.glb')
 const manifest=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)))
 for(let i=0;i<9;i++){
   const node=manifest.nodes.find(n=>n.name==='scan'+i)
   const p=manifest.meshes[node.mesh].primitives[0]
   assert.equal(manifest.accessors[p.attributes.TEXCOORD_0].count,manifest.accessors[p.attributes.POSITION].count)
   const {normalTexture,pbrMetallicRoughness:surface}=manifest.materials[p.material]
   assert.equal(new Set([normalTexture.index,surface.baseColorTexture.index,surface.metallicRoughnessTexture.index]).size,3)
   assert.equal(surface.metallicFactor,0)
 }
})

import {seatFoot} from './open-shoes.js'
import {yielding} from './traffic.js'

test('a pump rotates the hindfoot and keeps toes flat and shin upright',()=>{
 const [heel,rear]=seatFoot(1,-20)
 const [ball]=seatFoot(0,130)
 assert.ok(heel>55&&heel<64&&rear> -20)
 assert.ok(Math.abs(ball-4)<1)
 assert.ok(seatFoot(40,0)[1]<seatFoot(5,0)[1]-12)
 assert.equal(seatFoot(140,0)[1],seatFoot(110,0)[1])
})

test('the yielding clip plants two broad soles through the hold and keeps them locked',()=>{
 const poses=JSON.parse(readFileSync('yield.json'))
 const a=itinerary(3,0,.96)
 for(const t of [2.1,2.45,2.8]){
   const d=travel(a,t)
   assert.ok(yielding(a,d))
   const frame=Math.floor(strides(a,d)*100)
   for(const k of [0,1]){
     const foot=poses[frame][k],next=poses[frame+1][k]
     assert.ok(Math.abs(foot[1])<.001&&Math.abs(next[1])<.001)
     assert.ok(foot[6]-foot[5]>.14)
     assert.ok(Math.abs(next[2]-foot[2]+.01276478)<.00012)
   }
 }
 assert.ok(!yielding(a,travel(a,4)))
})

test('ordinary walkers vary pace through successive strides without freezing',()=>{
 for(let lane=0;lane<9;lane++)for(let j=0;j<6;j++){
   if(lane===3&&j===0)continue
   const a=itinerary(lane,j,1,lane===3&&j>=4)
   const rates=Array.from({length:80},(_,i)=>(travel(a,(i+1)/20)-travel(a,i/20))*20)
   assert.ok(Math.min(...rates)>.3)
   assert.ok(Math.max(...rates)-Math.min(...rates)>.08)
 }
})

import {LOOKS,isPhone,needs} from './phone.js'

const glb=path=>{
 const file=readFileSync(path),end=20+file.readUInt32LE(12)
 return [JSON.parse(file.toString('utf8',20,end)),file.subarray(end+8)]
}

test('a computer keeps the full street and a phone downloads only its own copies',()=>{
 const names=Object.keys(JSON.parse(readFileSync('dist/manifest.json')))
 const full=needs(names,false),phone=needs(names,true)
 for(const file of ['phone/basis/basis_transcoder.js','phone/basis/basis_transcoder.wasm','phone/london.ktx2']){
   assert.ok(phone.includes(file),file)
 }
 assert.deepEqual(full,names.filter(n=>!n.startsWith('phone/')))
 for(const big of ['scans/Diffuse.webp','scans/nor_gl.webp','scans/arm.webp','scans/london.webp','light.webp','footwear.glb','civilians.glb','roach.glb','chips.glb']){
   assert.ok(full.includes(big)&&!phone.includes(big))
 }
 assert.ok(!phone.some(n=>/\.(webp|jpg)$/.test(n)))
 for(const shared of ['can_rusted.bin','walk.bin','rush.bin','crossing.bin','sky.hdr'])assert.ok(full.includes(shared)&&phone.includes(shared))
 // Everything a phone's props name is among the files it downloads.
 for(const name of phone.filter(n=>n.endsWith('.gltf'))){
   const g=JSON.parse(readFileSync('public/'+name))
   for(const {uri} of [...g.images,...g.buffers])assert.ok(phone.includes(uri),uri)
 }
 assert.deepEqual([isPhone('',true),isPhone('',false),isPhone('?phone=1',false),isPhone('?phone=0',true)],[true,false,true,false])
 assert.deepEqual(LOOKS.full,{phone:false,dpr:Infinity,samples:4,mirror:1,shadow:2048,context:{alpha:false,powerPreference:'high-performance'}})
})

test('a phone gets the same shapes, byte for byte, with packed pictures',()=>{
 for(const name of ['footwear','civilians','roach','chips']){
   const [a,full]=glb('public/'+name+'.glb'),[b,small]=glb('public/phone/'+name+'.glb')
   for(const key of ['accessors','meshes','nodes','skins','animations'])assert.deepEqual(b[key],a[key])
   const pictures=new Set(b.images.map(i=>i.bufferView))
   for(const [i,view] of a.bufferViews.entries()){
     const [from,to]=[[view,full],[b.bufferViews[i],small]].map(([v,bin])=>{
       const {byteOffset=0,byteLength}=v.extensions?.EXT_meshopt_compression??v
       return bin.subarray(byteOffset,byteOffset+byteLength)
     })
     if(pictures.has(i))assert.equal(to.toString('latin1',1,7),'KTX 20')
     else assert.ok(from.equals(to))
   }
 }
})

test('phones keep the full panorama, shell maps and reflected target',()=>{
 const dimensions=(b,offset=0)=>[b.readUInt32LE(offset+20),b.readUInt32LE(offset+24)]
 assert.deepEqual(dimensions(readFileSync('public/phone/london.ktx2')),[4096,2048])
 assert.equal(LOOKS.phone.mirror,1)
 assert.equal(LOOKS.phone.samples,4)
 const [doc,bin]=glb('public/phone/roach.glb')
 const {normalTexture,pbrMetallicRoughness:pbr}=doc.materials[0]
 for(const input of [normalTexture,pbr.baseColorTexture,pbr.metallicRoughnessTexture]){
   const {source}=doc.textures[input.index].extensions.KHR_texture_basisu
   const view=doc.bufferViews[doc.images[source].bufferView]
   assert.deepEqual(dimensions(bin,view.byteOffset),[1024,1024])
 }
})
