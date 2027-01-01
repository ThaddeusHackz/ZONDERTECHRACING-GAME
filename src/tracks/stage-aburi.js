import * as T from 'three';
import { Batch, V, hash, fbm, S, lerp, terrainMesh, road, guardrail, horizon, canvas } from '../stages/kit.js';
import { ROAD_HALF } from '../stages/routes.js';
import * as P from '../stages/props.js';
import { palms, bushes, rocks, grass, jungle } from '../stages/flora.js';
import { assemble, scatter } from '../stages/stage.js';

// Reference: Aburi mountain switchbacks above a terraced red-earth quarry, rainforest all round.
const pit = (x, z) => Math.hypot((x - 125) / 128, (z + 45) / 148) + (fbm(x * 0.03, z * 0.03) - 0.5) * 0.16;
const bench = (h, step) => Math.floor(h / step) * step + S(h % step, step * 0.83, step) * step;
function natural(x, z) {
  let y = 12 + (fbm(x * 0.018, z * 0.018) - 0.5) * 10;
  y += S(-x, 225, 330) * 34 * (0.5 + fbm(x * 0.01, z * 0.012));        // western ridge
  const north = S(-z, 192, 330);
  y = lerp(y, 14 + bench(north * 66, 9) + fbm(x * 0.02, z * 0.02) * 14, north); // cut hillside
  y += S(x, 270, 390) * 44 * fbm(x * 0.012 + 3, z * 0.012);
  const q = pit(x, z);
  if (q < 1.25) y = lerp(y, -30 + bench(Math.max(0, Math.min(1, (q - 0.34) / 0.84)) * 48, 9.6), 1 - S(q, 1.14, 1.25));
  return y;
}

