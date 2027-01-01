import test from 'node:test';
import assert from 'node:assert/strict';
import { ROUTES, ROAD_HALF } from '../src/stages/routes.js';
import { createRoute } from './helpers/route.mjs';
import { Vehicle } from '../src/vehicle.js';
import { Race } from '../src/race.js';
import { VEHICLES } from '../src/vehicles.js';

for (const [id, points] of Object.entries(ROUTES)) {
  const route = createRoute(points);

  test(`${id}: road is drivably graded and never overlaps itself`, () => {
    const { pts } = route, n = pts.length;
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % n];
      assert.ok(Math.abs(q.y - p.y) / Math.hypot(q.x - p.x, q.z - p.z) < 0.25, `too steep at ${i}`);
    });
    for (let i = 0; i < n; i += 2) for (let j = i + 40; j < n; j += 2) {
      if (n - j + i < 40) continue;
      assert.ok(Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z) > ROAD_HALF * 2, `overlap between samples ${i} and ${j}`);
    }
  });

  test(`${id}: a physics-driven car completes both laps`, () => {
    const heightAt = (x, z) => route.pts.reduce((a, p) => ((p.x - x) ** 2 + (p.z - z) ** 2 < (a.x - x) ** 2 + (a.z - z) ** 2 ? p : a)).y;
    const car = new Vehicle({ heightAt }, VEHICLES[0]), race = new Race(route.curve, false);
    const t0 = route.curve.getTangentAt(0);
    car.reset({ pos: route.curve.getPointAt(0), heading: Math.atan2(t0.x, t0.z) });
    const dt = 1 / 120;
    for (let i = 0; i < 120 * 600 && race.finish === null; i++) {
      const ahead = route.curve.getPointAt(((race.distance + 18) / race.L % 1 + 1) % 1);
      let err = Math.atan2(ahead.x - car.pos.x, ahead.z - car.pos.z) - car.heading;
      err = Math.atan2(Math.sin(err), Math.cos(err));
      if (race.time >= 0) car.update(dt, { throttle: car.speedKmh() < 65 ? 0.8 : 0, brake: 0, steer: Math.max(-1, Math.min(1, err * 2.2)), handbrake: false, nitro: false });
      race.step(dt, car);
    }
    assert.ok(race.finish !== null, `stalled at ${race.distance.toFixed(0)} of ${(race.L * 2).toFixed(0)} m`);
  });
}
