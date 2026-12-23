// Re-encodes the street's pictures as WebP at their full size and packs model geometry without changing a single value.
// Install its helpers first: npm i --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 meshoptimizer sharp
// Then: node tools/squeeze.mjs public/shoe.glb scans/road.jpg   (.glb and .gltf in place, .jpg and .png to .webp)
import {NodeIO} from '@gltf-transform/core'
import {ALL_EXTENSIONS,EXTMeshoptCompression,EXTTextureWebP} from '@gltf-transform/extensions'
import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer'
import {readFileSync,rmSync,statSync,writeFileSync} from 'node:fs'
import sharp from 'sharp'

// Surface directions show compression first, so normal maps get the most room.
const quality={color:84,normal:92,surface:84},faithful=36
const psnr=async(x,y)=>{
 const [a,b]=await Promise.all([x,y].map(i=>sharp(i).removeAlpha().raw().toBuffer()))
 let sum=0;for(let i=0;i<a.length;i++)sum+=(a[i]-b[i])**2
 return 10*Math.log10(65025/(sum/a.length||1e-9))
}
// Grainy pictures lose more than smooth ones, so give them a second try at a higher setting.
async function webp(bytes,kind){
 let out,db
 for(const q of [quality[kind],95]){
   out=await sharp(bytes).webp({quality:q,smartSubsample:true,effort:6}).toBuffer()
   db=await psnr(bytes,out)
   if(db>=faithful)break
 }
 return {out,db}
}
const worthIt=(out,source)=>source.length-out.length>32768

await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready])
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder})
for(const path of process.argv.slice(2)){
 const before=statSync(path).size,notes=[]
 if(/\.(jpg|png)$/.test(path)){
   const {out,db}=await webp(readFileSync(path),/nor/.test(path)?'normal':/arm/.test(path)?'surface':'color')
   const next=path.replace(/\.\w+$/,'.webp')
   writeFileSync(next,out);rmSync(path)
   console.log(next,before,'->',out.length,db.toFixed(1)+' dB')
   continue
 }
 if(path.endsWith('.gltf')){
   // Only the picture list changes. The .bin beside it stays as it is.
   const g=JSON.parse(readFileSync(path,'utf8')),dir=path.slice(0,path.lastIndexOf('/')+1),kinds=new Map,next=new Map
   const mark=(ref,kind)=>ref&&!(kinds.get(g.textures[ref.index].source)==='normal')&&kinds.set(g.textures[ref.index].source,kind)
   for(const m of g.materials){mark(m.pbrMetallicRoughness?.metallicRoughnessTexture,'surface');mark(m.occlusionTexture,'surface');mark(m.pbrMetallicRoughness?.baseColorTexture,'color');mark(m.emissiveTexture,'color');mark(m.normalTexture,'normal')}
   for(const [i,image] of g.images.entries()){
     if(!/\.(jpg|png)$/.test(image.uri))continue
     if(!next.has(image.uri)){
       const source=readFileSync(dir+image.uri),{out,db}=await webp(source,kinds.get(i)??'surface')
       next.set(image.uri,worthIt(out,source)?image.uri.replace(/\.\w+$/,'.webp'):image.uri)
       if(next.get(image.uri)!==image.uri){writeFileSync(dir+next.get(image.uri),out);rmSync(dir+image.uri);notes.push(db.toFixed(0),(source.length/1000|0)+'>'+(out.length/1000|0)+'kB')}
     }
     image.uri=next.get(image.uri)
     if(image.uri.endsWith('.webp')){
       image.mimeType='image/webp'
       for(const t of g.textures)if(t.source===i){t.extensions={...t.extensions,EXT_texture_webp:{source:i}};delete t.source}
     }
   }
   if(g.images.some(i=>i.uri?.endsWith('.webp')))for(const key of ['extensionsUsed','extensionsRequired'])g[key]=[...new Set([...(g[key]??[]),'EXT_texture_webp'])]
   writeFileSync(path,JSON.stringify(g,null,2)+'\n')
   console.log(path,notes.join(' '))
   continue
 }
 const doc=await io.read(path),root=doc.getRoot()
 const normals=new Set(root.listMaterials().map(m=>m.getNormalTexture())),colors=new Set(root.listMaterials().flatMap(m=>[m.getBaseColorTexture(),m.getEmissiveTexture()]))
 for(const t of root.listTextures()){
   if(t.getMimeType()==='image/webp')continue
   const {out,db}=await webp(t.getImage(),normals.has(t)?'normal':colors.has(t)?'color':'surface')
   if(!worthIt(out,t.getImage()))continue
   t.setImage(out).setMimeType('image/webp')
   notes.push(db.toFixed(0))
 }
 if(root.listTextures().some(t=>t.getMimeType()==='image/webp'))doc.createExtension(EXTTextureWebP).setRequired(true)
 // QUANTIZE without a quantize() pass stores the original floats: smaller, and equal bit for bit after decoding.
 doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE})
 await io.write(path,doc)
 console.log(path,before,'->',statSync(path).size,'pictures dB',notes.join(' '))
}
