<p align="center"><img src="docs/readme/banner.svg" alt="ZONDERTECH RACING. Race the Accra to Tema motorway in your browser." width="100%"></p>

<p align="center"><a href="https://zondertech-racing.vercel.app"><b>Open the live site</b></a></p>

<p align="center"><a href="https://zondertech-racing.vercel.app"><img src="docs/readme/preview.gif" alt="ZONDERTECH RACING interface in motion" width="85%"></a></p>

# Blueprint fleet, service park and new feel

- **Seven SUVs traced from the blueprint sheets** (`src/blueprintCars.js`): Tank 700, Tiggo 2 Pro, Tiggo 7 Pro Max, Tiggo 9, iCAUR 03 and iCAUR V23 use the sheets' outlines and real wheelbases.
- **Dealer garage**: Zonda Tec's official colour photos (or 360° frames for the Tank 300), then the 3D model on a turntable. Photos are hotlinked from zondatec.com and belong to Zonda Tec Ghana; get written permission before any commercial release.
- **ZonderTech service park** (`src/stages/facility.js`) beside the expressway.
- **Steering**: rate-shaped input, counter-steer assist, draggable on-screen wheel, drift-angle readout.
- **Co-driver calls, near-miss combos, tail-light trails, nitro underglow, finish fireworks.**
- **Crashes no longer flash, dim or cover the screen.** Still no blood.

# Ghana Stages · four photo-matched tracks

The default build now ships four golden-hour stages modelled on the reference photography, built procedurally in `src/stages/`.

| Stage | URL | What is there |
|---|---|---|
| Coastal Expressway | `?expressway` (default) | Dual carriageway, palm median, Atlantic riprap, Tema port cranes, towers, footbridge |
| Aburi Quarry Pass | `?aburi` | Mountain switchbacks, terraced quarry, haul trucks, rainforest |
| Savannah Rally | `?savannah` | Red laterite, timber bridge, baobabs, acacias, termite mounds |
| Volta Dam Bridge | `?volta` | Spillway dam, suspension bridge, reservoir, boats |

New: drift turbo (three tiers), spoken race callouts (`N`, browser speech synthesis), `L` cycles time of day, countdown camera swoop, speed lines, debris and confetti. Impact blood has been removed.

Cars are procedural models made for this game, not licensed OEM assets.

# Biome 01 · Accra–Tema Coastal Expressway · 0.4.0-alpha

Golden hour on the N1. Four lanes of marine asphalt between the Atlantic and the
Tema port, palms down both verges, breakwater on your left, skyline on your
shoulder — modelled on the reference pack in
[`docs/reference/`](docs/reference) and specified in [docs/COASTAL.md](docs/COASTAL.md).

![ZonderTech Racing](grid.svg)

**[Drive it →](https://zondertech-racing.vercel.app)** · [Windows builds](https://github.com/ThaddeusHackz/ZONDERTECHRACING-GAME/actions) · [Architecture and roadmap](docs) · [MIT](LICENSE)

Two laps, three rivals and twelve vehicles of traffic. New in this build:
a purpose-built coastal venue, an HDR post stack (bloom, crepuscular rays,
anamorphic streaks, chromatic aberration, speed blur, grain, lens water),
tyre smoke / skid / spark / debris FX, a full instrument HUD with minimap
and delta, photo mode, gamepad rumble, and a C++/Rust tyre kernel that upgrades
to wasm when you build it.

## ZonderTech Island (default venue)

The open-world master layout as one drivable diorama: beach, harbour city, red-dirt
rally country, dam and gorge bridge, quarry mountain, tunnel and service park,
joined by a 2+ km loop. The six photographed SUVs (Tiggo 2 Pro, 7 Pro, 8 Pro, 9,
iCAUR 03 and V23) have their own procedural models; they are not licensed OEM assets.

| Key | Action |
|---|---|
| `M` | Live island map (drag to orbit, scroll to zoom) |
| `L` | Studio day / golden sunset / neon night |
| `X` (hold) | Slow motion |
| `V` | Mouse drive (move to steer, left gas, right brake) |
| `U` | Underglow |

The earlier venues remain at `?coast`, `?motorway`, `?tema` and `?coastal`.

## Controls

| Action | Keyboard | Action | Keyboard |
|---|---|---|---|
| Throttle / brake | `W` / `S` | Steer | `A` / `D` |
| Drift (tap = drift kick) | `Space` | Nitro (double-tap) | `Shift` |
| Camera (6 modes) | `C` | Pause / setup | `Esc` |
| Photo mode | `P` | Restart | `R` |
| Hop / stunt jump | `J` or `Enter` | Barrel roll | `Q` / `E` |
| Frontflip (hold) | `J` | Backflip (hold) | `K` |
| Rewind (hold) | `T` | Horn | `H` |
| Light pack | `L` | Voice on/off | `N` |
| Telemetry | `F` | | |

Cameras cycle **CHASE → FAR → COCKPIT → HOOD → HYPER LOW → DRONE** (`P` still
opens the orbiting photo mode). Incubating stunts: hop, barrel roll, frontflip
and backflip, then land clean for points and nitro; land crooked and you wipe
out. Hold `T` to rewind six seconds of your own driving, and `L` (or the pause
panel) swaps golden hour for **night run**, **high noon** or **storm** — storm
brings driving rain, thick fog and 28% less grip.

Xbox and PlayStation controllers are supported, with trigger rumble. Touch gets
auto-throttle and a four-button layout. Full table in [docs/COASTAL.md](docs/COASTAL.md).

## First lap challenge

Drive the opening sweep at three-quarter throttle and stay off the barrier. Over
the breakwater, brake late for the port interchange and let the rear step out on
the paint. Bank the drift, spend the nitro inside the blue window, then chase the
delta readout for the rest of the lap.

## Run locally

```sh
npm install
npm run dev
```

Open [localhost:5173](http://localhost:5173) or the URL printed by Vite.

| Target | Command | Result |
|---|---|---|
| Browser | `npm run build` | Production web build |
| Desktop | `npm run electron` | Electron window |
| Windows | `npm run dist:win` on Windows | `release/*.exe` |

The **Build Windows .exe** workflow also produces an artifact on a manual run or the `v0.1.0` tag.

## Integrated reference build

The `interactive-threejs-racing-game` drop (React + Vite + TypeScript) is
archived at [integrations/threejs-racing-game](integrations/threejs-racing-game)
and is **not** wired into the runtime. Its portable systems — stunt air physics
and scoring, the six-second rewind buffer, the five extra camera rigs, the sky
pack / storm theme and synthesised one-shots — were ported into
`src/features/{stunts,rewind,light-theme}.js` and `src/audio.js`, so the vanilla
feature contract and the tyre kernel stay authoritative.

## Under the hood · v0.1

```mermaid
flowchart LR
 Input[Keyboard or gamepad] --> V[Vehicle simulation] --> R[Three.js scene]
 V --> A[Synth engine audio]
 V --> C[Speed-based camera]
```

- **Venue:** 4.0 km spline circuit, 22 m carriageway, port cranes, container yard, skyline.
- **Drivetrain:** seven-speed automatic, handbrake drift and nitro.
- **Rendering:** PBR + IBL, ACES, crepuscular rays, bloom, anamorphic streaks, CA, film grain, photo mode.
- **Native:** tyre model in C++ or Rust, compiled to wasm, with a JS reference path.

For handling feedback, include the corner, controller, entry speed and what happened when you released the brake. [Simulation and rendering source](src) · [Desktop wrapper](electron)
