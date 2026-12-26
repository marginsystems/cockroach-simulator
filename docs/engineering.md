# How Cockroach Simulator works

[Play the game](https://cockroach-simulator.openwebarcade.com/) · [Setup and controls](../README.md)

![The cockroach reflected in a London puddle beneath a crowd of pedestrians](../cover.jpg)

## A centimetre changes the game

The camera sits 13.5 cm above the road in chase mode. Switch to ground view and it drops to 7.2 cm. At that height a floating heel or a reflection sliding across the road is easy to spot. The game uses metres for movement, foot positions, puddles, camera offsets and the lighting grid so all five agree.

[main.js](../main.js) samples movement, steers the shell toward the direction of travel and advances the simulation in steps of at most 16 ms. A frame contributes at most 85 ms, limiting how far a shoe can travel after a stall. The crowd evaluates collisions during the substeps, then poses visible skeletons once for the rendered frame.

## Racing your own crossing

[pace.js](../pace.js) borrows the idea of racing a recorded run from Rainline. The white tick shows the previous best's position along the street, including retreats. The game samples it ten times per second, in millimetres. Runs over two minutes keep just the lane times. Each split uses the first forward crossing of that lane's centre, interpolated within the simulation step.

Only a new best replaces the recording. The saved time and lane positions have to match the current record and street before the display uses it. The original per-stage time stays valid on its own. The arcade still receives one time in milliseconds per finish. Neither a restart nor a split submits a score.

[pad.js](../pad.js) samples a standard controller once per frame, even on menus. A radial dead zone and edge-triggered buttons let the same stick and buttons work for racing and menu choices. The keyboard and touch inputs also work in frames where the browser denies access to the Gamepad API.

## How a footstep becomes a hazard

1. [walk.js](../walk.js) reads the captured walk from `public/walk.bin` using the channel names in `bones.json`. It samples each rig’s neutral ankle and toe transforms. Heel strike, flat stance, toe roll and swing are evaluated against that rest pose.
2. During stance, the ankle travels backward relative to the hips at the walker’s forward speed. This keeps the planted shoe from skating. [shoes.js](../shoes.js) binds 13 shoe variants to the foot bones. The two flip-flops and two pumps use the [MakeHuman foot](../foot.json) extracted from the CC0 MPFB base mesh. To rebuild the mesh, run `python3 tools/extract-foot.py /path/to/mpfb/data/3dobjs/base.obj` from the repository root, then regenerate the sole samples.
3. [measure.mjs](../measure.mjs) samples the skinned shoe vertices at 100 phases per stride for each rig and style. Each foot in `soles.json` stores centre X, minimum Y, centre Z, width and length.
4. [crowd.js](../crowd.js) interpolates those samples, aligns the lower sole with the street and predicts the next landing from the walker’s speed and phase. An orange ring appears up to 0.47 seconds before a nearby landing, stays around the shoe while the sole is flat and fades as the heel lifts, so whatever can crush the cockroach is marked. A hit requires a low sole, a low cockroach and horizontal overlap with the footprint. A planted shoe that has slid more than 4 cm from its landing spot loses its ring and [shoves](../impact.js) instead.
5. The renderer tests whole-body bounds against the camera frustum, including the reflected vertical extent. It can draw another copy of a walker farther along the lane while the previous one is still on screen. Distant walkers use the same continuous stride clock as nearby ones.

A dash lasts 0.19 seconds and normally needs 1.35 seconds to recharge. A near miss resets that cooldown. A stomp briefly slows the crowd, compresses the shell and pulls the camera up before showing the retry prompt. [story.js](../story.js) writes that prompt from the hit itself: which shoe, from which side, whether it landed or was already standing, and how far the apple was. Each new stage adds 12 percentage points to walking speed, capped at 1.75 times the original pace.

The warm edge on the side of an approaching foot uses the same predicted time and location as the ring. [hud.js](../hud.js) gives the most urgent nearby landing priority. A foot between the camera and the player has a small dithered cutaway, adapted from Midnight Snack, so the shell stays visible. This affects only the main view during play and pause. Impacts and shadows use the entire shoe.

## Lighting the road and the moving cast

The street combines Poly Haven’s Asphalt Pit Lane scan with procedural crossing paint, scattered grit and instanced debris. The 4K London panorama supplies the visible background. A separate HDR environment supplies image-based lighting.

**Static light.** [bake.py](../blender/bake.py) builds proxy occluders for buildings, curbs and canopy in Blender Cycles. It bakes direct and indirect diffuse illumination at 48 samples into a 2048 × 2048 atlas covering 12 metres square. The road shader samples the atlas in world space, independently of the repeating asphalt texture.

**Moving objects.** [probes.py](../blender/probes.py) samples six opposing hemispheres at each of 9,801 locations. The difference between opposing samples gives a dominant incoming direction. Their shared light supplies an ambient term. [probes.js](../probes.js) samples the result with trilinear filtering at the shaded point in both the main and mirrored views. Real-time directional shadows and soft contact shadows anchor the feet and shell.

| Field in `public/crossing.bin` | Encoding |
| --- | --- |
| Layout | Two consecutive 33 × 9 × 33 RGBA8 volumes, X fastest |
| Origin and spacing | Origin (−2, 0.015, −7.5) m, spacing (0.125, 0.25, 0.25) m |
| First volume | RGB maps direction from [−1, 1] to [0, 1]. Alpha stores half the amplitude. |
| Second volume | RGB stores half the directional radiance. Alpha stores mean ambient light. |

## Water, reflections and the lens

[optics.js](../optics.js) mirrors the camera position, direction and rolled up axis across the street, hides the road to avoid feedback and renders the reflected scene. The normal and mirrored views share a shadow map updated before either view draws. Both targets match the drawing buffer and use 4× MSAA when supported.

If either HDR color or depth lacks 4× MSAA, desktop supersamples at twice the width and height. On phones those two oversized buffers could exhaust memory. Both views stay at display size and keep 2× MSAA if both formats support it. A final FXAA pass smooths the combined image, including the water, using one full-size RGBA8 texture without a depth buffer. Only this fallback allocates that texture. The HUD is outside all filters.

[road.js](../road.js) starts each splash at two separated points. Every point contributes a signed surface slope. Where the slopes point the same way, the reflection bends more. Where they oppose one another, it settles. Summing the slopes **before** computing the normal and highlights produces interference. A spatially varying wave speed breaks the circular symmetry. The shader attenuates short waves at a distance and fades them near the shore. [dressing.js](../dressing.js) adds airborne droplets.

The lens pass reconstructs distance from depth, keeps focus near the cockroach and softens the foreground, distant scenery and frame edges. A radial lens warp and extra blur during a dash convey speed. The HUD stays outside this pass so the timer and warnings remain readable.

## Audio and delivery

[audio.js](../audio.js) creates a Web Audio context on the first sound toggle. Looping street ambience and running sounds use gain ramps. As in Buzz Out, short sounds can be panned. Steps and shoe splashes fade with distance and pan with their position relative to the shell.

While the street downloads, the title uses a still of the first rendered frame. To refresh the two pictures in `intro/`, capture the canvas without the interface at 1600 × 900 and 720 × 1280. Let the live view replace the still after the first draw.

[vite.config.js](../vite.config.js) splits scene files into pieces of at most 2 MiB and uses gzip when it saves more than 4%. [scans.js](../scans.js) starts twelve download workers alongside the renderer import, interleaves the files and retries stalled pieces. Each received block resets the inactivity timer. A failed or silent renderer import gets one fresh URL after at most 12 seconds. Only the winning module initializes WebGL. On failure the loader cancels pending downloads, releases temporary URLs and keeps Reload visible. The loader reassembles each file, decompresses it when needed, checks its length and releases temporary object URLs after loading. The [build tests](../check.test.js) compare reconstructed files byte for byte with the sources.

## Phones and tablets

A browser on a phone closes the page when it takes too much graphics memory, and the full street takes over a gigabyte. [phone.js](../phone.js) therefore holds two sets of settings and picks one with `(pointer: coarse)`. `?phone=1` in the address shows the phone's version on a computer and `?phone=0` shows the full one on a phone. A computer downloads none of the phone copies and draws the full pictures at full size.

| | Computer | Phone |
| --- | --- | --- |
| Pictures | WebP at full size, unpacked on the graphics card | KTX2 copies, packed on the graphics card at 4 or 8 bits a pixel |
| Pixel ratio | The display's own | At most 1.5 |
| Smoothing | 4× MSAA or supersampling | 4× MSAA or FXAA with up to 2× MSAA |
| Puddle mirror | Full size | Full size |
| Shadow map | 2048 | 1024 |
| Backdrop | A cube made by three.js from the 4096 × 2048 panorama | The same 4096 × 2048 panorama sampled directly |

[phone-pictures.js](../phone-pictures.js) holds what only phones use. Three workers unpack one picture each. Every picture goes to the graphics card before the first frame and its copy in memory is dropped, so a graphics reset reloads the page.

## Rebuilding generated data

### Pictures and models

Pictures ship as WebP at full size, and model geometry is packed without changing a value, so the soles still meet the ground exactly as measured. After adding or replacing a model or a photo, run [tools/squeeze.mjs](../tools/squeeze.mjs) on it. It prints how close each picture stays to its source.

Then run [tools/phone.mjs](../tools/phone.mjs) with its name to make the copy for phones in `public/phone/`. It replaces the pictures and copies the shapes byte for byte. The build tests compare them.

Run the build and tests in the [README](../README.md#run-locally) after changing any generated data. Keep the source change and its generated outputs together.

### Walk or shoe changes

Run `node measure.mjs` from the repository root after changing either rig, the walk cycle, shoe geometry or skin weights. Inspect the updated `soles.json` and `yield.json`. Check both feet in ground view for sliding and verify that landing rings line up with the soles.

### Street geometry or lighting changes

1. Download the 4K HDR of [Urban Street 04](https://polyhaven.com/a/urban_street_04) to `blender/street.hdr`. Update the proxy geometry and lights in the bake script to match the scene.
2. In Blender’s Scripting workspace, open and run [bake.py](../blender/bake.py) from disk. The original bake used Blender 4.4.3. Wait for the new `blender/light.raw` and `blender/irradiance.exr`. If the bake fails, inspect `blender/bake.error`.
3. Keep the generated crossing scene active and run [probes.py](../blender/probes.py) in Blender. This updates `public/crossing.bin`.
4. In a Python environment with NumPy and OpenCV installed, run `python3 blender/encode.py` from the repository root. This converts the float atlas to `public/light.webp`.
5. Rebuild and test. Inspect the lit and shaded sections of the crossing and their reflections while moving. Start the playtest muted. Confirm that thin antennae and bright reflected edges remain stable at the intended display resolution.

When sound is enabled, a second loop adds indistinct crowd chatter. Six stereo conversations pass from side to side with a randomized gap between exchanges. Getting stepped on or reaching the apple fades the current pair and cues a reaction. A nine-second cooldown prevents repeated jokes on quick retries. Audio files load independently after the first sound toggle.

### Pedestrians in a hurry

[traffic.js](../traffic.js) maps simulation time to distance along the street. Each walker has a different rhythm. A smooth speed ramp brings some walkers to a stop during double support. People approaching the runner step aside, and the first waits as he runs past. Footfall warnings sample the same distance curve as the character animation and solve for the next landing time. Stepping aside moves the whole walker by up to 22 cm while a foot is on the ground. In every other lane a planted foot drifts 3 cm at most. That is why a shoe in this lane is only deadly near its mark.

The commuter uses the 49-frame Neutral_FR capture from Coastline, rotated to right heel strike. His free arm follows the capture while the other carries the case. His shoes can both leave the pavement during flight. Run `node measure.mjs` after changing the gait or footwear to regenerate the contact samples.

### Stops and cadence

The pedestrian who gives way to the runner blends into a planted stance in the last part of the stride. The feet settle 96 mm apart along the direction of travel before character scaling. The standing clip and its contact samples in `yield.json` use the same distance clock. Other walkers vary speed without stopping. Two overlapping rhythms shift individual steps without accumulating drift.

### Open shoes and walking sticks

The heel tip of a pump can land before the forefoot. Each frame in `soles.json` retains the full shoe bounds, followed for pumps by two independent patches. Each patch stores minimum height, minimum and maximum forward distance, and minimum and maximum lateral distance in metres. Collision detection, puddles and contact shadows use these separate patches so the space under the arch stays open.

A right-hand cane advances with the opposite foot. Its reach decreases by the distance walked during stance. A second correction cancels the sideways movement of the hips. During swing the ferrule rises and advances to the next plant. Two suited commuters pass half a street circuit apart, carrying different leather cases.

### Photographed soles

The nine closed pairs in `public/footwear.glb` originate from scans credited in [credits.txt](../public/credits.txt). Each scan retains its UV layout, upper, outsole and tread. Source photographs and the corresponding maps are 1024 × 1024 in this release. The mesh is aligned in millimetres with the toe facing +Z, the back of the heel about 70 mm behind the ankle, and the loaded sole at −4 mm. The import aligns the heel and ball with the ground using the lower profile of the scan. The scan is mirrored at the other ankle with reversed triangle winding. Both feet share one material and one draw per actor.

The loader treats base color as sRGB and normals and roughness as linear. For eight scans the normal map comes from the model. For the low white sneaker the surface gradients are derived from the photograph. Roughness uses a mix of source roughness or inverse gloss, material-specific response and local texture variation. The white sneaker uses image luminance instead of a measured gloss channel. Packed maps store occlusion in red where supplied, roughness in green, and zero metalness in blue. Color overrides are applied only in the game, so the attributed source scans can still contain the manufacturers’ marks.

The static street stays fixed. Shoes move through the existing Cycles probe volume and cast live shadows. Run `node measure.mjs` after changing the GLB, offsets or gait. The same fitting code runs during measurement and play.
