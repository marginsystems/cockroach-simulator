import * as T from 'three'
import bones from './bones.json' with {type:'json'}
export function walking(buf){
 const values=new Float32Array(buf),stride=bones.length*4+13,n=values.length/stride,times=Array.from({length:n},(_,i)=>i/(n-1))
 const take=(offset,length)=>times.flatMap((_,i)=>Array.from(values.subarray(i*stride+offset,i*stride+offset+length)))
 return new T.AnimationClip('walk',1,[new T.VectorKeyframeTrack('DEF-hips.position',times,take(0,3)),...bones.map((name,i)=>new T.QuaternionKeyframeTrack(T.PropertyBinding.sanitizeNodeName(name)+'.quaternion',times,take(3+4*i,4)))])
}
export function prepare(root){
 root.traverse(o=>{
   o.name=o.name.replace(/^(man|woman)_/,'')
   if(o.isMesh&&o.morphTargetInfluences?.every(w=>w===0)){
     o.geometry.morphAttributes={}
     o.morphTargetInfluences=undefined
     o.morphTargetDictionary=undefined
   }
 })
 return root
}

// Retarget the captured gait against each rig's own neutral ankle, rather
// than assuming the two bind poses have the same foot-to-shin angle.
export function groundedWalk(root, bytes, running=false, stop=false) {
 if(running){
   // Rotate Neutral_FR to the right heel strike (frame 36 of 48).
   const src=new Float32Array(bytes),rotated=new Float32Array(src.length)
   const stride=src.length/49
   for(let i=0;i<=48;i++){
     const at=((i+36)%48)*stride
     rotated.set(src.subarray(at,at+stride),i*stride)
   }
   bytes=rotated.buffer
 }
 const clip=walking(bytes), mixer=new T.AnimationMixer(root)
 // Only the approach and departure use this clip. Ease leg and hip
 // tracks toward their neutral stance, keeping the arms down at midswing.
 const delta=t=>t-.032-Math.round(t-.032)
 const weight=t=>stop?1-T.MathUtils.smoothstep(Math.abs(delta(t)),.018,.32):0
 if(stop){
   for(const track of clip.tracks){
     const [name,prop]=track.name.split('.')
     const joint=root.getObjectByName(name)
     const stride=track.getValueSize()
     const ref=/arm|hand|shoulder/.test(name)
       ?new T.Quaternion().fromArray(track.values,Math.floor(track.times.length/2)*4)
       :joint[prop]
     const q=ref.clone()
     for(let i=0;i<track.times.length;i++){
       const w=weight(track.times[i])
       q.fromArray(track.values,i*stride)
       if(prop==='position')q.lerp(ref,w)
       else q.slerp(ref,w)
       q.toArray(track.values,i*stride)
     }
   }
 }
 const feet=['R','L'].map(side=>{
   const foot=root.getObjectByName('DEF-foot'+side), toe=root.getObjectByName('DEF-toe'+side)
   return {foot,toe,rest:foot.getWorldQuaternion(new T.Quaternion()),toeRest:toe.quaternion.clone(),
     ankle:foot.getWorldPosition(new T.Vector3()),positions:[],rotations:[]}
 })
 mixer.clipAction(clip).play()
 const times=Array.from({length:101},(_,i)=>i/100)
 for(const t of times){
   mixer.setTime(t%1)
   feet.forEach(({foot,rest,ankle,positions,rotations},k)=>{
     const u=(t+k*.5)%1
     const smooth=(a,b)=>T.MathUtils.smoothstep(u,a,b)
     // Heel strike, planted midstance, toe roll and relaxed swing.
     let pitch=running?-.12*(1-smooth(0,.07))+.86*smooth(.24,.51)-.98*smooth(.57,.94):-.16*(1-smooth(0,.11))+.56*smooth(.36,.63)-.72*smooth(.66,.91)
     let lift=running?.152*Math.sin(Math.PI*smooth(.32,1)):.052*Math.sin(Math.PI*smooth(.56,1))
     const w=weight(t)
     pitch*=1-w
     lift*=1-w
     const world=foot.getWorldPosition(new T.Vector3())
     const lever=pitch<0 ? -.067 : .204
     const sole=ankle.y+.004
     world.y=lift+sole*Math.cos(pitch)+lever*Math.sin(pitch)
     // Lock the midsole to the road while weight is on this leg.
     const stance=running?1-smooth(.29,.49)+smooth(.84,1):1-smooth(.39,.57)+smooth(.91,1)
     const plant=running?.236-1.5*(u>.84?u-1:u):.246-1.276478*(u>.91?u-1:u)
     world.z=T.MathUtils.lerp(world.z,plant+lever*(1-Math.cos(pitch))+sole*Math.sin(pitch),stance)
     if(w){
       world.x=T.MathUtils.lerp(world.x,ankle.x,w)
       // Feet settle slightly staggered. Subtract body travel so both
       // soles stay fixed during the last centimetres of deceleration.
       world.z=T.MathUtils.lerp(world.z,ankle.z+(k?-.048:.048)-1.276478*delta(t),w)
     }
     positions.push(...foot.parent.worldToLocal(world).toArray())
     const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),pitch).multiply(rest)
     rotations.push(...foot.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q).toArray())
   })
 }
 mixer.stopAllAction()
 for(const {foot,toe,positions,rotations,toeRest} of feet){
   clip.tracks=clip.tracks.filter(track=>![foot.name,toe.name].includes(track.name.split('.')[0]))
   clip.tracks.push(new T.VectorKeyframeTrack(foot.name+'.position',times,positions),
     new T.QuaternionKeyframeTrack(foot.name+'.quaternion',times,rotations),
     new T.QuaternionKeyframeTrack(toe.name+'.quaternion',[0,1],[...toeRest.toArray(),...toeRest.toArray()]))
 }
 return clip
}
