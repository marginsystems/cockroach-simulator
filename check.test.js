import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'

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
   const bytes=Buffer.concat(file.parts.map(([path,length])=>{
     const part=readFileSync('dist/'+path)
     assert.equal(part.length,length)
     assert.ok(length<=192*1024)
     return part
   }))
   const original=readFileSync(name.startsWith('scans/')?name:'public/'+name)
   assert.ok((file.gzip?gunzipSync(bytes):bytes).equals(original))
 })
}

test('all shoes plant flat and stay planted without skating through midstance',()=>{
 const soles=JSON.parse(readFileSync('soles.json'))
 for(const rig of ['man','woman']){
   assert.equal(soles[rig].length,8)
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
