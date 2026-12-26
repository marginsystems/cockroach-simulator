import {crowd} from './remix.config.js'

// A split is the first time the shell reaches the middle of a lane. A shove
// back across the line shouldn't cost you a split, or give you a second one.
const {lanes}=crowd
export const finish=6.91
const hz=10,limit=120*hz

export function runClock(){
 const splits=[],trace=[0]
 let before=0,then=0
 function step(distance,time){
   const change=distance-before,dt=time-then
   while(splits.length<lanes.length&&distance>=lanes[splits.length]){
     splits.push(then+dt*(lanes[splits.length]-before)/change)
   }
   // Retain only forward position in millimetres. Long runs still get splits.
   while(trace.length<=limit&&trace.length<=time*hz){
     const z=before+change*(trace.length/hz-then)/dt
     trace.push(Math.round(1000*Math.max(0,Math.min(finish,z))))
   }
   before=distance;then=time
 }
 function save(){
   return JSON.stringify({time:then,lanes,splits,trace:then>limit/hz?[]:trace})
 }
 return {step,save,splits}
}

// The old time remains authoritative. Ignore a partial write, an old street
// layout or a save from before there were splits.
export function personalPace(raw,record){
 if(!record||!raw)return
 let data
 try{data=JSON.parse(raw)}catch{return}
 if(data?.time!==record||!Array.isArray(data.lanes)||data.lanes.length!==lanes.length||
    !lanes.every((z,i)=>z===data.lanes[i]))return
 const {splits,trace}=data
 if(!Array.isArray(splits)||splits.length!==lanes.length||
    !splits.every((t,i)=>Number.isFinite(t)&&t>(splits[i-1]??0)&&t<=record))return
 const sampled=Array.isArray(trace)&&trace.length<=limit+1&&trace.length===Math.floor(record*hz)+1&&
   trace[0]===0&&trace.every(x=>Number.isInteger(x)&&x>=0&&x<=finish*1000)
 function at(time){
   if(!sampled)return
   if(time>=record)return 1
   const n=time*hz,i=Math.floor(n)
   const next=trace[i+1]??finish*1000
   const f=(n-i)/Math.min(1,record*hz-i)
   return (trace[i]+(next-trace[i])*f)/(finish*1000)
 }
 return {splits,at}
}

export function splitLabel(seconds){
 const gap=Math.round(Math.abs(seconds)*100)
 return gap?(gap/100).toFixed(2)+' s '+(seconds<0?'ahead':'behind'):'Level with best'
}
