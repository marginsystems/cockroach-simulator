import * as T from 'three'
import bones from './bones.json' with {type:'json'}
export function walking(buf){
 const values=new Float32Array(buf),stride=bones.length*4+13,n=values.length/stride,times=Array.from({length:n},(_,i)=>i/(n-1))
 const take=(offset,length)=>times.flatMap((_,i)=>Array.from(values.subarray(i*stride+offset,i*stride+offset+length)))
 return new T.AnimationClip('walk',1,[new T.VectorKeyframeTrack('DEF-hips.position',times,take(0,3)),...bones.map((name,i)=>new T.QuaternionKeyframeTrack(T.PropertyBinding.sanitizeNodeName(name)+'.quaternion',times,take(3+4*i,4)))])
}
export function prepare(root){
 root.traverse(o=>{o.name=o.name.replace(/^(man|woman)_/,'')})
 return root
}
