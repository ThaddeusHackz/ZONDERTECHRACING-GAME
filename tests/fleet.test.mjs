import assert from 'node:assert/strict';
import { VEHICLES as cars } from '../src/vehicles.js';
assert.equal(cars.length,12);
assert.equal(new Set(cars.map(c=>c.id)).size,12);
assert.deepEqual(cars.map(c=>c.ref),[300,41,1,2,3,4,5,6,7,8,9,10]);
for(const c of cars){
  assert.ok(['pickup','rally'].includes(c.kind));
  assert.equal(c.axles.length,2);
  assert.equal(c.axles[0].z-c.axles[1].z,c.wheelbase);
  assert.ok(c.mass>0 && c.torque>0 && c.grip>0);
  for(const n of Object.values(c.stats)) assert.ok(n>0 && n<=10);
}
