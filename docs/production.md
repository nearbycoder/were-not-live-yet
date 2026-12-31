# Studio notes

## What actually runs

The entry point [src/entry.js](../src/entry.js) loads [the compiled module](../public/play/studio.wasm) and starts the frame loop. A failed WASM load is a visible startup error. The game has one simulation.

The simulation uses two 8,192-word arenas in WASM memory. The first is the live table. To save during an accident, the host copies the table to the second arena and advances the same Blood function until it settles. A reload cannot put an accident back in the bottle. The live clock and the player’s chance to rescue the track are untouched.

| Source | Responsibility |
| --- | --- |
| [board.blood](../sim/board.blood) | Memory layout, tooling paths, four-gate test bench and cubic curves resampled by arc length |
| [city.blood](../sim/city.blood) | Three hand-authored districts and the two branches at the pier |
| [wrist.blood](../sim/wrist.blood) | A damped spring, wrist detents, brief near misses, sustained contact and steady hand |
| [machine.blood](../sim/machine.blood) | Connected runs, physical picks, progress, waves, local resets, cues and scores |
| [lookahead.blood](../sim/lookahead.blood) | Earliest time each open slot is threatened, including a second simultaneous strike |
| [exports.blood](../sim/exports.blood) | WebAssembly entry points. The assist entry point lives in the wrist module. |
| [studio.js](../src/studio.js) | WebAssembly host and read-only views of tiles and gates |

Blood advances 120 times per simulated second. Each fallen tile tries its unfallen neighbours after ten ticks in rehearsal and six on air. A gate is a guarded edge in a tree. With the gate out, a finger must already be on the edge when the wave arrives. A successful block ends only that front. A gate springs back if the wave actually crossed it.

The map, warning arcs and projected risk display read these same labels and arrival times. A full dark-studio collapse can bring back all eighteen gates. Only the sequence Rack, LIVE and gold starts the scored broadcast.

## Verification

From the repository root, after `npm ci`, the following steps rebuild and check the core.

```sh
npm run test:sim
npm run check
npm run test:media
npm run test:format
```

The native tests require Blood 0.0.28. Set `XDG_CACHE_HOME` to an empty directory outside the checkout to exercise the compiler without the local build cache. The JS tests instantiate the actual WASM with no imports and replay hand movements. A small fork checks order-dependent loss. One full-size test waits a second, then holds a glove at station slot two. It preserves 91 of the 109 tiles that would have fallen. A second run lifts the finger too early.

### In-engine acceptance tests

Install a Playwright browser with WebGL 2 support or use a local Chrome installation.

```sh
npx playwright install chromium webkit firefox
npm run test:browser
BROWSER=webkit npm run test:browser
BROWSER=firefox npm run test:browser
```

Set `CHROME_CHANNEL=chrome` to select installed Chrome. Run the three commands sequentially. The harness creates a loopback-only copy with a deterministic clock. The driver dispatches input events and reads the game state. Gamepads are simulated using the standard Gamepad API mapping. The private driver entry is excluded from the distribution.

Each engine exercises eight viewport sizes from 320×568 to 1440×900. At each size, mouse, touch, keyboard and gamepad each play a normal run with a save, win, replay and title return. All four also fail a challenge, retry and win a clean one in a different order. The 390×844 pass denies storage. These tests emulate input and viewports, and do not represent physical-device certification.

### Stock client and live host

Start `npm run dev` after a build. Run these checks in another terminal. For a deployed copy set `SITE_URL` to its full root URL, including the trailing slash.

```sh
npm run test:release
CHROME_CHANNEL=chrome npm run test:site
CHROME_CHANNEL=chrome npm run test:stream
CHROME_CHANNEL=chrome npm run test:a11y
CHROME_CHANNEL=chrome npm run test:safe
CHROME_CHANNEL=chrome npm run test:client -- keys
CHROME_CHANNEL=chrome npm run test:client -- pad
CHROME_CHANNEL=chrome npm run test:client -- touch --full
BROWSER=webkit npm run test:client -- mouse --full
```

The client checks use browser input and the ordinary game clock. The pad test substitutes virtual controller samples for a physical device, including menu actions. The touch test sends browser touch gestures using Chromium’s debugging protocol. The safe-area test uses that protocol’s inset emulation. For a shorter mouse or touch test, omit `--full` to stop after a successful recovery and reload. The site test also serves a second origin on loopback to exercise framing, blocked storage, resizing and cross-origin MP4 and WebVTT playback. It needs a browser with H.264 and AAC support.

The accessibility check runs axe-core on seven screens at desktop and phone sizes. It also checks the browser's accessible names after the station artwork is inserted. Automated checks cover only part of accessibility. The 3D table requires visual tracking.

```sh
export SITE_URL=https://nearbycoder.github.io/were-not-live-yet/
STUDIO_WASM="${SITE_URL}play/studio.wasm" npm test
npm run test:release
```

