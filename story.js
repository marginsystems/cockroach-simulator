// What the panel says when a run ends, kept apart from the page so that the tests can read it.
// One name for every pair in shoes.js, in the same order.
export const footwear=['a white sneaker','a red high-top','a brown boot','a pale running shoe','a black boot',
 'a purple snow boot','a grey slip-on','a black lace-up','a brown leather shoe','a teal flip-flop','a black high heel',
 'an orange flip-flop','a red high heel']

export function squashed({style,runner,standing,sign},{wet,moving}){
 const shoe=runner?'the running commuter’s shoe':footwear[style]
 if(standing)return 'You ran into '+shoe+' that was still standing. Go when its orange ring fades.'
 return shoe[0].toUpperCase()+shoe.slice(1)+' came down from the '+(sign>0?'left':'right')+'. '+
   (wet?'Water slows you, so dash through it.':moving?'Stop short of an orange ring.':'Dash away when an orange ring appears around you.')
}

// Metres left to the apple, next to the closest run so far. Once a crossing is won its best time is the mark to beat.
export function progress(left,closest,record){
 return left.toFixed(2)+' m to the apple'+(record||!closest?'':left<closest?', your best run yet':', best run '+closest.toFixed(2)+' m')
}

export function crossed(time,record){
 // Compare the times as the panel shows them. A new record too small to show still counts as one.
 const hundredths=s=>Math.round(s*100),gap=(Math.abs(hundredths(time)-hundredths(record))/100).toFixed(2),level=gap==='0.00'
 return time.toFixed(2)+' s'+(!record?' to the apple.':time<record?', your best by '+(level?'a hair.':gap+' s.'):level?', level with your best.':', '+gap+' s behind your best.')+' The next crowd walks faster.'
}
