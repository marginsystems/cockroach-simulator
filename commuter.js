import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

const V=T.Vector3,Q=T.Quaternion
const cloth=0x273548
function material(color,roughness=.8,metalness=0){
 return new T.MeshStandardMaterial({color,roughness,metalness})
}
function part(parent,geometry,mat,x,y,z){
 const item=new T.Mesh(geometry,mat)
 item.position.set(x,y,z)
 item.castShadow=item.receiveShadow=true
 item.userData.streetLight=true
 parent.add(item)
 return item
}

export function suit(model){
 const shirt=model.getObjectByName('Shirt')
 const jacket=shirt.material=material(cloth)
 // Cut the lapels, shirt front and tie in the jacket's rest coordinates.
 jacket.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 garment;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n garment=position;')
   s.fragmentShader='varying vec3 garment;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     float across=abs(garment.x), h=garment.y;
     float opening=.32*(h-1.21);
     if(garment.z>.027 && h>1.17 && h<1.53){
       if(across<opening)diffuseColor.rgb=vec3(.83,.87,.89);
       if(across<min(opening,.021-.01*smoothstep(1.27,1.48,h))&&h<1.5)
         diffuseColor.rgb=vec3(.41,.024,.028);
       if(across>opening && across<opening+.048 && h>1.21 && h<1.49)
         diffuseColor.rgb*=1.67;
     }
   `)
 }
 model.getObjectByName('Trousers').material=material(0x222d40)
 const wool=material(cloth),white=material(0xe5e5e3)
 for(const side of ['R','L']){
   for(const [bone,length,r1,r2] of [['upper_arm',.26,.077,.061],['forearm',.234,.063,.045]]){
     const limb=model.getObjectByName('DEF-'+bone+side)
     part(limb,new T.CylinderGeometry(r2,r1,length+.035,16),wool,0,length*.5,0)
     part(limb,new T.SphereGeometry(r1,16,10),wool,0,0,0)
     if(bone==='forearm')part(limb,new T.CylinderGeometry(.042,.044,.025,16),white,0,.254,0)
   }
 }
 // Fold the existing finger chains around the handle.
 for(const finger of ['index','middle','ring','pinky']){
   for(const joint of ['01','02','03']){
     model.getObjectByName('DEF-f_'+finger+joint+'R').rotateX(joint==='01'?.62:1.02)
   }
 }
 const bag=new T.Group()
 bag.name='Briefcase'
 model.add(bag)
 const hide=material(0x753a20,.44),edge=material(0x301a13,.45),brass=material(0xe3ab58,.27,.78)
 const box=(w,h,d,r,m,x,y,z)=>part(bag,new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z)
 box(.118,.305,.436,.019,hide,0,-.225,0)
 box(.122,.013,.435,.005,edge,0,-.134,0)
 box(.025,.023,.147,.01,edge,0,0,0)
 for(const side of [-1,1]){
   box(.022,.079,.018,.006,edge,0,-.04,side*.066)
   box(.044,.019,.037,.004,brass,0,-.073,side*.066)
   box(.13,.306,.021,.007,edge,0,-.224,side*.132)
   box(.136,.048,.03,.005,brass,0,-.136,side*.132)
   box(.111,.02,.056,.006,edge,0,-.374,side*.174)
 }
}

// Keep the carrying arm long while the free arm follows the captured run.
// Aim each bone in model space, then hang the load under the palm.
export function grip(model){
 const bone=n=>model.getObjectByName('DEF-'+n+'R')
 const upper=bone('upper_arm'),lower=bone('forearm'),hand=bone('hand')
 const bag=model.getObjectByName('Briefcase')
 const inverse=new Q(),parent=new Q(),dir=new V(),axis=new V(0,1,0),base=new Q()
 const local=new T.Matrix4()
 function aim(b,x,z){
   b.parent.getWorldQuaternion(parent)
   dir.set(x,-1,z).normalize()
   base.setFromUnitVectors(axis,dir)
   b.quaternion.copy(parent.invert()).multiply(inverse).multiply(base)
 }
 return cycle=>{
   const swing=Math.sin((cycle+.085)*Math.PI*2)
   model.getWorldQuaternion(inverse)
   aim(upper,-.29,.24*swing-.075)
   aim(lower,-.16,.29*swing+.2)
   hand.quaternion.identity()
   local.copy(model.matrixWorld).invert()
   hand.updateWorldMatrix(true,false)
   bag.position.set(0,.125,0).applyMatrix4(hand.matrixWorld).applyMatrix4(local)
   bag.rotation.x=-.15*swing
   bag.rotation.z=-.05
 }
}
