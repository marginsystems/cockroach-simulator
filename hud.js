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
 const dist=$('dist'),time=$('time'),progress=$('progress')
 const energy=$('energy'),dashText=$('dashText'),chargeBox=$('charge')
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
 let lastProgress='',lastCount=-1,lastGhostHidden,lastGhostLeft='',lastAhead
 let lastCharge='',lastSpent,lastRefill,lastDangerRight,lastDangerOpacity
 let lastMarkerHidden,lastMarkerEdge,lastMarkerLeftSide,lastMarkerX='',lastMarkerY=''
 function controller(on){
   if(on===pad)return
   pad=on
   document.body.classList.toggle('controller',on)
   hints.forEach((k,i)=>write(k,(on?gamepad:keyboard)[i]))
 }
 function reset(){
   waterUntil=ringUntil=0
   write(alert,'');write(split,'')
   if(lastDangerOpacity!==0){danger.style.opacity=0;lastDangerOpacity=0}
   if(lastGhostHidden!==true){ghost.hidden=true;lastGhostHidden=true}
   if(lastCount!==0){
     for(let i=0;i<marks.length;i++)marks[i].classList.remove('passed')
     lastCount=0
   }
 }
 function update({p,remaining,elapsed,cool,bonus,race,best,first,wet,point,warning,notice}){
   const count=race.splits.length,at=race.splits[count-1]
   write(dist,remaining.toFixed(2)+' m')
   write(time,elapsed.toFixed(2)+' s')
   const prog='scaleX('+clamp(-p.z/finish,0,1)+')'
   if(prog!==lastProgress){progress.style.transform=lastProgress=prog}
   if(count!==lastCount){
     for(let i=0;i<marks.length;i++)marks[i].classList.toggle('passed',i<count)
     lastCount=count
   }
   const previous=best?.at(elapsed)
   const hideGhost=previous===undefined
   if(hideGhost!==lastGhostHidden){ghost.hidden=lastGhostHidden=hideGhost}
   if(!hideGhost){
     const gl=previous*100+'%'
     if(gl!==lastGhostLeft){ghost.style.left=lastGhostLeft=gl}
   }
   const delta=best&&count?at-best.splits[count-1]:0
   const ahead=delta<-.005
   if(ahead!==lastAhead){split.classList.toggle('ahead',lastAhead=ahead)}
   write(split,count&&elapsed-at<1.1?
     'Lane '+count+' / '+marks.length+(best?'  ·  '+splitLabel(delta):''):
     !hideGhost&&elapsed<1.8?'White tick  ·  Your best':'')

   const charge=1-cool/player.dashCooldown
   const chargePct=100*charge+'%'
   if(chargePct!==lastCharge){
     lastCharge=chargePct
     energy.style.transform='scaleX('+charge+')'
     boost.style.setProperty('--charge',chargePct)
   }
   const seconds=(Math.ceil(cool*10)/10).toFixed(1)
   write(dashText,cool?'Dash in '+seconds:'Dash ready')
   const spent=cool>0
   if(spent!==lastSpent){boost.classList.toggle('spent',lastSpent=spent)}
   write(boost,cool?seconds+' s':'Dash')
   const refill=!cool&&elapsed-bonus<.75
   if(refill!==lastRefill){
     lastRefill=refill
     chargeBox.classList.toggle('refill',refill)
     boost.classList.toggle('refill',refill)
     alert.classList.toggle('bonus',refill)
   }

   // Direction is where the foot is coming from. Keep the centre clear.
   const dangerRight=warning.sign<0
   if(dangerRight!==lastDangerRight){danger.classList.toggle('right',lastDangerRight=dangerRight)}
   if(warning.strength!==lastDangerOpacity){danger.style.opacity=lastDangerOpacity=warning.strength}
   const edge=Math.abs(point.x)>.94
   const hideMarker=remaining<.42&&!edge
   if(hideMarker!==lastMarkerHidden){marker.hidden=lastMarkerHidden=hideMarker}
   if(!hideMarker){
     const leftSide=point.x<0
     if(edge!==lastMarkerEdge){marker.classList.toggle('edge',lastMarkerEdge=edge)}
     if(leftSide!==lastMarkerLeftSide){marker.classList.toggle('left',lastMarkerLeftSide=leftSide)}
     const mx=clamp(50+point.x*50,5,95)+'%',my=clamp(50-point.y*50,24,75)+'%'
     if(mx!==lastMarkerX){marker.style.left=lastMarkerX=mx}
     if(my!==lastMarkerY){marker.style.top=lastMarkerY=my}
   }

   // Each lesson retires after its first appearance, even across retries.
   if(first&&!taughtRing&&-p.z>.2){
     taughtRing=true;ringUntil=elapsed+2.4
   }
   if(first&&taughtRing&&!taughtWater&&wet&&!cool&&elapsed>=ringUntil){
     taughtWater=true;waterUntil=elapsed+1.6
   }
   write(alert,refill?texts.closeCall:
     remaining<1.1&&Math.abs(p.x)>.15?'Move '+(p.x>0?'left':'right')+' to '+texts.goal:
     notice||(elapsed<ringUntil?'Move when '+texts.ring[1]+' fades':
       elapsed<waterUntil&&!cool?'Dash through water':''))
 }
 return {reset,update,controller}
}