function build(scene, low, { terr, every }) {
  terrainMesh(scene, terr, {
    a: 'jungle', b: 'dirt', scaleB: 0.11, rockAt: 0.1,
    blend: (x, z) => { const q = pit(x, z), d = terr.near(x, z).d; return q < 1.24 || d < ROAD_HALF + 9 + fbm(x * 0.1, z * 0.1) * 8 || (z < -195 && fbm(x * 0.03, z * 0.05) > 0.45) ? 1 : 0; },
    tint: (c, x, z, y) => { if (y < -18) c.setRGB(0.95, 1.05, 1.15); else if (pit(x, z) < 1.24) c.setRGB(0.98, 1.0, 1.02); else c.setRGB(0.9, 0.98, 0.98); },
  });
  const main = road(scene, terr, 'quarry');
  guardrail(scene, main.samples);

  const green = (x, z, y, d) => d > ROAD_HALF + 7 && pit(x, z) > 1.27;
  jungle(scene, scatter(terr, low ? 900 : 2600, [-390, 390, -370, 230], (x, z, y, d) => green(x, z, y, d) && d > ROAD_HALF + 12 && !(z > 14 && x > -8 && x < 92) && (z > -195 || fbm(x * 0.03, z * 0.05) <= 0.45), { s0: 0.75, s1: 1.7 }), low);
  palms(scene, scatter(terr, 70, [-280, 40, -200, 200], green, { seed: 5, s0: 0.8, s1: 1.25 }));
  bushes(scene, scatter(terr, low ? 400 : 1300, [-260, 300, -220, 190], (x, z, y, d) => d > ROAD_HALF + 2 && (pit(x, z) > 1.17), { seed: 9, s0: 0.5, s1: 2.1 }));
  grass(scene, scatter(terr, low ? 600 : 2400, [-240, 40, -200, 170], (x, z, y, d) => d > ROAD_HALF + 1.4 && d < ROAD_HALF + 16 && pit(x, z) > 1.1, { seed: 13, s0: 0.6, s1: 1.4 }), ['#7b8c34', '#9c9a4a', '#5c7228']);
  rocks(scene, scatter(terr, 700, [-230, 280, -200, 170], (x, z, y, d) => d > ROAD_HALF + 2 && (pit(x, z) < 1.1 || (d < ROAD_HALF + 10)), { seed: 17, s0: 0.25, s1: 1.9 }), 0xe8b090);

  const b = new Batch();
  // quarry plant: crushers, conveyors, spoil heaps
  const put = (x, z) => [x, terr.sample(x, z), z];
  for (const [x, z] of [[168, -118], [188, -96]]) {
    const y = terr.sample(x, z);
    for (const dx of [-4, 4]) for (const dz of [-3, 3]) b.box(0.6, 9, 0.6, 0x585c60, x + dx, y + 4.5, z + dz);
    b.box(10, 5, 8, 0x7c8288, x, y + 11, z); b.box(6, 3, 5, 0x9a6038, x, y + 15, z);
    b.beam(V(x - 5, y + 11, z), V(x - 30, y + 1, z + 12), 1.4, 0x4d5155);
    for (let i = 1; i < 5; i++) b.box(0.4, 11 - i * 2.1, 0.4, 0x585c60, x - 5 - i * 5, y + (11 - i * 2.1) / 2, z + i * 2.4);
  }
  for (const [x, z, r] of [[138, -92, 9], [205, -60, 12], [150, -140, 7], [70, 20, 8], [96, -118, 10]]) b.cyl(r, r * 0.72, 0x77706a, x, terr.sample(x, z) + r * 0.3, z, 22, 0.2);
  for (const [x, z, a] of [[112, -30, 0.6], [146, -14, -0.9], [92, -70, 2.4], [170, 30, 3.4]]) P.excavator(b, ...put(x, z), a);
  for (const [x, z, a] of [[132, 18, 2], [60, -62, 0.4], [204, -20, -1.4]]) P.dumpTruck(b, ...put(x, z), a);
  // concrete edge blocks, marker posts and chevrons on the hairpins
  main.samples.forEach((s, i) => {
    const o = ROAD_HALF + 1.5;
    if (i % 2 === 0 && s.p.z > 40 && s.p.x < -40) P.jersey(b, s.p.x - s.n.x * o, s.p.y, s.p.z - s.n.z * o, Math.atan2(s.t.x, s.t.z), 4.6);
    if (i % 7 === 0) { b.box(0.18, 1, 0.18, 0xeeeeea, s.p.x + s.n.x * (o + 0.8), s.p.y + 0.5, s.p.z + s.n.z * (o + 0.8)); b.box(0.2, 0.2, 0.2, 0x151515, s.p.x + s.n.x * (o + 0.8), s.p.y + 1.1, s.p.z + s.n.z * (o + 0.8)); }
  });
  for (const u of [0.08, 0.2, 0.31, 0.43, 0.55, 0.63]) { const p = terr.curve.getPointAt(u), t = terr.curve.getTangentAt(u); P.chevron(b, p.x + t.z * 12.4, p.y - 0.3, p.z - t.x * 12.4, Math.atan2(-t.x, -t.z)); P.cone(b, p.x - t.z * 10, p.y, p.z + t.x * 10); }
  P.lightTower(scene, b, -125, terr.sample(-125, 118), 118, 0.6);
  b.mesh(scene);

  // working trucks crawling round the benches, trailing dust
  const parts = new Batch(), holder = new T.Group(); P.dumpTruck(parts); const proto = parts.mesh(holder);
  const haul = [0, 1, 2, 3].map(i => { const m = proto.clone(); scene.add(m); return { m, q: [0.46, 0.66, 0.84, 1.02][i], a: i * 1.9, v: 0.06 * (i % 2 ? -1 : 1) }; });
  const puff = canvas(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(230,190,160,.8)'); r.addColorStop(1, 'rgba(230,190,160,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }, false);
  const dust = Array.from({ length: 48 }, (_, i) => { const s = new T.Sprite(new T.SpriteMaterial({ map: puff, transparent: true, depthWrite: false })); scene.add(s); return { s, o: hash(i, 3), h: i % 4 }; });
  every((dt, time) => {
    for (const h of haul) {
      h.a += h.v * dt;
      const x = 125 + Math.cos(h.a) * 128 * h.q, z = -45 + Math.sin(h.a) * 148 * h.q;
      h.m.position.set(x, terr.sample(x, z), z); h.m.rotation.y = Math.atan2(-Math.sin(h.a) * 128 * h.v, Math.cos(h.a) * 148 * h.v);
    }
    for (const d of dust) {
      const k = (time * 0.35 + d.o) % 1, at = haul[d.h].m.position;
      d.s.position.set(at.x + (d.o - 0.5) * 8 + k * 6, at.y + 1 + k * 7, at.z + (hash(d.o, 2) - 0.5) * 8); d.s.scale.setScalar(3 + k * 11); d.s.material.opacity = 0.42 * (1 - k);
    }
  });
  horizon(scene, { radius: 520, height: 66, color: 0x7d9078, cz: -60 });
  horizon(scene, { radius: 700, height: 100, color: 0xa9b7ac, cz: -60 });
  return { road: main.mesh };
}

export const track = {
  id: 'aburi', name: 'Aburi Quarry Pass', venue: 'MOUNTAIN SWITCHBACKS · RED-EARTH QUARRY · 2 LAPS', order: -4,
  build: (scene, { low }) => assemble(scene, 'aburi', {
    natural, bounds: { x0: -410, x1: 410, z0: -400, z1: 260 }, step: 3.6,
    hero: { pos: [-78, 58, 158], look: [14, 0, -34] },
    look: { dir: [0.62, 0.42, -0.5], sunGlow: 0xffe0b0, sun: 0xffdcb0, sunI: 4.2, hemiSky: 0xd3e2f2, hemiGround: 0x6b4a34, hemiI: 0.95, zenith: 0xb7c9dc, horizon: 0xf3e6d2, fog: 0xd8d2c2, fogD: 0.00095, exposure: 0.84, bloom: 0.2, clouds: 0.38 },
    build: env => build(scene, low, env),
  }),
};
