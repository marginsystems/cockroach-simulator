import * as T from 'three'
import foot from './foot.json' with {type:'json'}

// MPFB left foot, mirrored about the ankle for the opposite shoe.
// Coordinates are millimetres in the same neutral frame as the closed shoes.
export function seatFoot(y,z){
 // Rotate the hindfoot about the ball, flex the toes back onto the flat
 // forepart and blend into an upright tibia above the ankle (millimetres).
 const pitch=Math.atan2(61,129)*(1-T.MathUtils.smoothstep(z,80,126))
 const calf=T.MathUtils.smoothstep(y,53,103)
 const c=Math.cos(pitch),s=Math.sin(pitch)
 const depth=110+(z-110)*c-y*s
 // Seat the heel in the cup and follow the curved shank into the toe box.
 const arch=11*Math.exp(-(((depth-69)/34)**2))
 const height=4+y*c+(110-z)*s-arch-3*(1-T.MathUtils.smoothstep(depth,0,35))
 return [T.MathUtils.lerp(height,y+55,calf),T.MathUtils.lerp(depth,z,calf)]
}
export function exposedFoot({side,skin,add,cord,last,accent,sole,rubber,heel}){
 const mesh=new T.BufferGeometry()
 const positions=[],nails=[],indices=foot.index.slice()
 // Tint the existing nail beds, retaining the mesh's individual toe profiles.
 const beds=[[-31,185,8,7],[-7,185,6,7],[11,176,5,6],[26,161,5,5],[39,151,4,5]]
 for(let i=0;i<foot.position.length;i+=3){
   const x=foot.position[i],y=foot.position[i+1],z=foot.position[i+2]
   let tint=0
   if(y>15&&z>144)for(const [cx,cz,w,d] of beds){
     const radius=Math.hypot((x-cx)/w,(z-cz)/d)
     tint=Math.max(tint,.39*(1-T.MathUtils.smoothstep(radius,.75,1.18)))
   }
   nails.push(tint)
   const calf=T.MathUtils.smoothstep(y,92,154)
   const [height,depth]=heel?seatFoot(y,z):[y+8,z]
   positions.push(side*(x+calf*13)*(1-.27*calf),height,depth*(1-.16*calf))
 }
 if(side<0)for(let i=0;i<indices.length;i+=3){
   const a=indices[i];indices[i]=indices[i+1];indices[i+1]=a
 }
 mesh.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 mesh.setAttribute('nail',new T.Float32BufferAttribute(nails,1))
 mesh.setIndex(indices);mesh.computeVertexNormals()
 add(mesh,skin,true)
 if(heel){
   // Separate heel tip and forefoot, with daylight under the instep.
   last([[-67,12,61,132],[-59,33,59,140],[-33,42,58,134],[0,45,49,115],
     [35,44,31,89],[79,47,9,58],[108,51,2,51],[142,51,2,44],
     [168,46,4,39],[196,32,9,35],[218,13,15,29],[223,3,19,24]],accent)
   last([[-65,18,57,63],[-48,37,55,61],[-10,41,49,55],[31,43,28,35],
     [78,46,6,12],[106,50,-4,4],[149,51,-4,4],[180,43,-2,7],[214,17,10,17],[223,2,17,20]],sole)
   add(new T.CylinderGeometry(10,6,59,16).translate(0,28,-48),accent)
   add(new T.CylinderGeometry(23,9,21,20).translate(0,50,-48),accent)
   add(new T.CylinderGeometry(7,7,4,16).translate(0,-2,-48),rubber)
   add(new T.CylinderGeometry(7.4,7.4,4,16).translate(0,3,-48),0xcba46e)
   // Fine ankle strap with a brass buckle on the outside.
   add(new T.TorusGeometry(39,4,8,32).rotateX(Math.PI/2).translate(0,145,0),accent)
   add(new T.BoxGeometry(4,11,15).translate(side*39,145,0),0xd2a560)
   return
 }
 const outline=[[-71,7],[-65,28],[-52,40],[-22,45],[26,45],[63,48],[106,55],[138,57],[167,53],[191,43],[203,28],[208,9]]
 for(const [lo,hi,color] of [[-4,2,rubber],[2,4,accent],[4,10,sole]]){
   last(outline.map(([d,w])=>{
     const bend=Math.max(0,d-184)*.12
     return [d,w,lo+bend,hi+bend]
   }),color)
 }
 // Toe post in the gap between the hallux and second toe.
 cord([[-16*side,7,165],[-16*side,29,162],[-14*side,39,150]],3.1,rubber)
 for(const s of [-1,1]){
   const path=[[-14*side,39,150],[s*17,49,124],[s*37,53,97],[s*46,39,73],[s*44,8,46]]
   cord(path,6.8,accent)
   cord(path.map(([x,y,z])=>[x+s*2,y+6.1,z]),1.05,sole)
 }
}
