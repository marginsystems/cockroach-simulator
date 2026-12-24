# Remix Cockroach Simulator

You are a cockroach on a London crossing after the rain, and every giant shoe that lands on you ends the run. The player steers, jumps and dashes through nine lanes of walking people to an apple 6.91 m away, and each crossing brings a faster crowd. It is plain JavaScript with Three.js and Vite, with no framework and no server.

## Start here

Node 22.12 or newer. From the root of the repository:

```sh
npm ci
npm run dev      # play while you edit
npm run build    # the finished game, in dist/
npm test         # needs a build first: it checks dist/ too
```

You need no key, no Blender and no other download. The people in the crowd, their shoes and the props come with the repository. To publish, follow `https://openwebarcade.com/games/cockroach-simulator/remix.md`. Only then rewrite `openwebarcade.json`: it is the listing of the original game, with its title, texts, picture and links.

## Change the numbers

All of these are in `remix.config.js`, each with its unit. The game reads them only from there.

| Value | What a player notices | Sensible range |
| --- | --- | --- |
| `player.size`, `player.tint` | How big the cockroach looks, and its colour. Hits stay the same. | .02 to .04, 0 to 1.5 each |
| `player.runSpeed`, `player.waterSpeed` | Speed on dry road and in a puddle | .4 to .9, .2 to runSpeed |
| `player.dashSpeed`, `player.dashTime` | How far a dash goes | 1 to 2.5, .1 to .35 s |
| `player.dashCooldown` | Wait until the next dash | .4 to 3 s |
| `player.jumpSpeed`, `player.gravity` | Height and length of a jump | .8 to 2, 3 to 10 |
| `crowd.slowest`, `crowd.laneSpread` | Pace of the walkers, and how much the lanes differ | .6 to .9, 0 to .065 |
| `crowd.stageFaster`, `crowd.fastest` | How much harder each crossing gets, and the limit | 0 to .3, .3 to 1.2 |
| `crowd.warning` | How early a ring shows where a shoe will land | .3 to .6 s |
| `crowd.closeCall` | How near a miss must be to refill the dash | .17 to .3 m |
| `crowd.lanes` | Where the nine lanes are | nine, rising, the fourth stays 3.16 |
| `crowd.wardrobe` | Who wears which shoe, by number | 0 to 12 |
| `shoes` | The name of each shoe in the text after a hit | thirteen names |
| `colors.ring` | The warning ring | bright |
| `colors.shirts`, `colors.trousers`, `colors.skin`, `colors.hair`, `colors.oldHair` | The walkers | any |
| `colors.suits`, `colors.suitTrousers`, `colors.briefcases` | The two running commuters | two each |
| `colors.openShoes` | The flip-flops and the high heels | four rows of three |
| `light.sun`, `light.sunStrength`, `light.sky`, `light.glow` | Warm, dull or dark light on everything that moves, and the street behind it | see the file |
| `light.fog`, `light.fogDensity` | Haze in the distance | 0 to .2 |
| `puddles` | Where the slow water is, and its size | exactly nine |
| `appleHeight` | Size of the apple | .08 to .25 m |
| `cameras` | The three views of the C key | see the file |
| `sound.all`, `sound.city`, `sound.chatter`, `sound.run`, `sound.step`, `sound.smash`, `sound.voices` | Loudness of each sound | 0 to 1 |
| `texts.dead`, `texts.won`, `texts.paused`, `texts.pauseStory`, `texts.nextCrowd` | The panels | short |
| `texts.goal`, `texts.runner`, `texts.ring`, `texts.closeCall` | Words inside other sentences | keep the grammar |

The title (in `<title>` and in the `h1`) and the first text are in `index.html`. Give your remix a name of its own there, and keep the `id`s.

## Change what things are

Sizes are metres unless a line says otherwise. Up is +Y and a model looks toward +Z.

**The shoes (the enemy).** `fit()` in `shoes.js` gives each walker a pair by its number. `pair()` takes 0 to 8 from `public/footwear.glb`, `build()` makes 9 to 12 with `open-shoes.js`. A shoe in the file is a mesh named `scan0` to `scan8`, in millimetres: the ankle at x = 0 and z = 0, the sole at y = -4, the heel at z = -70, the toe at z = 210, about 100 wide. `tuck()` narrows the trouser leg above it. What a shoe can crush is measured from its shape: after any change of shape run `node measure.mjs` (a few seconds), which rewrites `soles.json` and `yield.json`. Numbers 10 and 12 are measured in two parts, heel and front, so give new shapes to 0 to 8. Names: `shoes` in the config. Sound: `public/step.mp3`.

