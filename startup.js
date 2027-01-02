import {LOOKS} from './phone.js'

// Use the actual game canvas. Three reuses the context with the same
// attributes when it creates the renderer. Avoid fetching the scene if
// the browser cannot provide WebGL, even after a brief recovery interval.
export async function requireGraphics(canvas,look){
 const get=()=>canvas.getContext('webgl2',look.context)
 let gl=get()
 if(!gl||gl.isContextLost()){
   await new Promise(resolve=>setTimeout(resolve,750))
   gl=get()
 }
 if(!gl||gl.isContextLost())throw new Error('WebGL 2 is unavailable')
}

// The browser remembers failed module imports by URL. Give a retry its
// own module identity, and initialize the canvas only on the winning import.
export async function renderer(url,signal,attempt=src=>import(/* @vite-ignore */ src),timeout=12000){
 try{
   return await deadline(attempt(url),timeout,'Renderer download')
 }catch{
   signal.throwIfAborted()
   const retry=new URL(url)
   retry.searchParams.set('retry','1')
   return deadline(attempt(retry.href),timeout,'Renderer download')
 }
}

export async function deadline(work,ms,stage){
 let timer
 try{
   return await Promise.race([work,new Promise((_,reject)=>{
     timer=setTimeout(()=>reject(new Error(stage+' timed out')),ms)
   })])
 }finally{clearTimeout(timer)}
}

export async function launch({canvas,download,game,report,failed,look=LOOKS.full}){
 const controller=new AbortController()
 const {signal}=controller
 const urls=new Map()
 function release(){
   for(const url of urls.values())URL.revokeObjectURL(url)
   urls.clear()
 }
 try{
   if(canvas)await requireGraphics(canvas,look)
   const [,module]=await Promise.all([
     download(urls,signal,message=>{if(!signal.aborted)report(message)}),
     game(signal)
   ])
   report('Preparing street')
   const resolve=name=>urls.get(name.replace(/^\.\//,''))??name
   resolve.release=release
   await deadline(module.load(resolve,signal,look),30000,'Street preparation')
 }catch(error){
   controller.abort()
   failed(error)
 }finally{
   release()
 }
}
