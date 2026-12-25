# Vehicle roster

## Scope and source of truth

The active roster is the 24 vehicles in the ZonderTech fleet build specification. Entries 01-10 are passenger vehicles. Entries 11-24 are trucks, a coach bus and construction machinery. This replaces the earlier 11-vehicle passenger-only roster that this file previously described.

The `heroRef` and `blueprintRef` values point to the supplied reference-image numbering. Reference images and CAD-style blueprints are not 3D model files and do not establish a licence to reproduce manufacturer designs.

### Passenger vehicles (garage 1-10)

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
| GWM Poer Pickup | Double-cab 4x4 pickup | 5.41 x 1.93 x 1.88 | 3.230 | 4WD | 2,080 | 09 / 27 |
| Dongfeng Rich 6 | Double-cab utility pickup | 5.31 x 1.85 x 1.81 | 3.150 | 4WD | 1,920 | 10 / 49 |

### Trucks, bus and construction machinery (garage 11-24)

Masses are the specification's estimates. Axle spacing for multi-axle vehicles comes from the specification's axle-to-axle figures.

| Garage vehicle | Class | Dimensions (L x W x H, m) | Wheelbase / track (m) | Drivetrain | Mass (kg) | Hero / blueprint refs |
|---|---|---:|---:|---|---:|---:|
| Sinotruk HOWO TX 8x4 Tipper | 8x4 heavy tipper | 10.60 x 2.55 x 3.55 | 7.45 | 8x4 (12 wheels) | 16,500 | 11 / 28 |
| Sinotruk HOWO 6x4 Tractor Head | 6x4 long-haul tractor | 6.98 x 2.55 x 3.65 | 4.57 | 6x4 (10 wheels) | 9,200 | 12 / 28 |
| Sinotruk HOWO Concrete Mixer | 6x4 concrete mixer | 9.85 x 2.55 x 3.95 | 5.17 | 6x4 (10 wheels) | 14,800 | 13 / 28 |
| Sinotruk HOWO Fuel Tanker | 6x4 fuel tanker | 10.20 x 2.55 x 3.45 | 5.67 | 6x4 (10 wheels) | 13,600 | 14 / 28 |
| Sinotruk HOWO T3M Light Box Truck | Urban light box truck | 5.99 x 2.15 x 2.95 | 3.36 | 4x2 (6 wheels) | 3,450 | 15 / 28 |
| Foton Medium Tipper Truck | Medium construction tipper | 7.45 x 2.45 x 2.95 | 3.90 | 4x2 (6 wheels) | 6,800 | 16 / 28 |
| Forland L5 Light Cargo Truck | Light flatbed cargo | 5.95 x 2.08 x 2.35 | 3.36 | 4x2 (6 wheels) | 2,850 | 17 / 28 |
| Yutong Passenger Coach Bus | Intercity luxury coach | 12.00 x 2.55 x 3.78 | 6.05 | 4x2 (6 wheels) | 13,200 | 18 / 29 |
| LiuGong 925E Excavator | Tracked crawler excavator | 10.15 x 3.19 x 3.16 | 3.84 (track span) | Tracked 360° | 25,200 | 19 / 30 |
| Shantui SD22 Bulldozer | Heavy tracked bulldozer | 5.75 x 3.72 x 3.39 | 2.73 (track span) | Tracked | 23,450 | 20 / 30 |
| LiuGong 856H Wheel Loader | Articulated wheel loader | 8.45 x 3.01 x 3.45 | 3.32 | 4WD articulated | 17,100 | 21 / 30 |
| Shantui SG21 Motor Grader | Tandem motor grader | 9.25 x 2.62 x 3.42 | 6.26 | 6x4 tandem | 17,000 | 22 / 30 |
| Shantui SR20 Road Roller | Vibratory compactor | 6.28 x 2.28 x 3.18 | 3.15 | AWD drum + rear | 20,000 | 23 / 30 |
| LiuGong 777A Backhoe Loader | Backhoe loader | 5.91 x 2.35 x 3.75 | 2.18 | 4WD | 8,400 | 24 / 30 |

## Removed from the roster

- **GWM Tank 700 Hi4-T** (`summit`, refs 41 / 42) is not in the 24-vehicle specification and has been removed from the garage. Its dimensions, mass and wheelbase were never verified. Re-add it only after the dealership spec sheet is checked and the entry is approved.

## Model and licensing status

- The current web build uses procedural placeholder meshes. They are not verified OEM-faithful models and must not be presented as official product models.
- The vehicles use real manufacturer and brand names (Chery, Haval, GWM, Dongfeng, Sinotruk, Foton, Forland, Yutong, LiuGong, Shantui, iCAUR). Those names are trademarks of their owners. Before public release, either obtain written licences or rename the vehicles to fictional names. See `docs/ASSETS.md`.
- `model` is `null` for every vehicle until an authorised GLB/GLTF is supplied and its use is confirmed.
- Do not scrape or extract 3D models from dealership or manufacturer pages.
- Drivetrain labels, torque, grip, gears, drag and the 1-10 garage stats are gameplay tuning values. Heavy-vehicle torque, grip, gear sets and drag are not verified against the specification.

## Implementation notes

- `src/vehicles.js` is the runtime roster. The first ten entries keep their order because `src/event.js` uses `VEHICLES[2]` to `VEHICLES[4]` for rival meshes, and `tests/tema.test.mjs` and `tests/motorway.test.mjs` use `VEHICLES[0]`.
- `src/carMesh.js` draws passenger vehicles and heavy vehicles by `kind`. Tracked machines (`liugong-925e`, `shantui-sd22`) have no tyre meshes. Rollers draw drums instead of tyres.
- `tests/fleet.test.mjs` checks the 24-entry order, names, asset references, kinds, wheel counts, steering axles, the tracked list and the placeholder status. It also checks that the Tank 700 is absent.
- When a licensed model is ready, place the optimised `.glb` under `public/models/`, set that vehicle's `model` path, and confirm the GLTF node and wheel hierarchy against `src/carMesh.js` before treating it as production-ready. Keep the model source, licence, attribution requirements and approval with the asset.
