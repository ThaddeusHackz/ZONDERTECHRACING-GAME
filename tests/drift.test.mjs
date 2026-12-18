import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DriftScorer } from '../src/drift.js';
for (const hz of [30,60,120]) test(`drift links at ${hz} Hz`, () => {
  const d = new DriftScorer();
  const car = { nitro: 0.95, speedKmh: () => 100 };
  function drive(slip, seconds) {
    car.slipRear = slip;
    for (let i=0; i<Math.round(seconds*hz); i++) d.update(car,1/hz);
  }
  drive(-0.4,2); drive(0,1);
  assert.match(d.label,/LINK/);
  assert.equal(d.total,0);
  drive(0.4,2); drive(0,1.2);
  assert.equal(car.nitro,1);
  assert.equal(d.total,3200);
  assert.match(d.label,/NEW BEST/);
  drive(0.4,1); drive(0,1.2);
  assert.match(d.label,/BANKED/);
  drive(0,2);
  assert.equal(d.label,'');
  assert.equal(d.best,3200);
  assert.equal(d.total,3600);
});
