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

export function crowd(scene,cast,bytes,shadow,fx,rush,scans){

 const templates=['man','woman'].map(k=>prepare(cast.getObjectByName(k)))
 const walks=templates.map(model=>groundedWalk(model,bytes))
 const pauses=templates.map(model=>groundedWalk(model,bytes,false,true))
 const run=groundedWalk(templates[0],rush,true)
 function instance(model,walk,runner,wait){
   const mixer=new T.AnimationMixer(model)
   const moving=mixer.clipAction(walk).play()
   const waiting=wait?mixer.clipAction(wait).setEffectiveWeight(0).play():null
   const head=model.getObjectByName('DEF-head')
   return {model,mixer,moving,waiting,hold:runner||model.getObjectByName("WalkingStick")?grip(model):null,head}
 }
 const {shirts,trousers,skin:complexions,hair}=colors
 const actors=[]
 const ring=new T.RingGeometry(.88,1,56).rotateX(-Math.PI/2)
 for(let lane=0;lane<9;lane++){
 for(let j=0;j<6;j++){
 const runner=lane===3&&j>=4
 const i=lane*6+j,female=!runner&&(j+lane)%2===0,model=clone(templates[+female])
 const size=runner?1.04:(female?.89:.96)+.12*((i*7)%13)/13
 const route=itinerary(lane,j,size,runner)
 const {sign}=route
 const style=wardrobe[lane][j],elder=!runner&&style===8
 const skin=complexions[(i*5+lane)%complexions.length]
 let skeleton
 model.traverse(o=>{
 if(!o.isMesh)return
 if(o.name.startsWith('Hair_'))o.visible=o.name==='Hair_'+(female?['short03','braid01','ponytail01']:['short02','short04','short01'])[(i+lane)%3]
 if(!o.visible)return
 if(o.isSkinnedMesh){
   o.userData.pedestrian=true
   skeleton??=o.skeleton;o.skeleton=skeleton
   // Cull parts separately with room for both gaits and the head turn.
   const [y,r]=/Head|Eyes|Eyebrows|Hair_/.test(o.name)?[1.57,.67]:
     o.name==='Footwear'?[.2,.8]:o.name==='Trousers'?[.6,.96]:[1,1.26]
   o.boundingSphere=new T.Sphere(new T.Vector3(0,y,0),r)
 }
 o.material=o.material.clone()
 if(o.name==='Shirt')o.material.color.setHex(shirts[(i+lane)%shirts.length])
 if(o.name==='Trousers')o.material.color.setHex(trousers[(i+lane)%trousers.length])
 if(o.name==='Footwear')fit(o,female,style,skin,scans)
 if(o.name==='Trousers')tuck(o,female,style)
 if(o.name==='Head'||o.name==='Hands')o.material.color.setHex(skin)
 if(o.name.startsWith('Hair_'))o.material.color.setHex(elder?colors.oldHair:hair[(i*7+lane)%hair.length])
 o.castShadow=true;o.receiveShadow=true
 })
 model.scale.setScalar(size);model.rotation.y=sign*Math.PI/2
 if(runner)suit(model,j===5)
 if(elder)walkingStick(model)
 const walk=runner?run:walks[+female],pause=pauses[+female]
 const feet=[0,1].map(()=>{
 const warning=new T.Mesh(ring,new T.MeshBasicMaterial({color:colors.ring,transparent:true,depthWrite:false}))
 warning.scale.set(.146,1,.065);scene.add(warning)
 const pads=[{contact:shadow(.39,.19),start:isPump(style)?9:0}]
 if(isPump(style))pads.push({contact:shadow(.05,.05),start:14})
 return {pads,warning,glow:0}
 })
 scene.add(model)
 actors.push({style,copies:[instance(model,walk,runner,route.ramp&&pause)],walk,pause,feet,route,size,elder,stickShadow:elder?shadow(.058,.058):null,offset:0,poses:runner?soles.runner[0]:soles[female?'woman':'man'][style]})
 }}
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
           scene.add(model);copies.push(instance(model,walk,route.runner,route.ramp&&pause))
         }
         const {model,mixer,hold,head}=copies[used++]
         if(!model.parent)scene.add(model)
         model.visible=true;model.position.set(worldX,-floor*size,z)
         const copy=copies[used-1]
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
 const blend=(k,n)=>T.MathUtils.lerp(samples[k][n],next[k][n],alpha)
 const floor=a.floor=runner?0:Math.min(blend(0,1),blend(1,1))
 if(a.elder){
   const {reach,lift}=canePose(cycle)
   // Compensate for the walker's sideways sway during the plant.
   a.offset=sign*(z-pathZ(route,distance+reach*size,time))/size
   const tx=x+sign*reach*size,tz=z+sign*(.37-a.offset)*size
   a.stickShadow.visible=near<2.7
   a.stickShadow.position.set(tx,.0007,tz)
   a.stickShadow.material.opacity=.81*Math.exp(-lift*49)*(1-T.MathUtils.smoothstep(near,2,2.7))
   if(lift<.002&&a.lift>=.002&&near<1.5&&wet(tx,tz))fx.splash(tx,tz,true,sign,.017,true)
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
 if(!dt||!f.pads.some(pad=>pad.wasDown)){f.splashed=false;f.landed=z}
 // People step aside for the runner without lifting the planted foot, up to 22 cm away from its mark.
 const slid=Math.abs(z-f.landed)>.04
 const stance=(cycle-k*.5+1)%1
 for(const pad of f.pads){
   const {start}=pad,tip=start===14
   const h=Math.max(0,(blend(k,start||1)-floor)*size)
   const n=start?start+1:5
   const px=x+sign*(blend(k,n)+blend(k,n+1))*.5*size
   const pz=z-sign*(blend(k,n+2)+blend(k,n+3))*.5*size
   const length=Math.max(tip?.009:.023,(blend(k,n+1)-blend(k,n))*.5*size)
   const width=Math.max(tip?.009:.028,(blend(k,n+3)-blend(k,n+2))*.5*size)
   const dist=Math.hypot(px-p.x,pz-p.z)
   pad.contact.visible=near<2.7;pad.contact.position.set(px,.0007,pz)
   pad.contact.scale.set(length*2.6+(tip?.012:.066),1,width*2.6+(tip?.012:.056))
   pad.contact.material.opacity=.94*Math.exp(-h*27)*(1-T.MathUtils.smoothstep(near,2,2.7))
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
 const inReach=(x,z)=>playing&&Math.abs(x-p.x)<.48&&Math.abs(z-p.z)<.65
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
   coming=inReach(tx,tz)
   if(coming){
     f.warning.position.set(tx,.001,tz);f.glow=.96-hi*1.48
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
   const sx=x+sign*blend(k,2)*size,sz=z-sign*blend(k,0)*size
   const flat=f.pads.some(pad=>pad.wasDown)&&!slid&&(stance<.2||(blend(k,6)-blend(k,5))*size>.07)
   if(flat)f.warning.position.set(sx,.001,sz)
   f.glow+=((flat&&inReach(sx,sz)?.8:0)-f.glow)*ease
 }
 f.warning.material.opacity=f.glow
 f.warning.visible=f.glow>.01
 }
 }
 return crushed
 }
 return {advance,present,warning}
}
