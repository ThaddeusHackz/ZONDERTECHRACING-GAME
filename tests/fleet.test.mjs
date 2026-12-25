import assert from 'node:assert/strict';
import { VEHICLES as cars } from '../src/vehicles.js';

// [id, name, heroRef, blueprintRef, kind] in garage order. Entries 1-10 are passenger vehicles.
const expected = [
  ['swift', 'Chery Tiggo 2 Pro', 1, 43, 'suv'],
  ['ridge', 'Chery Tiggo 7 Pro Max', 2, 44, 'suv'],
  ['cape', 'Chery Tiggo 8 Pro', 3, 25, 'suv'],
  ['crown', 'Chery Tiggo 9', 4, 45, 'suv'],
  ['pulse', 'iCAUR 03 EV', 5, 46, 'suv'],
  ['spark', 'iCAUR V23 EV', 6, 47, 'suv'],
  ['vista', 'Haval Jolion', 7, 48, 'suv'],
  ['tank300', 'GWM Tank 300', 8, 26, 'suv'],
  ['hauler', 'GWM Poer Pickup', 9, 27, 'pickup'],
  ['delta', 'Dongfeng Rich 6', 10, 49, 'pickup'],
  ['howo-tx', 'Sinotruk HOWO TX 8x4 Tipper', 11, 28, 'tipper'],
  ['howo-tractor', 'Sinotruk HOWO 6x4 Tractor Head', 12, 28, 'tractor'],
  ['howo-mixer', 'Sinotruk HOWO Concrete Mixer', 13, 28, 'mixer'],
  ['howo-tanker', 'Sinotruk HOWO Fuel Tanker', 14, 28, 'tanker'],
  ['howo-t3m', 'Sinotruk HOWO T3M Light Box Truck', 15, 28, 'box'],
  ['foton-tipper', 'Foton Medium Tipper Truck', 16, 28, 'tipper'],
  ['forland-l5', 'Forland L5 Light Cargo Truck', 17, 28, 'box'],
  ['yutong-bus', 'Yutong Passenger Coach Bus', 18, 29, 'bus'],
  ['liugong-925e', 'LiuGong 925E Excavator', 19, 30, 'excavator'],
  ['shantui-sd22', 'Shantui SD22 Bulldozer', 20, 30, 'dozer'],
  ['liugong-856h', 'LiuGong 856H Wheel Loader', 21, 30, 'loader'],
  ['shantui-sg21', 'Shantui SG21 Motor Grader', 22, 30, 'grader'],
  ['shantui-sr20', 'Shantui SR20 Road Roller', 23, 30, 'roller'],
  ['liugong-777a', 'LiuGong 777A Backhoe Loader', 24, 30, 'backhoe']
];

const PASSENGER_KINDS = new Set(['suv', 'pickup']);
const HEAVY_KINDS = new Set(['tipper', 'tractor', 'mixer', 'tanker', 'box', 'bus', 'excavator', 'dozer', 'loader', 'grader', 'roller', 'backhoe']);
const TRACKED_IDS = ['liugong-925e', 'shantui-sd22'];
const wheelCount = car => car.axles.reduce((n, ax) => n + (ax.dual ? 4 : 2), 0);
const byId = Object.fromEntries(cars.map(car => [car.id, car]));

assert.equal(cars.length, 24, 'garage lists the 24 vehicles in the fleet build spec');
assert.equal(new Set(cars.map(car => car.id)).size, 24, 'vehicle ids are unique');
assert.equal(byId.summit, undefined, 'GWM Tank 700 is not in the 24-vehicle spec');
assert.deepEqual(
  cars.map(car => [car.id, car.name, car.heroRef, car.blueprintRef, car.kind]),
  expected,
  'garage order, names, asset references and kinds match the fleet build spec'
);

for (const car of cars) {
  assert.equal(car.ref, car.blueprintRef, `${car.id}: legacy ref points to the blueprint file`);
  assert.ok(PASSENGER_KINDS.has(car.kind) || HEAVY_KINDS.has(car.kind), `${car.id}: known mesh kind`);
  assert.ok(car.mass > 0 && car.torque > 0 && car.grip > 0, `${car.id}: mass, torque and grip are positive`);
  assert.ok(car.wheelbase > 0, `${car.id}: wheelbase is positive`);
  assert.ok(car.axles.length >= 2, `${car.id}: at least two axles`);
  assert.ok(
    Math.abs((car.axles[0].z - car.axles[car.axles.length - 1].z) - car.wheelbase) < 1e-9,
    `${car.id}: wheelbase matches axle spacing`
  );
  assert.equal(car.axles[0].steer, true, `${car.id}: front axle steers`);
  assert.equal(car.model, null, `${car.id}: no unlicensed GLB is loaded`);
  assert.equal(car.assetStatus, 'procedural-placeholder', `${car.id}: procedural placeholder`);
  for (const value of Object.values(car.stats)) assert.ok(value > 0 && value <= 10, `${car.id}: stats in 1-10`);
  assert.ok(
    car.dimensions && car.dimensions.length > 0 && car.dimensions.width > 0 && car.dimensions.height > 0,
    `${car.id}: dimensions present`
  );
  assert.equal(car.tracked === true, TRACKED_IDS.includes(car.id), `${car.id}: tracked flag`);
  if (HEAVY_KINDS.has(car.kind)) {
    assert.ok(Array.isArray(car.gears) && car.gears.length > 0, `${car.id}: heavy vehicle has a gear set`);
    assert.ok(car.final > 0 && car.redline > 0 && car.drag > 0, `${car.id}: heavy vehicle drivetrain values`);
  }
}

assert.equal(wheelCount(byId['howo-tx']), 12, 'HOWO TX has 12 wheels');
assert.equal(wheelCount(byId['howo-tractor']), 10, 'HOWO tractor has 10 wheels');
assert.equal(wheelCount(byId['foton-tipper']), 6, 'Foton tipper has 6 wheels');
assert.equal(byId['howo-tx'].axles[1].steer, true, 'HOWO TX second axle steers');
assert.deepEqual(
  cars.filter(car => car.tracked).map(car => car.id),
  TRACKED_IDS,
  'only the excavator and dozer are tracked'
);
