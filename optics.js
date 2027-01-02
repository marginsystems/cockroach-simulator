import * as T from 'three'
import {FXAAShader} from 'three/addons/shaders/FXAAShader.js'

// Color and depth must agree on the sample count. Never supersize both
// HDR targets on phones. Filter the full-size composite there instead.
export function smoothing(look,color,depth){
 const common=n=>color.includes(n)&&depth.includes(n)
 if(common(look.samples))return {samples:look.samples,scale:1,fxaa:false}
 if(look.phone)return {samples:common(2)?2:0,scale:1,fxaa:true}
 return {samples:0,scale:2,fxaa:false}
}

// Reflect the rolled camera about the street. The water shader flips Y on read.
export function reflectCamera(camera,mirror,dir){
 mirror.copy(camera);mirror.position.y*=-1
 camera.getWorldDirection(dir);dir.y*=-1
 mirror.up.setFromMatrixColumn(camera.matrixWorld,1)
 mirror.up.x*=-1;mirror.up.z*=-1
 mirror.lookAt(dir.add(mirror.position))
}

export function optics(canvas,scene,camera,look){
 const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',alpha:false})
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.shadowMap.autoUpdate=false
 const gl=renderer.getContext()
 const counts=format=>gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES)
 const {samples,scale,fxaa}=smoothing(look,counts(gl.RGBA16F),counts(gl.DEPTH_COMPONENT24))
 const mirror=new T.PerspectiveCamera(),reflection=new T.WebGLRenderTarget(1,1,{samples,type:T.HalfFloatType})
 scene.matrixAutoUpdate=false
 scene.matrixWorldNeedsUpdate=false
 scene.matrixWorldAutoUpdate=false
 reflection.resolveDepthBuffer=false
 const target=new T.WebGLRenderTarget(1,1,{samples,type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
 const post=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const uniforms={frame:{value:target.texture},depth:{value:target.depthTexture},pixel:{value:new T.Vector2()},speed:{value:0},focus:{value:.27},opening:{value:1}}
 const grade=new T.ShaderMaterial({uniforms,defines:{FILTER_EDGES:fxaa},depthTest:false,depthWrite:false,vertexShader:`
 varying vec2 vUv;
 void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`
 varying vec2 vUv;
 uniform sampler2D frame,depth;
 uniform vec2 pixel;
 uniform float speed,focus,opening;
 vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
 void main(){
 vec2 p=vUv-.5;
 float r=dot(p,p);
 vec2 q=.5+p*(.962+.076*r);
 float z=texture2D(depth,q).x;
 float d=.004*65./(65.-z*(65.-.004));
 float farBlur=smoothstep(focus*1.6,focus*6.,d);
 float nearBlur=1.-smoothstep(focus*.26,focus*.74,d);
 float blur=(farBlur*(.72+opening*1.52)+nearBlur*2.5+smoothstep(.16,.47,r)*1.85)*pixel.y*1080.;
 vec3 c=texture2D(frame,q).rgb*2.;
 if(blur>.18||speed>.1){
 for(int i=0;i<10;i++){
 float f=float(i)+.5;
 vec2 off=vec2(cos(f*2.4),sin(f*2.4))*(sqrt(.1*f)*blur/1080.);
 off.x*=pixel.x/pixel.y;
 c+=texture2D(frame,q+off+p*r*speed*(f-5.)*.012).rgb;
 }
 c/=12.;
 }else c*=.5;
 c=film(c*vec3(.97,.97,1.01));
 c=mix(vec3(dot(c,vec3(.213,.715,.072))),c,1.08);
 c*=1.-.47*smoothstep(.055,.55,r);
 gl_FragColor=vec4(c,1.);
 #ifdef FILTER_EDGES
 // FXAA reads perceptual luma. Store display values in a plain RGBA8 buffer.
 gl_FragColor=sRGBTransferOETF(gl_FragColor);
 #else
 #include <colorspace_fragment>
 #endif
 }`})
 const quad=new T.PlaneGeometry(2,2)
 post.add(new T.Mesh(quad,grade))
 const composite=fxaa?new T.WebGLRenderTarget(1,1,{depthBuffer:false}):null
 const edges=fxaa?new T.Mesh(quad,new T.ShaderMaterial({
   ...FXAAShader,depthTest:false,depthWrite:false,
   uniforms:{tDiffuse:{value:composite.texture},resolution:uniforms.pixel}
 })):null
 function resize(){
 const ratio=Math.min(devicePixelRatio,look.dpr)
 const w=Math.max(1,Math.round(innerWidth*ratio)),h=Math.max(1,Math.round(innerHeight*ratio))
 renderer.setSize(w,h,false);target.setSize(w*scale,h*scale)
 reflection.setSize(Math.ceil(w*scale*look.mirror),Math.ceil(h*scale*look.mirror))
 composite?.setSize(w,h)
 uniforms.pixel.value.set(1/w,1/h);camera.aspect=w/h;camera.updateProjectionMatrix()
 }
 resize();addEventListener('resize',resize)
 const dir=new T.Vector3()
 function draw(ground,focus,opening,speed){
 uniforms.focus.value=focus;uniforms.opening.value=opening;uniforms.speed.value=speed
 camera.updateProjectionMatrix();camera.updateMatrixWorld()
 reflectCamera(camera,mirror,dir)
 scene.updateMatrixWorld()
 // Both views use this frame's foot positions for the shadow pass.
 renderer.shadowMap.needsUpdate=true
 ground.visible=false
 try{renderer.setRenderTarget(reflection);renderer.render(scene,mirror)}
 finally{ground.visible=true;renderer.setRenderTarget(null)}
 renderer.setRenderTarget(target);renderer.render(scene,camera)
 renderer.setRenderTarget(composite);renderer.render(post,screen)
 if(edges){renderer.setRenderTarget(null);renderer.render(edges,screen)}
 }
 let disposed=false
 function dispose(){
 if(disposed)return
 disposed=true
 removeEventListener('resize',resize)
 reflection.dispose()
 target.depthTexture?.dispose()
 target.dispose()
 composite?.dispose()
 quad.dispose()
 grade.dispose()
 edges?.material.dispose()
 renderer.dispose()
 }
 return {renderer,draw,reflection,target,dispose}
}
