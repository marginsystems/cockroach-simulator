import {sound as volume} from './remix.config.js'

export function voiceDeck(key,lines){
 const id='crossing-voices-'+key
 let queue=[],last
 try{
   const saved=JSON.parse(localStorage.getItem(id))
   if(saved&&Array.isArray(saved.queue)&&saved.queue.every(n=>lines.includes(n))){
     queue=saved.queue
     last=saved.last
   }
 }catch{}
 function peek(){
   if(!queue.length){
     queue=lines.slice()
     for(let i=queue.length-1;i>0;i--){
       const j=Math.floor(Math.random()*(i+1))
       ;[queue[i],queue[j]]=[queue[j],queue[i]]
     }
     if(queue.length>1&&queue[0]===last)queue.push(queue.shift())
   }
   return queue[0]
 }
 function advance(){
   last=queue.shift()
   try{localStorage.setItem(id,JSON.stringify({queue,last}))}catch{}
 }
 return {peek,advance}
}
const names=['city','run','step','smash','splash','dash','chatter']
export const dialogue={
 street:['crosswalk','kitchen','gary','bus','record','cheer','rent','lift','latte','maps','parcel','umbrella','six','date','ticket','tuesday','crumb','rentals'],
 impact:['tread','shoe','sole','oops','receipt','minute','left','squeak'],
 win:['made','photo','clap','owe','legend']
}

export function soundtrack(){
 const buffers={},loading=new Set(),loops={}
 const decks=Object.fromEntries(Object.entries(dialogue).map(([key,list])=>[key,voiceDeck(key,list)]))
 let context,master,active=false,state,voice,next=0,quietUntil=0,deadline=Infinity,lastReaction=-Infinity
 function start(name,volume,rate=1,loop=false,pan=0){
   if(!active||!context||context.state==='closed'||!buffers[name])return
   const source=context.createBufferSource(),gain=context.createGain()
   source.buffer=buffers[name]
   source.playbackRate.value=rate
   source.loop=loop
   source.connect(gain)
   if(pan&&context.createStereoPanner){
     const ear=context.createStereoPanner()
     ear.pan.value=Math.max(-.85,Math.min(.85,pan))
     gain.connect(ear).connect(master)
   }else gain.connect(master)
   gain.gain.value=volume
   source.start()
   return {source,gain:gain.gain}
 }
 function play(name,volume,rate,pan){if(volume>0)start(name,volume,rate,false,pan)}
 function fadeVoice(){
   if(!voice||!context||context.state==='closed'){voice=null;return}
   voice.gain.setTargetAtTime(0,context.currentTime,.025)
   voice.source.stop(context.currentTime+.12)
   voice=null
 }
 async function load(name){
   if(buffers[name]||loading.has(name))return
   const ctx=context
   if(!ctx||ctx.state==='closed')return
   loading.add(name)
   try{
     const response=await fetch('./'+name+'.mp3')
     if(!response.ok)throw Error(response.status)
     if(context!==ctx||ctx.state==='closed')return
     buffers[name]=await ctx.decodeAudioData(await response.arrayBuffer())
   }catch(error){console.warn('Skipping sound',name,error)}
   finally{loading.delete(name)}
 }
 function toggle(){
   if(!context){
     context=new AudioContext()
     master=context.createGain()
     master.connect(context.destination)
   }
   active=!active
   document.querySelector('#sound').setAttribute('aria-pressed',String(active))
   document.querySelector('#waves').setAttribute('d',active?'M16 8q4 4 0 8m3-11q7 7 0 14':'M16 10l5 5m0-5-5 5')
   master.gain.value=active?volume.all:0
   if(!active){fadeVoice();return}
   context.resume().catch(console.warn)
   // update() ignores frames while muted, so any state it recorded is stale.
   state=undefined
   next=Infinity
   names.forEach(load)
   for(const deck of Object.values(decks))load(deck.peek())
 }
 function suspend(){
   if(context&&context.state!=='closed')context.suspend().catch(()=>{})
 }
 function resume(){
   if(active&&context&&context.state!=='running'&&context.state!=='closed')context.resume().catch(()=>{})
 }
 function dispose(){
   if(!context)return
   active=false
   const ctx=context
   context=master=voice=null
   if(ctx.state!=='closed')ctx.close().catch(()=>{})
 }
 function setLoop(name,gain,now){
   loops[name]??=start(name,0,1,true)
   const loop=loops[name]
   if(loop&&loop.level!==gain){
     loop.level=gain
     loop.gain.setTargetAtTime(gain,now,name==='run'?.035:.12)
   }
 }
 function update(moving,mode){
   if(!active||!context||context.state==='closed')return
   const now=context.currentTime,playing=mode==='play'
   if(mode!==state){
     const impact=mode==='impact',won=mode==='won'
     // Keep the shoe joke playing through the transition to the retry screen.
     if(mode!=='dead')fadeVoice()
     if(playing){next=Math.max(quietUntil,now+1.5);deadline=Infinity}
     if((impact||won)&&now-lastReaction>16){
       next=now+(impact?.68:.2)
       deadline=next+1.5
       lastReaction=now
     }else if(!playing&&mode!=='dead')next=Infinity
     state=mode
   }
   setLoop('city',playing?volume.city:.09,now)
   setLoop('chatter',playing?volume.chatter:.035,now)
   setLoop('run',moving?volume.run:0,now)
   if(now<next||!playing&&mode!=='won'&&mode!=='impact'&&mode!=='dead')return
   const deck=playing?decks.street:mode==='won'?decks.win:decks.impact
   const name=deck.peek()
   if(now<=deadline&&loading.has(name)){next=now+.25;return}
   if(now<=deadline)voice=start(name,volume.voices)
   deck.advance()
   load(deck.peek())
   if(voice)quietUntil=now+buffers[name].duration+9+Math.random()*7
   next=playing?(voice?quietUntil:now+2):Infinity
 }
 return {toggle,play,update,suspend,resume,dispose}
}
