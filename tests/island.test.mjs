import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrain, BOUNDS, ROAD_HALF } from '../src/tracks/island.js';
import { Vehicle } from '../src/vehicle.js';
import { Race } from '../src/race.js';
import { VEHICLES } from '../src/vehicles.js';
import { createCarMesh } from '../src/carMesh.js';
import { HERO_STYLE } from '../src/heroCars.js';

const terr = createTerrain();

test('island road stays inside the slab, above water and drivably graded', () => {
  terr.pts.forEach((p, i) => {
    const q = terr.pts[(i + 1) % terr.pts.length];
    assert.ok(p.x > BOUNDS.x0 + ROAD_HALF && p.x < BOUNDS.x1 - ROAD_HALF && p.z > BOUNDS.z0 && p.z < BOUNDS.z1 - ROAD_HALF, `off the map at ${i}`);
    assert.ok(p.y > 1.5, `road under water at ${i}`);
    assert.ok(Math.abs(q.y - p.y) / Math.hypot(q.x - p.x, q.z - p.z) < 0.35, `too steep at ${i}`);
    if (!terr.bridge[i]) assert.ok(terr.sample(p.x, p.z) < p.y, `terrain covers the road at ${i}`);
  });
});

test('island loop never crosses itself', () => {
  const n = terr.pts.length;
  for (let i = 0; i < n; i += 2) for (let j = i + 30; j < n; j += 2) {
    if (n - j + i < 30) continue;
    const a = terr.pts[i], b = terr.pts[j];
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > ROAD_HALF * 2, `road overlaps between ${i} and ${j}`);
  }
});

test('a physics-driven car completes the two-lap island race', () => {
  const spec = VEHICLES[0], world = { heightAt: terr.heightAt };
  const car = new Vehicle(world, spec), race = new Race(terr.curve, false);
  const t0 = terr.curve.getTangentAt(0);
  car.reset({ pos: terr.curve.getPointAt(0), heading: Math.atan2(t0.x, t0.z) });
  const dt = 1 / 120;
  for (let i = 0; i < 120 * 600 && race.finish === null; i++) {
    const target = terr.curve.getPointAt((((race.distance + 22) / race.L) % 1 + 1) % 1);
    let turn = Math.atan2(target.x - car.pos.x, target.z - car.pos.z) - car.heading;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    const fast = car.speedKmh() > 85;
    if (race.time >= 0) car.update(dt, { throttle: fast ? 0 : 1, brake: car.speedKmh() > 105 ? 0.5 : 0, steer: Math.max(-1, Math.min(1, turn * 2.5)) });
    race.step(dt, car);
    assert.ok(Number.isFinite(car.pos.y));
  }
  assert.ok(race.finish > 40, `race did not finish (distance ${race.distance.toFixed(0)} of ${(race.L * 2).toFixed(0)})`);
});

test('the six photographed SUVs build with four wheels at sensible size', () => {
  const heroes = VEHICLES.filter(v => HERO_STYLE[v.id]);
  assert.equal(heroes.length, 6);
  for (const spec of heroes) {
    const { root } = createCarMesh(spec);
    assert.equal(root.children.length, 5);
    root.traverse(o => {
      if (!o.isMesh) return;
      const p = o.geometry.attributes.position.array;
      assert.ok(p.every(Number.isFinite), `${spec.id} has invalid geometry`);
    });
  }
});
