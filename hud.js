import {crowd,player,texts} from './remix.config.js'
import {finish,splitLabel} from './pace.js'

const $=id=>document.getElementById(id)
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x))
function write(el,value){
 if(el.textContent!==value)el.textContent=value
}

export function crossingHUD(){
 const track=$('course'),ghost=$('ghost'),split=$('split'),alert=$('alert')
 const danger=$('danger'),marker=$('marker'),boost=$('boost')
 const hints=document.querySelectorAll('footer kbd')
 const keyboard=Array.from(hints,k=>k.textContent)
 const gamepad=['Stick','X','A','Y','Start','X']
 const marks=crowd.lanes.map(distance=>{
   const mark=document.createElement('span')
   mark.style.left=100*distance/finish+'%'
   track.append(mark)
   return mark
 })
 let pad=false,taughtRing=false,taughtWater=false,waterUntil=0,ringUntil=0
 function controller(on){
   if(on===pad)return
   pad=on
   document.body.classList.toggle('controller',on)
   hints.forEach((k,i)=>write(k,(on?gamepad:keyboard)[i]))
 }
 function reset(){
   waterUntil=ringUntil=0
   write(alert,'');write(split,'')
   danger.style.opacity=0
   ghost.hidden=true
 }
 function update({p,remaining,elapsed,cool,bonus,race,best,first,wet,point,warning,notice}){
   const count=race.splits.length,at=race.splits[count-1]
   write($('dist'),remaining.toFixed(2)+' m')
   write($('time'),elapsed.toFixed(2)+' s')
   $('progress').style.transform='scaleX('+clamp(-p.z/finish,0,1)+')'
   for(let i=0;i<marks.length;i++)marks[i].classList.toggle('passed',i<count)
   const previous=best?.at(elapsed)
   ghost.hidden=previous===undefined
   if(!ghost.hidden)ghost.style.left=previous*100+'%'
   const delta=best&&count?at-best.splits[count-1]:0
   split.classList.toggle('ahead',delta<-.005)
   write(split,count&&elapsed-at<1.1?
     'Lane '+count+' / '+marks.length+(best?'  ·  '+splitLabel(delta):''):
     !ghost.hidden&&elapsed<1.8?'White tick  ·  Your best':'')

   const charge=1-cool/player.dashCooldown
   $('energy').style.transform='scaleX('+charge+')'
   const seconds=(Math.ceil(cool*10)/10).toFixed(1)
   write($('dashText'),cool?'Dash in '+seconds:'Dash ready')
   boost.classList.toggle('spent',cool>0)
   boost.style.setProperty('--charge',100*charge+'%')
   write(boost,cool?seconds+' s':'Dash')
   const refill=!cool&&elapsed-bonus<.75
   $('charge').classList.toggle('refill',refill)
   boost.classList.toggle('refill',refill)

   // Direction is where the foot is coming from. Keep the centre clear.
   danger.classList.toggle('right',warning.sign<0)
   danger.style.opacity=warning.strength
   const edge=Math.abs(point.x)>.94
   marker.classList.toggle('edge',edge)
   marker.classList.toggle('left',point.x<0)
   marker.style.left=clamp(50+point.x*50,5,95)+'%'
   marker.style.top=clamp(50-point.y*50,24,75)+'%'
   marker.hidden=remaining<.42&&!edge

   // Each lesson retires after its first appearance, even across retries.
   if(first&&!taughtRing&&-p.z>.2){
     taughtRing=true;ringUntil=elapsed+2.4
   }
   if(first&&taughtRing&&!taughtWater&&wet&&!cool&&elapsed>=ringUntil){
     taughtWater=true;waterUntil=elapsed+1.6
   }
   alert.classList.toggle('bonus',refill)
   write(alert,refill?texts.closeCall:
     remaining<1.1&&Math.abs(p.x)>.15?'Move '+(p.x>0?'left':'right')+' to '+texts.goal:
     notice||(elapsed<ringUntil?'Move when '+texts.ring[1]+' fades':
       elapsed<waterUntil&&!cool?'Dash through water':''))
 }
 return {reset,update,controller}
}
