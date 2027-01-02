import * as T from 'three'
import {wet} from './road.js'
import {appleHeight} from './remix.config.js'
export function dress(scene,assets,shadow){
 const [chips,apple,can,bag,lamp]=assets
 let seed=191
 function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 function put(template,x,z,height,angle=0,tilt=0){
 const obj=template.clone()
 obj.rotation.set(tilt,angle,0,'YXZ')
 // Use the tilted apple's actual surface. A rotated bounding box has a
 // corner below the skin that would hold the fruit 14 mm off the road.
 const box=new T.Box3().setFromObject(obj,true)
 const scale=height/(box.max.y-box.min.y)
 obj.scale.multiplyScalar(scale)
 obj.position.set(x-(box.min.x+box.max.x)*scale/2,-box.min.y*scale,z-(box.min.z+box.max.z)*scale/2)
 obj.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true}})
 scene.add(obj)
 obj.updateMatrixWorld(true)
 obj.traverse(m=>{m.matrixAutoUpdate=false})
 let sh=shadow((box.max.x-box.min.x)*scale*1.48,(box.max.z-box.min.z)*scale*1.48,.83)
 sh.position.set(x,.0007,z)
 sh.updateMatrixWorld(true);sh.matrixAutoUpdate=false
 return obj
 }
 put(apple,0,-6.91,appleHeight,.5,.39)
 put(can,-.62,-.28,.082,-.87,Math.PI/2)
 put(can,1.16,-3.1,.097,.44,Math.PI/2)
 for(let side of [-1,1]){
 put(lamp,side*1.94,-7.48,4.9,side*1.57)
 for(let i=0;i<3;i++)put(bag,side*(.84+.38*i),-7.33+random()*.33,.36+random()*.26,random()*6)
 }
 const stones=new T.IcosahedronGeometry(1,0)
 const grit=new T.InstancedMesh(stones,new T.MeshStandardMaterial({roughness:.88}),3200)
 const m=new T.Object3D()
 for(let i=0;i<3200;i++){
 let x=(random()-.5)*3.4,z=.4-random()*7.45,r=.00055+random()**4*.0029
 if(wet(x,z))r*=.09
 m.scale.set(r,r*.61,r*1.24);m.rotation.set(random(),random()*6,0);m.position.set(x,-.00015,z);m.updateMatrix();grit.setMatrixAt(i,m.matrix)
 grit.setColorAt(i,new T.Color().setHSL(.064+random()*.05,.06+random()*.21,.055+random()*.18))
 }
 grit.castShadow=grit.receiveShadow=true;grit.updateMatrix();grit.matrixAutoUpdate=false;scene.add(grit)
 chips.updateMatrixWorld(true)
 chips.traverse(o=>{
 if(!o.isMesh)return
 const geo=o.geometry.clone().applyMatrix4(o.matrixWorld);geo.center();geo.computeBoundingBox()
 const sz=geo.boundingBox.getSize(new T.Vector3()),sc=.043/Math.max(sz.x,sz.z)
 geo.scale(sc,sc,sc)
 const litter=new T.InstancedMesh(geo,o.material,13)
 for(let j=0;j<13;j++){
 let x=(random()-.5)*2.55,z=random()*-6.78
 if(wet(x,z)||Math.abs(x)<.09)x*=1.72
 const factor=.35+random()*.84
 m.position.set(x,sz.y*sc*factor*.32,z);m.rotation.set(0,random()*6.28,0);m.scale.setScalar(factor);m.updateMatrix();litter.setMatrixAt(j,m.matrix)
 }
 litter.castShadow=litter.receiveShadow=true;litter.updateMatrix();litter.matrixAutoUpdate=false;scene.add(litter)
 })
}
export function waterFX(scene){
 const drops=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({color:0xc6e1e8,metalness:.45,roughness:.09,transparent:true,opacity:.79}),220)
 drops.frustumCulled=false;drops.count=0;drops.visible=false;drops.updateMatrix();drops.matrixAutoUpdate=false;scene.add(drops)
 const particles=[],obj=new T.Object3D()
 return {burst(x,z,large,sign=1,width=.045,roll=false){
 for(let i=0;i<(large?(roll?24:38):15);i++){
 const a=Math.random()*Math.PI*2,k=large?1.9:1,v=(.05+Math.random()*.22)*k
 const side=i%2?1:-1
 const px=large?x+(Math.random()-.5)*(roll?.092:.044):x
 const pz=large?z+side*width*(.88+.21*Math.random()):z
 if(large&&!wet(px,pz))continue
 particles.push({x:px,z:pz,y:.002,vx:v*Math.cos(a)+(large?.09*sign:0),vz:large?side*v:v*Math.sin(a),vy:(.2+Math.random()*.55)*k,r:(.0005+.0013*Math.random())*k})
 }
 },tick(dt){
 drops.count=0
 for(let i=particles.length-1;i>=0;i--){
 const p=particles[i];p.vy-=5.2*dt;p.y+=p.vy*dt;p.x+=p.vx*dt;p.z+=p.vz*dt
 if(p.y<0||drops.count>=220){particles.splice(i,1);continue}
 obj.position.set(p.x,p.y,p.z);obj.scale.set(p.r,p.r*(1+Math.abs(p.vy)),p.r);obj.updateMatrix();drops.setMatrixAt(drops.count++,obj.matrix)
 }
 drops.visible=drops.count>0
 if(drops.count>0){
   drops.instanceMatrix.clearUpdateRanges()
   drops.instanceMatrix.addUpdateRange(0,drops.count*16)
   drops.instanceMatrix.needsUpdate=true
 }
 }}
}
