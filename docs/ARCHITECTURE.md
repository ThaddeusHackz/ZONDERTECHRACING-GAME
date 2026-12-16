# Architecture
- `src/main.js` renderer, post-processing, game loop (fixed 4 sub-steps physics)
- `src/vehicle.js` vehicle dynamics (local frame, x forward / y left)
- `src/world.js` terrain, road spline, foliage, checkpoints, `heightAt()`
- `src/carMesh.js` visuals; auto-loads `public/models/car.glb`
- `src/input.js` keyboard + Gamepad API
- `src/audio.js` WebAudio engine
- `electron/` desktop shell; `.github/workflows/` CI for .exe + Pages
