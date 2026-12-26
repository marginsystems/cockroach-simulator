# Cockroach Simulator

**[Play in your browser](https://cockroach-simulator.openwebarcade.com/)** · [Open Web Arcade listing](https://openwebarcade.com/games/cockroach-simulator) · [How it works](docs/engineering.md) · [Run locally](#run-locally) · [Credits](public/credits.txt)

Six legs. Nine lanes of shoes. One fallen apple.

Cockroach Simulator is an open-source, third-person browser game built with **Three.js** and WebGL 2. A London street after rain looks different when the camera is a few centimetres above the asphalt. A puddle slows you down. A single footstep can end the run.

Open Web Arcade also lists other [open-source Three.js games](https://openwebarcade.com/engine/three-js).

<p align="center">
  <a href="https://cockroach-simulator.openwebarcade.com/"><img src="docs/crossing.gif" alt="A brown cockroach waits for a red shoe, dodges boots, jumps and reaches the apple in 14.93 seconds"></a><br>
  <em>First crossing in 14.93 seconds. Can you beat it?</em>
</p>

## How to cross

Watch the orange outlines. Each one shows where a nearby shoe will land, stays while it stands there and fades as the heel lifts. Touching a marked shoe is as deadly as being under it, so wait for the ring to fade, then slip through the gap. Save your dash for water or the last few centimetres to the apple. A close call instantly recharges it.

The crowd gets faster after each crossing. At the apple you can go on to the next one or run the same one again to beat your time. On your next visit, use the arrows on the title screen to pick a crossing you've unlocked. The game remembers your progress when browser storage is available. Each crossing has its own leaderboard on Open Web Arcade.

**Race your best.** The nine gold marks track the lanes you've reached. Set a best time and a white tick will race you along the bar on your next attempt. Each time you reach a lane, the game shows how much time you've gained or lost. An older record still counts and gets its first set of splits when you beat it.

| Action | Keyboard |
| --- | --- |
| Start, retry or continue | Enter |
| Restart this crossing | R |
| Move | WASD or arrow keys |
| Dash | Space |
| Jump | J |
| Cycle chase, ground and overhead cameras | C |
| Pause or resume | Escape or P |
| Toggle sound | M |

On a touchscreen, steer with the left stick and tap **Jump** or **Dash**. Watch the dash button refill. The camera, pause and sound buttons are at the top. The game starts muted.

With a standard gamepad, steer with the left stick or D-pad. Use **A** to confirm or jump, **X** to dash, **Y** to switch views and **Start** to pause. Press **X** on the pause or win screen to replay the same crossing.

Phones and tablets load [a lighter copy of the street](docs/engineering.md#phones-and-tablets), because their browsers close a page that needs too much graphics memory.

## Run locally

Use Node.js 22.12 or newer and a browser with WebGL 2 and floating-point render targets. The repository includes the baked lighting, animation data and scene assets. You only need Blender to change the lighting bake.

```sh
git clone https://github.com/marginsystems/cockroach-simulator.git
cd cockroach-simulator
npm ci
npm run dev
```

Open the local URL printed by Vite. To build, test and preview the production version, run these commands from the repository root.

```sh
npm run build
node --test
npm run preview
```

Serve the entire `dist/` directory over HTTP or HTTPS. The production loader fetches binary pieces relative to the page, so opening the HTML file directly will fail. Build before testing because the integrity tests read the generated manifest.

## Remix it

Make this game your own, or tell your AI agent something like "remix this game, but make the giant shoes cats". [REMIX.md](REMIX.md) is the guide: how to run the game, which file holds what, and a complete example. The speeds, colours, shoes and texts are in [remix.config.js](remix.config.js). Publish your version from the [remix page](https://openwebarcade.com/games/cockroach-simulator/remix).

## Inside the game

| What you see | How it works |
| --- | --- |
| A shoe planting flat | [Walk retargeting](walk.js) and [measured sole bounds](measure.mjs) drive the pose and the hit test. |
| A reflection breaking apart | The [puddle shader](road.js) combines waves from paired contact points before shading the surface. |
| A moving shadow in baked sunlight | [Cycles](blender/bake.py) supplies static light. [Directional probes](probes.js) and live shadows light the moving cast. |
| A street at insect scale | [Camera motion](main.js), [depth blur and lens distortion](optics.js) keep the shell sharp and the skyline distant. |

Read the [engineering notes](docs/engineering.md) for the render passes, crowd simulation, sound system, asset delivery and instructions for rebuilding generated data.

## License and attribution

Margin Systems releases the original game code under the [MIT License](LICENSE). The Poly Haven scans, HDR environment and props, along with the MakeHuman and Quaternius civilian assets listed in the credits, are CC0. The cockroach and walking motion use CC BY 4.0. Fonts and sounds have separate terms. See the [asset credits and license notices](public/credits.txt) before reusing them.

The gameplay recording shows [CK’s cockroach](https://sketchfab.com/3d-models/cead55b8aa8643d48d67240bad028592), scaled and recolored, and retargeted walking motion from [100STYLE](https://www.ianxmason.com/100style/) by Ian Mason, Sebastian Starke and Taku Komura. Both sources are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
