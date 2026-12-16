// Vehicle catalogue. Cars are original fictional designs; the trucks are inspired by the
// heavy-duty and light-duty truck categories (and 20,000 L water tanks) sold by Zonda Tec Ghana.
// All models are procedural, so no copyrighted meshes are used.
const carAxles = [{ z: 1.4, track: 0.95, r: 0.34, steer: true }, { z: -1.35, track: 0.95, r: 0.34 }];
export const VEHICLES = [
  { id: 'zr1', name: 'ZR-1 Hypercar', cls: 'HYPER', kind: 'hyper', color: 0xd4140c, mass: 1350, torque: 640, grip: 1.2, wheelbase: 2.65, axles: carAxles, wing: true, stats: { speed: 10, accel: 10, handling: 9 } },
  { id: 'volta', name: 'Volta GT', cls: 'SPORT', kind: 'sport', color: 0x1f6fff, mass: 1450, torque: 500, grip: 1.12, wheelbase: 2.65, axles: carAxles, stats: { speed: 8, accel: 8, handling: 9 } },
  { id: 'bulldog', name: 'Bulldog V8', cls: 'MUSCLE', kind: 'muscle', color: 0xffb400, mass: 1700, torque: 700, grip: 0.95, wheelbase: 2.8, axles: carAxles, stats: { speed: 8, accel: 9, handling: 6 } },
  { id: 'dune', name: 'Dune Rally SUV', cls: 'OFF-ROAD', kind: 'rally', color: 0x2fa84f, mass: 1650, torque: 470, grip: 1.05, wheelbase: 2.7, lift: 0.25, axles: [{ z: 1.4, track: 1.0, r: 0.42, steer: true }, { z: -1.35, track: 1.0, r: 0.42 }], stats: { speed: 6, accel: 7, handling: 8 } },
  { id: 'hauler', name: 'Hauler LD Pickup', cls: 'LIGHT-DUTY TRUCK', kind: 'pickup', color: 0xeeeeee, mass: 2100, torque: 520, grip: 0.92, wheelbase: 3.2, camScale: 1.2, axles: [{ z: 1.7, track: 1.0, r: 0.42, steer: true }, { z: -1.5, track: 1.0, r: 0.42 }], stats: { speed: 6, accel: 5, handling: 6 } },
  { id: 'titan', name: 'Titan HD Tractor', cls: 'HEAVY-DUTY TRUCK', kind: 'tractor', color: 0xc8102e, mass: 7000, torque: 2600, grip: 0.85, wheelbase: 3.8, length: 7.2, cgH: 1.1, drag: 1.1, steer: 0.8, camScale: 1.7, redline: 3200, final: 9.5, axles: [{ z: 2.0, track: 1.05, r: 0.52, steer: true }, { z: -1.2, track: 1.05, r: 0.52, dual: true }, { z: -2.6, track: 1.05, r: 0.52, dual: true }], stats: { speed: 4, accel: 3, handling: 3 } },
  { id: 'aqua', name: 'Aqua Tanker 20K', cls: 'TANKER (20,000 L)', kind: 'tanker', color: 0x1d3f8f, mass: 9500, torque: 3000, grip: 0.82, wheelbase: 5.0, length: 9.5, cgH: 1.4, drag: 1.4, steer: 0.7, camScale: 2.0, redline: 3000, final: 10, axles: [{ z: 2.8, track: 1.05, r: 0.52, steer: true }, { z: -2.2, track: 1.05, r: 0.52, dual: true }, { z: -3.6, track: 1.05, r: 0.52, dual: true }], stats: { speed: 3, accel: 2, handling: 2 } }
];
