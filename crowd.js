import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {prepare,walking} from './walk.js'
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
 const walk=walking(bytes)
 const templates=['man','woman'].map(k=>prepare(cast.getObjectByName(k)))
 const shirts=[0xedc875,0xfe6026,0x90c4c6,0x68936a,0x95222d,0xeae6dd,0x648ba9]
 const denim=[0x637993,0x27364b,0x4a4438,0x966a53,0x393944,0x819da5]
 const leather=[0x997764,0xd38f65,0x48404a,0x896654,0xf7e7d3,0x555754]
 const actors=[]
 const ring=new T.RingGeometry(.88,1,56).rotateX(-Math.PI/2)
 for(let lane=0;lane<9;lane++){
 const z=-[.73,1.44,2.17,2.89,3.63,4.29,4.99,5.66,6.24][lane]
 const sign=lane%2?1:-1
 for(let j=0;j<4;j++){
 const i=lane*4+j,female=(i*13+lane*3)%5<2,model=clone(templates[+female])
 const size=.92+.11*((i*7)%13)/13
 let skeleton
 model.traverse(o=>{
 if(!o.isMesh)return
 if(o.name.startsWith('Hair_'))o.visible=o.name==='Hair_'+(female?['short03','braid01','ponytail01']:['short02','short04','short01'])[i%3]
 if(!o.visible)return
 if(o.isSkinnedMesh){skeleton??=o.skeleton;o.skeleton=skeleton;o.boundingSphere=new T.Sphere(new T.Vector3(0,.93,0),1.2)}
 o.material=o.material.clone()
 if(o.name==='Shirt')o.material.color.setHex(shirts[(i+lane)%7])
 if(o.name==='Trousers')o.material.color.setHex(denim[(i+lane)%6])
 if(o.name==='Footwear'){o.material.color.setHex(leather[(i*5+lane)%6]);o.material.roughness=.59
 o.material.onBeforeCompile=s=>{
 s.vertexShader='varying vec3 boot;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nboot=position;')
 s.fragmentShader='varying vec3 boot;\n'+s.fragmentShader.replace('#include <map_fragment>',`
 #include <map_fragment>
 vec3 st=fract(floor(boot*1300.)*.1031);
 st+=dot(st,st.yxz+33.33);
 float leather=fract((st.x+st.y)*st.z);
 diffuseColor.rgb*=.82+.42*leather;
 diffuseColor.rgb=mix(vec3(.021,.019,.017),diffuseColor.rgb,smoothstep(.019,.022,boot.y));
 `)
 }}
 o.castShadow=true;o.receiveShadow=true
 })
 model.scale.setScalar(size);model.rotation.y=sign*Math.PI/2
 const mixer=new T.AnimationMixer(model);mixer.clipAction(walk).play()
 const rate=.78+((lane*7)%9)*.048
 const speed=1.276478*size*rate
 const feet=[0,1].map(()=>{
 const warning=new T.Mesh(ring,new T.MeshBasicMaterial({color:0xff6725,transparent:true,depthWrite:false}))
 warning.scale.set(.146,1,.065);scene.add(warning)
 return {contact:shadow(.39,.19),warning,wasDown:false}
 })
 scene.add(model)
 actors.push({model,mixer,feet,z,sign,size,speed,rate,start:j*2.57+((lane*1.73+.22)%2.57),phase:(i*.371+.14)%1,poses:soles[female?'woman':'man']})
 }}
 return (t,p,playing,pace)=>{
 let crushed=false
 for(const a of actors){
 const {model,mixer,feet,z,sign,size,rate,start,phase,poses}=a
 const speed=a.speed*pace
 const x=sign*((start+t*speed+5.14)%10.28-5.14)
 const near=Math.hypot(p.x-x,p.z-z)
 model.visible=z<p.z+.84&&Math.abs(x-p.x)<Math.max(2,1.76*(p.z-z)+.65)
 if(!model.visible){for(let f of feet){f.contact.visible=f.warning.visible=false;f.wasDown=false}continue}
 const cycle=(phase+t*rate*pace)%1,frame=Math.floor(cycle*100),samples=poses[frame]
 const floor=Math.min(samples[0][1],samples[1][1])
 model.position.set(x,-floor*size,z)
 if(near<2.3||Math.abs(mixer.time-cycle)>.033)mixer.setTime(cycle)
 for(let k=0;k<2;k++){
 const [dx,y,dz,w,l]=samples[k],f=feet[k]
 const px=x+sign*dz*size,pz=z-sign*dx*size,h=(y-floor)*size
 const dist=Math.hypot(px-p.x,pz-p.z)
 f.contact.visible=near<2.7;f.contact.position.set(px,.0007,pz)
 f.contact.material.opacity=.76*Math.exp(-h*27)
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
 if(playing&&down&&lateral<l*size*.46+.008&&longitudinal<w*size*.385+.009&&Math.hypot(Math.max(lateral-.088,0),longitudinal)<.067)crushed=true
 }
 }
 return crushed
 }
}
