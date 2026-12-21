export function soundtrack(){
 let context,buffers={},master,active=false,run,city
 const names=['city','run','step','smash','splash','dash']
 function play(name,volume=1,rate=1,loop=false){
 if(!active||!buffers[name])return
 const source=context.createBufferSource(),gain=context.createGain()
 source.buffer=buffers[name];source.playbackRate.value=rate;source.loop=loop
 source.connect(gain);gain.connect(master);gain.gain.value=volume;source.start()
 return gain
 }
 async function toggle(){
 active=!active
 document.querySelector('#waves').setAttribute('d',active?'M16 8q4 4 0 8m3-11q7 7 0 14':'M16 10l5 5m0-5-5 5')
 if(!context){
 context=new AudioContext();master=context.createGain();master.connect(context.destination)
 await context.resume()
 await Promise.all(names.map(async n=>{buffers[n]=await context.decodeAudioData(await (await fetch('./'+n+'.mp3')).arrayBuffer())}))
 }
 master.gain.value=active?.83:0
 if(!city&&buffers.city&&active){city=play('city',.42,1,true);run=play('run',0,1,true)}
 }
 return {toggle,play,update(moving,paused){
 if(run){run.gain.setTargetAtTime(moving?.22:0,context.currentTime,.035);city.gain.setTargetAtTime(paused?.09:.42,context.currentTime,.1)}
 }}
}
