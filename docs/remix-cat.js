// The worked example of REMIX.md: it turns the crowd into cats. The original game does not load it, a remix does
// when it is copied to cat.js in the root and the edits in REMIX.md are made. Every shape is made here in code.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {colors} from './remix.config.js'

const fur=new T.MeshStandardMaterial({vertexColors:true,roughness:.9}),white=0xfff4e6,pink=0xf0909a
// One rounded piece in one colour. Middle and half sizes in metres.
function blob(color,x,y,z,w,h,d,shape=new T.SphereGeometry(1,20,14)){
 const geo=shape.scale(w,h,d).translate(x,y,z),c=new T.Color(color).toArray()
 geo.setAttribute('color',new T.Float32BufferAttribute(Array.from({length:geo.attributes.position.count},()=>c).flat(),3))
 return geo.deleteAttribute('uv')
}
// Both paws as one skinned mesh in the place of a pair of shoes: toes toward +Z, underside at y = -.004.
export function paws(shoe,female,index){
 const coat=colors.coats[index],parts=[]
 for(const side of [-1,1]){
  const x=side*(female?.111:.091),z=female?.011:0
  const bone=shoe.skeleton.bones.findIndex(b=>b.name==='DEF-foot'+(side<0?'R':'L'))
  const foot=[blob(coat,x,.13,z-.088,.056,.15,.06),blob(coat,x,.036,z-.02,.057,.036,.12),blob(pink,x,.003,z-.045,.032,.012,.062)]
  for(const [dx,dz] of [[-.042,.075],[-.015,.098],[.015,.098],[.042,.075]])
   foot.push(blob(white,x+dx,.022,z+dz,.018,.022,.032),blob(pink,x+dx*.9,.002,z+dz,.01,.01,.018))
  const geo=mergeGeometries(foot),n=geo.attributes.position.count,p=geo.attributes.position
  // Flat underneath, with the toes bent up a little so that the paw leaves the road as early as a shoe does.
  for(let i=0;i<n;i++)p.setY(i,Math.max(-.004,p.getY(i))+.16*Math.max(0,p.getZ(i)-z-.05))
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(Array.from({length:n},()=>[bone,0,0,0]).flat(),4))
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(Array.from({length:n},()=>[1,0,0,0]).flat(),4))
  parts.push(geo)
 }
 return {geometry:mergeGeometries(parts),material:fur}
}
// Metres from the head bone. The face looks toward +Z.
const head=coat=>mergeGeometries([blob(coat,0,.11,.01,.17,.15,.16),blob(white,0,.06,.15,.07,.05,.05),blob(pink,0,.09,.198,.018,.012,.012),
 ...[-1,1].flatMap(s=>[blob(coat,s*.1,.26,0,.07,.16,.04,new T.ConeGeometry(1,1,16)),blob(pink,s*.1,.25,.022,.042,.11,.03,new T.ConeGeometry(1,1,16)),
  blob(0xb7d94c,s*.07,.14,.145,.034,.034,.02),blob(0x111111,s*.071,.14,.162,.009,.027,.008),
  ...[-1,0,1].map(k=>blob(white,s*.13,.062+k*.018,.16,.075,.0015,.0015))])])
const tail=coat=>mergeGeometries([blob(coat,0,0,0,1,1,1,new T.TubeGeometry(new T.CatmullRomCurve3(
 [[0,0,-.06],[0,-.05,-.25],[0,.05,-.42],[0,.28,-.48],[0,.45,-.4]].map(p=>new T.Vector3(...p))),32,.035,10)),blob(white,0,.45,-.4,.042,.055,.042)])
function hang(model,name,geometry){
 const item=new T.Mesh(geometry,fur),bone=model.getObjectByName(name)
 item.castShadow=item.receiveShadow=item.userData.streetLight=true
 model.add(item);model.updateMatrixWorld(true)
 item.position.copy(model.worldToLocal(bone.getWorldPosition(new T.Vector3())))
 bone.attach(item)
}
// Turns one walker into a cat. The body keeps its bones, so walking and hits work as before.
export function catify(model,index){
 const coat=colors.coats[index]
 model.traverse(o=>{
  if(/^(Eyes|Eyebrows|Hair_)/.test(o.name))o.visible=false
  if(['Shirt','Trousers','Head','Hands'].includes(o.name)){o.material.map=null;o.material.color.setHex(coat)}
 })
 hang(model,'DEF-head',head(coat));hang(model,'DEF-hips',tail(coat))
}
// The sound of a meow, made in code: a tone that rises and falls while the mouth opens and closes.
export function meow(context){
 const rate=context.sampleRate,n=Math.floor(rate*.8),buffer=context.createBuffer(1,n,rate),out=buffer.getChannelData(0)
 for(let i=0,phase=0;i<n;i++){
  const u=i/n,open=Math.sin(Math.PI*u)
  phase+=2*Math.PI*(430+330*Math.sin(Math.PI*u**.6))/rate
  out[i]=.3*Math.sqrt(open)*(Math.sin(phase)+.6*open*Math.sin(2*phase)+.4*open*open*Math.sin(3*phase))
 }
 return buffer
}
