<p align="center"><img src="docs/readme/banner.svg" alt="ZONDERTECH RACING. Race the Accra to Tema motorway in your browser." width="100%"></p>

<p align="center"><a href="https://zondertech-racing.vercel.app"><b>Open the live site</b></a></p>

<p align="center"><a href="https://zondertech-racing.vercel.app"><img src="docs/readme/preview.gif" alt="ZONDERTECH RACING interface in motion" width="85%"></a></p>

# Accra–Tema Motorway · 0.3.0-alpha candidate

See [installation and controls](docs/MOTORWAY.md) and [next milestones](docs/NEXT.md). The hosted link below points to production, not necessarily this candidate.

![ZonderTech Racing](grid.svg)

# ZonderTech Racing

**[Drive in your browser →](https://zondertech-racing.vercel.app)** · [Windows builds](https://github.com/ThaddeusHackz/ZONDERTECHRACING-GAME/actions) · [Architecture and roadmap](docs) · [MIT](LICENSE)

An open-world racer for the browser and Windows. Take a 2.4 km circuit through procedural terrain, chase your lap time and switch between three camera views.

## First lap challenge

Pick a corner and coast through it. On the next lap, match your entry speed and tap the handbrake. Watch the rear of the car rotate, then compare your speed at the exit. The handling comes from a custom bicycle model with weight transfer and Pacejka-style tyres.

| Action | Keyboard | Action | Keyboard |
|---|---|---|---|
| Throttle / brake | `W` / `S` | Steer | `A` / `D` |
| Handbrake | `Space` | Nitro | `Shift` |
| Camera | `C` | Reset | `R` |

Xbox and PlayStation controllers are supported.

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

## Under the hood · v0.1

```mermaid
flowchart LR
 Input[Keyboard or gamepad] --> V[Vehicle simulation] --> R[Three.js scene]
 V --> A[Synth engine audio]
 V --> C[Speed-based camera]
```

- **Circuit:** spline track, 1,500 instanced trees, checkpoints and lap timer.
- **Drivetrain:** seven-speed automatic, handbrake drift and nitro.
- **Rendering:** PBR, ACES tone mapping, physical sky, image-based lighting, 4K soft shadows and bloom.

For handling feedback, include the corner, controller, entry speed and what happened when you released the brake. [Simulation and rendering source](src) · [Desktop wrapper](electron)
