import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Uppers, trim, laces, midsole and tread. All shapes use millimetres in
// the neutral foot's frame. Each pair is batched into one skinned draw.
const looks=[
 ['court',0xe5dccb,0xb7b1a3,0xfffaf0,0xe5dfcf,0x908372],
 ['high',0x97261f,0x211e23,0x241c1b,0xfaf2de,0x9b211d],
 ['hiker',0xaa6938,0x6b4020,0xfad975,0x82582e,0x382a23],
 ['track',0x183353,0xeeeada,0xf8f5ec,0xc89156,0x94562d],
 ['boot',0x312724,0x191517,0x241e18,0x4a392b,0x211d19],
 ['high',0xe4dfd4,0x234c84,0xf2eee3,0xf9f5ea,0x203962],
 ['track',0x2a634c,0xe6dfc5,0xeee5ce,0xe3d7ba,0x61412c],
 ['court',0xe5b5ac,0x862b43,0xeedbd6,0xefe6da,0xb29081],
 ['oxford',0x281e1b,0x1b1513,0x342922,0x452d20,0x151212]
]
const cache=new Map()
const V=T.Vector3
function build(shoe,female,index){
 const [style,upper,accent,lace,sole,rubber]=looks[index]
 const heavy=style==='boot'||style==='hiker',high=style==='high'
 const parts=[],indices=[],weights=[]
 for(const side of [-1,1]){
   const bone=shoe.skeleton.bones.findIndex(b=>b.name==='DEF-foot'+(side<0?'R':'L'))
   const x=side*(female?111:91),z=female?-77:-88
   function add(geo,color){
     geo.scale(female?.93:1,1,female?.94:1).translate(x,0,z).scale(.001,.001,.001)
     geo.deleteAttribute('uv')
     const colors=[],c=new T.Color(color)
     for(let i=0;i<geo.attributes.position.count;i++){
       colors.push(c.r,c.g,c.b)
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
   const shape=[[-71,14],[-67,38],[-54,51],[-30,55],[10,54],[55,51],[95,56],[135,60],[167,57],[192,48],[207,32],[215,8]]
   const base=heavy?26:style==='oxford'?13:style==='track'?15:21
   last(shape.map(([d,w])=>[d,w+1,heavy?3:-4+Math.max(0,d-165)*.17,10+Math.max(0,d-165)*.13]),rubber)
   last(shape.map(([d,w])=>[d,w+2,4+Math.max(0,d-165)*.15,base+Math.max(0,d-165)*.13]),sole)
   last(shape.map(([d,w])=>[d,w+2,base-4+Math.max(0,d-165)*.13,base-2+Math.max(0,d-165)*.13]),heavy?0xe7b460:rubber)
   if(heavy){
     for(let d=-55;d<200;d+=17){
       if(style==='boot'&&d>16&&d<68)continue
       const width=d>170?86:d<0?94:104
       add(new T.BoxGeometry(width,11,12).translate(0,1.5,d),rubber)
     }
   }
   const h=heavy?134:high?118:94
   last([[-68,19,14,h-14],[-60,45,13,h],[-31,53,12,h+9],[12,54,11,h+6],[48,51,11,96],[84,53,12,75],[120,56,12,59],[162,54,13,52],[193,43,17,46],[210,24,22,39],[213,7,24,34]],upper)
   // Reinforced heel counter and a double row of stitching.
   last([[-70,20,21,h-18],[-63,46,19,h-10],[-47,54,18,h-16],[-27,55,18,h-27],[-10,55,18,38]],accent)
   for(const s of [-1,1]){
     cord([[s*48,h-10,-62],[s*55,h-17,-46],[s*56,h-29,-26],[s*56,34,-10]],.95,lace)
   }
   if(heavy||high){
     const rise=style==='boot'?216:heavy?165:137
     last([[-73,22,55,rise-6],[-63,52,51,rise],[-28,65,61,rise+2],[19,67,68,rise],[54,55,73,rise-4],[60,22,86,rise-12]],upper)
     last([[-76,22,rise-28,rise-3],[-65,55,rise-24,rise+3],[-20,69,rise-22,rise+6],[21,71,rise-23,rise+3],[56,59,rise-22,rise],[63,20,rise-30,rise-8]],accent)
     add(new T.BoxGeometry(21,38,7).translate(0,rise-1,-74),accent)
   }
   for(const s of [-1,1]){
     const line=shape.slice(1,-1).map(([d,w])=>[s*(w+1),base-7+Math.max(0,d-165)*.13,d])
     cord(line,.86,heavy?0xf9c574:0x9f927f)
     if(style==='track'){
       for(let d=26;d<80;d+=22)cord([[s*53,20,d],[s*52,44,d-13],[s*50,69,d-29]],6,accent)
     }else if(!heavy){
       cord([[s*48,65,-46],[s*55,50,-5],[s*52,34,60],[s*55,58,91]],5,accent)
       cord([[s*49,69,-46],[s*56,57,-5],[s*53,41,60],[s*56,64,91]],.85,lace)
     }
   }
   cord([[-56,base,142],[-55,43,145],[-41,53,147],[0,56,150],[41,53,147],[55,43,145],[56,base,142]],1.6,accent)
   if(style!=='boot'){
     for(let i=0;i<6;i++){
       const d=116-i*12,y=62+i*6.5
       for(const s of [-1,1]){
         cord([[s*32,y-4,d],[0,y+4,d-5],[-s*32,y+2,d-11]],2.6,lace)
         add(new T.SphereGeometry(4,8,5).translate(s*32,y-4,d),heavy?0xbb8a42:accent)
       }
     }
   }
 }
 const geometry=mergeGeometries(parts)
 geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4))
 geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
 return geometry
}
export function fit(shoe,female,index){
 const key=index+':'+female
 if(!cache.has(key))cache.set(key,build(shoe,female,index))
 shoe.geometry=cache.get(key)
 shoe.material=new T.MeshStandardMaterial({vertexColors:true,roughness:index===8?.29:looks[index][0]==='boot'?.39:.62})
 shoe.material.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 boot;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nboot=position;')
   s.fragmentShader='varying vec3 boot;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec3 q=fract(floor(boot*1460.)*.1031);
     q+=dot(q,q.yxz+33.33);
     float grain=fract((q.x+q.y)*q.z);
     float fine=1.-smoothstep(.0004,.002,length(fwidth(boot)));
     float side=abs(boot.x);
     vec2 panel=vec2(boot.z+boot.y*.24,boot.y);
     float crease=sin(boot.z*318.+sin(boot.y*161.)+.5*sin(side*126.));
     float worn=smoothstep(.022,.039,boot.y)*(1.-smoothstep(.048,.10,boot.y));
     diffuseColor.rgb*=1.+.52*(grain-.5)*fine+.067*crease*worn;
     float seam=abs(boot.y-.030-.004*sin(boot.z*33.));
     float stitch=(1.-smoothstep(.00045,.0012,seam))*smoothstep(-.65,-.4,sin(panel.x*1120.));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.63,.51,.34),stitch*.73*fine);
     vec2 vent=fract(boot.xz*118.)-.5;
     float holes=(1.-smoothstep(.10,.19,length(vent)))*smoothstep(.04,.05,boot.y)*smoothstep(.028,.04,boot.z);
     diffuseColor.rgb*=1.-.76*holes*fine;
     diffuseColor.rgb*=mix(vec3(.52,.43,.36),vec3(1.),smoothstep(.001,.024,boot.y+.005*grain));
   `)
 }
}

export function tuck(trousers,female,index){
 const tall=['boot','hiker','high'].includes(looks[index][0])
 const geometry=trousers.geometry=trousers.geometry.clone()
 const a=geometry.attributes.position
 for(let i=0;i<a.count;i++){
   const x=a.getX(i),y=a.getY(i),z=a.getZ(i)
   const taper=(tall?.56:.24)*(1-T.MathUtils.smoothstep(y,tall?.13:.07,tall?.27:.12))
   a.setXYZ(i,T.MathUtils.lerp(x,Math.sign(x)*(female?.111:.091),taper),y,T.MathUtils.lerp(z,female?-.077:-.088,taper))
 }
}
