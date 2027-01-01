# Reference build · interactive-threejs-racing-game

Archive of the drop delivered from Google Drive folder
`interactive-threejs-racing-game` (`16unyOekThj0zcoVR0zp1saip2svoNb88`) on
2027-01-01. It is kept here for provenance and future ports — **nothing in this
folder is imported by the game**. The shipping app is the vanilla ES-module
build in `src/`.

## What it actually is

A complete React 18 + Vite + TypeScript three.js racing game set on an
Accra–Tema expressway, not an asset pack. There are no GLB models or textures:
`public/` only holds `logo.svg`. Cars, track, sky and FX are generated in code.

```
index.html            Vite entry
package.json           react, react-dom, three, vite, tailwind, clsx
src/main.tsx           React root
src/App.tsx            menu / garage / race shell (React)
src/ui/Hud.tsx         React HUD
src/index.css          Tailwind layer
src/utils/cn.ts        class merge helper
src/game/engine.ts     Game class: sim loop, stunts, rewind, cameras, scoring
src/game/world.ts      procedural circuit (HW=12, N=1000), THEMES, ribbons, canvas textures
src/game/vehicles.ts   CarModel + Builder, rounded-box bodies, glow sprites
src/game/fx.ts         Particles, SkidMarks, Rain, post shader FXShader
src/game/audio.ts      fully synthesised Audio (engine, skid, nitro, wind, beeps)
src/game/data.ts       VEHICLES, ROUTES, SKIES, Settings
```

`tsconfig.json` and `vite.config.ts` were not part of the download batch; add
them from the Drive folder if you want to run this archive standalone.

## What was ported into the live game

| Reference system | Now lives in | Notes |
|---|---|---|
| Hop, barrel roll, flips, spins, clean-landing scoring, wipeouts | `src/features/stunts.js` | Score/nitro reward, crooked landings scrub speed, airtime lifts the visual car while the tyre kernel keeps solving grip |
| 6-second rewind buffer at 30 Hz | `src/features/rewind.js` | Hold `T`; pauses the sim, camera keeps tracking the rewound car |
| `HYPER LOW`, `HOOD`, `DRONE` rigs (plus CHASE / FAR / COCKPIT) | `src/features/cinematic.js`, `src/main.js` | `C` cycles six modes, `P` photo mode untouched |
| `sunset / night / day / storm` sky packs, rain, wet grip | `src/features/light-theme.js` | `L` or the pause panel; storm rain in line segments, 28% grip penalty, fog + exposure + bloom per pack |
| Synthesised one-shots (`beep`, `noise`, `horn`) | `src/audio.js` | Start lights, stunts, impacts, horn on `H` |

## What was deliberately not ported

The React/Tailwind shell, the second physics stack (`engine.ts` step loop), the
procedural car builder and the duplicated world generator. The shipping game
already owns those layers, and grafting React in would duplicate `world.js`,
`vehicle.js`, `carMesh.js` and double the bundle. The reference implementations
stay here as the readable source of truth.
