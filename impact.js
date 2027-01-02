import * as T from 'three'

// Rounded support patch in street coordinates. Leave the shell on the far
// side of a glancing strike intact, with a ridge just outside the sole.
export function pressure(x,z,hit){
 const dx=Math.max(0,Math.abs(x-hit.x)-hit.length+.016)
 const dz=Math.max(0,Math.abs(z-hit.z)-hit.width+.016)
 return 1-T.MathUtils.smoothstep(Math.hypot(dx,dz),.008,.034)
}

// Ease the shell out from under a sole that slides, the short way round and at most `reach` at a time.
// It ends with its nose at the edge of the shoe.
export function shove(p,hit,reach){
 const dx=p.x-hit.x,dz=p.z-hit.z
 const x=hit.length+.036-Math.abs(dx),z=hit.width+.036-Math.abs(dz)
 if(x<=0||z<=0)return
 if(z<x)p.z+=(dz<0?-1:1)*Math.min(z,reach)
 else p.x+=(dx<0?-1:1)*Math.min(x,reach)
}

export function imprint(scene,bug){
 const skin=bug.getObjectByProperty('isSkinnedMesh',true)
 const geometry=skin.geometry.clone(),vertices=new T.BufferAttribute(new Float32Array(geometry.attributes.position.count*3),3)
 geometry.setAttribute("position",vertices)
 geometry.setAttribute("normal",new T.BufferAttribute(new Float32Array(vertices.count*3),3))
 geometry.deleteAttribute("tangent")
 geometry.deleteAttribute("skinIndex")
 geometry.deleteAttribute("skinWeight")
 const dent=new T.Mesh(geometry,skin.material)
 dent.castShadow=dent.receiveShadow=true
 dent.visible=dent.frustumCulled=false
 dent.updateMatrix();dent.matrixAutoUpdate=false
 scene.add(dent)
 const from=new Float32Array(vertices.count*3),to=from.slice(),v=new T.Vector3()
 let previous
 function stamp(hit,p){
   // Snapshot the current gait in metres, including the heading and legs.
   bug.parent.updateMatrixWorld(true)
   dent.position.copy(p)
   dent.updateMatrix()
   for(let i=0;i<vertices.count;i++){
     skin.getVertexPosition(i,v).applyMatrix4(skin.matrixWorld)
     const weight=pressure(v.x,v.z,hit)
     v.sub(p).toArray(from,i*3)
     const spread=weight*(1-weight)
     v.x+=weight*hit.sign*.003+v.x*(.18*weight+.4*spread)
     v.z+=v.z*(.12*weight+.28*spread)
     v.y=Math.max(.00025,v.y*(1-.94*weight)+.003*spread)
     v.toArray(to,i*3)
   }
   previous=-1
   bug.visible=false;dent.visible=true
 }
 function animate(flat){
   if(!dent.visible||previous===flat)return
   previous=flat
   for(let i=0;i<from.length;i++)vertices.array[i]=from[i]+flat*(to[i]-from[i])
   vertices.needsUpdate=true
   geometry.computeVertexNormals()
 }
 return {stamp,animate,reset(){bug.visible=true;dent.visible=false}}
}
