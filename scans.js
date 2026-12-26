// Time out only a silent connection. A slow transfer that is still
// delivering bytes must not lose its progress at a fixed deadline.
async function fetchPiece([name,length],signal) {
 for(let attempt=0;attempt<3;attempt++){
   signal.throwIfAborted()
   const controller=new AbortController()
   let timer
   function arm(){
     clearTimeout(timer)
     timer=setTimeout(()=>controller.abort(),(20+attempt*15)*1000)
   }
   try{
     arm()
     const response=await fetch('./'+name,{signal:AbortSignal.any([signal,controller.signal]),cache:attempt?'reload':'default'})
     if(!response.ok)throw new Error(name+' returned '+response.status)
     const bytes=new Uint8Array(length),reader=response.body.getReader()
     let offset=0
     while(true){
       const {value,done}=await reader.read()
       if(done)break
       arm()
       bytes.set(value,offset)
       offset+=value.length
     }
     if(offset!==length)throw new Error('Incomplete '+name)
     return bytes
   }catch(error){
     controller.abort()
     if(attempt===2)throw error
   }finally{clearTimeout(timer)}
 }
}

async function download(urls,signal,report){
 const files=__FILES__,jobs=[]
 for(const name of needs(Object.keys(files),look.phone)){
   const file=files[name]
   file.data=[]
   file.parts.forEach((part,i)=>jobs.push({file,name,part,i}))
 }
 // Keep several independent assets in flight, including the last scan.
 jobs.sort((a,b)=>a.i-b.i)
 const total=jobs.reduce((sum,j)=>sum+j.part[1],0)
 let cursor=0,received=0
 async function worker(){
   while(cursor<jobs.length){
     const {file,name,part,i}=jobs[cursor++]
     const data=await fetchPiece(part,signal)
     signal.throwIfAborted()
     file.data[i]=data
     received+=data.length
     report(received===total?'Finishing downloads':'Loading '+Math.floor(received*100/total)+'%')
     file.remaining=(file.remaining??file.parts.length)-1
     if(file.remaining)continue
     const type=({webp:'image/webp',jpg:'image/jpeg'})[name.split('.').pop()]??'application/octet-stream'
     let blob=new Blob(file.data,{type})
     file.data=null
     if(file.gzip)blob=await deadline(new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).blob(),15000,'Unpacking '+name)
     signal.throwIfAborted()
     if(blob.size!==file.length)throw new Error('Bad asset '+name)
     urls.set(name,URL.createObjectURL(blob.slice(0,blob.size,type)))
   }
 }
 await Promise.all(Array.from({length:12},worker))
}

import './style.css'
import {LOOKS,isPhone,needs} from './phone.js'
import rendererURL from 'virtual:renderer-url'
import {deadline,launch,renderer} from './startup.js'

const label=document.querySelector('#label')
const look=LOOKS[isPhone(location.search,matchMedia('(pointer:coarse)').matches)?'phone':'full']
launch({
 look,
 canvas:document.querySelector('#world'),
 download,
 game:signal=>renderer(rendererURL,signal),
 report:message=>{
   label.textContent=message
   const percent=message.match(/(\d+)%/)
   label.parentElement.style.setProperty('--loaded',percent?Number(percent[1])/100:1)
 },
 failed(error){
   console.error(error)
   const play=document.querySelector('#play')
   document.querySelector('#story').textContent=error.message?.includes('WebGL')
     ? 'WebGL 2 is unavailable. Turn on graphics acceleration in your browser settings, then relaunch the browser.'
     : 'The street couldn’t load. Check your connection and try again.'
   label.textContent='Reload'
   play.disabled=false
   play.onclick=()=>location.reload()
 }
})
