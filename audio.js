const conversations=['crosswalk','kitchen','gary','bus','record','cheer']
const reactions=['tread','shoe']
const names=['city','run','step','smash','splash','dash','chatter',...conversations,...reactions,'made']

export function soundtrack(){
 const buffers={},loading=new Set(),loops={}
 let context,master,active=false,state,voice,next=0,index=0,lastReaction=-Infinity
 function start(name,volume,rate=1,loop=false){
   if(!active||!buffers[name])return
   const source=context.createBufferSource(),gain=context.createGain()
   source.buffer=buffers[name]
   source.playbackRate.value=rate
   source.loop=loop
   source.connect(gain).connect(master)
   gain.gain.value=volume
   source.start()
   return {source,gain:gain.gain}
 }
 function play(name,volume,rate){start(name,volume,rate)}
 function fadeVoice(){
   if(!voice)return
   voice.gain.setTargetAtTime(0,context.currentTime,.025)
   voice.source.stop(context.currentTime+.12)
   voice=null
 }
 async function load(name){
   if(buffers[name]||loading.has(name))return
   loading.add(name)
   try{
     const response=await fetch('./'+name+'.mp3')
     if(!response.ok)throw Error(response.status)
     buffers[name]=await context.decodeAudioData(await response.arrayBuffer())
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
   document.querySelector('#waves').setAttribute('d',active?'M16 8q4 4 0 8m3-11q7 7 0 14':'M16 10l5 5m0-5-5 5')
   master.gain.value=active?.83:0
   if(!active){fadeVoice();return}
   context.resume().catch(console.warn)
   // update() ignores frames while muted, so any state it recorded is stale.
   state=undefined
   next=Infinity
   names.forEach(load)
 }
 function update(moving,mode){
   if(!active)return
   const now=context.currentTime,playing=mode==='play'
   if(mode!==state){
     const impact=mode==='impact',won=mode==='won'
     // Keep the shoe joke playing through the transition to the retry screen.
     if(mode!=='dead')fadeVoice()
     if(playing)next=now+.75
     if((impact||won)&&now-lastReaction>9){
       next=now+(impact?.68:.2)
       lastReaction=now
     }else if(!playing&&mode!=='dead')next=Infinity
     state=mode
   }
   for(const [name,gain] of [['city',playing?.39:.09],['chatter',playing?.135:.035],['run',moving?.22:0]]){
     loops[name]??=start(name,0,1,true)
     loops[name]?.gain.setTargetAtTime(gain,now,name==='run'?.035:.12)
   }
   if(now<next||!playing&&!['won','impact','dead'].includes(mode))return
   const name=playing?conversations[index%conversations.length]:
     mode==='won'?'made':reactions[Math.floor(Math.random()*reactions.length)]
   voice=start(name,.39)
   if(playing){
     if(voice||!loading.has(name))index++
     next=now+(voice?buffers[name].duration+3.2+Math.random()*2:.35)
   }else next=(voice||!loading.has(name))?Infinity:now+.35
 }
 return {toggle,play,update}
}
