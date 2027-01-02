import {exposedFoot} from './open-shoes.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {colors} from './remix.config.js'

// Heights guide the trouser cuff above each imported shoe collar.
const collars=[.106,.141,.182,.115,.19,.231,.086,.106,.095]
const looks=['flip','pump','flip','pump']
export const styleCount=collars.length+looks.length
export const isPump=i=>looks[i-collars.length]==='pump'
const cache=new Map()
const V=T.Vector3
function build(shoe,female,index,skin){
 const style=looks[index-collars.length],[accent,sole,rubber]=colors.openShoes[index-collars.length]
 const parts=[],indices=[],weights=[]
 for(const side of [-1,1]){
   const bone=shoe.skeleton.bones.findIndex(b=>b.name==='DEF-foot'+(side<0?'R':'L'))
   const x=side*(female?111:91),z=female?-77:-88
   function add(geo,color,body=false){
     geo.scale(female?.93:1,1,female?.94:1).translate(x,0,z).scale(.001,.001,.001)
     geo.deleteAttribute('uv')
     const colors=[],c=new T.Color(color)
     const nail=geo.getAttribute('nail'),keratin=new T.Color(0xffdbc7)
     geo.deleteAttribute('nail')
     for(let i=0;i<geo.attributes.position.count;i++){
       const tone=body?.89+.11*T.MathUtils.smoothstep(geo.attributes.position.getY(i),.008,.052):1
       const tint=nail?nail.getX(i):0
       colors.push(T.MathUtils.lerp(c.r,keratin.r,tint)*tone,
         T.MathUtils.lerp(c.g,keratin.g,tint)*tone,T.MathUtils.lerp(c.b,keratin.b,tint)*tone)
       indices.push(bone,0,0,0)
       weights.push(1,0,0,0)
     }
     geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
     parts.push(geo)
   }
   function cord(points,r,c){
     const path=new T.CatmullRomCurve3(points.map(p=>new V(...p)))
     add(new T.TubeGeometry(path,Math.max(4,points.length*2),r,6,false),c)
   }
   // Each row describes a longitudinal station and its rounded cross-section.
   function last(rows,c){
     const pos=[],tri=[],n=24
     for(const [depth,width,bottom,top] of rows){
       const round=v=>Math.sign(v)*Math.abs(v)**.52
       for(let i=0;i<n;i++){
         const a=i*2*Math.PI/n
         pos.push(width*round(Math.cos(a)),(top+bottom+(top-bottom)*round(Math.sin(a)))*.5,depth)
         const j=pos.length/3-1,k=i===n-1?j-n+1:j+1
         if(j>=n)tri.push(j-n,k-n,j,j,k-n,k)
       }
     }
     const end=pos.length/3-n
     for(let i=1;i<n-1;i++)tri.push(0,i+1,i,end,end+i,end+i+1)
     const geo=new T.BufferGeometry()
     geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
     geo.setIndex(tri);geo.computeVertexNormals();add(geo,c)
   }
   exposedFoot({side,skin,add,cord,last,accent,sole,rubber,heel:style==='pump'})
 }
 const geometry=mergeGeometries(parts)
 geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4))
 geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
 return geometry
}
// One real-world scan, two feet, one skinned draw. Preserve the source UVs
// and normals. Mirroring one axis also reverses the winding of every face.
function pair(source,shoe,female){
 const needLocal=!!finishes[+source.name.slice(4)]
 const sides=[-1,1].map(side=>{
   const geo=source.geometry.clone()
   const bone=shoe.skeleton.bones.findIndex(b=>b.name==='DEF-foot'+(side<0?'R':'L'))
   if(bone<0)throw Error('Missing foot bone')
   if(needLocal)geo.setAttribute('localShoe',geo.attributes.position.clone())
   geo.scale(side*(female?.93:1),1,female?.94:1)
   geo.translate(side*(female?111:91),0,female?-77:-88).scale(.001,.001,.001)
   if(side<0){
     const t=geo.index.array
     for(let i=0;i<t.length;i+=3){
       const a=t[i];t[i]=t[i+1];t[i+1]=a
     }
   }
   const joints=new Uint16Array(geo.attributes.position.count*4)
   const weights=new Float32Array(joints.length)
   for(let j=0;j<joints.length;j+=4){joints[j]=bone;weights[j]=1}
   geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4))
   geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
   return geo
 })
 return mergeGeometries(sides)
}

