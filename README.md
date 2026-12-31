# We’re Not Live Yet

[![We’re Not Live Yet. A red tile leans as a pair of tweezers lifts a striped safety gate.](public/media/cover.jpg)](https://nearbycoder.github.io/were-not-live-yet/play/)

**[Play in your browser](https://nearbycoder.github.io/were-not-live-yet/play/) · [Show page](https://nearbycoder.github.io/were-not-live-yet/) · [Watch the trailer](https://nearbycoder.github.io/were-not-live-yet/#trailer) · [720p stream](https://nearbycoder.github.io/were-not-live-yet/media/trailer-720.mp4) · [Original 1080p MP4](https://nearbycoder.github.io/were-not-live-yet/media/trailer.mp4) · [Captions](public/media/trailer.en.vtt)**

For forty years, Vera Bell has put this town on television. Tonight is Channel 18’s last broadcast. The crew has rebuilt the city with 328 dominoes, the phones have been cut, and you’re the last pair of steady hands in the building.

Remove eighteen safety gates. Every clean lift gives the next accident a longer way to travel. The very thing you spend rehearsal trying to prevent is the show everyone came to see.

## The first minute

1. Start at **Central Station**. Grab a numbered gate, follow the bright guide, and let go when the tips turn green. Watch two lines join on the desk map.
2. If the tiles go, get ahead of the wave. Hold your glove on a green ring at an empty slot until the wave stops. A finger on a standing tile can start a second wave. The mechanism puts back only the gates a wave crossed.
3. Turn the wrist at **Ferry Reach**. A spill can race down both sides of the fork. At **Beacon Hill** there are two bends per gate. Visit the three districts in any order.
4. Once every gate is out, park the tweezers in **Rack**, press **LIVE**, then push the gold tile. Stay through sign-off.

Try leaving one easy straight gate between the two longest runs. For the **No emergency finger** challenge, switch it on at the title screen. One early fall ends the take. Gold must fall first, on air.

![The lit wrist guide over Ferry Reach, with the three-camera switcher, map and tally on the desk](public/media/river.jpg)

## Controls

| Device | Select and lift | Turn | Emergency glove | Cameras and cues |
| --- | --- | --- | --- | --- |
| Mouse | Hold left on a number and drag | Keep left down, add right or Shift and move sideways | Space over an empty slot, or hold left there during a spill | Click a district, Rack, LIVE and gold |
| Touch | Press a number and trace the guide | Keep tracing with one finger | Hold an empty slot | Tap the desk buttons and gold |
| Keyboard | Left/right to select, hold Enter and follow arrows | Add Shift on sideways legs | Select ahead with arrows, hold Space | 1/2/3 or Q/E, then Enter for each cue |
| Standard gamepad | D-pad or left stick, hold A | Add X or right trigger | Select ahead, hold B or left trigger | Bumpers to travel, A for each cue |

Let go of the lift control to set down the gate. Your spring-loaded tips can overshoot the pointer. Watch the tips and give them time to settle.

**Esc / Start** pauses. **H / Y** opens help. **M / View** mutes. During a spill, hold **F / X** or use **Speed up**. Menus accept arrows, stick or D-pad, Enter or A to confirm and Esc or B to return. Gamepad labels use the standard browser mapping.

**Settings** has independent music, effects and voice levels, captions, reduced motion, and an optional steady hand with wider guides and automatic turns. The challenge disables steady hand and the emergency glove. A rehearsal saves locally, even if a spill is in flight. With storage blocked, progress lasts for the current page. A challenge keeps the regular rehearsal separate.

## Run locally

Use Node.js 20.9 or newer and a browser with WebGL 2 and WebAssembly. The repository includes the shipping Blood module, media and font lockfile.

```sh
npm ci
npm run bundle
npm test
npm run dev
```

Open [the local show page](http://127.0.0.1:48418/) or [the game](http://127.0.0.1:48418/play/). A static HTTP server is required for the WebAssembly fetch. All release URLs are relative except social metadata, canonical URLs and outbound links. No keys or backend are needed.

## Rebuild the simulation

Install [Blood](https://blood-lang.org/) **0.0.28**, Clang and `wasm-ld`. [The package](sim/package.blood) pins the compiler. [The wrapper](tools/blood.sh) looks for `~/.blood/toolchains/v0.0.28/blood` and then `blood` on PATH. Set `BLOOD_BIN`, `BLOOD_CC` and `BLOOD_WASM_LD` to override their locations. The checked-in module was built using LLVM and LLD 21.1.8. The wrapper runs offline with a per-checkout cache and automatic toolchain switching off.

```sh
npm run test:sim
npm run check
```

`check` runs Blood's checker and linter, compiles the cdylib for `wasm32-unknown-unknown`, bundles the website and runs the module tests. Use `npm run build` to recompile and bundle without the checks. Use `npm run bundle` to rebuild the site from the checked-in WASM alone.

## Inside the studio

- [Blood](sim) owns the track geometry, spring motion, collision limits, connected runs, fork, wave timing, predicted arrivals at each slot, saves, selective resets, challenge, broadcast sequence and scoring. The [host](src/studio.js) submits inputs and reads the simulation's memory. The WASM imports no host functions.
- [The renderer](src/scene) builds the miniature in Three.js. Its cameras share the projection used for input. The sign-off uses the [second camera plate](src/window.js).
- [The control desk](src/glass.js) and [input handlers](src/input.js) share the same grip and glove actions on all devices. A separate [narration and audio layer](src/audio.js) makes room for Vera when she speaks.
- [Verification and trailer instructions](docs/production.md) cover the small four-gate prototype, complete playthroughs, public checks and how to recut the film.
- [Credits and reuse](CREDITS.md) document the art, original generated audio, fonts and third-party notices.

Code is [MIT licensed](LICENSE). Original media is available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) to the extent of the contributors’ rights.