**The people.** `crowd()` in `crowd.js` makes 54 walkers from the nodes `man` and `woman` in `public/civilians.glb`: meshes `Head`, `Hands`, `Shirt`, `Trousers`, `Footwear`, `Eyes`, `Eyebrows` and several `Hair_`, on bones that start with `DEF-`. The walk in `public/walk.bin` moves the bones listed in `bones.json`, so keep the bones. Hang new parts on a bone, as `hang()` in the example does. `suit()` and `walkingStick()` in `commuter.js` dress the two runners and build the briefcase and the stick. Shoe 8 brings the stick.

**The cockroach.** `public/roach.glb`: one skinned mesh and one looping walk, which plays faster as it runs. It looks toward +Z, stands on y = 0, and is scaled by `player.size` in `start()` in `main.js`, so it is about 3.5 units long. A new animal needs one skinned mesh too, because `imprint()` in `impact.js` bends that mesh when it is stepped on. The colour mix is the shader text next to `player.tint`.

**The apple and the props.** `dress()` in `dressing.js` places the apple, the cans, the bags and the lamps: `put(model, x, z, height, turn, tilt)` scales any model to that height and stands it on the road. Files are `public/food_apple_01.gltf` and so on, loaded by the list at the end of `load()` in `main.js`. Set `texts.goal` to match. There are no cars in this game.

**Adding a model file.** Put a small `.glb` in `public/` and the same file again in `public/phone/`, where phones look for it. Load it with `model('name.glb')` in `load()` and add it to the parameters of `start()` in the same place. For something simple, shapes made in code are less work and need no second copy.

### Worked example: the giant shoes become cats

Cats walk on two legs over the crossing, with paws where the shoes were, a cat's head and a tail, and a hit meows. All shapes are made in code.

1. `cp docs/remix-cat.js cat.js`. `paws()` makes a pair of paws in the place of a pair of shoes, `catify()` colours the body and adds head and tail, `meow()` makes the sound.
2. Make these edits. A line with `-` goes, a line with `+` comes in its place or right after the line above it.

```diff
--- shoes.js
 import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
+import {paws} from './cat.js'
-     cache.set(key,{geometry:pair(source,shoe,female),material:scanMaterial(source,index)})
+     cache.set(key,paws(shoe,female,index))
--- crowd.js
 import {suit,grip,walkingStick,canePose} from './commuter.js'
+import {catify} from './cat.js'
  model.scale.setScalar(size);model.rotation.y=sign*Math.PI/2
+ catify(model,style)
--- audio.js
 import {sound as volume} from './remix.config.js'
+import {meow} from './cat.js'
-const names=['city','run','step','smash','splash','dash','chatter']
+const names=['city','run','step','smash','splash','dash','chatter','meow']
   if(buffers[name]||loading.has(name))return
+   if(name==='meow'){buffers.meow=meow(context);return}
- impact:['tread','shoe','sole','oops','receipt','minute','left','squeak'],
+ impact:['oops','minute','left'],
- street:['crosswalk','kitchen','gary','bus','record','cheer','rent','lift','latte','maps','parcel','umbrella','six','date','ticket','tuesday','crumb','rentals'],
+ street:['crosswalk','kitchen','gary','bus','record','cheer','rent','latte','maps','parcel','umbrella','six','date','ticket','tuesday','crumb','rentals'],
--- main.js
   sound.play('smash',volume.smash)
+   sound.play('meow',.6)
--- index.html
-<title>Cockroach Simulator</title>
+<title>Cockroach and Cats</title>
-<h1 id="title">Cockroach<em>Simulator</em></h1>
+<h1 id="title">Cockroach<em>and Cats</em></h1>
-<p id="story">Six legs. Nine lanes. One fallen apple.<br>Slip between the shoes and make it across.</p>
+<p id="story">Six legs. Nine lanes. One fallen apple.<br>Slip between the paws and make it across.</p>
```

   The two dialogue lines leave out the spoken jokes about shoes and heels. `<title>` stands in the middle of its line.

3. Edit `remix.config.js`. Paws are numbers 0 to 8 only.

```js
// inside `crowd`, in place of wardrobe:
 wardrobe:[[1,3,0,8,6,5],[6,4,2,0,7,1],[7,1,3,5,2,8],[2,5,3,1,8,8],[4,6,0,7,3,1],[5,8,3,1,2,4],[6,0,7,1,4,2],[5,2,4,3,8,0],[0,3,1,2,6,5]]

// in place of shoes:
export const shoes=['a white paw','a ginger paw','a brown paw','a cream paw','a black paw','a smoky paw','a grey paw',
 'a sandy paw','a silver paw','a teal flip-flop','a black high heel','an orange flip-flop','a red high heel']

// new, as the first line inside `colors`:
 coats:[0xf4efe6,0xe08a3c,0x6b4630,0xe9cfa3,0x26242a,0x5d6472,0x8d9096,0xc09a63,0xc4c8cc], // fur of paws 0 to 8

// inside `texts`, in place of the lines with the same names:
 dead:['Squashed','under a paw'],
 pauseStory:'Time stands still. Even the cats.',
 runner:'the running cat’s paw',
```