// Material overrides are in the unmirrored scan's millimetre frame.
// Keep the tread and the wear in the photographed rubber.
const finishes=[
 `float luma=dot(diffuseColor.rgb,vec3(.3,.59,.11));
   float rubber=1.-smoothstep(20.,31.,foot.y);
   float lace=smoothstep(47.,64.,foot.y)*(1.-smoothstep(18.,34.,abs(foot.x)));
   float leather=.75+.22*sqrt(luma);
   diffuseColor.rgb=vec3(mix(mix(leather,.5+.5*luma,lace),.3+.8*luma,rubber));`,
 `float y=foot.y;
   if(y>21.&&abs(foot.x)>24.)diffuseColor.rgb=vec3(.22,.026,.022)*(.79+min(.32,diffuseColor.r*6.));
   if(foot.z< -52.&&y<22.)diffuseColor.rgb=vec3(.64);`,
 `if(foot.y<21.)diffuseColor.rgb=min(diffuseColor.rgb,vec3(.03));
   if(foot.y>78.&&foot.y<167.&&foot.z<80.&&abs(foot.x)>26.)
     diffuseColor.rgb=min(diffuseColor.rgb,vec3(.082,.04,.025));`,
 `if(foot.y<25.&&diffuseColor.r>diffuseColor.g*1.18)diffuseColor.rgb=vec3(.52);`,
 '', '', '', '', ''
]
const scanMaterials=new WeakMap(),openMaterials=[]
function openMaterial(index){
 const k=+isPump(index)
 return openMaterials[k]??=new T.MeshStandardMaterial({vertexColors:true,roughness:k?.35:.62})
}
function scanMaterial(source,index){
 const cached=scanMaterials.get(source)
 if(cached)return cached
 const material=source.material.clone()
 material.map.anisotropy=16
 for(const map of [material.normalMap,material.roughnessMap,material.aoMap])if(map)map.anisotropy=16
 const finish=finishes[index]
 if(finish){
   material.customProgramCacheKey=()=>'footwear-'+index
   material.onBeforeCompile=shader=>{
     shader.vertexShader='attribute vec3 localShoe; varying vec3 foot;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfoot=localShoe;')
     shader.fragmentShader='varying vec3 foot;\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n{'+finish+'}')
   }
 }
 scanMaterials.set(source,material)
 return material
}
export function fit(shoe,female,index,skin=0xcc9572,scans){
 const open=index>=collars.length
 const key=index+':'+female+':'+(open?skin:0)
 if(!cache.has(key)){
   if(open){
     cache.set(key,{geometry:build(shoe,female,index,skin),material:openMaterial(index)})
   }else{
     const source=scans.getObjectByName('scan'+index)
     cache.set(key,{geometry:pair(source,shoe,female),material:scanMaterial(source,index)})
   }
 }
 Object.assign(shoe,cache.get(key))
}

const tucked=new WeakMap()
export function tuck(trousers,female,index){
 const cropped=index>=collars.length
 const cuff=isPump(index)?.186:.133
 const height=collars[index]??cuff,tall=height>.13
 const base=trousers.geometry
 let byShape=tucked.get(base)
 if(!byShape)tucked.set(base,byShape=new Map())
 const key=(+female)+':'+(+cropped)+':'+height
 let geometry=byShape.get(key)
 if(!geometry){
   geometry=base.clone()
   const a=geometry.attributes.position
   for(let i=0;i<a.count;i++){
     const x=a.getX(i),y=a.getY(i),z=a.getZ(i)
     let hem=y
     if(cropped)hem=y+Math.max(0,cuff-y)*.91
     const taper=(tall?.56:.24)*(1-T.MathUtils.smoothstep(y,height*.7,height+.055))
     a.setXYZ(i,T.MathUtils.lerp(x,Math.sign(x)*(female?.111:.091),taper),hem,T.MathUtils.lerp(z,female?-.077:-.088,taper))
   }
   byShape.set(key,geometry)
 }
 trousers.geometry=geometry
}
