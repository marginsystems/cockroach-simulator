import {fit,isPump,styleCount} from './shoes.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import fs from 'fs'
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:256,height:256})
import {groundedWalk,prepare} from './walk.js'
const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(fs.readFileSync('public/civilians.glb').buffer,'')
const {scene:scans}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(fs.readFileSync('public/footwear.glb').buffer,'')
let data={}
for(let sex of ['man','woman','runner','yield']){
 const running=sex==='runner'
 const stop=sex==='yield'
 const root=running||stop?scene.getObjectByName("man"):prepare(scene.getObjectByName(sex)),m=new T.AnimationMixer(root)
 const shoes=root.getObjectByName('Footwear')
 const clip=groundedWalk(root,fs.readFileSync(running?'public/rush.bin':'public/walk.bin').buffer,running,stop)
 data[sex]=[]
 for(let style=running?8:stop?2:0;style<(running?9:stop?3:styleCount);style++){
 fit(shoes,sex==='woman',style,undefined,scans)
 const groups=[[],[]],heel=new Set()
 scene.updateMatrixWorld(true)
 for(let i=0;i<shoes.geometry.attributes.position.count;i++){
 let v=shoes.getVertexPosition(i,new T.Vector3()).applyMatrix4(shoes.matrixWorld)
 groups[+(v.x>0)].push(i)
 if(isPump(style)&&v.z<(sex==='woman'?-.045:-.055))heel.add(i)
 }
 m.clipAction(clip).play()
 data[sex][running||stop?0:style]=Array.from({length:100},(_,i)=>{
 m.setTime(i/100);scene.updateMatrixWorld(true)
 const feet=groups.map(g=>{
 const points=g.map(k=>shoes.getVertexPosition(k,new T.Vector3()).applyMatrix4(shoes.matrixWorld))
 // An open arch never touches the street. Capture the forefoot and
 // heel tip separately even when they are both on the ground.
 function support(vertices){
   const box=new T.Box3().setFromPoints(vertices)
   const patch=new T.Box3()
   for(const point of vertices)if(point.y<=box.min.y+.002)patch.expandByPoint(point)
   return [box.min.y,patch.min.z,patch.max.z,patch.min.x,patch.max.x]
 }
 const box=new T.Box3().setFromPoints(points)
 const c=box.getCenter(new T.Vector3()),s=box.getSize(new T.Vector3())
 const extra=isPump(style)?[...support(points.filter((_,j)=>!heel.has(g[j]))),
   ...support(points.filter((_,j)=>heel.has(g[j])))]:[]
 return [c.x,box.min.y,c.z,s.x,s.z,...support(points).slice(1),...extra].map(n=>+n.toFixed(4))
 })

 return feet
 })
 m.stopAllAction()
 }
}
fs.writeFileSync('yield.json',JSON.stringify(data.yield[0]))
delete data.yield
fs.writeFileSync('soles.json',JSON.stringify(data))
