# Cockroach Simulator

Cross a London street after the rain as a brown cockroach. Slip between shoes and reach the apple. Each successful crossing brings a faster crowd. An orange outline predicts a footfall. A close call restores your dash.

[Play on Open Web Arcade](https://cockroach-simulator.openwebarcade.com/)

![Cockroach Simulator](cover.jpg)

## Controls

Move with WASD, arrow keys or the touch stick. Press Space to dash, J to jump, C to cycle the chase, ground and overhead views, Escape to pause and Enter to start or retry. M enables sound. The game starts silent and creates its audio context only on request.

## Build

Use Node 22.12 or newer. Run `npm ci`, then `npm run dev` for local development or `npm run build` to create a self-contained static site in dist. Serve the build over HTTP. WebGL 2 with floating-point render targets is required.

## Rendering and collision

The renderer uses the display's pixel ratio, four-sample MSAA, a depth-aware lens pass, a 4K panorama, an HDR environment and planar water reflections. The static irradiance atlas comes from Blender 4.4.3 Cycles, 48 samples with direct and indirect diffuse passes. The daylight rig uses proxy geometry for canopy, buildings and curbs. Dynamic shadows and contact shading track the skinned walkers. The roughness and normal maps preserve scanned aggregate at ground level.

To rebake, download [Urban Street 04](https://polyhaven.com/a/urban_street_04) in 4K HDR as blender/street.hdr. Run blender/bake.py in Blender's scripting workspace. The script creates a new scene and writes the float map beside the script. Run blender/encode.py with NumPy and OpenCV after the bake finishes to update public/light.jpg.

Run `node measure.mjs` to resample both feet on both civilian rigs in each of the eight shoe styles at 100 phases of the walk. The collision test uses the resulting sole heights and bounds in soles.json. The pedestrian speed follows the stride length.

The MIT license applies to original code. See [credits](public/credits.txt) for asset licenses and attribution.

## Directional probes

After the street bake finishes, run blender/probes.py in the same Blender scene. The probe receivers sample six hemispheres in Cycles at each of 9,801 locations. Walkers are excluded so moving shadows remain dynamic. Rebuild both passes if the static lighting or occluders change.

public/crossing.bin contains two contiguous 33 × 9 × 33 RGBA8 volumes with X fastest. The first maps incident direction from [-1, 1] to RGB and stores half the amplitude in alpha. The second stores half the directional RGB radiance and the mean ambient term. Grid origin is (-2, 0.015, -7.5) metres, with steps (0.125, 0.25, 0.25) along the game axes. probes.js uses trilinear interpolation at the shaded point in both the main and reflected views.

The source JPEGs are in scans/. Vite packs the scans and scene assets into independently retryable 192 KiB pieces, using gzip where it reduces size. The browser reassembles the original files before decoding. Network reads start alongside the renderer download and the timeout resets on every received block. Run `npm run build && node --test check.test.js` to check the field and verify byte equality for all packed assets and planted-foot stability.