The release check compares the served bytes with `dist/`, including all recordings, downloadable media, fonts, scripts and licenses. It checks the media CORS headers and real HTTP byte ranges. The WASM tests accept the deployed module directly.

## Trailer for the web

**Watch trailer** and the button on the monitor play [the 720p edition](../public/media/trailer-720.mp4). After playback starts, the browser provides playback, seeking, volume, captions and full screen. The **Original 1080p** link downloads [the production master](../public/media/trailer.mp4). Both editions run for 48 seconds at 30 fps with the same stereo AAC and embedded English subtitles.

To rebuild only the web edition from the checked-in master, install FFmpeg with libx264 and ffprobe. Run the following commands from the project root after `npm ci`.

```sh
npm run film:web
npm run test:media
npm run bundle
```

[The encoder](../film/web.sh) scales to 1280×720 with Lanczos and makes two passes with a single x264 encoding thread. The 2,300 kbps target, 2,440 kbps buffer fill rate and 410 kbit buffer keep the busiest rolling second near 2.8 Mbps. The encoder writes H.264 High 3.1, 4:2:0 video with a maximum 60-frame keyframe interval and places the MP4 index at the front. It copies the audio and subtitle packets directly. The media test checks those packets against the master, compares both subtitle tracks with [the WebVTT file](../public/media/trailer.en.vtt), decodes both editions and measures keyframe gaps and rolling bitrate.

The opening shot uses less bandwidth so the movie can start while other downloads are in progress. The encoder increases the bitrate in three steps. The media test checks how much video data the player needs by the one-second and three-second marks. The show page reserves space for the gallery and waits until it approaches the viewport to request the first gameplay still. With scripts disabled, the browser shows the still and its own video controls.

The show page selects the external English captions once on first playback, disabling other showing tracks. Viewers can then switch captions off or back on without a resume overriding their choice. The site tests check for one active cue during the glove rescue and play both movies in a separate origin.

[The stream test](../test/stream.mjs) runs Chrome with a fresh mobile viewport, the cache disabled, a 512 KiB/s downlink and 90 ms latency. It taps **Watch trailer** as soon as the page is interactive, before waiting for artwork to load. It plays through the entire movie with sound and counts buffering waits and visible caption cues. A second fresh context opens `#trailer`, taps the monitor and seeks past the buffered portion into the finale, then back to the glove rescue. It checks HTTP range requests, pause, resume, mute and caption changes. Use `SITE_URL` to select a public deployment or start `npm run dev` for a local test.

## Recut the trailer

The production files are already included. Recutting needs a WebGL 2 browser, FFmpeg with libx264 and AAC, and ffprobe. Run the lab on a spare loopback port and leave it running.

```sh
npm run lab
```

In a second terminal run the following commands.

```sh
CHROME_CHANNEL=chrome node film/capture.mjs --proof
CHROME_CHANNEL=chrome npm run film
npm run test:media
npm run bundle
```

The proof runs the input sequence and keeps representative stills. The full pass writes all 1,440 frames at 30 fps, assembles a 48 kHz stereo mix from the published recordings and exports an H.264/AAC fast-start MP4 with an embedded English subtitle track. The separate WebVTT file supports browser captions. Use `LAB_URL` to point the recording scripts at an alternate lab port. Intermediate files live under `.work/film`.

### Audio and captions

The published MP3s are the source recordings for the game and trailer. Original session reels and unselected takes are private. To prepare a replacement recording, run `node tools/master.mjs my-take.wav disaster 0 3.2` with the clip name and start and end times in seconds. Listen to the result under `.work/masters/` before copying it to `public/audio/`. Update [the script](../src/dialogue.js) if the line or duration changes.

[Per-clip trims](../art/headroom.json) reserve room for MP3 peaks. [The recut](../film/mix.mjs) compensates at the fader before limiting the combined mix. The media test measures true peaks after decoding every MP3 and the movie, checks the two caption tracks against each other and the script, and limits each cue to 20 characters per second.

[The shot list](../film/desk.mjs) grips, moves and releases gates through the game controls. It checks the successful glove save, all eighteen gates returning after a missed save, and the complete 328-tile broadcast. The trailer cuts between takes, compresses some sequences, punches in on details, hides selected prompts for camera coverage and uses separately edited narration. The gameplay pictures come from the same renderer and simulation used by the public player. The end slate is typeset separately. Hardware and browser rasterization can affect pixel-level results.

## Distribution

The static web root is `dist/`. It can be hosted at a subpath, with `play/` as the direct player. Serve WASM as `application/wasm`, captions as `text/vtt` and MP4 as `video/mp4`. Allow media byte ranges and cross-origin requests for trailer embeds. A host embedding the player can grant `allow="gamepad"` on the frame. Sound starts in response to a gesture. No redirect to the top window is needed.

This project publishes only its built files to a separate `gh-pages` branch. The manual maintainer script [tools/pages.sh](../tools/pages.sh) checks the destination and source revision, builds with the pinned dependencies and creates a regular fast-forward commit from a temporary Git index. It does not configure DNS, use a deployment service or require secrets in the repository.
