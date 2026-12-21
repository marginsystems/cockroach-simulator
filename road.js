import * as T from 'three'
export const pools=[[.015,-.348,.33,.172],[-.7,-1.21,.63,.38],[.48,-1.84,.48,.29],[.01,-2.58,.56,.22],[-.85,-3.5,.61,.53],[.59,-4.03,.86,.26],[-.17,-5.07,.51,.39],[.68,-5.95,.7,.49],[-.36,-6.42,.42,.21]]
export const wet=(x,z)=>pools.some(([a,b,w,h])=>((x-a)/w)**2+((z-b)/h)**2<.98)
export function street(scene,images,reflection){
 const [map,norm,arm,light]=images
 map.colorSpace=T.SRGBColorSpace
 for(let a of [map,norm,arm]){a.wrapS=a.wrapT=T.RepeatWrapping;a.anisotropy=16;a.repeat.set(61,61)}
 const base=new T.MeshStandardMaterial({map,normalMap:norm,normalScale:new T.Vector2(1.19,1.19),roughnessMap:arm,roughness:.74})
 const rings=Array.from({length:10},()=>new T.Vector4(0,0,-50,0))
 let slot=0
 const clock={value:0},res={value:new T.Vector2()}
 base.onBeforeCompile=s=>{
 Object.assign(s.uniforms,{atlas:{value:light},mirrorMap:{value:reflection.texture},pools:{value:pools.map(p=>new T.Vector4(...p))},rings:{value:rings},elapsed:clock,res})
 s.vertexShader='varying vec3 streetPos;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nstreetPos=(modelMatrix*vec4(transformed,1.)).xyz;')
 s.fragmentShader=`
 varying vec3 streetPos;
 uniform sampler2D atlas,mirrorMap;
 uniform vec4 pools[9],rings[10];
 uniform float elapsed;
 uniform vec2 res;
 `+s.fragmentShader.replace('#include <map_fragment>',`
 #include <map_fragment>
 vec2 pt=streetPos.xz;
 vec3 baked=texture2D(atlas,clamp((vec2(pt.x,-pt.y)+vec2(6.,3.))/12.,.166,.834)).rgb*1.4;
 float grit=diffuseColor.r*1.76; diffuseColor.rgb*=vec3(1.17,1.48,1.81);
 float weather=smoothstep(.063,.17,grit+.045*sin(pt.x*28.+pt.y*8.));
 float border=abs(abs(pt.x)-1.32);
 float zebra=abs(mod(pt.x+.3,1.2)-.6);
 float white= (1.-smoothstep(.214,.219,zebra+grit*.037))*step(.56,-pt.y)*step(-pt.y,6.4);
 float yellow=1.-smoothstep(.036,.04,abs(abs(pt.y+3.46)-3.56)+grit*.012);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.57,.54,.45)*(.52+grit*2.),white*weather);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.43,.045),yellow*weather);
 diffuseColor.rgb*=mix(vec3(.38,.52,.68),baked*1.11,.77);
 float edge=9.;
 for(int i=0;i<9;i++){vec4 pool=pools[i];edge=min(edge,length((pt-pool.xy)/pool.zw));}
 edge+=.042*sin(pt.x*61.+sin(pt.y*48.))+.064*cos(pt.y*39.+sin(pt.x*50.))+.34*(grit-.16);
 float wet=1.-smoothstep(.94,1.035,edge);
 diffuseColor.rgb*=.65+.32*smoothstep(1.,1.6,edge);
 `).replace('#include <roughnessmap_fragment>',`
 #include <roughnessmap_fragment>
 roughnessFactor=mix(max(.31,roughnessFactor),.18,wet);
 `).replace('#include <normal_fragment_maps>',`
 #include <normal_fragment_maps>
 normal=normalize(mix(normal,nonPerturbedNormal,.964*wet));
 `).replace('#include <opaque_fragment>',`
 if(wet>.001){
 vec2 distortion=vec2(sin(pt.y*170.+elapsed*2.+sin(pt.x*84.)),cos(pt.x*130.+elapsed))* .00064;
 float glint=0.;
 for(int j=0;j<10;j++){
 vec4 wave=rings[j];float age=elapsed-wave.z;
 if(age<.85){
 vec2 delta=pt-wave.xy;
 float t=length(delta)-age*wave.w;
 float height=sin(t*300.)*exp(-abs(t)*54.)*(1.-age/.85);
 distortion+=delta/(length(delta)+.0001)*height*.031;glint+=max(height,0.);
 }}
 vec2 uv=gl_FragCoord.xy/res;
 vec3 reflected=texture2D(mirrorMap,vec2(uv.x,1.-uv.y)+distortion).rgb;
 float fresnel=pow(1.-normalize(cameraPosition-streetPos).y,3.);
 outgoingLight=mix(outgoingLight,outgoingLight*.24+reflected*(.23+.68*fresnel)+vec3(glint*.26),wet);
 }
 #include <opaque_fragment>`)
 }
 const plane=new T.Mesh(new T.PlaneGeometry(60,60),base);plane.rotation.x=-Math.PI/2;plane.receiveShadow=true;scene.add(plane)
 return {plane,update(t,w,h){clock.value=t;res.value.set(w,h)},splash(x,z,t,big){rings[slot++%10].set(x,z,t,big?.42:.19)}}
}
