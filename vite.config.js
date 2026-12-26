import {join,resolve} from 'node:path'
import {readFileSync,readdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {defineConfig} from 'vite'

// The loader looks up URL paths, even when the build runs on Windows.
export function assetName(file){
 return file.replaceAll('\\','/').replace(/^public\//,'')
}

export default defineConfig(({command}) => {
 const pieces=[],manifest={}
 const build=command==='build'
 if(build){
   for(const dir of ['public','scans']){
     for(const path of readdirSync(dir,{recursive:true,withFileTypes:true})){
       if(!path.isFile())continue
       const file=join(path.parentPath,path.name)
       const name=assetName(file)
       const source=readFileSync(file)
       if(/\.(mp3|txt)$/.test(name)){
         pieces.push({type:'asset',fileName:name,source})
         continue
       }
       const compressed=gzipSync(source,{level:9})
       const data=compressed.length<source.length*.96?compressed:source
       const size=2*1024*1024,parts=[]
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
   plugins:[{
     name:'renderer-url',
     resolveId(id){if(id==='virtual:renderer-url')return '\0renderer-url'},
     load(id){
       if(id!=='\0renderer-url')return
       if(!build)return 'export default new URL("./main.js", document.baseURI).href'
       const ref=this.emitFile({type:'chunk',preserveSignature:'strict',id:resolve('main.js'),name:'main'})
       return 'export default import.meta.ROLLUP_FILE_URL_'+ref
     }
   },{name:'crossing-assets',apply:'build',buildStart(){
     for(const piece of pieces)this.emitFile(piece)
     this.emitFile({type:'asset',fileName:'manifest.json',source:JSON.stringify(manifest)})
   }}]
 }
})
