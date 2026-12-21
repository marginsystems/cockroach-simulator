import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {prepare,groundedWalk} from './walk.js'
import {fit,tuck} from './shoes.js'
import soles from './soles.json'
import {wet} from './road.js'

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

export function crowd(scene,cast,bytes,shadow,fx){

 const templates=['man','woman'].map(k=>prepare(cast.getObjectByName(k)))
 const walks=templates.map(model=>groundedWalk(model,bytes))
 const shirts=[0xedc875,0xfe6026,0x90c4c6,0x68936a,0x95222d,0xeae6dd,0x648ba9]
 const denim=[0x637993,0x27364b,0x4a4438,0x966a53,0x393944,0x819da5]
 const complexions=[0xffe4d1,0xa47056,0xe6ae8a,0x814e39,0xfff6ea,0xcc9572]
 const hair=[0x331d13,0x251a18,0x98512f,0xd1a56f,0x71665b]
 const actors=[]
 const ring=new T.RingGeometry(.88,1,56).rotateX(-Math.PI/2)
 for(let lane=0;lane<9;lane++){
 const z=-[.73,1.44,2.17,2.89,3.63,4.29,4.99,5.66,6.24][lane]
 const sign=lane%2?1:-1
 for(let j=0;j<6;j++){
 const i=lane*6+j,female=(j+lane)%2===0,model=clone(templates[+female])
 const size=(female?.89:.96)+.12*((i*7)%13)/13
 const style=(j*5+lane*3+Math.floor(lane/2))%8
 let skeleton
 model.traverse(o=>{
 if(!o.isMesh)return
 if(o.name.startsWith('Hair_'))o.visible=o.name==='Hair_'+(female?['short03','braid01','ponytail01']:['short02','short04','short01'])[(i+lane)%3]
 if(!o.visible)return
 if(o.isSkinnedMesh){skeleton??=o.skeleton;o.skeleton=skeleton;o.boundingSphere=new T.Sphere(new T.Vector3(0,.93,0),1.2)}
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
 const walk=walks[+female]
 const mixer=new T.AnimationMixer(model);mixer.clipAction(walk).play()
 const rate=(.78+((lane*7)%9)*.048)/size
 const speed=1.276478*size*rate
 const feet=[0,1].map(()=>{
 const warning=new T.Mesh(ring,new T.MeshBasicMaterial({color:0xff6725,transparent:true,depthWrite:false}))
 warning.scale.set(.146,1,.065);scene.add(warning)
 return {contact:shadow(.39,.19),warning,wasDown:false}
 })
 scene.add(model)
 actors.push({copies:[{model,mixer}],walk,feet,z,sign,size,speed,rate,start:j*2.57+((lane*1.73+.22)%2.57),phase:(i*.371+.14)%1,poses:soles[female?'woman':'man'][style]})
 }}
 // Only recycle a walker after the whole body has cleared the lens.
 // Reflection has the same footprint reflected across the pavement.
 const frustum=new T.Frustum(),matrix=new T.Matrix4(),bounds=new T.Box3()
 function present(camera){
   camera.updateProjectionMatrix();camera.updateMatrixWorld()
   frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   for(const {copies,x,z,cycle,floor,size,walk} of actors){
     let used=0
     if(z<camera.position.z+1.2||Math.abs(camera.rotation.y)>.12){
       for(let offset=-4;offset<=4;offset++){
         const worldX=x+offset*15.42
         bounds.min.set(worldX-.86,-2.35,z-.49)
         bounds.max.set(worldX+.86,2.35,z+.49)
         if(!frustum.intersectsBox(bounds)&&Math.abs(worldX-camera.position.x)>2.6)continue
         if(!copies[used]){
           const model=clone(copies[0].model),mixer=new T.AnimationMixer(model)
           mixer.clipAction(walk).play()
           scene.add(model);copies.push({model,mixer})
         }
         const {model,mixer}=copies[used++]
         model.visible=true;model.position.set(worldX,-floor*size,z)
         mixer.setTime(cycle)
       }
     }
     for(let i=used;i<copies.length;i++)copies[i].model.visible=false
   }
 }
 function advance(t,p,playing,pace){
 let crushed=false
 for(const a of actors){
 const {feet,z,sign,size,rate,start,phase,poses}=a
 const speed=a.speed*pace
 const x=sign*((start+t*speed+7.71)%15.42-7.71)
 const near=Math.hypot(p.x-x,p.z-z)
 const cycle=(phase+t*rate*pace)%1,frame=Math.floor(cycle*100),alpha=cycle*100-frame
 const samples=poses[frame],next=poses[(frame+1)%100]
 a.x=x;a.cycle=cycle
 const blend=(k,n)=>T.MathUtils.lerp(samples[k][n],next[k][n],alpha)
 const floor=a.floor=Math.min(blend(0,1),blend(1,1))
 if(near>3.2){for(const f of feet){f.contact.visible=f.warning.visible=f.wasDown=false}continue}
 for(let k=0;k<2;k++){
 const dx=blend(k,0),y=blend(k,1),dz=blend(k,2),w=blend(k,3),l=blend(k,4),f=feet[k]
 const px=x+sign*dz*size,pz=z-sign*dx*size,h=(y-floor)*size
 const dist=Math.hypot(px-p.x,pz-p.z)
 f.contact.visible=near<2.7;f.contact.position.set(px,.0007,pz)
 f.contact.material.opacity=.76*Math.exp(-h*27)*(1-T.MathUtils.smoothstep(near,2,2.7))
 const down=h<.014
 if(down&&!f.wasDown&&near<1.4){
 if(playing&&dist>.155&&dist<.22)fx.dodge()
 fx.step(px,pz,dist)
 if(wet(px,pz))fx.splash(px,pz,true)
 }
 f.wasDown=down
 const until=((k*.5-cycle+1)%1)/(rate*pace),impact=poses[k*50][k]
 const tx=x+sign*(impact[2]*size+until*speed),tz=z-sign*impact[0]*size
 f.warning.visible=playing&&until<.47&&Math.abs(tx-p.x)<.48&&Math.abs(tz-p.z)<.65
 if(f.warning.visible){f.warning.position.set(tx,.001,tz);f.warning.material.opacity=.96-until*1.48}
 const lateral=Math.abs(px-p.x),longitudinal=Math.abs(pz-p.z)
 if(playing&&down&&p.y<.013&&lateral<l*size*.46+.008&&longitudinal<w*size*.385+.009&&Math.hypot(Math.max(lateral-.088,0),longitudinal)<.067)crushed={sign,x:px,z:pz}
 }
 }
 return crushed
 }
 return {advance,present}
}
