import {readFileSync,readdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {defineConfig} from 'vite'

export default defineConfig(({command}) => {
 const pieces=[],manifest={}
 const build=command==='build'
 if(build){
   for(const dir of ['public','scans']){
     for(const path of readdirSync(dir,{recursive:true,withFileTypes:true})){
       if(!path.isFile())continue
       const file=path.parentPath+'/'+path.name
       const name=dir==='public'?file.slice(7):file
       const source=readFileSync(file)
       if(/\.(mp3|txt)$/.test(name)){
         pieces.push({type:'asset',fileName:name,source})
         continue
       }
       const compressed=gzipSync(source,{level:9})
       const data=compressed.length<source.length*.96?compressed:source
       const size=192*1024,parts=[]
       for(let start=0;start<data.length;start+=size){
         const part=data.subarray(start,start+size)
         const fileName='pieces/'+name.replaceAll('/','-')+'-'+parts.length+'.bin'
         pieces.push({type:'asset',fileName,source:part})
         parts.push([fileName,part.length])
       }
       manifest[name]={parts,gzip:data===compressed,length:source.length}
     }
   }
 }
 return {
   publicDir:build?false:'public',
   define:{__FILES__:JSON.stringify(manifest)},
   plugins:[{name:'crossing-assets',apply:'build',buildStart(){
     for(const piece of pieces)this.emitFile(piece)
     this.emitFile({type:'asset',fileName:'manifest.json',source:JSON.stringify(manifest)})
   }}]
 }
})
