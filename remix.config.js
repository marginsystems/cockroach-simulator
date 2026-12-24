// The fun parts of Cockroach Simulator in one place. Change a value, save, and the running game reloads.
// Plain values only. REMIX.md has the same list with what a player notices. Distances are metres, times are seconds,
// speeds are metres per second, colours are 0xRRGGBB. The start screen's texts are in index.html.

// The cockroach, which the player steers.
export const player={
 size:.028,           // scale of the model. It is about 6 cm long. Try .02 to .04. A shoe hits the same spot at any size.
 tint:[.52,.88,.73],  // red, green, blue the shell is multiplied by. Try 0 to 1.5 each.
 runSpeed:.535,       // on dry road. Try .4 to .9.
 waterSpeed:.41,      // in a puddle. Try .2 to runSpeed.
 dashSpeed:1.57,      // during a dash. Try 1 to 2.5.
 dashTime:.19,        // how long a dash lasts. Try .1 to .35.
 dashCooldown:1.35,   // wait until the next dash. A close call skips it. Try .4 to 3.
 jumpSpeed:1.22,      // upward speed at takeoff. Try .8 to 2. A shoe can only hit within 1.3 cm of the road.
 gravity:5.64         // pull back down, metres per second squared. Try 3 to 10.
}

// The people whose shoes are the enemy.
export const crowd={
 slowest:.78,         // pace of the slowest lane, where 1 is an ordinary walk. Try .6 to .9.
 laneSpread:.048,     // how much the pace differs from lane to lane. Try 0 to .065.
 stageFaster:.12,     // added to the pace after each crossing (.12 is 12 percent). Try 0 to .3.
 fastest:.75,         // the most that all crossings together can add. Try .3 to 1.2.
 warning:.47,         // how early an orange ring shows where a shoe will land. Try .3 to .6. Shorter is harder.
 closeCall:.22,       // a landing this near the cockroach, but not on it, refills the dash. Try .17 to .3.
 // Metres from the start to each of the nine lanes. Keep nine, in rising order. Keep the fourth at 3.16:
 // its walkers step aside for the two running commuters, who pass at 2.55.
 lanes:[.73,1.40,2.0,3.16,3.74,4.36,4.99,5.66,6.24],
 // Which shoe each of the six walkers in a lane wears: a number from the list `shoes`, counted from 0.
 // Number 8 also gives its walker grey hair and a walking stick. The last two walkers in the fourth lane are
 // the running commuters. They always wear number 8, so leave those two as they are.
 wardrobe:[
  [1,3,10,8,9,0],
  [6,4,2,0,11,12],
  [7,1,10,5,9,8],
  [2,12,3,11,8,8],
  [4,6,10,9,0,1],
  [11,8,3,12,2,4],
  [9,0,7,1,10,6],
  [5,12,4,9,8,0],
  [10,3,11,2,12,0]
 ]
}

// The name of every shoe, as the panel says it after a hit: "A red high-top came down from the left."
// Keep thirteen, in this order. shoes.js builds them: 0 to 8 are scans, 9 to 12 are made in code.
export const shoes=['a white sneaker','a red high-top','a brown boot','a pale running shoe','a black boot',
 'a purple snow boot','a grey slip-on','a black lace-up','a brown leather shoe','a teal flip-flop','a black high heel',
 'an orange flip-flop','a red high heel']

export const colors={
 ring:0xff6725,       // the warning ring on the road. Change `texts.ring` with it. Keep it bright.
 // Clothes, skin and hair of the walkers. Lists can be longer or shorter.
 shirts:[0xedc875,0xfe6026,0x90c4c6,0x68936a,0x95222d,0xeae6dd,0x648ba9],
 trousers:[0x637993,0x27364b,0x4a4438,0x966a53,0x393944,0x819da5],
 skin:[0xffe4d1,0xa47056,0xe6ae8a,0x814e39,0xfff6ea,0xcc9572],
 hair:[0x331d13,0x251a18,0x98512f,0xd1a56f,0x71665b],
 oldHair:0xb6afa5,    // walkers with a stick
 // The two running commuters, first and second.
 suits:[0x273548,0x423c3a],
 suitTrousers:[0x222d40,0x342f30],
 briefcases:[0x904325,0x211f1c],
 // Shoes 9 to 12, in order: the strap or the upper, the footbed, the rubber.
 openShoes:[[0x177e84,0xfad598,0x163939],[0x271823,0x952531,0x1a1817],[0xf57239,0x293452,0x151729],[0x931e36,0x29171a,0x1a1714]]
}

// Air and light. The sunlight and shade on the road itself are baked into public/light.webp.
export const light={
 sun:0xffdfb2,        // colour of the sun on people, props and the cockroach
 sunStrength:2.15,    // Try .5 to 4.
 sky:.91,             // brightness of the street picture in the distance. Try .1 to 1.3.
 glow:.56,            // light from the sky on people and props. Try .1 to 1.
 fog:0xc8d4db,        // colour of the haze in the distance
 fogDensity:.053      // Try 0 for clear air to .2 for thick fog.
}

// Water on the road: middle x, middle z, half width, half length. x runs from -1.2 (left) to 1.2 (right),
// z from 0 (the start) to -6.9 (the apple). Keep exactly nine: the road shader counts on it.
export const puddles=[[.015,-.348,.33,.172],[-.7,-1.21,.63,.38],[.48,-1.84,.48,.29],[.01,-2.58,.56,.22],[-.85,-3.5,.61,.53],[.59,-4.03,.86,.26],[-.17,-5.07,.51,.39],[.68,-5.95,.7,.49],[-.36,-6.42,.42,.21]]

export const appleHeight=.137  // of the apple at the finish. Try .08 to .25. The run ends 14 cm from its middle.

// The three cameras of the C key: height above the road, distance behind the cockroach, field of view in degrees.
// Try heights of .05 to .6, distances of .12 to .5 and views of 45 to 85.
export const cameras=[[.135,.19,64],[.072,.165,70],[.32,.24,60]]

// Loudness while playing, 0 to 1. The game starts muted.
export const sound={
 all:.83,             // everything together
 city:.39,            // the street
 chatter:.135,        // the murmur of the crowd
 run:.22,             // the legs of the cockroach
 step:.46,            // a shoe landing right beside the cockroach
 smash:.71,           // the hit
 voices:.39           // passers-by talking
}

// What the panels and the display say. A title has a white line and a gold line.
export const texts={
 dead:['Squashed','underfoot'],
 won:['Made it','across'],
 paused:['Taking','cover'],
 pauseStory:'Time stands still. Even the shoes.',
 goal:'the apple',                 // "5.60 m to the apple"
 runner:'the running commuter’s shoe',
 ring:['an orange ring','its orange ring'],
 closeCall:'CLOSE CALL   /   DASH READY',
 nextCrowd:'The next crowd walks faster.'
}
