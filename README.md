![ZonderTech Racing](grid.svg)

# ZonderTech Racing

[**Drive in your browser ↗**](https://zondertech-racing.vercel.app) · [Architecture and roadmap](docs) · [Windows builds](../../actions)

An open-world racer for browsers and Windows. Take the same corner twice: coast through once, then tap the handbrake. The difference comes from a custom bicycle model with weight transfer and Pacejka-style tyres.

## First lap

| Action | Keys |
|---|---|
| Throttle / brake | W / S |
| Steer | A / D |
| Handbrake / nitro | Space / Shift |
| Camera / reset | C / R |

Xbox and PlayStation controllers are supported.

## Run locally

```sh
npm install
npm run dev
```

Open http://localhost:5173. Run `npm run electron` for desktop or `npm run dist:win` on Windows for `release/*.exe`. The **Build Windows .exe** workflow also produces a downloadable artifact (manual run or `v0.1.0` tag).

## Under the hood · v0.1

```mermaid
flowchart LR
 Input[Keyboard or gamepad] --> V[Vehicle simulation] --> R[Three.js scene]
 V --> A[Synth engine audio]
 V --> C[Speed-based camera]
```

- **Circuit:** procedural 2.4 km terrain, spline track, 1,500 instanced trees, checkpoints and lap timer.
- **Drivetrain:** seven-speed automatic, handbrake drift and nitro.
- **Rendering:** PBR, ACES tone mapping, physical sky, image-based lighting, 4K soft shadows, bloom and three cameras.

For handling feedback, include the corner, controller, entry speed and what happened when you released the brake.
