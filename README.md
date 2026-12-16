# ZonderTech Racing

Open-world racing game for the browser and Windows (.exe), built on Three.js with a custom tyre-model vehicle simulation.

## Quick start
```bash
npm install
npm run dev        # play in browser at http://localhost:5173
npm run electron   # desktop window
npm run dist:win   # build release/*.exe (run on Windows)
```
Or push a tag `v0.1.0` / run the **Build Windows .exe** workflow in Actions to get the .exe as a downloadable artifact.

## Controls
W/S throttle/brake, A/D steer, Space handbrake, Shift nitro, C camera, R reset. Xbox/PS gamepads supported.

## What is in v0.1
- PBR rendering, ACES tone mapping, physical sky, image-based lighting, 4K soft shadows, bloom
- Bicycle-model physics: Pacejka-style tyres, weight transfer, 7-speed auto box, drift via handbrake, nitro
- Procedural 2.4 km terrain, spline circuit, 1,500 instanced trees, checkpoints and lap timer
- Synth engine audio, speed-based FOV, 3 cameras
- Electron wrapper and CI pipeline for .exe and GitHub Pages

See [`docs/`](docs) for the roadmap, architecture, agents and MCP setup.
