// What the panel says when a run ends, kept apart from the page so that the tests can read it.
import {shoes,texts} from './remix.config.js'

export {shoes as footwear}

export function squashed({style,runner,standing,sign},{wet,moving}){
 const shoe=runner?texts.runner:shoes[style]
 if(standing)return 'You ran into '+shoe+' that was still standing. Go when '+texts.ring[1]+' fades.'
 return shoe[0].toUpperCase()+shoe.slice(1)+' came down from the '+(sign>0?'left':'right')+'. '+
   (wet?'Water slows you, so dash through it.':moving?'Stop short of '+texts.ring[0]+'.':'Dash away when '+texts.ring[0]+' appears around you.')
}

// Metres left to the apple, next to the closest run so far. Once a crossing is won its best time is the mark to beat.
export function progress(left,closest,record){
 return left.toFixed(2)+' m to '+texts.goal+(record||!closest?'':left<closest?', your best run yet':', best run '+closest.toFixed(2)+' m')
}

// What a won crossing sends to the arcade: its time in milliseconds. The crowd gets faster, so every crossing has its own board.
export function arcadeTime(stage,time){return [Math.round(time*1000),{unit:'ms',board:'crossing-'+stage}]}

export function crossed(time,record){
 // Compare the times as the panel shows them. A new record too small to show still counts as one.
 const hundredths=s=>Math.round(s*100),gap=(Math.abs(hundredths(time)-hundredths(record))/100).toFixed(2),level=gap==='0.00'
 return time.toFixed(2)+' s'+(!record?' to '+texts.goal+'.':time<record?', your best by '+(level?'a hair.':gap+' s.'):level?', level with your best.':', '+gap+' s behind your best.')+' '+texts.nextCrowd
}
