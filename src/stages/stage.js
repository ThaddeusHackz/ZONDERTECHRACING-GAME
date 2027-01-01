import * as T from 'three';
import { V, createRoute, createTerrain, clamp } from './kit.js';
import { ROUTES, ROAD_HALF } from './routes.js';
import { gantry, arches } from './props.js';
import { setWind } from './flora.js';

/** Shared world assembly: the contract main.js, event.js and the features expect. */
export function assemble(scene, id, { natural, bounds, step, build, look, hero, surface = 'asphalt' }) {
  const terr = createTerrain(createRoute(ROUTES[id]), natural, bounds, step);
  const uniforms = {
    uTime: { value: 0 }, uStars: { value: 0 }, uClouds: { value: look.clouds },
    uZenith: { value: new T.Color(look.zenith) }, uHorizon: { value: new T.Color(look.horizon) },
    uSunColor: { value: new T.Color(look.sunGlow) }, uSunDir: { value: V(...look.dir).normalize() },
  };
  const updaters = [];
  const { road } = build({ terr, uniforms, every: fn => updaters.push(fn) });
  const startLights = gantry(scene, terr);
  arches(scene, terr, [0.33, 0.66]);

  const { curve, L } = terr;
  const pos = curve.getPointAt(0), tan = curve.getTangentAt(0);
  const checkpoints = {
    next: 1, lap: 0, start: 0, lapTime: 0, best: null, total: 2,
    update(p, now) {
      if (!this.start) this.start = now;
      this.lapTime = now - this.start;
      if (p.distanceTo(curve.getPointAt(this.next / 8 % 1)) < 26) {
        if (this.next === 0) { this.lap++; this.best = Math.min(this.best ?? Infinity, this.lapTime); this.start = now; }
        this.next = (this.next + 1) % 8;
      }
    },
  };
  let time = 0;
  return {
    id, cinematic: true, curve, road, startLights, terr, uniforms, preset: look, hero,
    heightAt: terr.heightAt,
    surfaceAt: (x, z) => surface === 'dirt' || terr.near(x, z).d > ROAD_HALF ? 'dirt' : 'asphalt',
    spawn: { pos: pos.clone(), heading: Math.atan2(tan.x, tan.z) },
    checkpoints, look: { sun: look.sunI, fog: look.fogD }, mu: surface === 'dirt' ? 0.86 : 1.04, dry: true, fx: null, motorway: false,
    route: { length: L, halfWidth: ROAD_HALF },
    animate(dt) { time += dt; uniforms.uTime.value = time; setWind(time); for (const fn of updaters) fn(dt, time); },
  };
}

/** Random points accepted by a predicate, placed on the ground. Deterministic. */
export function scatter(terr, count, [x0, x1, z0, z1], ok, { s0 = 0.8, s1 = 1.2, seed = 1, sink = 0 } = {}) {
  const out = [];
  const rnd = i => { const v = Math.sin(i * 91.345 + seed * 47.853) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < count * 5 && out.length < count; i++) {
    const x = x0 + rnd(i * 4) * (x1 - x0), z = z0 + rnd(i * 4 + 1) * (z1 - z0), y = terr.sample(x, z), road = terr.near(x, z).d;
    if (!ok(x, z, y, road)) continue;
    out.push({ x, y: y - sink, z, ry: rnd(i * 4 + 2) * 6.28, s: s0 + clamp(rnd(i * 4 + 3), 0, 1) * (s1 - s0) });
  }
  return out;
}
