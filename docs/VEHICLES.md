# Vehicle roster

| Vehicle | Class | Mass | Notes |
|---|---|---|---|
| ZR-1 Hypercar | Hyper | 1,350 kg | rear wing, highest grip |
| Volta GT | Sport | 1,450 kg | balanced |
| Bulldog V8 | Muscle | 1,700 kg | big torque, loose rear |
| Dune Rally SUV | Off-road | 1,650 kg | raised, light bar |
| Hauler LD Pickup | Light-duty truck | 2,100 kg | inspired by Zonda Tec light-duty category |
| Titan HD Tractor | Heavy-duty truck | 7,000 kg | 3 axles, dual rear wheels, exhaust stacks |
| Aqua Tanker 20K | Tanker | 9,500 kg | 20,000 L water tank body |

About zondatec.com (Zonda Tec Ghana): the site lists products such as HOWO truck parts, engine oils and water tanks, in three categories: heavy-duty, light-duty trucks and spare parts. It has no 3D models or 3D showcase files, so every vehicle here is procedural. To use a real model, export it as glTF, put it in `public/models/`, and set `model: './models/x.glb'` on the vehicle in `src/vehicles.js`. Use only models you have a licence for.

To add a vehicle, add an entry to `VEHICLES` with `kind` set to one of hyper, sport, muscle, rally, pickup, tractor or tanker, along with `axles` and the handling numbers.
