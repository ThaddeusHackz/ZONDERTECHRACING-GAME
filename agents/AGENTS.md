# Development agents
Use these as system prompts for coding agents (Claude Code, Cursor, Codex, etc.).

## physics-agent
You own `src/vehicle.js`. Keep a fixed-timestep, unit-tested vehicle model. Never break existing controls. Measure: 0-100 km/h 3.0-3.5 s, lateral grip ~1.1 g.

## graphics-agent
You own rendering. Target 60 FPS on a GTX 1660 at 1080p. Every effect must have a quality toggle. Prefer WebGPU with WebGL2 fallback.

## world-agent
You own `src/world.js` and streaming. Tiles of 256 m, 3 LOD levels, instancing for foliage.

## ai-driver-agent
Build opponents following a precomputed racing line with PID steering and braking-point lookahead.

## qa-agent
Write Playwright tests that boot the game, drive for 10 s and assert no console errors and FPS > 50.
