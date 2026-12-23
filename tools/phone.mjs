// Makes the copies that phones get, into public/phone/. Pictures become KTX2, which stays packed on the graphics card.
// Shapes are copied byte for byte: soles.json is measured from them.
// Needs basisu (brew install basisu) and sharp (npm i --no-save sharp). Run it again after changing a picture or a model:
//   node tools/phone.mjs                 everything
//   node tools/phone.mjs footwear light  only these
import {execFileSync} from 'node:child_process'
import {copyFileSync,existsSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import sharp from 'sharp'

// The system clears its temporary folder by itself.
const out='public/phone/',scratch=mkdtempSync(join(tmpdir(),'phone-'))
// The longest side of each picture. `fine` takes 8 bits a pixel and looks like its source.
// `small` takes 4 (8 with transparency) and a fifth of the download, for pictures without fine colour or slopes.
const street={
 Diffuse:{from:'scans/Diffuse.webp',size:2048,fine:true,color:true},
 nor_gl:{from:'scans/nor_gl.webp',size:1536,fine:true},
 arm:{from:'scans/arm.webp',size:1024},
 light:{from:'public/light.webp',size:1024,fine:true},
 // The road covers everything below the horizon. Seen from afar only at one size, so it needs no smaller ones.
 london:{from:'scans/london.webp',size:4096,color:true,rows:1088/2048,single:true}
}
const sizes={
 footwear:{color:1024,normal:512,surface:512},
 civilians:{color:1024,normal:512,surface:512},
 roach:{color:1024,normal:1024,surface:512},
 chips:{color:1024,normal:512,surface:512},
 food_apple_01:{color:1024,normal:512,surface:512},
 can_rusted:{color:1024,normal:512,surface:512},
 trashbag:{color:512,normal:512,surface:512},
 street_lamp_01:{color:512,normal:512,surface:512}
}

let count=0
async function pack(bytes,{size,fine,color,rows=1,single,flip}){
 const source=sharp(bytes),{width,height}=await source.metadata(),scale=Math.min(1,size/Math.max(width,height))
 const png=join(scratch,++count+'.png'),ktx=join(scratch,count+'.ktx2')
 const even=n=>Math.max(4,Math.round(n/4)*4)
 await sharp(await source.extract({left:0,top:0,width,height:Math.round(height*rows)}).png({compressionLevel:1}).toBuffer())
   .resize(even(width*scale),even(height*rows*scale),{fit:'fill'}).png({compressionLevel:1}).toFile(png)
 execFileSync('basisu',['-ktx2',...(single?[]:['-mipmap']),...(color?[]:['-linear']),...(flip?['-y_flip']:[]),
   ...(fine?['-uastc','-uastc_level','2','-uastc_rdo_l','1','-ktx2_no_zstandard']:['-etc1s','-q','255','-comp_level','4']),
   '-file',png,'-output_file',ktx],{stdio:'ignore'})
 return readFileSync(ktx)
}
const say=(name,bytes)=>console.log(name,(bytes/1000).toFixed(0)+' kB')

const asked=process.argv.slice(2),wanted=name=>!asked.length||asked.includes(name)
mkdirSync(out+'textures',{recursive:true});mkdirSync(out+'basis',{recursive:true})
for(const file of ['basis_transcoder.js','basis_transcoder.wasm'])copyFileSync('node_modules/three/examples/jsm/libs/basis/'+file,out+'basis/'+file)

for(const [name,how] of Object.entries(street).filter(([name])=>wanted(name))){
 // The game's picture loader turns these upside down for WebGL. A packed picture has to come that way.
 const ktx=await pack(readFileSync(how.from),{...how,flip:true})
 writeFileSync(out+name+'.ktx2',ktx);say(name,ktx.length)
}

// Every texture of a model points at its packed picture, and each picture is in there once.
function relink(g){
 const refs=pick=>new Set(g.materials.map(pick).filter(Boolean).map(ref=>source(g.textures[ref.index])))
 const source=t=>t.source??t.extensions.EXT_texture_webp.source
 const normals=refs(m=>m.normalTexture),colors=refs(m=>m.pbrMetallicRoughness?.baseColorTexture)
 const kinds=g.images.map((_,i)=>normals.has(i)?'normal':colors.has(i)?'color':'surface')
 for(const t of g.textures){t.extensions={KHR_texture_basisu:{source:source(t)}};delete t.source}
 for(const key of ['extensionsUsed','extensionsRequired'])g[key]=[...(g[key]??[]).filter(e=>e!=='EXT_texture_webp'),'KHR_texture_basisu']
 return kinds
}
const settings=(name,kind)=>({size:sizes[name][kind],fine:kind==='normal',color:kind==='color'})
const ktxName=uri=>uri.replace(/\.\w+$/,'.ktx2')

for(const name of Object.keys(sizes).filter(wanted)){
 let total=0
 if(existsSync('public/'+name+'.gltf')){
   // The shapes are in a file beside it, which phones and computers share.
   const g=JSON.parse(readFileSync('public/'+name+'.gltf','utf8')),uris=[...new Set(g.images.map(i=>i.uri))]
   for(const t of g.textures){
     const own=t.source===undefined?t.extensions.EXT_texture_webp:t
     own.source=uris.indexOf(g.images[own.source].uri)
   }
   g.images=uris.map(uri=>({mimeType:'image/ktx2',uri:'phone/'+ktxName(uri)}))
   for(const [i,kind] of relink(g).entries()){
     const ktx=await pack(readFileSync('public/'+uris[i]),settings(name,kind))
     writeFileSync(out+ktxName(uris[i]),ktx);total+=ktx.length
   }
   writeFileSync(out+name+'.gltf',JSON.stringify(g,null,1)+'\n')
 }else{
   const file=readFileSync('public/'+name+'.glb'),end=20+file.readUInt32LE(12)
   const g=JSON.parse(file.toString('utf8',20,end)),bin=file.subarray(end+8),kinds=relink(g),parts=[]
   for(const [i,view] of g.bufferViews.entries()){
     const place=view.extensions?.EXT_meshopt_compression??view,image=g.images.findIndex(m=>m.bufferView===i)
     let bytes=bin.subarray(place.byteOffset??0,(place.byteOffset??0)+place.byteLength)
     if(image>=0){bytes=await pack(bytes,settings(name,kinds[image]));g.images[image].mimeType='image/ktx2'}
     Object.assign(place,{byteOffset:total,byteLength:bytes.length})
     parts.push(bytes,Buffer.alloc(-bytes.length&7));total+=bytes.length+(-bytes.length&7)
   }
   g.buffers[0].byteLength=total
   let json=Buffer.from(JSON.stringify(g));json=Buffer.concat([json,Buffer.alloc(-json.length&3,' ')])
   const header=Buffer.alloc(20),middle=Buffer.alloc(8)
   header.write('glTF');[2,28+json.length+total,json.length].forEach((n,i)=>header.writeUInt32LE(n,4+i*4));header.write('JSON',16)
   middle.writeUInt32LE(total);middle.write('BIN',4)
   writeFileSync(out+name+'.glb',Buffer.concat([header,json,middle,...parts]))
 }
 say(name,total)
}
