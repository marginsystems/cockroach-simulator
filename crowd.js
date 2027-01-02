import {pressure,shove} from './impact.js'
import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {prepare,groundedWalk} from './walk.js'
import {fit,tuck,isPump} from './shoes.js'
import soles from './soles.json' with {type:'json'}
import {wet} from './road.js'

import stopPoses from './yield.json' with {type:'json'}
import {yielding,itinerary,travel,pathZ,strides,wrap,streetLength} from './traffic.js'
import {suit,grip,walkingStick,canePose} from './commuter.js'
import {crowd as people,colors} from './remix.config.js'

// Pick by lane and arrival order so a straight run sees different silhouettes.
const {wardrobe}=people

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

const blend=(samples,next,alpha,k,n)=>T.MathUtils.lerp(samples[k][n],next[k][n],alpha)
const inReach=(playing,p,x,z)=>playing&&Math.abs(x-p.x)<.48&&Math.abs(z-p.z)<.65
function anyDown(pads){
 for(let i=0;i<pads.length;i++)if(pads[i].wasDown)return true
 return false
}

export function crowd(scene,cast,bytes,shadow,fx,rush,scans){

 const templates=['man','woman'].map(k=>prepare(cast.getObjectByName(k)))
 const walks=templates.map(model=>groundedWalk(model,bytes))
 const pauses=[],plan=[]
 for(let lane=0;lane<9;lane++){
 for(let j=0;j<6;j++){
 const runner=lane===3&&j>=4
 const i=lane*6+j,female=!runner&&(j+lane)%2===0
 const size=runner?1.04:(female?.89:.96)+.12*((i*7)%13)/13
 const route=itinerary(lane,j,size,runner)
 if(route.ramp)pauses[+female]??=groundedWalk(templates[+female],bytes,false,true)
 plan.push({lane,j,i,runner,female,size,route})
 }}
 const run=groundedWalk(templates[0],rush,true)
 const sharedMaterials=new Map()
 function sharedMaterial(base,color){
   let byColor=sharedMaterials.get(base)
   if(!byColor)sharedMaterials.set(base,byColor=new Map())
   let mat=byColor.get(color)
   if(!mat){
     mat=base.clone()
     if(color!==null)mat.color.setHex(color)
     byColor.set(color,mat)
   }
   return mat
 }
 function instance(model,walk,runner,wait){
   let skeleton
   model.traverse(o=>{
     if(!o.isSkinnedMesh)return
     skeleton??=o.skeleton;o.skeleton=skeleton
   })
   const mixer=new T.AnimationMixer(model)
   const moving=mixer.clipAction(walk).play()
   const waiting=wait?mixer.clipAction(wait).setEffectiveWeight(0).play():null
   const head=model.getObjectByName('DEF-head')
   return {model,mixer,moving,waiting,hold:runner||model.getObjectByName("WalkingStick")?grip(model):null,head}
 }
 const {shirts,trousers,skin:complexions,hair}=colors
 const actors=[]
 const ring=new T.RingGeometry(.88,1,56).rotateX(-Math.PI/2)
 for(const {lane,j,i,runner,female,size,route} of plan){
 const model=clone(templates[+female])
 const {sign}=route
 const style=wardrobe[lane][j],elder=!runner&&style===8
 const skin=complexions[(i*5+lane)%complexions.length]
 let skeleton,skinMat
 const hidden=[]
 model.traverse(o=>{
 if(!o.isMesh)return
 if(o.name.startsWith('Hair_'))o.visible=o.name==='Hair_'+(female?['short03','braid01','ponytail01']:['short02','short04','short01'])[(i+lane)%3]
 if(!o.visible){if(o.name.startsWith('Hair_'))hidden.push(o);return}
 if(o.isSkinnedMesh){
   o.userData.pedestrian=true
   skeleton??=o.skeleton;o.skeleton=skeleton
   // Cull parts separately with room for both gaits and the head turn.
   const [y,r]=/Head|Eyes|Eyebrows|Hair_/.test(o.name)?[1.57,.67]:
     o.name==='Footwear'?[.2,.8]:o.name==='Trousers'?[.6,.96]:[1,1.26]
   o.boundingSphere=new T.Sphere(new T.Vector3(0,y,0),r)
 }
 if(o.name==='Footwear')fit(o,female,style,skin,scans)
 else if(o.name==='Shirt'){
   if(!runner){o.material=o.material.clone();o.material.color.setHex(shirts[(i+lane)%shirts.length])}
 }else if(o.name==='Trousers'){
   if(!runner){o.material=o.material.clone();o.material.color.setHex(trousers[(i+lane)%trousers.length])}
   tuck(o,female,style)
 }else if(o.name==='Head'||o.name==='Hands'){
   if(!skinMat){skinMat=o.material.clone();skinMat.color.setHex(skin)}
   o.material=skinMat
 }else if(o.name.startsWith('Hair_')){
   o.material=sharedMaterial(o.material,elder?colors.oldHair:hair[(i*7+lane)%hair.length])
 }else if(o.name==='Eyes'||o.name==='Eyebrows'){
   o.material=sharedMaterial(o.material,null)
 }else o.material=o.material.clone()
 o.castShadow=true;o.receiveShadow=true
 })
 for(const o of hidden)o.removeFromParent()
 model.scale.setScalar(size);model.rotation.y=sign*Math.PI/2
 if(runner)suit(model,j===5)
 if(elder)walkingStick(model)
 const walk=runner?run:walks[+female]
 const pause=route.ramp?pauses[+female]:null
 const feet=[0,1].map(()=>{
 const warning=new T.Mesh(ring,new T.MeshBasicMaterial({color:colors.ring,transparent:true,depthWrite:false}))
 warning.scale.set(.146,1,.065);warning.updateMatrix();warning.matrixAutoUpdate=false;scene.add(warning)
 const contact=shadow(.39,.19)
 contact.updateMatrix();contact.matrixAutoUpdate=false
 const pads=[{contact,start:isPump(style)?9:0}]
 if(isPump(style)){
   const heel=shadow(.05,.05)
   heel.updateMatrix();heel.matrixAutoUpdate=false
   pads.push({contact:heel,start:14})
 }
 return {pads,warning,glow:0}
 })
 const stickShadow=elder?shadow(.058,.058):null
 if(stickShadow){stickShadow.updateMatrix();stickShadow.matrixAutoUpdate=false}
 scene.add(model)
 actors.push({style,copies:[instance(model,walk,runner,pause)],walk,pause,feet,route,size,elder,stickShadow,offset:0,poses:runner?soles.runner[0]:soles[female?'woman':'man'][style]})
 }
 // Only recycle a walker after the whole body has cleared the lens.
 // Reflection has the same footprint reflected across the pavement.
 const frustum=new T.Frustum(),matrix=new T.Matrix4(),bounds=new T.Box3()
 function present(camera){
   camera.updateProjectionMatrix();camera.updateMatrixWorld()
   frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   for(const {copies,x,z,cycle,routeDistance,floor,size,walk,pause,route,glance,offset:stickOffset} of actors){
     let used=0
     if(z<camera.position.z+1.2||Math.abs(camera.rotation.y)>.12){
       for(let offset=-4;offset<=4;offset++){
         const worldX=x+offset*streetLength
         bounds.min.set(worldX-.86,-2.35,z-.67)
         bounds.max.set(worldX+.86,2.35,z+.67)
         if(!frustum.intersectsBox(bounds)&&Math.abs(worldX-camera.position.x)>2.6)continue
         if(!copies[used]){
           const model=clone(copies[0].model)
           scene.add(model);copies.push(instance(model,walk,route.runner,pause))
         }
         const copy=copies[used++]
         const {model,mixer,hold,head}=copy
         if(!model.parent)scene.add(model)
         model.visible=true;model.position.set(worldX,-floor*size,z)
         if(copy.pose)head.quaternion.copy(copy.pose)
         const stopping=yielding(route,routeDistance)
         copy.moving.setEffectiveWeight(stopping?0:1)
         copy.waiting?.setEffectiveWeight(stopping?1:0)
         mixer.setTime(cycle)
         copy.pose??=new T.Quaternion()
         copy.pose.copy(head.quaternion)
         if(hold)hold(cycle,floor,stickOffset)
         if(!route.runner)head.rotateY(glance)
       }
     }
     for(let i=used;i<copies.length;i++){
       copies[i].model.visible=false
       copies[i].model.removeFromParent()
     }
   }
 }
 let before=0
 const warning={sign:1,strength:0}
 function advance(t,p,playing,pace){
 let crushed=false
 const dt=T.MathUtils.clamp(t-before,0,.02),ease=1-Math.exp(-dt*16)
 before=t
 warning.strength=0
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
 a.routeDistance=distance
 const gait=yielding(route,distance)?stopPoses:poses
 const samples=gait[frame],next=gait[(frame+1)%100]
 a.x=x;a.cycle=cycle
 const floor=a.floor=runner?0:Math.min(blend(samples,next,alpha,0,1),blend(samples,next,alpha,1,1))
 if(a.elder){
   const {reach,lift}=canePose(cycle)
   // Compensate for the walker's sideways sway during the plant.
   a.offset=sign*(z-pathZ(route,distance+reach*size,time))/size
   const show=near<2.7
   a.stickShadow.visible=show
   if(show){
     const tx=x+sign*reach*size,tz=z+sign*(.37-a.offset)*size
     a.stickShadow.position.set(tx,.0007,tz)
     a.stickShadow.updateMatrix()
     a.stickShadow.material.opacity=.81*Math.exp(-lift*49)*(1-T.MathUtils.smoothstep(near,2,2.7))
     if(lift<.002&&a.lift>=.002&&near<1.5&&wet(tx,tz))fx.splash(tx,tz,true,sign,.017,true)
   }
   a.lift=lift
 }
 if(near>3.2){
   for(const foot of feet){
     foot.warning.visible=false
     foot.glow=0
     foot.splashed=false
     for(const pad of foot.pads)pad.contact.visible=pad.wasDown=false
   }
   continue
 }
 for(let k=0;k<2;k++){
 const f=feet[k]
 if(!dt||!anyDown(f.pads)){f.splashed=false;f.landed=z}
 // People step aside for the runner without lifting the planted foot, up to 22 cm away from its mark.
 const slid=Math.abs(z-f.landed)>.04
 const stance=(cycle-k*.5+1)%1
 for(const pad of f.pads){
   const {start}=pad,tip=start===14
   const h=Math.max(0,(blend(samples,next,alpha,k,start||1)-floor)*size)
   const n=start?start+1:5
   const px=x+sign*(blend(samples,next,alpha,k,n)+blend(samples,next,alpha,k,n+1))*.5*size
   const pz=z-sign*(blend(samples,next,alpha,k,n+2)+blend(samples,next,alpha,k,n+3))*.5*size
   const length=Math.max(tip?.009:.023,(blend(samples,next,alpha,k,n+1)-blend(samples,next,alpha,k,n))*.5*size)
   const width=Math.max(tip?.009:.028,(blend(samples,next,alpha,k,n+3)-blend(samples,next,alpha,k,n+2))*.5*size)
   const dist=Math.hypot(px-p.x,pz-p.z)
   const show=near<2.7
   pad.contact.visible=show
   if(show){
     pad.contact.position.set(px,.0007,pz)
     pad.contact.scale.set(length*2.6+(tip?.012:.066),1,width*2.6+(tip?.012:.056))
     pad.contact.updateMatrix()
     pad.contact.material.opacity=.94*Math.exp(-h*27)*(1-T.MathUtils.smoothstep(near,2,2.7))
   }
   const down=h<=.002
   if(down&&!pad.wasDown){
     pad.rolled=false
     if(near<1.4&&start!==9){
       if(playing&&dist>.155&&dist<people.closeCall)fx.dodge()
       fx.step(px,pz,dist)
     }
   }
   // Heel strike, followed by the pressure wave as the forefoot plants.
   const roll=down&&pad.wasDown&&!pad.rolled&&length>.082
   if(down&&(!pad.wasDown||roll)&&near<2.7){
     const sx=px+(roll?sign*length*.74:0)
     if(wet(sx,pz)||wet(sx,pz-width)||wet(sx,pz+width)){
       // Both pump contacts displace water. Only the first wet pad makes a sound.
       fx.splash(sx,pz,true,sign,width,roll||!!f.splashed)
       f.splashed=true
     }
     if(roll||length>.082)pad.rolled=true
   }
   pad.wasDown=down
   if(playing&&down&&p.y<.013&&dist<.25){
     const hit={sign,x:px,z:pz,length,width,style:a.style,runner,standing:stance>.2}
     if(slid)shove(p,hit,.8*dt)
     else if(pressure(p.x,p.z,hit)>.17)crushed=hit
   }
 }
 const remaining=(k*.5-cycle+1)%1
 const target=distance+remaining*route.stride,impact=(yielding(route,target)?stopPoses:poses)[k*50][k]
 const tx=x+sign*(impact[2]*size+remaining*route.stride)
 let coming=false
 if(playing&&Math.abs(tx-p.x)<.48&&Math.abs(z-p.z)<1&&travel(route,time+people.warning*pace)>=target){
   // Invert the same distance curve instead of extrapolating through a stop.
   let lo=0,hi=people.warning
   for(let n=0;n<9;n++){
     const mid=(lo+hi)/2
     if(travel(route,time+mid*pace)<target)lo=mid
     else hi=mid
   }
   const tz=pathZ(route,target,time+hi*pace)-sign*impact[0]*size
   coming=inReach(playing,p,tx,tz)
   if(coming){
     f.warning.position.set(tx,.001,tz);f.warning.updateMatrix();f.glow=.96-hi*1.48
     // Use the most urgent predicted foot centre and time, including commuter stops.
     const reach=Math.hypot((tx-p.x)/.24,(tz-p.z)/.15)
     const urgency=(1-T.MathUtils.smoothstep(reach,.45,1))*(1-T.MathUtils.smoothstep(hi,.04,people.warning))
     if(urgency>warning.strength){
       warning.strength=urgency;warning.sign=sign
     }
   }
 }
 if(!coming){
   // The mark stays for as long as the sole can hurt, and fades when the heel lifts.
   const sx=x+sign*blend(samples,next,alpha,k,2)*size,sz=z-sign*blend(samples,next,alpha,k,0)*size
   const flat=anyDown(f.pads)&&!slid&&(stance<.2||(blend(samples,next,alpha,k,6)-blend(samples,next,alpha,k,5))*size>.07)
   if(flat){f.warning.position.set(sx,.001,sz);f.warning.updateMatrix()}
   f.glow+=((flat&&inReach(playing,p,sx,sz)?.8:0)-f.glow)*ease
 }
 f.warning.material.opacity=f.glow
 f.warning.visible=f.glow>.01
 }
 }
 return crushed
 }
 function forEachModel(fn){
   for(const a of actors)for(const copy of a.copies)fn(copy.model)
 }
 return {advance,present,warning,forEachModel}
}
