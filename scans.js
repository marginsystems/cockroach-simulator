// Time out only a silent connection. A slow transfer that is still
// delivering bytes must not lose its progress at a fixed deadline.
async function fetchPiece([name,length]) {
 for(let attempt=0;attempt<3;attempt++){
   const controller=new AbortController()
   let timer
   function arm(){
     clearTimeout(timer)
     timer=setTimeout(()=>controller.abort(),(20+attempt*15)*1000)
   }
   try{
     arm()
     const response=await fetch('./'+name,{signal:controller.signal})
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

async function download(files){
 const urls=new Map(),jobs=[]
 for(const [name,file] of Object.entries(files)){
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
     const data=await fetchPiece(part)
     file.data[i]=data
     received+=data.length
     document.querySelector('#label').textContent='Loading '+Math.floor(received*96/total)+'%'
     file.remaining=(file.remaining??file.parts.length)-1
     if(file.remaining)continue
     const type=name.endsWith('.jpg')?'image/jpeg':'application/octet-stream'
     let blob=new Blob(file.data,{type})
     file.data=null
     if(file.gzip)blob=await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).blob()
     if(blob.size!==file.length)throw new Error('Bad asset '+name)
     urls.set(name,URL.createObjectURL(blob.slice(0,blob.size,type)))
   }
 }
 await Promise.all(Array.from({length:12},worker))
 return urls
}

// Start the network queue while the renderer module downloads.
Promise.all([download(__FILES__),import('./main.js')]).then(async ([urls,game])=>{
 try{
   await game.load(name=>urls.get(name.replace(/^\.\//,''))??name)
 }finally{
   for(const url of urls.values())URL.revokeObjectURL(url)
 }
}).catch(error=>{
 console.error(error)
 const play=document.querySelector('#play')
 document.querySelector('#label').textContent='Reload'
 play.disabled=false
 play.onclick=()=>location.reload()
})
import './style.css'
