import {imprint} from './impact.js'
import {loadProbes,lightActors} from './probes.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {optics} from './optics.js'
import {street,wet} from './road.js'
import {crowd,shadows} from './crowd.js'
import {dress,waterFX} from './dressing.js'
import {soundtrack} from './audio.js'
import {gamepad} from './pad.js'
import {finish,personalPace,runClock} from './pace.js'
import {crossingHUD} from './hud.js'
import * as phone from './phone-pictures.js'
import {squashed,progress,crossed,arcadeTime} from './story.js'
import {player,crowd as people,light,cameras,sound as volume,texts} from './remix.config.js'

const $=selector=>document.querySelector(selector),V=T.Vector3,clamp=T.MathUtils.clamp
const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1,.004,65)
let display
const sound=soundtrack()
export async function load(asset,signal,look){
 try{display=optics($('#world'),scene,camera,look)}
 catch(cause){throw new Error('Could not start WebGL 2',{cause})}
 $('#sound').onclick=sound.toggle
 const loader=new GLTFLoader(new T.LoadingManager()).setMeshoptDecoder(MeshoptDecoder)
 loader.manager.setURLModifier(asset)
 const small=look.phone&&phone
 const model=async name=>{
   const response=await fetch(asset('./'+(small?'phone/':'')+name))
   if(!response.ok)throw new Error('Missing '+name)
   const parsed=await loader.parseAsync(await response.arrayBuffer(),'./')
   // The parser holds on to the whole file.
   return {scene:parsed.scene,animations:parsed.animations}
 }
 const textures=small?small.pictures(display.renderer,loader.manager):new T.TextureLoader()
 if(small)loader.setKTX2Loader(textures)
 const picture=name=>textures.loadAsync(asset(small?'./phone/'+name.replace('scans/','')+'.ktx2':'./'+name+'.webp'))
 let values
 try{
   values=await Promise.all([
     loadProbes(asset('./crossing.bin')),
     ...['scans/Diffuse','scans/nor_gl','scans/arm','light','scans/london'].map(picture),
     new HDRLoader().loadAsync(asset('./sky.hdr')),
     model('roach.glb'),model('civilians.glb'),model('footwear.glb'),
     fetch(asset('./walk.bin')).then(r=>{
       if(!r.ok)throw new Error('Walk data unavailable')
       return r.arrayBuffer()
     }),
     fetch(asset('./rush.bin')).then(r=>{if(!r.ok)throw Error('Run data unavailable');return r.arrayBuffer()}),
     model('chips.glb'),
     ...['food_apple_01','can_rusted','trashbag','street_lamp_01'].map(k=>model(k+'.gltf'))
   ])
 }finally{
   if(small)textures.dispose()
   asset.release?.()
 }
 signal.throwIfAborted()
 if(display.renderer.getContext().isContextLost())throw Error("WebGL context lost")
 await start(values,look,small,signal)
}
async function start([probes,map,norm,arm,bake,sky,hdr,insect,cast,footwear,motion,rush,...props],look,small,signal){
 sky.mapping=hdr.mapping=T.EquirectangularReflectionMapping
 sky.colorSpace=T.SRGBColorSpace
 scene.environment=small?small.skylight(display.renderer,hdr):hdr;scene.environmentIntensity=light.glow;scene.backgroundIntensity=light.sky
 scene.backgroundRotation.y=scene.environmentRotation.y=2.58
 if(small)small.backdrop(scene,sky)
 else scene.background=sky
 scene.fog=new T.FogExp2(light.fog,light.fogDensity)
 const sun=new T.DirectionalLight(light.sun,light.sunStrength)
 sun.castShadow=true;sun.shadow.mapSize.set(look.shadow,look.shadow)
 Object.assign(sun.shadow.camera,{left:-1.5,right:1.5,top:1.5,bottom:-1.5,near:.15,far:11})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.normalBias=.00085;sun.shadow.bias=-.00014;sun.shadow.radius=2
 const hemi=new T.HemisphereLight(0xb6d6ff,0xbba094,.59)
 hemi.updateMatrix();hemi.matrixAutoUpdate=false
 scene.add(sun,sun.target,hemi)
 const road=street(scene,[map,norm,arm,bake],display.reflection),shadow=shadows(scene),water=waterFX(scene)
 dress(scene,props.map(o=>o.scene),shadow)
 const p=new V(),body=new T.Group(),bug=insect.scene
 body.add(bug);scene.add(body);bug.scale.setScalar(player.size);bug.position.set(0,.0006,.016)
 bug.updateMatrix();bug.matrixAutoUpdate=false
 bug.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.material.metalness=.08;m.material.roughness=.82;m.material.color.setRGB(...player.tint)
 m.material.onBeforeCompile=s=>{
 s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
 #include <map_fragment>
 vec3 shell=diffuseColor.rgb;
 diffuseColor.rgb=vec3(shell.r*.69+shell.g*.11,shell.r*.147+shell.g*.48,shell.r*.043+shell.b*.51);
 `)
 }}})
 const anisotropy=Math.min(16,display.renderer.capabilities.getMaxAnisotropy())
 bug.traverse(o=>{
   if(o.isMesh)for(const map of [o.material.map,o.material.roughnessMap,o.material.normalMap]){
     if(map)map.anisotropy=anisotropy
   }
 })
 const strike=imprint(scene,bug)
 const mixer=new T.AnimationMixer(bug)
 mixer.clipAction(insect.animations[0]).play()
 const contact=shadow(.059,.09,.95)
 const rim=new T.PointLight(0xffdaae,.037,.35,2);scene.add(rim)
 let state='intro',t=0,elapsed=0,sim=0,shake=0,heading=Math.PI,bonus=-3,nearMisses=0,boost=0,cool=0,lastSplash=-1,wasWet=false,angle=0,mode=0,stage=1,record=0,stamp=0
 let vertical=0,impact=0,hitSide=1,arrival=0,closest=0,cause=''
 const keys=new Set(),input=new T.Vector2(),velocity=new T.Vector2(),stick=new T.Vector2()
 const controls=gamepad(),hud=crossingHUD(),reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const view=[...cameras[0],.011,.132]
 let race,best,notice='',viewUntil=0
 const target=new V(),eye=new V(),fruit=new V(0,.17,-finish),apple=new V(0,0,-finish),from=new V(),nibble=new V(),markerPoint=new V()
 const fx={
   dodge(){
     if(elapsed-bonus>.65){bonus=elapsed;nearMisses++;cool=0}
   },
   step(x,z,d){
     if(state!=='play')return
     shake=Math.max(shake,.003*Math.max(0,1-d/.72))
     sound.play('step',volume.step*Math.max(0,1-d/1.1),.73+Math.random()*.32,(x-p.x)*2)
   },
   splash(x,z,big,sign,width,roll){
     road.splash(x,z,t,big,big?Math.PI/2:heading,width)
     water.burst(x,z,big,sign,width,roll)
     if(roll||state!=='play')return
     const level=big?.16*Math.max(0,1-Math.hypot(x-p.x,z-p.z)/1.6):.34
     sound.play('splash',level,big?.74:1.4,(x-p.x)*2)
   }
 }
 const walkers=crowd(scene,cast.scene,motion,shadow,fx,rush,footwear.scene)
 const sightline={value:new T.Vector4()}
 lightActors(scene,probes,sightline)
 // Per crossing: the best time to the apple, and how close the best run came before the first win.
 const fallback=new Map()
 function saved(key){
   if(fallback.has(key))return fallback.get(key)
   try{return localStorage.getItem(key)}catch{return null}
 }
 function read(key){
   const n=Number(saved(key+stage))
   return Number.isFinite(n)&&n>0?n:0
 }
 function keep(key,value){
   const name=key+stage
   try{localStorage.setItem(name,String(value));fallback.delete(name)}
   catch{fallback.set(name,String(value))}
 }
 function readBest(){
   record=read('roach-best-');closest=read('roach-closest-')
   best=personalPace(saved('roach-pace-'+stage),record)
 }
 function choose(delta){
   if(state!=='intro'||delta<0&&stage===1||delta>0&&!record)return
   stage+=delta;readBest()
   $('#stages').hidden=stage===1&&!record
   $('#stageName').textContent='Crossing '+String(stage).padStart(2,'0')+(record?'  ·  '+record.toFixed(2)+' s':'  ·  New')
   $('#prev').disabled=stage===1
   $('#next').disabled=!record
 }
 choose(0)
 $('#prev').onclick=()=>choose(-1)
 $('#next').onclick=()=>choose(1)
 // Pointer ids can be negative on an iPhone, so null means that no finger holds the stick.
 const pad=$('#stick'),knob=pad.firstChild,world=$('#world')
 let finger=null,padRect=null
 function letGo(){finger=null;padRect=null;stick.set(0,0);knob.style.transform=''}
 const title=([white,gold])=>white+'<em>'+gold+'</em>'
 function screen(next){
 state=next;const playing=state==='play'
 $('#stages').hidden=true
 $('#view').hidden=!playing&&state!=='pause'
 for(const q of ['main','footer','#shade','#maker'])$(q).hidden=playing
 $('#maker').inert=playing
 $('#hud').hidden=$('#pause').hidden=!playing
 if(playing)return
 letGo();keys.clear()
 const win=next==='won',dead=next==='dead'
 $('#location').textContent='CROSSING '+String(stage).padStart(2,'0')+'   /   '+elapsed.toFixed(2)+' S'
 $('#title').innerHTML=title(dead?texts.dead:win?texts.won:texts.paused)
 $('#story').textContent=dead?cause:win?crossed(elapsed,record):texts.pauseStory
 $('#way').hidden=!dead
 if(dead){
   const left=p.distanceTo(apple),mark=$('#way b')
   $('#way i').style.transform='scaleX('+clamp(1-left/finish,0,1)+')'
   mark.hidden=!closest||!!record||left<closest
   mark.style.left=clamp(100*(1-closest/finish),0,99)+'%'
   $('#way span').textContent=progress(left,closest,record)
   if(!closest||left<closest)keep('roach-closest-',closest=left)
 }
 if(win&&(!record||elapsed<record)){
   keep('roach-best-',record=elapsed)
   keep('roach-pace-',race.save())
 }
 $('#again').hidden=dead
 $('#again').textContent=win?'Beat '+record.toFixed(2)+' s':'Restart'
 $('#label').textContent=dead?'Try again':win?'Next crossing':'Resume'
  $('#record').textContent=(record?'BEST   '+record.toFixed(2)+' S     /     ':'')+nearMisses+' CLOSE CALL'+(nearMisses===1?'':'S')
  // Last, so that a bridge that throws cannot leave the save and the panel stale.
  if(win)window.OWA?.score?.(...arcadeTime(stage,elapsed))
  }
 function begin(same=false){
 if(state==='arrive'||!same&&(state==='play'||state==='impact'))return
 if(state!=='pause'||same){
 strike.reset()
 if(state==='won'&&!same)stage++
 bonus=-3;nearMisses=0
 race=runClock();viewUntil=0;letGo()
 readBest();p.set(0,0,0);velocity.set(0,0);wasWet=false;lastSplash=-1;boost=cool=elapsed=shake=vertical=impact=arrival=angle=0;heading=Math.PI;sim=stage*.57+.28
 hud.reset()
 }
 stamp=performance.now()
 screen('play')
 }
 function jump(){
 if(state!=='play'||p.y>0||vertical>0)return
 vertical=player.jumpSpeed
 if(wasWet)fx.splash(p.x,p.z,false)
 sound.play('dash',.19,1.6)
 }
 $('#jump').onpointerdown=jump
 $('#jump').onclick=e=>{if(!e.detail)jump()}
 function dash(){
 if(cool>0||state!=='play')return
 boost=player.dashTime;cool=player.dashCooldown;sound.play('dash',.38)
 }
 function pause(){if(state==='play')screen('pause');else if(state==='pause')begin()}
 $('#pause').onclick=pause
 $('#boost').onpointerdown=dash
 $('#boost').onclick=e=>{if(!e.detail)dash()}
 function changeView(){
   mode=(mode+1)%cameras.length
   notice=['Chase','Ground','Overhead'][mode]+' view'
   viewUntil=elapsed+.95
   if(state==='pause')$('#story').textContent=notice+' · '+texts.pauseStory
 }
 $('#view').onclick=changeView
 $('#play').onclick=()=>begin()
 $('#again').onclick=()=>begin(true)
 $('#maker').onclick=e=>{if(window.OWA?.open){e.preventDefault();OWA.open(e.currentTarget.href)}}
 // A click with a pointer leaves no button focused, or the next key would light it up in the middle of a run.
 addEventListener('click',e=>{if(e.detail)document.activeElement?.blur()})
 addEventListener('pointerdown',()=>{sound.resume();hud.controller(false)})
 addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey)return
 if(e.code!=='KeyM')sound.resume()
 hud.controller(false)
 if(['Space','Enter'].includes(e.code)&&e.target.matches?.('button,a')){
   if(e.repeat)e.preventDefault()
   return
 }
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter'].includes(e.code))e.preventDefault()
 if(e.repeat)return
 if(e.code==='KeyM')sound.toggle()
 if(e.code==='KeyC')changeView()
 if(e.code==='KeyR'&&state!=='intro')begin(true)
 if(e.code==='ArrowLeft')choose(-1)
 if(e.code==='ArrowRight')choose(1)
 if(e.code==='Escape'||e.code==='KeyP')pause()
 if(e.code==='Enter'||e.code==='Space'&&state!=='play')begin()
 else if(e.code==='Space')dash()
 else if(e.code==='KeyJ')jump()
 keys.add(e.code)
 })
 addEventListener('keyup',e=>keys.delete(e.code))
 // A phone does not always say blur when the game goes out of sight.
 function away(){keys.clear();controls.reset();letGo();if(state==='play')screen('pause')}
 addEventListener('blur',away)
 addEventListener('contextmenu',e=>{if(e.pointerType==='touch')e.preventDefault()})
 function steer(e){
 const r=padRect??=pad.getBoundingClientRect()
 if(!r.width)return
 const half=r.width/2,reach=half*.76
 stick.set((e.clientX-r.left-half)/reach,(e.clientY-r.top-half)/reach).clampLength(0,1)
 knob.style.transform='translate('+stick.x*reach+'px,'+stick.y*reach+'px)'
 }
 // A touch can hit the canvas while the HUD is fading back in after a
 // restart. Give the stick a small margin for a thumb landing on its rim.
 addEventListener('pointerdown',e=>{
   if(finger!==null||state!=='play')return
   let r=null
   if(!pad.contains(e.target)){
     if(e.pointerType!=='touch'||e.target!==world)return
     r=pad.getBoundingClientRect()
     if(!r.width||Math.hypot(e.clientX-r.x-r.width/2,e.clientY-r.y-r.height/2)>r.width/2+12)return
   }
   padRect=r??pad.getBoundingClientRect()
   finger=e.pointerId;pad.setPointerCapture(finger);steer(e)
 })
 pad.onpointermove=e=>{if(e.pointerId===finger)steer(e)}
 pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{if(e.pointerId===finger)letGo()}
 const down=(a,b)=>Number(keys.has(a)||keys.has(b))
 function step(dt){
 const playing=state==='play'
 if(state==='impact'){
   impact+=dt
   dt*=.22+.78*T.MathUtils.smoothstep(impact,.18,.61)
   mixer.update(dt*.22*Math.exp(-impact*3))
   if(impact>=1.48)screen('dead')
 }
 t+=dt;sim+=dt;shake*=Math.exp(-dt*13)
 if(playing){
 elapsed+=dt;cool=Math.max(0,cool-dt);boost=Math.max(0,boost-dt)
 input.set(down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),down('KeyS','ArrowDown')-down('KeyW','ArrowUp')).add(stick).add(controls.move).clampLength(0,1)
 if(boost>0&&input.lengthSq()<.01)input.y=-1
 if(input.lengthSq()>.01){
 const goal=Math.atan2(input.x,input.y)
 heading+=Math.atan2(Math.sin(goal-heading),Math.cos(goal-heading))*(1-Math.exp(-dt*22))
 }
 input.multiplyScalar(boost>0?player.dashSpeed:wasWet?player.waterSpeed:player.runSpeed)
 velocity.lerp(input,1-Math.exp(-dt*(boost>0?45:23)))
 p.x=clamp(p.x+velocity.x*dt,-1.22,1.22);p.z=clamp(p.z+velocity.y*dt,-6.84,.03)
 if(vertical!==0||p.y>0){
   vertical-=player.gravity*dt
   p.y=Math.max(0,p.y+vertical*dt)
   if(!p.y){vertical=0;shake=.0016}
 }
 const waterHere=p.y===0&&wet(p.x,p.z)
 if(waterHere&&(!wasWet||velocity.length()>.09&&t-lastSplash>.12)){fx.splash(p.x,p.z,false);lastSplash=t}
 wasWet=waterHere
 mixer.update(dt*velocity.length()*2.65)
 }else if(state==='intro'){heading=2.48+.07*Math.sin(t*.76);mixer.update(dt*.032)}
 else if(state==='arrive'||state==='won'){
 // The clock has stopped. Run the last few centimetres, up to the apple itself.
 arrival+=dt
 const near=T.MathUtils.smoothstep(arrival,0,.5),goal=Math.atan2(-p.x,-finish-p.z)
 p.lerpVectors(from,nibble,near)
 heading+=Math.atan2(Math.sin(goal-heading),Math.cos(goal-heading))*(1-Math.exp(-dt*12))
 velocity.multiplyScalar(Math.exp(-dt*9))
 mixer.update(dt*(.032+1.2*(1-near)))
 if(state==='arrive'&&arrival>.9)screen('won')
 }
 const {x,z}=p
 const hit=walkers.advance(sim,p,playing,1+Math.min(people.fastest,(stage-1)*people.stageFaster))
 if(playing)race.step(-p.z,elapsed)
 // Camera response in seconds, independent of how often the display refreshes.
 angle=T.MathUtils.damp(angle,reduced.matches?0:velocity.x*.11,8.36,dt)
 const change=reduced.matches?1:1-Math.exp(-dt*16)
 for(let i=0;i<3;i++)view[i]+=(cameras[mode][i]-view[i])*change
 view[3]+=((mode===1?.033:.011)-view[3])*change
 view[4]+=((mode===2?.184:.132)-view[4])*change
 // A shoe that shoves the roach aside also takes the speed out of its stride.
 const brake=Math.exp(-dt*60)
 if((p.x-x)*velocity.x<0)velocity.x*=brake
 if((p.z-z)*velocity.y<0)velocity.y*=brake
 water.tick(dt)
 if(playing&&hit){
   cause=squashed(hit,{wet:wasWet,moving:velocity.length()>.15})
   state='impact';impact=0;hitSide=hit.sign;shake=.014
   boost=vertical=p.y=0;velocity.set(0,0)
   $('#hud').hidden=$('#pause').hidden=$('#view').hidden=true
   sound.play('smash',volume.smash)
   body.position.copy(p);body.rotation.set(0,heading,0)
   strike.stamp(hit,p)
 }
 else if(playing&&p.distanceTo(apple)<.143){
   state='arrive';boost=vertical=0;from.copy(p)
   nibble.copy(p).setY(0).sub(apple).setLength(.09).add(apple)
   $('#hud').hidden=$('#pause').hidden=$('#view').hidden=true
 }
 }
 
 const hudState={p,remaining:0,elapsed:0,cool:0,bonus:0,race:null,best:null,first:false,wet:false,point:markerPoint,warning:walkers.warning,notice:''}
 function render(){
 const intro=state==='intro',moving=state==='play'&&velocity.length()>.04
 sound.update(moving&&!p.y,state==='arrive'?'won':state)
 const flat=T.MathUtils.smoothstep(impact,0,.114)
 const reveal=T.MathUtils.smoothstep(impact,.42,1.36)
 strike.animate(flat)
 body.position.copy(p)
 body.rotation.set(-vertical*.18,heading,0,'YXZ')
 contact.material.opacity=.95*Math.exp(-p.y*21)
 contact.position.set(p.x,.00065,p.z);contact.rotation.y=heading
 rim.position.set(p.x+.07,p.y+.08,p.z-.049)
 sun.target.position.copy(p);sun.position.set(p.x-2.9,p.y+3.65,p.z-4.5)
 road.update(t,display.target.width,display.target.height)
 if(intro){
 const a=.28+.105*Math.sin(t*.29)
 eye.set(Math.sin(a)*.143,.066+Math.sin(t*.42)*.003,Math.cos(a)*(innerWidth>innerHeight?.143:.23))
 target.set(innerWidth>innerHeight?-.054:0,innerWidth>innerHeight?.024:.111,.008)
 camera.fov=innerWidth>innerHeight?48:74
 }else{
 const height=view[0],back=view[1],fov=view[2],aim=view[3],ahead=view[4],kick=reduced.matches?0:boost
 const bob=reduced.matches?0:Math.sin(t*150)*shake+(moving?.0012*Math.sin(t*34):0)
 eye.set(p.x-angle,height+p.y*.74+reveal*.104+bob,p.z+back+kick*.12-reveal*.046)
 target.set(p.x+angle*.63+hitSide*.049*reveal,aim+p.y*.55,p.z-ahead*(1-reveal)+velocity.y*.031)
 camera.fov=fov+kick*37-reveal*16+5*flat*(1-reveal)
 // Let the opening glance take in the rush above the roach. Settle into
 // the normal chase angle as soon as the player leaves the starting spot.
 if(mode===0&&stage===1&&!reduced.matches){
   const glance=(1-T.MathUtils.smoothstep(elapsed,1.84,3.25))*
     (1-T.MathUtils.smoothstep(p.length(),.03,.41))*(1-flat)
   eye.y-=.044*glance
   eye.z+=.023*glance
   target.y+=.068*glance
   camera.fov+=9*glance
 }
 // Make room for the panel: the apple moves out from behind the text.
 const aside=T.MathUtils.smoothstep(arrival,.2,1.5)
 if(innerWidth>innerHeight)target.x-=.07*aside
 else{eye.z+=.14*aside;target.y+=.18*aside}
 }
 camera.position.copy(eye);camera.lookAt(target)
 if(!reduced.matches)camera.rotateZ(-angle*.4+shake*1.25*Math.sin(t*127))
 walkers.present(camera)
 const clear=state==='play'||state==='pause'
 sightline.value.set(p.x,p.y+.011,p.z,clear ? .054 : 0)
 road.clipMirror(camera)
 display.draw(road.plane,camera.position.distanceTo(p),intro?1:0,reduced.matches?0:boost*4.5)
 if(state==='play'){
 hudState.remaining=Math.hypot(p.x,p.z+finish)
 hudState.elapsed=elapsed;hudState.cool=cool;hudState.bonus=bonus
 hudState.race=race;hudState.best=best;hudState.first=stage===1&&!record
 hudState.wet=wasWet;markerPoint.copy(fruit).project(camera)
 hudState.notice=elapsed<viewUntil?notice:''
 hud.update(hudState)
 }
 }
 let raf=0,lost=false,dirtyResize=false,disposed=false
 function schedule(){
   if(raf||document.hidden||lost||disposed)return
   stamp=performance.now()
   raf=requestAnimationFrame(loop)
 }
 function halt(){
   if(!raf)return
   cancelAnimationFrame(raf)
   raf=0
 }
 function disposeScene(){
   const geometries=new Set(),materials=new Set(),textures=new Set(),skeletons=new Set()
   const collect=root=>root.traverse(o=>{
     if(o.geometry)geometries.add(o.geometry)
     if(o.isSkinnedMesh&&o.skeleton)skeletons.add(o.skeleton)
     const list=Array.isArray(o.material)?o.material:o.material?[o.material]:[]
     for(const m of list){
       materials.add(m)
       for(const v of Object.values(m))if(v?.isTexture)textures.add(v)
       if(m.uniforms)for(const u of Object.values(m.uniforms))if(u?.value?.isTexture)textures.add(u.value)
     }
   })
   collect(scene)
   walkers.forEachModel(collect)
   for(const tex of [scene.environment,scene.background,probes.streetDirection.value,probes.streetColor.value,bake,sky]){
     if(tex?.isTexture)textures.add(tex)
   }
   for(const s of skeletons)s.dispose()
   for(const g of geometries)g.dispose()
   for(const m of materials)m.dispose()
   for(const tex of textures)tex.dispose()
 }
 function loop(now){
 raf=0
 if(document.hidden||lost||disposed)return
 const g=controls.poll(document.hasFocus()&&!document.hidden)
 if(g.used)hud.controller(true)
 else if(!g.connected)hud.controller(false)
 if(g.select)choose(g.select)
 if(g.start)pause()
 else if(state==='play'){
   if(g.a)jump()
   if(g.xButton)dash()
   if(g.yButton)changeView()
 }else if(g.a)begin()
 else if(g.xButton&&(state==='won'||state==='pause'))begin(true)
 else if(g.yButton&&state==='pause')changeView()
 const dt=clamp((now-stamp)*.001,0,.085);stamp=now
 if(state!=='pause'){
 // A controller can resume inside this frame. Do not re-test a planted
 // foot at exactly the paused timestamp or it can lose its slide history.
 const count=Math.ceil(dt/.016)
 if(!count&&state==='play'&&!elapsed)step(0)
 for(let i=0;i<count;i++)step(dt/count)
 render()
 }else{sound.update(false,state)}
 if(!document.hidden&&!lost&&!disposed)raf=requestAnimationFrame(loop)
 }
 function onResize(){
   if(finger!==null)padRect=pad.getBoundingClientRect()
   if(document.hidden||lost||disposed){dirtyResize=true;return}
   render()
 }
 function onVisibility(){
   if(document.hidden){
     away();halt();sound.suspend()
   }else if(!lost&&!disposed){
     sound.resume()
     if(dirtyResize){dirtyResize=false;render()}
     schedule()
   }
 }
 const canvas=display.renderer.domElement
 function onContextLost(e){
   e.preventDefault()
   lost=true;away();halt();sound.suspend()
 }
 function onContextRestored(){
   if(small)return
   lost=false
   if(disposed||document.hidden)return
   sound.resume()
   if(dirtyResize){dirtyResize=false;render()}
   else if(state==='pause'||state==='intro'||state==='dead'||state==='won')render()
   schedule()
 }
 function onPageHide(e){
   if(e.persisted){
     away();halt();sound.suspend()
     return
   }
   disposed=true
   halt()
   removeEventListener('resize',onResize)
   removeEventListener('blur',away)
   document.removeEventListener('visibilitychange',onVisibility)
   removeEventListener('pagehide',onPageHide)
   removeEventListener('pageshow',onPageShow)
   canvas.removeEventListener('webglcontextlost',onContextLost)
   canvas.removeEventListener('webglcontextrestored',onContextRestored)
   sound.dispose()
   disposeScene()
   display.dispose()
 }
 function onPageShow(e){
   if(disposed||lost)return
   sound.resume()
   if(e.persisted&&!document.hidden){
     if(dirtyResize){dirtyResize=false;render()}
     schedule()
   }
 }
 signal.throwIfAborted()
 if(display.renderer.getContext().isContextLost())throw Error('WebGL context lost')
 if(small)small.settle(display.renderer,scene,bake,sky)
 camera.updateProjectionMatrix();camera.updateMatrixWorld()
 display.renderer.setRenderTarget(display.target)
 let compiled
 try{compiled=display.renderer.compileAsync(scene,camera)}
 finally{display.renderer.setRenderTarget(null)}
 await compiled
 signal.throwIfAborted()
 if(display.renderer.getContext().isContextLost())throw Error('WebGL context lost')
 step(.01);render();$('#play').disabled=false;$('#label').textContent='Start crossing'
 const preview=$('#preview')
 preview.classList.add('ready')
 setTimeout(()=>preview.remove(),450)
 addEventListener('resize',onResize)
 document.addEventListener('visibilitychange',onVisibility)
 canvas.addEventListener('webglcontextlost',onContextLost)
 canvas.addEventListener('webglcontextrestored',onContextRestored)
 addEventListener('pagehide',onPageHide)
 addEventListener('pageshow',onPageShow)
 if(document.hidden){away();sound.suspend()}
 else schedule()
}