4. `node measure.mjs` (it prints nothing when all is well), then `npm run build` and `npm test`. One test, about the edits of this example, is now skipped.

The cats take their colour from `coats`, so the colours of shirts, trousers, skin and hair no longer show. The two runners keep their suits and briefcases, and the silver cats (paw 8) their walking sticks.

For dogs, robots or dinosaurs keep the steps and change the shapes in `cat.js`. Keep a paw flat below, about as long and wide as a shoe, with the toes bent up a little.

## Change the look, the sound and the levels

- **Road and puddles.** Stripes, yellow lines, water and ripples are drawn by the shader in `street()` in `road.js`. The asphalt pictures are in `scans/`, their phone copies in `public/phone/`. Sunlight and shade on the road are baked into `public/light.webp`, and the light on moving things into `public/crossing.bin`. New ones need Blender: `docs/engineering.md`.
- **Backdrop.** `scans/london.webp` on a computer, `public/phone/london.ktx2` on a phone. For dusk, lower `sky`, `glow` and `sunStrength` in the config, and the 1.4 behind `baked` in `road.js`, which is the light on the road.
- **Lens and colour.** Blur, vignette and contrast are in the last shader in `optics.js`. Fonts, buttons and panels are in `style.css`.
- **Sound.** Every sound is `public/<name>.mp3`: replace a file and keep its name. What people say is in `dialogue` in `audio.js`, and each name there is a file. Take out what no longer fits, but leave at least one name in each list. After a hit: `tread` ("that's going to be in the tread"), `shoe` ("my last clean shoe"), `sole` ("he's part of the sole now"), `oops` ("I thought that was a raisin"), `receipt` ("I kept the receipt for these"), `minute` ("a moment of silence"), `left` ("your other left"), `squeak` ("did my shoe just squeak?"). After a win: `made`, `photo` ("photo finish by an antenna"), `clap`, `owe`, `legend`. On the street, `crosswalk`, `bus` and `six` name a cockroach or its six legs, `lift` names heels, and the rest is small talk.
- **Levels.** Each crossing is the same street with a faster crowd and another moment to start. Pace, lanes, shoes and puddles in the config change it. The length is fixed: 6.91 is written in `main.js` and `dressing.js`, and the baked light ends there. `itinerary()` in `traffic.js` holds who walks which way, and when.

## How the code is laid out

`index.html` loads `scans.js` (download and start screen), `startup.js` starts `main.js` (input, camera, rules, panels). `crowd.js` poses the walkers and finds hits, with `traffic.js` (where everyone is), `walk.js` (the gait), `shoes.js`, `open-shoes.js` and `commuter.js`. `impact.js` squashes, `story.js` writes the texts, `dressing.js` adds props and droplets, `probes.js` lights whatever moves, `optics.js` draws, `phone.js` and `phone-pictures.js` hold the phone version. `vite.config.js` cuts big files into pieces for `dist/`.

## Keep it working

- Only relative paths, and no requests to other servers. A remix gets no camera and no multiplayer server. This game uses neither.
- The page may run without storage. Keep every use of `localStorage` inside `try`, as it is now.
- Phones get other pictures. `?phone=1` in the address shows that version on a computer, so open both. New shapes get light only from a skinned mesh or with `userData.streetLight=true`.
- These look unused but are needed: `bones.json`, `foot.json`, `soles.json`, `yield.json`, everything in `public/phone/`, and the shoes nobody wears.
- The game starts muted. Leave it so.

## Check your remix

1. `npm run build && npm test`. If you changed the pace, the lanes or a shoe, the test "a planted shoe that slides off its mark" is allowed to fail: it replays one recorded moment of the original crowd. If you moved the first puddle, the two tests about spray and the mirror look for it in its old place. Any other failure is a real one.
2. `npm run preview`, open the address and once more with `?phone=1`. The start button turns from "Loading" to "Start crossing". Hold W: rings appear, something steps on you, and the panel names it. Then try to cross to the apple. To see the end without practice, set `crowd.warning` to .6 and `player.runSpeed` to .9 for a moment, and put them back.
3. Get the uploader from `https://openwebarcade.com/cli/openwebarcade.mjs`, save it outside the repository and run `node openwebarcade.mjs check dist` with its path. It should say "Looks good".

## Credit

`LICENSE` and every copyright line stay as they are. `public/credits.txt` stays in the build: the cockroach, the walk and the shoes are free to use only with those names. The line "Built by Mergestorm" on the start screen (`#maker` in `index.html`) says who made the original game: please keep it and add your own name next to it. Add your own name and the sources of anything new at the top of `public/credits.txt`, above the first line. An agent that knows no name leaves that to its person and says so.
