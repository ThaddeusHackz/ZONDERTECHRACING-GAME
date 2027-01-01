# BIOME 01 · Accra–Tema Coastal Expressway

The default venue in this build. Everything is procedural and derived from the
reference pack in the shared Drive folder **“ZONDERTECHRACING GAME – Documentation”**
(`ZONDERTECHRACING GAME - Documentation` → files 31, 32, 51, 08 and the blueprint set).
Local copies of the frames this build was matched against live in
[`docs/reference/`](reference).

| Reference | What it drives in the game |
|---|---|
| 32 · Biome 01 hero | Golden-hour marine haze, breakwater groynes, palm-lined verges, Tema port cranes, Atlantic skyline |
| 51 · Biome 01 blueprint | 16 m expressway + 12 m port lanes, concrete sea wall, customs toll gantry, cross-section proportions |
| 31 · Master map | Route shape: coastal leg out, city return leg, port to the west |
| 08 / 43–49 · Vehicles | The 24-vehicle garage and the procedural body kit in `src/carMesh.js` |

## Open it

```sh
npm install
npm run dev          # http://localhost:5173  (defaults to ?coast)
npm run build        # production build in dist/
npm test             # 29 unit + pipeline tests
```

Routes: `?coast` (default), `?motorway`, `?tema`, `?coastal` (legacy trial),
add `&low` for performance mode.

## Controls

| Action | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Throttle / brake | `W` / `S` | Right / left trigger | Auto throttle, hold BRAKE to reverse |
| Steer | `A` `D` or arrows | Left stick (analogue, speed-shaped) | ◀ ▶ |
| Drift | `Space` (tap while turning = drift kick) | A | DRIFT |
| Nitro | `Shift` (double-tap for perfect nitro) | B | NITRO |
| Camera | `C` (chase → far → cockpit → hood → hyper low → drone) | — | — |
| Hop / stunt | `J` or `Enter` | — | — |
| Barrel roll | `Q` / `E` (in the air) | — | — |
| Frontflip / backflip | hold `J` / hold `K` (in the air) | — | — |
| Rewind | hold `T` (six seconds) | — | — |
| Light pack | `L` (golden hour → night → day → storm) | — | — |
| Horn | `H` | — | — |
| Photo mode | `P` (pause, drag to orbit, wheel to zoom) | — | — |
| Pause / setup | `Esc` | Start | — |
| Restart | `R` | Start (hold) | — |
| Toggle impact blood | `G` | — | — |
| Toggle FPS/telemetry | `F` | — | — |

## Systems added in this pass

```
index.html / src/style.css          new garage, HUD, pause, results, cinema surfaces
src/tracks/coastal.js               Biome 01 geometry: road, sea wall, groynes, palms,
                                    port + cranes + containers + ships, skyline, gantry,
                                    toll barrier, overpass, start-light rig, minimap curve
src/features/golden-hour.js         sun arc, sky/IBL, fog, solar disc, start lights
src/features/postfx.js              HDR bloom, crepuscular rays, anamorphic streak,
                                    chromatic aberration, grade, speed blur, grain,
                                    lens water, impact blood, damage vignette
src/features/fx.js                  tyre smoke, sparks, skid decals, blood decals,
                                    nitro flames, shockwave, impact detection
src/features/hudpro.js              tacho, speed, position, delta, nitro window,
                                    damage, toasts, minimap, pause + results
src/features/controls.js            steering curve, drift kick, gamepad rumble
src/features/cinematic.js           launch swoop, handheld camera, impact shake, photo mode
src/features/stunts.js              hop, barrel roll, flips, spins, clean-landing scoring
src/features/rewind.js              6 s / 30 Hz state ring buffer, hold-T scrub
src/features/light-theme.js         night / day / storm sky packs, rain, wet grip
src/features/native-core.js         wasm tyre-kernel bridge (C++/Rust), JS fallback
src/core/kernel.js                  reference kernel + WebAssembly loader
native/vehicle_core.cpp|.rs         the native kernel in both languages
scripts/build-native.sh             builds public/vehicle_core.wasm
integrations/threejs-racing-game/   archived React/TS reference drop (not imported)
tests/pipeline.test.mjs             headless install + race smoke test + stunt,
                                    rewind and light-pack checks
```

Features are installed through the hook bus in `src/main.js`
(`spawn`, `start`, `restart`, `step`, `frame`, `finish`, `impact`, `nitro`,
`resize`) and sorted by their exported `order`. A broken optional feature is
caught and logged; it can never stop the race from loading.

## Native core (C++ / Rust)

The tyre curve runs at the 120 Hz fixed physics step. `src/core/kernel.js` holds
the reference implementation; `native/vehicle_core.cpp` and
`native/vehicle_core.rs` compile the identical formula to `wasm32` behind a plain
C ABI:

```sh
bash scripts/build-native.sh cpp    # clang++, freestanding, no libc
bash scripts/build-native.sh rust   # rustc, #![no_std]
```

Output: `public/vehicle_core.wasm`. On load, `src/features/native-core.js`
instantiates it and swaps the kernel in; if the artifact is missing (the normal
case for a browser-only deploy) the JS path stays active and the game reports
`NATIVE CORE · JS`. ABI: `zt_tyre(f64,f64)`, `zt_suspension(f64,f64,f64,f64)`,
`zt_downforce(f64,f64)`, `zt_version() -> i32`.

No toolchain is installed in this workspace, so the binary is intentionally not
committed: the code paths are wired and tested (identical results between JS and
the kernel behaviour asserted in `tests/pipeline.test.mjs`), and building the file
is a one-command step on any machine with clang or rustc.

## Blood and damage

Impact blood is a stylised effect, not gore simulation: a screen splatter in the
post grade, a red mist particle burst and decals on the tarmac, all triggered
above a force threshold and disabled entirely from the pause panel or with `G`.
Preference is stored in `localStorage` (`zt_gore`). Detecting an impact is
heuristic (sudden deceleration, barrier clamp, spin).

## GLB models

`base.glb`, `base(1).glb` and `scene_pbr.glb` from the documentation folder are
31–41 MB each — too heavy to stream on a phone as-is. The pipeline for a
licensed, optimised car or hub scene is:

```sh
npx @gltf-transform/cli optimize raw.glb public/models/car.glb \
  --compress draco --texture-compress webp --texture-size 2048
```

`src/carMesh.js` auto-loads `public/models/car.glb` when it is present (forward
= +Z, 1 unit = 1 m, origin at ground centre); otherwise the procedural fleet is
used. Do not commit real-brand models without a licence — see
[ASSETS.md](ASSETS.md).

## Performance

Budget from the design document is 60 fps on a GTX 1660 at 1080p, ≤2 M triangles
and ≤1500 draw calls. This venue builds **~330 k triangles** with the port, city,
container yard and palm rows batched into merged or instanced meshes (≈40 scene
children). `?low` drops shadows, bloom and the post chain, halves particles and
simplifies the ocean tessellation. `F` shows frame time, draw calls and triangles.

## Known limits

- No licensed OEM models; vehicles are procedural placeholders.
- Checkpoint lap timing is venue-local; ranked/online results are still local-only.
- The biome is a stylised match to the reference frames, not a survey-accurate map
  of the N1.
