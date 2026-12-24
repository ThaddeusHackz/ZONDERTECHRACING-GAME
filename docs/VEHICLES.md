# Vehicle roster

## Scope and source of truth

The active gameplay roster is the 11 passenger vehicles below, following the **Cars-Only Fleet & Blueprint Index (UE5 Edition)**. That index supersedes older 24-vehicle lists for playable vehicles. Commercial trucks, coaches, motorcycles, and construction machinery are not part of this garage.

The `heroRef` and `blueprintRef` values point to the supplied reference-image numbering. Reference images and CAD-style blueprints are not 3D model files and do not establish a license to reproduce manufacturer designs.

| Garage vehicle | Class | Dimensions (L x W x H, m) | Wheelbase (m) | Drivetrain | Kerb mass (kg) | Hero / blueprint refs |
|---|---|---:|---:|---|---:|---:|
| Chery Tiggo 2 Pro | Compact crossover | 4.20 x 1.76 x 1.57 | 2.555 | FWD | 1,290 | 01 / 43 |
| Chery Tiggo 7 Pro Max | Mid-size SUV | 4.50 x 1.84 x 1.70 | 2.670 | FWD / AWD | 1,540 | 02 / 44 |
| Chery Tiggo 8 Pro | 7-seater mid-size SUV | 4.72 x 1.86 x 1.74 | 2.710 | FWD / AWD | 1,680 | 03 / 25 |
| Chery Tiggo 9 | Flagship luxury SUV | 4.82 x 1.93 x 1.70 | 2.820 | AWD | 1,850 | 04 / 45 |
| iCAUR 03 EV | Electric boxy 4x4 | 4.41 x 1.91 x 1.71 | 2.715 | iWD (dual AWD) | 1,790 | 05 / 46 |
| iCAUR V23 EV | Retro-modern electric 4x4 | 4.22 x 1.91 x 1.84 | 2.735 | AWD | 1,720 | 06 / 47 |
| Haval Jolion | Compact urban SUV | 4.47 x 1.84 x 1.62 | 2.700 | FWD | 1,450 | 07 / 48 |
| GWM Tank 300 | Heavy off-road 4x4 | 4.76 x 1.93 x 1.90 | 2.750 | Part-time 4WD | 2,150 | 08 / 26 |
| GWM Tank 700 Hi4-T | Flagship luxury hybrid 4x4 | Verify | Verify | Intelligent 4WD hybrid | Verify | 41 / 42 |
| GWM Poer Pickup | Double-cab 4x4 pickup | 5.41 x 1.93 x 1.88 | 3.230 | 4WD | 2,080 | 09 / 27 |
| Dongfeng Rich 6 | Double-cab utility pickup | 5.31 x 1.85 x 1.81 | 3.150 | 4WD | 1,920 | 10 / 49 |

## Model and licensing status

- The current web build uses procedural prototype meshes; these are not verified OEM-faithful models.
- `model` is `null` for every vehicle until an authorized GLB/GLTF is supplied and its use is confirmed.
- Do not scrape or extract 3D models from dealership pages. Use a licensed asset or an original, non-branded model.
- Do not infer the Tank 700 Hi4-T's mass, dimensions, or wheelbase from the older simulation values. Its current numeric `mass` and `wheelbase` are gameplay fallbacks only and must be replaced after the dealership spec sheet is verified.
- Drivetrain labels, torque, grip, and the 1-10 garage stats are descriptive/gameplay values. This build's arcade vehicle simulation does not yet model the roster's individual drivetrain layouts.

## Implementation notes

`src/vehicles.js` is the runtime roster. It retains stable legacy IDs where possible, exposes `heroRef`, `blueprintRef`, dimensions, wheelbase, drivetrain, and asset status, and derives the two wheel-axle positions from the wheelbase. `tests/fleet.test.mjs` verifies the 11-car lineup, asset references, passenger-only mesh archetypes, and placeholder status.

When a licensed model is ready, place the optimized `.glb` under `public/models/`, set that vehicle's `model` path, and confirm the GLTF node/wheel hierarchy against `src/carMesh.js` before treating it as production-ready. Keep model source, license, attribution requirements, and approval with the asset.
