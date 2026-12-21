import {fit} from './shoes.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import fs from 'fs'
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:256,height:256})
import {groundedWalk,prepare} from './walk.js'
const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(fs.readFileSync('public/civilians.glb').buffer,'')
let data={}
for(let sex of ['man','woman','runner']){
 const running=sex==='runner'
 const root=running?scene.getObjectByName("man"):prepare(scene.getObjectByName(sex)),m=new T.AnimationMixer(root)
 const shoes=root.getObjectByName('Footwear')
 const clip=groundedWalk(root,fs.readFileSync(running?'public/rush.bin':'public/walk.bin').buffer,running)
 data[sex]=[]
 for(let style=running?8:0;style<(running?9:8);style++){
 fit(shoes,sex==='woman',style)
 const groups=[[],[]]
 scene.updateMatrixWorld(true)
 for(let i=0;i<shoes.geometry.attributes.position.count;i++){
 let v=shoes.getVertexPosition(i,new T.Vector3()).applyMatrix4(shoes.matrixWorld)
 groups[+(v.x>0)].push(i)
 }
 m.clipAction(clip).play()
 data[sex][running?0:style]=Array.from({length:100},(_,i)=>{
 m.setTime(i/100);scene.updateMatrixWorld(true)
 const feet=groups.map(g=>{
 let box=new T.Box3()
 for(let k of g)box.expandByPoint(shoes.getVertexPosition(k,new T.Vector3()).applyMatrix4(shoes.matrixWorld))
 const c=box.getCenter(new T.Vector3()),s=box.getSize(new T.Vector3())
 // Only the portion of the sole within 2 mm of its lowest point carries weight.
 const patch=new T.Box3(),point=new T.Vector3()
 for(const k of g){
   shoes.getVertexPosition(k,point).applyMatrix4(shoes.matrixWorld)
   if(point.y<=box.min.y+.002)patch.expandByPoint(point)
 }
 return [c.x,box.min.y,c.z,s.x,s.z,patch.min.z,patch.max.z,patch.min.x,patch.max.x].map(n=>+n.toFixed(4))
 })

 return feet
 })
 m.stopAllAction()
 }
}
fs.writeFileSync('soles.json',JSON.stringify(data))
