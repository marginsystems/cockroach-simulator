import * as T from 'three'
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js'

// These pictures stay packed on the graphics card. Each worker unpacks one at a time.
export const pictures=(renderer,manager)=>
 new KTX2Loader(manager).setTranscoderPath('./phone/basis/').setWorkerLimit(3).detectSupport(renderer)

// three.js would turn the wide backdrop into a cube six times its size. This reads the wide picture itself.
// The copy ends just below the horizon, where the road begins.
export function backdrop(scene,map){
 map.wrapS=T.RepeatWrapping
 const {width,height}=map.image
 const sky=new T.Mesh(new T.BoxGeometry(2,2,2),new T.ShaderMaterial({
   side:T.BackSide,depthTest:false,depthWrite:false,
   uniforms:{map:{value:map},turn:{value:scene.backgroundRotation.y},bright:{value:scene.backgroundIntensity},part:{value:height/(width/2)}},
   vertexShader:`
   varying vec3 way;
   uniform float turn;
   void main(){
     float c=cos(turn),s=sin(turn);
     way=vec3(c*position.x-s*position.z,position.y,s*position.x+c*position.z);
     gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
   }`,
   fragmentShader:`
   #include <common>
   varying vec3 way;
   uniform sampler2D map;
   uniform float bright,part;
   void main(){
     vec2 at=equirectUv(normalize(way));
     gl_FragColor=vec4(texture2D(map,vec2(at.x,1.-(1.-at.y)/part)).rgb*bright,1.);
   }`
 }))
 sky.frustumCulled=false;sky.renderOrder=-1
 scene.add(sky)
}

// The light from the sky, without the two large pictures it is made from.
export function skylight(renderer,hdr){
 const maker=new T.PMREMGenerator(renderer),light=maker.fromEquirectangular(hdr).texture
 maker.dispose();hdr.dispose()
 return light
}

// Sends every picture to the graphics card now, not when a walker first comes into view, and lets go of the copy here.
export function settle(renderer,scene,...others){
 const all=new Set(others)
 scene.traverse(o=>{for(const value of Object.values(o.material??{}))if(value?.isCompressedTexture)all.add(value)})
 for(const map of all){
   map.onUpdate=()=>{map.mipmaps=[]}
   renderer.initTexture(map)
 }
 // With no copies left, a graphics reset needs a fresh start.
 renderer.domElement.addEventListener('webglcontextrestored',()=>location.reload())
}
