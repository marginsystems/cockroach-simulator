import {crowd} from './remix.config.js'

// Metres along a repeating street. The same time function drives the skin,
// collisions and future landing markers, including during a full stop.
export const streetLength=15.42
export const wrap=x=>x-streetLength*Math.floor(x/streetLength+.5)
const rushDistance=time=>{
 const d=(time-2.25)*2.42
 return d+.009*Math.sin((time-2.45)*11.3)+.006*Math.sin((time-2.45)*6.1)
}
export const rushX=(time,offset=0)=>wrap(rushDistance(time)+offset)
const secondRunner=streetLength/2
const tau=2*Math.PI
export function itinerary(lane,j,size,runner=false){
 const id=lane*6+j
 if(runner)return {runner:true,offset:j===5?secondRunner:0,lane,size,stride:1.50*size,sign:1,z:-2.55}
 const speed=1.276478*(crowd.slowest+((lane*7)%9)*crowd.laneSpread)
 const stride=1.276478*size
 const meeting=lane===3&&j===0
 const sign=lane===3?-1:lane%2?1:-1
 const start=lane===3?-.49-speed*2.45+j*streetLength/4:j*2.57+(lane*1.73+.22)%2.57
 const station=meeting?-.49:start+stride*(1.1+((id*47)%97)/13)
 const waits=meeting||(lane!==3&&(id%4===1||id%7===3))
 return {lane,sign,speed,stride,start,station,period:stride*(7+id%5),
   hold:meeting?.61:0,ramp:meeting?.56:0,
   depth:waits?.57:.15+(id%6)*.064,phase:(id*.371+.14)%1,
   z:-crowd.lanes[lane]}
}
export function travel(a,time){
 if(a.runner)return rushDistance(time)+a.offset
 const nominal=a.start+time*a.speed
 const {period,hold,ramp}=a
 const delta=nominal-a.station
 const offset=delta-period*Math.round(delta/period)
 const x=Math.abs(offset)
 let moved
 if(ramp){
   // Integrate a smoothstep velocity ramp. Cruise makes up the lost
   // distance so that the walker behind can never catch up indefinitely.
   const u=Math.min(1,Math.max(0,(x-hold)/ramp))
   moved=(Math.max(0,x-hold-ramp)+ramp*u**3*(1-.5*u))*period/(period-2*hold-ramp)
 }else moved=x
 const wave=tau*moved/period
 const drift=.18*Math.sin(wave*2)+.066*Math.sin(3*wave)
 const eased=nominal-offset+Math.sign(offset)*(moved+drift*(ramp?.46:a.depth*1.45))
 // Bounded deviations in distance keep cadence, foot contacts and forecasts
 // in sync. Taper the variation around the runner crossing.
 const phase=a.phase*tau, beat=tau*(eased-a.station)/a.stride
 const variation=.012*Math.sin(.84*beat+phase)+.008*Math.sin(1.39*beat-phase)
 return eased+variation*(ramp?Math.min(1,moved)**2:1)
}
export function pathZ(a,distance,time){
 if(a.runner)return a.z+.032*Math.sin(distance*.78)
 const sway=.044*Math.sin(distance*.92+a.phase*tau)
 if(a.lane!==3)return a.z+sway
 // Step out of the oncoming commuter's path, then return to the lane.
 if(a.ramp)return a.z+.2*sway
 const x=a.sign*distance
 const gap=Math.min(Math.abs(wrap(x-rushX(time))),
   Math.abs(wrap(x-rushX(time,secondRunner))))
 const clear=Math.min(1,Math.max(0,(gap-.9)/2.7))
 return a.z+.22*clear*clear*(3-2*clear)+.2*sway
}
export function strides(a,distance){
 return a.runner?distance/a.stride:(distance-a.station)/a.stride+(a.ramp?.032:a.phase)
}

// Only the pedestrian yielding to the suited runner comes to a full stop.
export function yielding(a,distance){
 if(!a.ramp)return false
 const d=distance-a.station
 return Math.abs(d-a.period*Math.round(d/a.period))<.42*a.stride
}
