import { Batch, V, hash, fbm, S, lerp, terrainMesh, road, horizon, samplesOf } from '../stages/kit.js';
import { ROAD_HALF } from '../stages/routes.js';
import * as P from '../stages/props.js';
import { acacias, baobabs, rocks, grass, dryBushes, bushes } from '../stages/flora.js';
import { assemble, scatter } from '../stages/stage.js';
import * as T from 'three';

// Reference: red laterite rally road, timber bridge over a dry riverbed, baobabs, acacias, termite mounds.
const river = x => 4 + x * 0.34 + Math.sin(x * 0.028) * 9;
const gap = (x, z) => Math.abs(z - river(x)) + (fbm(x * 0.08, z * 0.08) - 0.5) * 7;
const natural = (x, z) => lerp(-1 + fbm(x * 0.07, z * 0.07) * 1.4, 6.2 + (fbm(x * 0.015, z * 0.015) - 0.5) * 5, S(gap(x, z), 11, 20));

function build(scene, low, { terr }) {
  terrainMesh(scene, terr, {
    a: 'savanna', b: 'dirt', scaleA: 0.1, scaleB: 0.1, rockAt: 0.34,
    blend: (x, z) => (terr.near(x, z).d < ROAD_HALF + 4 + fbm(x * 0.1, z * 0.1) * 6 || gap(x, z) < 19 || fbm(x * 0.03 + 7, z * 0.03) > 0.6 ? 1 : 0),
    tint: (c, x, z, y) => { if (y < 2.5) c.setRGB(1.05, 1.45, 1.85); else c.setRGB(0.98, 1.04, 1.04); },
  });
  const main = road(scene, terr, 'dirt');
  // open the dirt surface over the river so the timber deck shows
  const idx = main.mesh.geometry.index.array, pos = main.mesh.geometry.attributes.position, keep = [];
  for (let i = 0; i < idx.length; i += 3) if (gap(pos.getX(idx[i]), pos.getZ(idx[i])) > 21) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  main.mesh.geometry.setIndex(keep);
  const open = (x, z, y, d) => d > ROAD_HALF + 5 && gap(x, z) > 20;
  const AREA = [-340, 330, -370, 260];
  acacias(scene, scatter(terr, low ? 70 : 170, AREA, (x, z, y, d) => open(x, z, y, d) && d > ROAD_HALF + 10, { s0: 0.8, s1: 1.45 }));
  baobabs(scene, [[-92, 38], [36, -122], [148, -232], [-232, -130], [196, 40], [-60, -262]].map(([x, z], i) => ({ x, y: terr.sample(x, z) - 0.2, z, s: 1.15 + hash(i, 2) * 0.35, ry: i * 2.1 })));
  grass(scene, scatter(terr, low ? 2500 : 11000, [-230, 190, -260, 200], (x, z, y, d) => d > ROAD_HALF + 1.5 && gap(x, z) > 15, { seed: 3, s0: 0.7, s1: 1.7 }));
  dryBushes(scene, scatter(terr, low ? 150 : 500, AREA, open, { seed: 4, s0: 0.6, s1: 2 }));
  bushes(scene, scatter(terr, 110, AREA, open, { seed: 6, s0: 0.6, s1: 1.4 }));
  rocks(scene, scatter(terr, low ? 500 : 1500, [-220, 180, -240, 170], (x, z, y, d) => (gap(x, z) < 17 && d > ROAD_HALF) || (d > ROAD_HALF + 0.4 && d < ROAD_HALF + 4), { seed: 8, s0: 0.12, s1: 0.65 }), 0xe0b494);
  rocks(scene, scatter(terr, 45, [-200, 170, -200, 150], (x, z, y, d) => gap(x, z) < 22 && d > ROAD_HALF + 5, { seed: 11, s0: 1, s1: 2.6 }), 0xd9a888);

  const b = new Batch();
  // termite mounds
  for (const s of scatter(terr, 26, [-220, 180, -260, 180], open, { seed: 21, s0: 0.8, s1: 2 })) {
    b.cyl(1.2 * s.s, 2.4 * s.s, 0xa4461f, s.x, s.y + 1.1 * s.s, s.z, 9, 0.25 * s.s);
    for (let i = 0; i < 3; i++) b.cyl(0.55 * s.s, 1.5 * s.s, 0xb0502a, s.x + Math.cos(i * 2.1) * s.s * 0.75, s.y + 0.65 * s.s, s.z + Math.sin(i * 2.1) * s.s * 0.75, 7, 0.1);
  }
  // berms, stakes, stone markers and half-buried tyres along the stage
  main.samples.forEach((s, i) => {
    for (const side of [-1, 1]) {
      const o = side * (ROAD_HALF + 0.7), x = s.p.x + s.n.x * o, z = s.p.z + s.n.z * o;
      if (gap(x, z) < 20) continue;
      b.add(new T.DodecahedronGeometry(0.75, 0), 0x9c3f1d, b.mat(x, s.p.y - 0.3, z, hash(i, side) * 6));
      const ox = s.p.x + s.n.x * (o + side * 1.6), oz = s.p.z + s.n.z * (o + side * 1.6);
      if (i % 5 === 0) b.cyl(0.11, 1.7, 0x6e5138, ox, s.p.y + 0.75, oz, 6, 0.08);
      if (i % 13 === 3) b.box(0.55, 1.1, 0.5, 0xa89c8a, ox, s.p.y + 0.4, oz, i);
      if (i % 11 === 6 && side > 0) b.add(new T.TorusGeometry(0.7, 0.26, 8, 16), 0x1b1a19, b.mat(ox, s.p.y + 0.15, oz, Math.atan2(s.t.x, s.t.z) + Math.PI / 2));
    }
  });
  // timber bridges wherever the road leaves the bank
  const wood = [0x7b5d40, 0x6c5036, 0x8a6c4b];
  const deck = samplesOf(terr.curve, Math.round(terr.L / 1.1));
  deck.forEach((s, i) => {
    if (gap(s.p.x, s.p.z) > 22) return;
    const yaw = Math.atan2(s.t.x, s.t.z), at = (o, y) => [s.p.x + s.n.x * o, s.p.y + y, s.p.z + s.n.z * o];
    b.box(ROAD_HALF * 2 + 1.6, 0.3, 0.9, wood[i % 3], ...at(0, -0.12), yaw);
    for (const o of [-ROAD_HALF - 0.5, ROAD_HALF + 0.5]) {
      for (const y of [0.75, 1.35]) b.box(0.18, 0.2, 1.2, 0x80603f, ...at(o, y), yaw);
      if (i % 4 === 0) {
        b.box(0.35, 1.7, 0.35, 0x66492f, ...at(o, 0.75), yaw);
        const h = s.p.y - terr.sample(...[at(o, 0)[0], at(o, 0)[2]]);
        if (h > 1.4) { b.cyl(0.38, h, 0x5a402a, ...at(o * 0.86, -h / 2), 8); b.beam(V(...at(o * 0.86, -0.4)), V(...at(-o * 0.86, -h + 0.8)), 0.22, 0x5a402a); }
      }
    }
    if (gap(s.p.x, s.p.z) > 17) for (const o of [-ROAD_HALF, -ROAD_HALF / 2, ROAD_HALF / 2, ROAD_HALF]) for (let k = 0; k < 3; k++) b.box(1.6, 1.1, 1.3, [0x9b8466, 0x8a765c, 0xa8916f][(i + k) % 3], ...at(o, -1 - k * 1.15), yaw);
  });
  for (const [u, side] of [[0.18, 1], [0.4, 1], [0.72, 1]]) { const p = terr.curve.getPointAt(u), t = terr.curve.getTangentAt(u); P.chevron(b, p.x + t.z * side * 12, p.y - 0.2, p.z - t.x * side * 12, Math.atan2(-t.x, -t.z), true); P.tyreStack(b, p.x + t.z * side * 14.5, p.y, p.z - t.x * side * 14.5); }
  P.kiosk(b, -68, terr.sample(-68, 150), 162, 2.6); P.shelter(b, -172, terr.sample(-172, -60), -60, 1.4);
  P.powerLine(b, [-190, -120, -50, 20, 90].map(z => [150, terr.sample(150, z), z]));
  b.mesh(scene);

  horizon(scene, { radius: 500, height: 46, color: 0xb59476, flat: true, cz: -50 });
  horizon(scene, { radius: 700, height: 66, color: 0xcbb29c, flat: true, cz: -50 });
  return { road: main.mesh };
}

export const track = {
  id: 'savannah', name: 'Savannah Rally', venue: 'RED DIRT · TIMBER BRIDGE · BAOBAB COUNTRY · 2 LAPS', order: -3,
  build: (scene, { low }) => assemble(scene, 'savannah', {
    natural, bounds: { x0: -390, x1: 370, z0: -420, z1: 300 }, step: 3.6, surface: 'dirt',
    hero: { pos: [-46, 25, 58], look: [22, 1, -20] },
    look: { dir: [-0.8, 0.36, -0.28], sunGlow: 0xffdca8, sun: 0xffdcb8, sunI: 4.3, hemiSky: 0xe8dfd6, hemiGround: 0x8a5030, hemiI: 0.85, zenith: 0xbcc6d0, horizon: 0xf2ddc0, fog: 0xe4c9aa, fogD: 0.00165, exposure: 0.82, bloom: 0.2, clouds: 0.25 },
    build: env => build(scene, low, env),
  }),
};
