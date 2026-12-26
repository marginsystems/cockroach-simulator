// Sample once per frame, including menus. Only the direction lasts across simulation steps.
export function gamepad(read=()=>navigator.getGamepads?.()){
 const move={x:0,y:0}
 const idle=Object.freeze({...move,connected:false,used:false,a:false,xButton:false,yButton:false,start:false,select:0})
 let last=null,blocked=false
 function reset(){
   last=null
   move.x=move.y=0
   return idle
 }
 function poll(active){
   if(!active||blocked)return reset()
   let pad
   try{
     for(const p of read()||[])if(p?.connected&&p.mapping==='standard'){pad=p;break}
   }catch(error){
     // An embedding site can disable the Gamepad API by Permissions Policy.
     blocked=error?.name==='SecurityError'
   }
   if(!pad)return reset()
   const down=i=>!!pad.buttons[i]?.pressed
   let x=Number(down(15))-Number(down(14)),y=Number(down(13))-Number(down(12))
   if(!x&&!y){x=pad.axes[0]??0;y=pad.axes[1]??0}
   const radius=Math.hypot(x,y),dead=.16
   const scale=radius>dead?Math.min(1,(radius-dead)/(1-dead))/radius:0
   move.x=scale?x*scale:0
   move.y=scale?y*scale:0

   // The gesture that first exposes a controller should reveal the controls, not start a run.
   const same=last!==null&&last.index===pad.index&&last.id===pad.id
   const buttons={a:down(0),xButton:down(2),yButton:down(3),start:down(9)}
   const horizontal=Math.abs(move.x)>.6?Math.sign(move.x):0
   const select=same&&!last.horizontal?horizontal:0
   const result={...move,select,connected:true,used:!!select||scale>0&&(!same||!last.moving)}
   for(const key in buttons){
     const pressed=buttons[key]&&(!same||!last.buttons[key])
     result[key]=same&&pressed
     if(pressed)result.used=true
   }
   last={index:pad.index,id:pad.id,buttons,moving:scale>0,horizontal}
   return result
 }
 return {move,poll,reset}
}
