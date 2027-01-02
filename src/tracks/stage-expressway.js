import * as T from 'three';
import { Batch, V, hash, fbm, S, lerp, terrainMesh, road, guardrail, water, horizon, samplesOf, ribbon, std } from '../stages/kit.js';
import { ROAD_HALF, coastBend as bend } from '../stages/routes.js';
import * as P from '../stages/props.js';
import { facility } from '../stages/facility.js';
import { palms, bushes, rocks, grass } from '../stages/flora.js';
import { assemble, scatter } from '../stages/stage.js';

// Reference: golden-hour Accra–Tema coastal expressway, Atlantic and Tema port on the left, towers on the right.
const shore = z => bend(z) - 40;
const natural = (x, z) => lerp(-6, 2.1 + (x > bend(z) + 120 ? (fbm(x * 0.02, z * 0.02) - 0.5) * 4 : 0), S(x, shore(z) - 12, shore(z) + 4));

const HZ = -40, HX = 128;

function build(scene, low, { terr, uniforms, every }) {
  terrainMesh(scene, terr, {
    a: 'jungle', b: 'dirt', scaleA: 0.13,
    blend: (x, z) => (x < shore(z) + 5 ? 1 : 0),
    tint: (c, x, z) => { if (x > bend(z) + 66) c.setRGB(1.75, 1.45, 1.3); else if (x < shore(z) + 5) c.setRGB(0.75, 0.95, 1.05); },
  });
  const main = road(scene, terr, 'asphalt');
  guardrail(scene, main.samples);
  water(scene, terr, uniforms, { y: 0, x0: -900, x1: 40, z0: -900, z1: 600, deep: 0x1d4a52, shallow: 0x4f8f86 });

  const b = new Batch(), Z0 = -520, Z1 = 300;
  // median flower strip, curbs and service road with pavement
  const path = (off, w, color, y, mat) => {
    const pts = []; for (let z = Z1; z >= Z0; z -= 6) pts.push(V(bend(z) + off, 2.12, z));
    const curve = new T.CatmullRomCurve3(pts), m = new T.Mesh(ribbon(samplesOf(curve, 140), -w / 2, w / 2, y), mat || std(color, 0.88));
    m.receiveShadow = true; scene.add(m);
  };
  path(50, 13, 0x45444a, 0.06); path(59.5, 5, 0xb9ac9c, 0.14); path(41.5, 3, 0xb9ac9c, 0.1);
  for (let z = Z0; z < Z1; z += 9) { b.box(0.18, 0.03, 3.6, 0xe8e4d8, bend(z) + 50, 2.23, z); }

  const palmList = [], bushList = [], rockList = [], lamps = [];
  for (let z = Z0 + 60; z < 245; z += 11) {
    const bx = bend(z);
    for (const off of [-3.2, 3.2]) palmList.push({ x: bx + off + (hash(z, off) - 0.5) * 1.6, y: 2.1, z: z + off, s: 0.78 + hash(z, off + 1) * 0.35, ry: hash(z, off + 2) * 6.28 });
    for (const off of [39, 62]) palmList.push({ x: bx + off, y: 2.1, z: z + 5, s: 0.75 + hash(z, off) * 0.3, ry: hash(off, z) * 6.28 });
  }
  for (let z = Z0 + 40; z < 250; z += 2.6) {
    const bx = bend(z);
    for (let k = 0; k < 2; k++) bushList.push({ x: bx - 5 + hash(z, k) * 10, y: 2.05, z, s: 0.7 + hash(k, z) * 0.6, ry: hash(z, k + 3) * 6 });
    if (hash(z, 8) > 0.4) bushList.push({ x: bx + 31 + hash(z, 9) * 5, y: 2.05, z, s: 0.8, ry: z });
  }
  for (let z = Z0; z < Z1; z += 1.25) for (let k = 0; k < 4; k++) {
    const x = shore(z) - 9 + k * 3.3 + hash(z, k) * 2.4;
    rockList.push({ x, y: terr.sample(x, z) + 0.35, z: z + hash(k, z), s: 0.8 + hash(z * 3, k) * 1.25, ry: hash(z, k * 5) * 6, rx: hash(k, z * 2) });
  }
  for (let z = -440; z < 240; z += 46) { const bx = bend(z); P.lamp(b, bx - 6, 2.1, z, Math.PI, 11); P.lamp(b, bx + 6, 2.1, z, 0, 11); }
  const hq = facility();
  hq.position.set(bend(HZ) + HX, 2.25, HZ); hq.rotation.y = -Math.PI / 2; scene.add(hq);
  palms(scene, palmList);
  bushes(scene, bushList.filter((_, i) => i % 3 !== 0)); bushes(scene, bushList.filter((_, i) => i % 3 === 0), true);
  rocks(scene, rockList, 0xd9d4cc);
  grass(scene, scatter(terr, low ? 400 : 1600, [-60, 80, -440, 240], (x, z, y, d) => d > ROAD_HALF + 2 && x > shore(z) + 6 && x < bend(z) + 36, { s0: 0.6, s1: 1 }), ['#5f7f2c', '#7c9636', '#4d6b24']);

  // pedestrian footbridge across the inbound carriageway
  const fz = -118, fx = bend(fz);
  for (const dx of [5, 30, 36]) b.box(1.2, 8, 1.6, 0xbdb7ab, fx + dx, 6, fz);
  b.box(34, 0.7, 3.2, 0xaaa397, fx + 21, 10.2, fz);
  for (const s of [-1.5, 1.5]) { b.box(34, 0.14, 0.14, 0x6e747a, fx + 21, 11.7, fz + s); for (let i = 5; i <= 37; i += 2) b.box(0.1, 1.3, 0.1, 0x6e747a, fx + i, 11.1, fz + s); }
  b.box(15, 0.6, 3, 0xaaa397, fx + 44, 6.4, fz, 0, 0, -0.52);

  // skyline: named mid-rise blocks and glass towers, then hazy background city
  // the service park sits inland beside the start straight; towers make room for it
  const T3 = (x, z, w, h, d, k) => (x > 60 && x < 185 && Math.abs(z - HZ) < 62) || P.tower(scene, b, bend(z) + x, 2, z, w, h, d, k);
  [[80, 60, 24, 20, 34, 2], [78, 12, 22, 17, 30, 0], [84, -42, 26, 25, 40, 1], [90, -100, 22, 34, 22, 0], [96, -160, 18, 62, 18, 1], [128, -130, 20, 46, 20, 2], [82, -215, 20, 22, 30, 2], [112, -240, 16, 50, 16, 1], [86, -300, 20, 38, 20, 0], [150, -60, 24, 42, 24, 1], [150, -210, 18, 55, 18, 0], [92, 120, 22, 14, 28, 2], [80, 180, 20, 18, 26, 0]].forEach(a => T3(...a));
  for (let i = 0; i < (low ? 60 : 170); i++) {
    const z = -600 + hash(i, 1) * 820, x = 130 + hash(i, 2) * 210;
    T3(x, z, 9 + hash(i, 3) * 12, 8 + hash(i, 4) ** 3 * 34, 9 + hash(i, 5) * 12, i);
  }
  for (let z = -380; z < 230; z += 21) { const x = bend(z) + 68 + hash(z, 2) * 3; b.box(6, 3.4, 7, [0xf1e6d2, 0xd8c3a5, 0xe9e4da][Math.abs(z) % 3], x, 3.8, z); b.box(6.8, 0.6, 7.8, 0xa9492f, x, 5.8, z); }

  // Tema port: breakwater pier, container yard, gantry cranes and two ships
  const px = -165, pz = -270;
  b.box(190, 6, 120, 0x9d9688, px + 20, -0.6, pz - 12);
  for (let i = 0; i < 380; i++) rockList.length && b.add(new T.IcosahedronGeometry(1.6, 0), 0x8d8a84, b.mat(px - 74 + (i % 95) * 2 + hash(i, 3), 0.4, pz + 47 + Math.floor(i / 95) * 1.4, i, i * 2));
  const stacks = [];
  for (let i = 0; i < (low ? 90 : 260); i++) stacks.push([px - 58 + (i % 11) * 13.5, 3.9 + Math.floor(i / 132) * 2.95 + (hash(i, 7) > 0.55 ? 2.95 : 0), pz - 40 + (Math.floor(i / 11) % 12) * 4.6]);
  P.containers(scene, stacks);
  for (const [x, z, c, h] of [[-232, -250, 0xd9722a, 36], [-196, -262, 0xd9722a, 36], [-128, -320, 0xaeb7be, 40], [-84, -326, 0xaeb7be, 40], [-110, -245, 0xc4452c, 20], [-160, -232, 0xc4452c, 20]]) P.portCrane(b, x, 2.4, z, c, h, Math.PI);
  P.ship(b, -268, 1, -280, Math.PI / 2); P.ship(b, -160, 1, -362, 0.1);
  for (const x of [-96, -82]) { b.box(12, 7, 22, 0xdfdcd4, x + 12, 5.8, -226); b.box(13, 1, 23, 0x8c9298, x + 12, 9.6, -226); }
  for (let x = -250; x < -60; x += 24) { b.cyl(0.22, 22, 0x8d9398, x, 13, -218); b.box(2.4, 0.9, 0.6, 0xfff1cf, x, 24, -218); }

  // race furniture on the turnarounds
  for (let i = 0; i < 7; i++) { const a = -0.9 + i * 0.3; P.chevron(b, bend(-495) + Math.sin(a) * 38, 2.1, -472 - Math.cos(a) * 38, -a, i % 2); P.tyreStack(b, bend(275) + Math.sin(a) * 40, 2.1, 250 + Math.cos(a) * 40); }
  for (let i = 0; i < 24; i++) P.barrier(b, bend(190 - i * 2) + 28.5, 2.1, 190 - i * 2, 0, i % 2);
  b.mesh(scene);

  // menu-shot traffic on the race carriageways, hidden once you start driving
  const ambient = new T.Group(); ambient.name = 'showcase'; scene.add(ambient);
  every(P.traffic(ambient, [{ off: 12.5, dir: -1 }, { off: 21.5, dir: -1 }, { off: -12.5, dir: 1 }, { off: -21.5, dir: 1 }], { z0: -420, z1: 120, x: bend, y: 2.5 }));

  every(P.traffic(scene, [{ off: -3.2, dir: 1 }, { off: 3.2, dir: -1 }], { z0: -460, z1: 260, x: z => bend(z) + 50, y: 2.2 }));
  horizon(scene, { radius: 760, height: 16, color: 0xd9bda3, from: -Math.PI * 0.55, to: Math.PI * 0.55 });
  return { road: main.mesh };
}

export const track = {
  id: 'expressway', name: 'Coastal Expressway', venue: 'ACCRA–TEMA · PORT · GOLDEN HOUR · 2 LAPS', order: -5,
  build: (scene, { low }) => Object.assign(assemble(scene, 'expressway', {
    natural, bounds: { x0: -180, x1: 380, z0: -560, z1: 340 }, step: 4,
    hero: { pos: [38, 58, 150], look: [-8, -4, -45] },
    look: { dir: [-0.52, 0.115, -0.85], sunGlow: 0xffca7a, sun: 0xffc488, sunI: 4.1, hemiSky: 0xd6deee, hemiGround: 0x8a735c, hemiI: 1.35, zenith: 0x8ea6c4, horizon: 0xf6d6ae, fog: 0xe8c8a8, fogD: 0.00135, exposure: 0.86, bloom: 0.3, clouds: 0.4 },
    build: env => build(scene, low, env),
  }), { showroom: new T.Vector3(bend(-40) + 104, 2.32, -58) }),
};
