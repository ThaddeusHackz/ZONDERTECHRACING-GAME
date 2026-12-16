# Multi-model AI development

This repo is set up so several AI coding models can work on it in parallel without conflicts. It works with any model, whether that is Claude, GPT, Kimi, Gemini or a future version. Each model gets one **lane** and works only on branches named `ai/<model>/<lane>/<feature>`.

## Ground rules (paste into every model)
1. Read `README.md`, `docs/ARCHITECTURE.md` and `docs/ROADMAP.md` first.
2. Only touch files in your lane. Changes outside it go in a PR description as a request.
3. Each PR is small (under 400 lines), passes `npm run build`, and includes a GIF/screenshot or perf numbers.
4. Keep the public APIs stable: `Vehicle` (pos, heading, vel, speedKmh, nitro, slipRear), `world.heightAt()`, `createCarMesh().sync()`.
5. 60 FPS budget on a GTX 1660 at 1080p. Every new visual effect has a quality toggle.
6. No copyrighted assets. CC0/CC-BY only, with credit in `CREDITS.md`.

## Lane assignments
| Model | Lane | Owns | First task |
|---|---|---|---|
| GPT (e.g. "GPT 6.3 Astra") | Physics and gameplay | `src/vehicle.js`, `src/drift.js`, new `src/ai/` | Rapier raycast suspension + collisions, then AI rivals on a racing line |
| Kimi (e.g. "Kimi K3.1 Pro") | World and content | `src/world.js`, `public/` | Streaming 256 m tiles with 3 LODs, a city and a mountain pass, day/night cycle |
| Gemini (e.g. "Gemini 4 Carbon") | Graphics and VFX | `src/main.js` render section, `src/fx/` | WebGPU renderer with WebGL fallback, motion blur, tyre smoke particles, skid marks, rain |
| Claude | Integration, backend, review | `src/leaderboard.js`, `supabase/`, CI, docs | Review all PRs, Supabase auth + garage saves, Edge Function anti-cheat |

## Hand-off protocol
- Open a GitHub issue per task labelled `lane:<name>`. The model comments with a plan before coding.
- Integration (Claude lane) merges in this order: physics, then world, then graphics, then UI, so API changes flow downstream.
- Weekly: build a Windows .exe from Actions, and record a 60-second gameplay clip for comparison against reference footage.

## Benchmark targets (vs Asphalt 9)
| Area | Asphalt 9 | Our target |
|---|---|---|
| Nitro tiers | 3 (normal, perfect, shockwave) | Add perfect-timing + shockwave on double tap |
| Stunts | ramps, barrel rolls, 360s | Ramp props + air-time score |
| Takedowns | yes | Rapier collisions + takedown cam |
| Cars | 300+ | 10 original fictional cars at launch |
| Platforms | mobile, PC, consoles | Browser, PC .exe, mobile touch controls |
