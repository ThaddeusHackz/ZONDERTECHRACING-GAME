import assert from 'node:assert/strict';
import { VEHICLES as cars } from '../src/vehicles.js';

const expected = [
  ['swift', 'Chery Tiggo 2 Pro', 1, 43],
  ['ridge', 'Chery Tiggo 7 Pro Max', 2, 44],
  ['cape', 'Chery Tiggo 8 Pro', 3, 25],
  ['crown', 'Chery Tiggo 9', 4, 45],
  ['pulse', 'iCAUR 03 EV', 5, 46],
  ['spark', 'iCAUR V23 EV', 6, 47],
  ['vista', 'Haval Jolion', 7, 48],
  ['tank300', 'GWM Tank 300', 8, 26],
  ['summit', 'GWM Tank 700 Hi4-T', 41, 42],
  ['hauler', 'GWM Poer Pickup', 9, 27],
  ['delta', 'Dongfeng Rich 6', 10, 49]
];

assert.equal(cars.length, expected.length, 'only the authoritative 11-car roster is playable');
assert.equal(new Set(cars.map(car => car.id)).size, expected.length, 'vehicle ids are unique');
assert.deepEqual(
  cars.map(car => [car.id, car.name, car.heroRef, car.blueprintRef]),
  expected,
  'garage entries and asset references match the cars-only index'
);

for (const car of cars) {
  assert.equal(car.ref, car.blueprintRef, 'legacy ref points to the blueprint file');
  assert.ok(['pickup', 'suv'].includes(car.kind), `${car.name} uses a passenger-vehicle mesh archetype`);
  assert.ok(car.mass > 0 && car.torque > 0 && car.grip > 0);
  assert.ok(car.wheelbase > 0);
  assert.equal(car.axles.length, 2);
  assert.ok(Math.abs((car.axles[0].z - car.axles[1].z) - car.wheelbase) < 1e-9);
  assert.equal(car.axles[0].steer, true);
  assert.equal(car.axles[1].steer, false);
  assert.equal(car.model, null, 'do not load an unprovided or unlicensed vehicle GLB');
  assert.equal(car.assetStatus, 'procedural-placeholder');
  for (const value of Object.values(car.stats)) assert.ok(value > 0 && value <= 10);

  if (car.dimensions) {
    assert.ok(car.dimensions.length > 0 && car.dimensions.width > 0 && car.dimensions.height > 0);
  }
}

const tank700 = cars.find(car => car.id === 'summit');
assert.equal(tank700.dimensions, null, 'Tank 700 dimensions remain unverified');
assert.match(tank700.massSource, /verify dealership spec sheet/);
assert.match(tank700.wheelbaseSource, /verify dealership spec sheet/);
