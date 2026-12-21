# Cockroach Simulator

Cross a London street after the rain as a brown cockroach. Slip between shoes and reach the apple. Each successful crossing brings a faster crowd. An orange outline predicts a footfall. A close call restores your dash.

[Play on Open Web Arcade](https://cockroach-simulator.openwebarcade.com/)

![Cockroach Simulator](cover.jpg)

## Controls

Move with WASD, arrow keys or the touch stick. Press Space to dash, C to cycle the chase, ground and overhead views, Escape to pause and Enter to start or retry. M enables sound. The game starts silent and creates its audio context only on request.

## Build

Use Node 22.12 or newer. Run `npm ci`, then `npm run dev` for local development or `npm run build` to create a self-contained static site in dist. Serve the build over HTTP. WebGL 2 with floating-point render targets is required.

## Rendering and collision

The renderer uses the display's pixel ratio, four-sample MSAA, a depth-aware lens pass, a 4K panorama, an HDR environment and planar water reflections. The static irradiance atlas comes from Blender 4.4.3 Cycles, 48 samples with direct and indirect diffuse passes. The daylight rig uses proxy geometry for canopy, buildings and curbs. Dynamic shadows and contact shading track the skinned walkers. The roughness and normal maps preserve scanned aggregate at ground level.

To rebake, download [Urban Street 04](https://polyhaven.com/a/urban_street_04) in 4K HDR as blender/street.hdr. Run blender/bake.py in Blender's scripting workspace. The script creates a new scene and writes the float map beside the script. Run blender/encode.py with NumPy and OpenCV after the bake finishes to update public/light.jpg.

Run `node measure.mjs` to resample each civilian's two shoes at 100 phases of the walk. The collision test uses the resulting sole heights and bounds in soles.json. The pedestrian speed follows the stride length.

The MIT license applies to original code. See [credits](public/credits.txt) for asset licenses and attribution.
