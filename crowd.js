import {pressure} from './impact.js'
import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {prepare,groundedWalk} from './walk.js'
import {fit,tuck} from './shoes.js'
import soles from './soles.json'
import {wet} from './road.js'

import {itinerary,travel,pathZ,strides,wrap,streetLength} from './traffic.js'
import {suit,grip} from './commuter.js'

export function shadows(scene){
 const c=document.createElement('canvas');c.width=c.height=128
 const g=c.getContext('2d'),grad=g.createRadialGradient(64,64,0,64,64,64)
 for(let [p,a] of [[0,1],[.38,.82],[.78,.19],[1,0]])grad.addColorStop(p,'rgba(0,0,0,'+a+')')
 g.fillStyle=grad;g.fillRect(0,0,128,128)
 const map=new T.CanvasTexture(c),geo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
 return (w,h,opacity=.75)=>{
 const o=new T.Mesh(geo,new T.MeshBasicMaterial({transparent:true,opacity,map,depthWrite:false}))
 o.scale.set(w,1,h);o.position.y=.0006;scene.add(o);return o
 }
}

export function crowd(scene,cast,bytes,shadow,fx,rush){

 const templates=['man','woman'].map(k=>prepare(cast.getObjectByName(k)))
 const walks=templates.map(model=>groundedWalk(model,bytes))
 const run=groundedWalk(templates[0],rush,true)
 function instance(model,walk,runner){
   const mixer=new T.AnimationMixer(model)
   mixer.clipAction(walk).play()
   const head=model.getObjectByName('DEF-head')
   return {model,mixer,hold:runner?grip(model):null,head}
 }
 const shirts=[0xedc875,0xfe6026,0x90c4c6,0x68936a,0x95222d,0xeae6dd,0x648ba9]
 const denim=[0x637993,0x27364b,0x4a4438,0x966a53,0x393944,0x819da5]
 const complexions=[0xffe4d1,0xa47056,0xe6ae8a,0x814e39,0xfff6ea,0xcc9572]
 const hair=[0x331d13,0x251a18,0x98512f,0xd1a56f,0x71665b]
 const actors=[]
 const ring=new T.RingGeometry(.88,1,56).rotateX(-Math.PI/2)
 for(let lane=0;lane<9;lane++){
 for(let j=0;j<(lane===3?5:6);j++){
 const runner=lane===3&&j===4
 const i=lane*6+j,female=!runner&&(j+lane)%2===0,model=clone(templates[+female])
 const size=runner?1.04:(female?.89:.96)+.12*((i*7)%13)/13
 const route=itinerary(lane,j,size,runner)
 const {sign}=route
 const style=runner?8:(j*5+lane*3+Math.floor(lane/2))%8
 let skeleton
 model.traverse(o=>{
 if(!o.isMesh)return
 if(o.name.startsWith('Hair_'))o.visible=o.name==='Hair_'+(female?['short03','braid01','ponytail01']:['short02','short04','short01'])[(i+lane)%3]
 if(!o.visible)return
 if(o.isSkinnedMesh){
   skeleton??=o.skeleton;o.skeleton=skeleton
   // Cull parts separately with room for both gaits and the head turn.
   const [y,r]=/Head|Eyes|Eyebrows|Hair_/.test(o.name)?[1.57,.67]:
     o.name==='Footwear'?[.2,.8]:o.name==='Trousers'?[.6,.96]:[1,1.26]
   o.boundingSphere=new T.Sphere(new T.Vector3(0,y,0),r)
 }
 o.material=o.material.clone()
 if(o.name==='Shirt')o.material.color.setHex(shirts[(i+lane)%7])
 if(o.name==='Trousers')o.material.color.setHex(denim[(i+lane)%6])
 if(o.name==='Footwear')fit(o,female,style)
 if(o.name==='Trousers')tuck(o,female,style)
 if(o.name==='Head'||o.name==='Hands')o.material.color.setHex(complexions[(i*5+lane)%6])
 if(o.name.startsWith('Hair_'))o.material.color.setHex(hair[(i*7+lane)%5])
 o.castShadow=true;o.receiveShadow=true
 })
 model.scale.setScalar(size);model.rotation.y=sign*Math.PI/2
 if(runner)suit(model)
 const walk=runner?run:walks[+female]
 const feet=[0,1].map(()=>{
 const warning=new T.Mesh(ring,new T.MeshBasicMaterial({color:0xff6725,transparent:true,depthWrite:false}))
 warning.scale.set(.146,1,.065);scene.add(warning)
 return {contact:shadow(.39,.19),warning,wasDown:false}
 })
 scene.add(model)
 actors.push({copies:[instance(model,walk,runner)],walk,feet,route,size,poses:runner?soles.runner[0]:soles[female?'woman':'man'][style]})
 }}
 // Only recycle a walker after the whole body has cleared the lens.
 // Reflection has the same footprint reflected across the pavement.
 const frustum=new T.Frustum(),matrix=new T.Matrix4(),bounds=new T.Box3()
 function present(camera){
   camera.updateProjectionMatrix();camera.updateMatrixWorld()
   frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   for(const {copies,x,z,cycle,floor,size,walk,route,glance} of actors){
     let used=0
     if(z<camera.position.z+1.2||Math.abs(camera.rotation.y)>.12){
       for(let offset=-4;offset<=4;offset++){
         const worldX=x+offset*streetLength
         bounds.min.set(worldX-.86,-2.35,z-.67)
         bounds.max.set(worldX+.86,2.35,z+.67)
         if(!frustum.intersectsBox(bounds)&&Math.abs(worldX-camera.position.x)>2.6)continue
         if(!copies[used]){
           const model=clone(copies[0].model)
           scene.add(model);copies.push(instance(model,walk,route.runner))
         }
         const {model,mixer,hold,head}=copies[used++]
         if(!model.parent)scene.add(model)
         model.visible=true;model.position.set(worldX,-floor*size,z)
         const copy=copies[used-1]
         if(copy.pose)head.quaternion.copy(copy.pose)
         mixer.setTime(cycle)
         copy.pose??=new T.Quaternion()
         copy.pose.copy(head.quaternion)
         if(hold)hold(cycle)
         else head.rotateY(glance)
       }
     }
     for(let i=used;i<copies.length;i++){
       copies[i].model.visible=false
       copies[i].model.removeFromParent()
     }
   }
 }
 function advance(t,p,playing,pace){
 let crushed=false
 for(const a of actors){
 const {feet,size,route,poses}=a
 const {sign,runner}=route
 const time=t*pace,distance=travel(route,time)
 const x=sign*wrap(distance),z=a.z=pathZ(route,distance,time)
 const near=Math.hypot(p.x-x,p.z-z)
 const step=strides(route,distance)
 const cycle=step-Math.floor(step),frame=Math.floor(cycle*100),alpha=cycle*100-frame
 a.glance=.11*Math.sin(time*1.84+route.z*7+(route.phase||0)*6)+
   (route.lane===3&&!runner?.42*(1-T.MathUtils.smoothstep(z,-3.16,-2.94)):0)
 const samples=poses[frame],next=poses[(frame+1)%100]
 a.x=x;a.cycle=cycle
 const blend=(k,n)=>T.MathUtils.lerp(samples[k][n],next[k][n],alpha)
 const floor=a.floor=runner?0:Math.min(blend(0,1),blend(1,1))
 if(near>3.2){for(const f of feet){f.contact.visible=f.warning.visible=f.wasDown=false}continue}
 for(let k=0;k<2;k++){
 const h=Math.max(0,(blend(k,1)-floor)*size),f=feet[k]
 const px=x+sign*(blend(k,5)+blend(k,6))*.5*size
 const pz=z-sign*(blend(k,7)+blend(k,8))*.5*size
 const length=Math.max(.023,(blend(k,6)-blend(k,5))*.5*size)
 const width=Math.max(.028,(blend(k,8)-blend(k,7))*.5*size)
 const dist=Math.hypot(px-p.x,pz-p.z)
 f.contact.visible=near<2.7;f.contact.position.set(px,.0007,pz)
 f.contact.scale.set(length*2.6+.066,1,width*2.6+.056)
 f.contact.material.opacity=.94*Math.exp(-h*27)*(1-T.MathUtils.smoothstep(near,2,2.7))
 const down=h<=.002
 if(down&&!f.wasDown){
   f.rolled=false
   if(near<1.4){
     if(playing&&dist>.155&&dist<.22)fx.dodge()
     fx.step(px,pz,dist)
   }
 }
 // Heel strike, followed by the pressure wave as the forefoot plants.
 const roll=down&&f.wasDown&&!f.rolled&&length>.082
 if(down&&(!f.wasDown||roll)&&near<2.7){
   const sx=px+(roll?sign*length*.74:0)
   if(wet(sx,pz)||wet(sx,pz-width)||wet(sx,pz+width))fx.splash(sx,pz,true,sign,width,roll)
   if(roll||length>.082)f.rolled=true
 }
 f.wasDown=down
 const remaining=(k*.5-cycle+1)%1
 const target=distance+remaining*route.stride,impact=poses[k*50][k]
 const tx=x+sign*(impact[2]*size+remaining*route.stride)
 f.warning.visible=false
 if(playing&&Math.abs(tx-p.x)<.48&&Math.abs(z-p.z)<1&&travel(route,time+.47*pace)>=target){
   // Invert the same distance curve instead of extrapolating through a stop.
   let lo=0,hi=.47
   for(let n=0;n<9;n++){
     const mid=(lo+hi)/2
     if(travel(route,time+mid*pace)<target)lo=mid
     else hi=mid
   }
   const tz=pathZ(route,target,time+hi*pace)-sign*impact[0]*size
   f.warning.visible=Math.abs(tz-p.z)<.65
   f.warning.position.set(tx,.001,tz);f.warning.material.opacity=.96-hi*1.48
 }
 if(playing&&down&&p.y<.013&&dist<.21){
   const hit={sign,x:px,z:pz,length,width}
   if(pressure(p.x,p.z,hit)>.17)crushed=hit
 }
 }
 }
 return crushed
 }
 return {advance,present}
}
