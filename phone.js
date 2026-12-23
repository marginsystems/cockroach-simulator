// What a phone or tablet gets. A browser there closes the page when it takes too much graphics memory, and the
// full street takes over a gigabyte. So it gets the same street with smaller copies, made by tools/phone.mjs.
// A computer always gets the full game. `?phone=1` shows the phone's version there, `?phone=0` the full one.
export const isPhone=(search,coarse)=>{
 const asked=new URLSearchParams(search).get('phone')
 return asked===null?coarse:asked!=='0'
}
export const LOOKS={
 full:{phone:false,dpr:Infinity,samples:4,mirror:1,shadow:2048,context:{alpha:false,powerPreference:'high-performance'}},
 // The picture is smoothed before it reaches the canvas, so the canvas itself needs no smoothing and no depth.
 phone:{phone:true,dpr:1.5,samples:2,mirror:.5,shadow:1024,context:{alpha:false,powerPreference:'high-performance',antialias:false,depth:false}}
}
// A phone leaves out every file it has a copy of. A computer leaves out the copies.
const plain=name=>name.replace(/^(phone|scans)\//,'').replace(/\.(webp|jpg|ktx2|glb|gltf)$/,'')
export function needs(names,phone){
 const copies=new Set(names.filter(n=>n.startsWith('phone/')).map(plain))
 return names.filter(n=>n.startsWith('phone/')?phone:!phone||!copies.has(plain(n)))
}
