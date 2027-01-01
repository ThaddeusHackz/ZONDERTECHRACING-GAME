import * as T from 'three';
import { V, hash, canvas, std, photo, Batch } from './kit.js';
import { ROAD_HALF } from './routes.js';

// Trackside kit rebuilt from the ZonderTech asset sheets.
export function chevron(b, x, y, z, ry, red = false) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
  for (const o of [-1.2, 1.2]) b.box(0.14, 1.9, 0.14, 0x7d858c, ...at(o, 0.9, -0.1), ry);
  b.box(3.6, 1.35, 0.12, red ? 0xf2efe8 : 0xf4c21d, ...at(0, 2.2, 0), ry);
  for (const o of [-1.05, 0, 1.05]) for (const k of [-1, 1]) b.box(0.28, 0.82, 0.05, red ? 0xc8281e : 0x161616, ...at(o, 2.2 + k * 0.29, 0.09), ry, 0, k * 0.72);
}
export function tyreStack(b, x, y, z, n = 4) {
  for (let i = 0; i < n; i++) b.add(new T.TorusGeometry(0.55, 0.27, 8, 18).rotateX(Math.PI / 2), i % 2 ? 0xe9e7e2 : 0xbd2b24, b.mat(x, y + 0.27 + i * 0.5, z));
}
export const barrier = (b, x, y, z, ry, red) => { b.box(0.55, 0.75, 1.9, red ? 0xd8392b : 0xf0eee8, x, y + 0.5, z, ry); b.box(0.9, 0.24, 1.9, red ? 0xd8392b : 0xf0eee8, x, y + 0.14, z, ry); };
export const jersey = (b, x, y, z, ry, len = 3) => { b.box(0.8, 0.3, len, 0xb9b6ae, x, y + 0.15, z, ry); b.box(0.5, 0.42, len, 0xbcb9b1, x, y + 0.5, z, ry); b.box(0.28, 0.35, len, 0xc4c1b9, x, y + 0.87, z, ry); };
export const cone = (b, x, y, z) => { b.box(0.7, 0.08, 0.7, 0x17181a, x, y + 0.04, z); b.cyl(0.25, 0.9, 0xee5a14, x, y + 0.5, z, 10, 0.05); b.cyl(0.18, 0.18, 0xf4f4f0, x, y + 0.52, z, 10, 0.135); };
export function barrels(b, x, y, z) {
  b.box(2, 0.22, 2, 0x9c7c52, x, y + 0.11, z);
  [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]].forEach(([dx, dz], i) => {
    const c = [0x2c5f96, 0xa8362c, 0xd8a21e, 0x2c5f96][i];
    b.cyl(0.42, 1.25, c, x + dx, y + 0.85, z + dz, 14);
    for (const h of [0.6, 1.05]) b.cyl(0.44, 0.06, c, x + dx, y + h, z + dz, 14);
  });
}
export function lamp(b, x, y, z, ry, h = 10) {
  b.cyl(0.18, h, 0xaeb4b8, x, y + h / 2, z, 8, 0.1);
  const dx = Math.cos(ry), dz = -Math.sin(ry);
  b.beam(V(x, y + h, z), V(x + dx * 2.4, y + h + 0.5, z + dz * 2.4), 0.12, 0xaeb4b8);
  b.box(0.9, 0.18, 0.42, 0xd8dde0, x + dx * 2.7, y + h + 0.5, z + dz * 2.7, ry);
}
export function kiosk(b, x, y, z, ry) {
  b.box(3.4, 1.2, 2.4, 0x2f6ea8, x, y + 0.75, z, ry); b.box(3.4, 1.4, 2.4, 0xd9a02b, x, y + 2.4, z, ry);
  b.box(3.6, 0.2, 2.6, 0xb7332a, x, y + 3.2, z, ry); b.box(4, 0.12, 3.2, 0x8b857c, x, y + 3.5, z, ry, 0.08);
  b.box(2.6, 0.9, 2.5, 0x1d1a16, x, y + 2.15, z, ry);
}
export function shelter(b, x, y, z, ry) {
  for (const dx of [-2, 2]) for (const dz of [-1, 1]) b.box(0.18, 2.8, 0.18, 0x777a7c, x + dx, y + 1.4, z + dz, ry);
  b.box(5, 0.14, 3, 0x8a6a55, x, y + 2.9, z, ry, 0.1); b.box(4, 0.16, 0.6, 0x7a5b3c, x, y + 0.7, z - 0.6, ry);
}
export function powerLine(b, points) {
  points.forEach(([x, y, z], i) => {
    b.cyl(0.2, 10, 0x6d5844, x, y + 5, z, 8, 0.15); b.box(2.6, 0.16, 0.16, 0x6d5844, x, y + 9.5, z);
    const p = points[i + 1];
    if (p) for (const dx of [-1.1, 1.1]) {
      let last = V(x + dx, y + 9.6, z);
      for (let k = 1; k <= 8; k++) { const t = k / 8, n = V(x + (p[0] - x) * t + dx, y + 9.6 + (p[1] - y) * t - Math.sin(Math.PI * t) * 0.8, z + (p[2] - z) * t); b.beam(last, n, 0.04, 0x222222); last = n; }
    }
  });
}

const corrugated = color => canvas(256, 128, (g, w, h) => {
  g.fillStyle = color; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, 6, 6, h - 12); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x + 7, 6, 4, h - 12); }
  for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(70,30,10,.3)'; g.fillRect(hash(i, 1) * w, hash(i, 2) * h, 2 + hash(i, 3) * 6, 3 + hash(i, 4) * 16); }
  g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 8; g.strokeRect(0, 0, w, h);
});
export function containers(scene, list) {
  const colors = ['#b5502a', '#2b5f8f', '#7c2f2a', '#3d7a6b', '#c98a2e', '#8d9296'];
  const geo = new T.BoxGeometry(12, 2.9, 2.9), o = new T.Object3D();
  colors.forEach((color, k) => {
    const mine = list.filter((_, i) => i % colors.length === k);
    const m = new T.InstancedMesh(geo, std(0xffffff, 0.6, 0.35, { map: corrugated(color) }), mine.length);
    mine.forEach(([x, y, z, ry = 0], i) => { o.position.set(x, y, z); o.rotation.y = ry; o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.castShadow = m.receiveShadow = true; scene.add(m);
  });
}

/** Facade-textured tower; UVs repeat in world units so every floor is the same size. */
let facadeMats;
export function tower(scene, b, x, y, z, w, h, d, k = 0) {
  facadeMats ||= [0xffffff, 0xd9e6f2, 0xf6e4c8].map((c, i) => std(c, i === 1 ? 0.18 : 0.42, i === 1 ? 0.65 : 0.3, { map: photo('facade'), emissive: 0x000000 }));
  const geo = new T.BoxGeometry(w, h, d), uv = geo.attributes.uv, sizes = [d, d, w, w, w, w];
  for (let i = 0; i < uv.count; i++) { const face = Math.floor(i / 4); uv.setXY(i, uv.getX(i) * sizes[face] / 18, uv.getY(i) * (face === 2 || face === 3 ? d : h) / 20); }
  const m = new T.Mesh(geo, facadeMats[k % 3]); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; scene.add(m);
  b.box(w + 0.8, 0.8, d + 0.8, 0xcfc8ba, x, y + h + 0.3, z);
  b.box(w * 0.4, 2.2, d * 0.35, 0x9a968e, x - w * 0.15, y + h + 1.6, z);
  for (let f = 7; f < h; f += 10) b.box(w + 0.5, 0.3, d + 0.5, 0xd8d0c0, x, y + f, z);
}

export function portCrane(b, x, y, z, color, h = 34, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (lx, ly, lz) => V(x + lx * c + lz * s, y + ly, z - lx * s + lz * c);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.beam(at(sx * 8, 0, sz * 6), at(sx * 6, h, sz * 5), 1.1, color);
  for (const sz of [-1, 1]) { b.beam(at(-8, 1, sz * 6), at(6, h * 0.62, sz * 5.4), 0.6, color); b.beam(at(-7, h * 0.62, sz * 5.4), at(7, h * 0.62, sz * 5.4), 0.9, color); }
  for (const sz of [-2.6, 2.6]) {
    b.beam(at(-22, h + 1, sz), at(34, h + 1, sz), 0.9, color); b.beam(at(-22, h + 4, sz), at(34, h + 3, sz), 0.5, color);
    for (let i = -22; i < 34; i += 4) b.beam(at(i, h + 1, sz), at(i + 2, h + 3.7, sz), 0.28, color);
    b.beam(at(0, h + 16, 0), at(32, h + 3, sz), 0.24, 0x55504a); b.beam(at(0, h + 16, 0), at(-20, h + 4, sz), 0.24, 0x55504a);
    b.beam(at(-4, h + 1, sz), at(0, h + 16, 0), 0.8, color); b.beam(at(5, h + 1, sz), at(0, h + 16, 0), 0.8, color);
  }
  b.box(7, 4, 6, 0xe8e4da, ...at(-14, h + 5.5, 0).toArray(), ry);
  for (const sz of [-1.5, 1.5]) b.beam(at(22, h, sz), at(22, h * 0.45, sz), 0.1, 0x222222);
  b.box(6, 0.5, 3, 0x33363a, ...at(22, h * 0.44, 0).toArray(), ry);
}

export function ship(b, x, y, z, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
  b.box(56, 6, 13, 0x1e2730, ...at(0, 2.5, 0), ry); b.box(56.4, 1.6, 13.3, 0x8e3026, ...at(0, 0.2, 0), ry);
  b.cyl(6.5, 6, 0x1e2730, ...at(28, 2.5, 0), 3, 6.5, 0, 0, ry + Math.PI / 2);
  b.box(9, 12, 11, 0xe9e6de, ...at(-21, 11.5, 0), ry); b.box(11, 2, 13, 0xd8d4ca, ...at(-21, 17, 0), ry); b.cyl(1.6, 5, 0xb33a2c, ...at(-24, 20, 0), 12);
  for (let i = 0; i < 44; i++) b.box(6, 2.6, 3, [0xb5502a, 0x2b5f8f, 0x7c2f2a, 0x3d7a6b, 0xc98a2e][i % 5], ...at(-10 + (i % 6) * 6.4, 7 + (Math.floor(i / 24)) * 2.7, -4.6 + (Math.floor(i / 6) % 4) * 3.1), ry);
}

export function excavator(b, x, y, z, ry) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (lx, ly, lz) => V(x + lx * c + lz * s, y + ly, z - lx * s + lz * c);
  for (const sz of [-1.6, 1.6]) b.box(5.4, 1.1, 0.9, 0x24221f, ...at(0, 0.55, sz).toArray(), ry);
  b.box(3.8, 1.6, 3, 0xe0a21c, ...at(-0.4, 2, 0).toArray(), ry); b.box(1.7, 1.8, 1.3, 0x2a343c, ...at(0.6, 3.4, 0.8).toArray(), ry);
  b.beam(at(1, 2.4, -0.4), at(4.4, 5.6, -0.4), 0.65, 0xe8ab20); b.beam(at(4.4, 5.6, -0.4), at(6.8, 1.8, -0.4), 0.5, 0xe8ab20);
  b.box(1.5, 0.9, 1.6, 0x3b3833, ...at(6.9, 1.3, -0.4).toArray(), ry, 0, 0.5);
}
export function dumpTruck(b, x = 0, y = 0, z = 0, ry = 0, color = 0xd8981d) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
  b.box(2.6, 2, 2.2, color, ...at(0, 2.3, 2.8), ry); b.box(2.65, 0.8, 0.1, 0x222c34, ...at(0, 2.7, 3.92), ry);
  b.box(3.2, 1.7, 4.4, color, ...at(0, 2.6, -0.8), ry, -0.06); b.box(2.9, 0.5, 4, 0x8a5138, ...at(0, 3.6, -0.8), ry); b.box(2.4, 0.5, 7, 0x292826, ...at(0, 1.3, 0.4), ry);
  for (const sx of [-1.45, 1.45]) for (const sz of [2.7, -0.6, -2.4]) b.cyl(0.95, 0.75, 0x161514, ...at(sx, 0.95, sz), 16, 0.95, 0, Math.PI / 2, ry);
}
/** Simple road car / lorry used for ambient traffic, built around the origin facing +z. */
export function trafficGeometry(kind) {
  const b = new Batch(), wheel = (z, r = 0.38) => { for (const x of [-0.92, 0.92]) b.cyl(r, 0.3, 0x111111, x, r, z, 14, r, 0, Math.PI / 2); };
  if (kind === 'lorry') {
    b.box(2.5, 2.3, 2.2, 0xe9e7e1, 0, 1.9, 3.4); b.box(2.4, 0.8, 0.1, 0x1d2730, 0, 2.4, 4.52); b.box(2.55, 2.6, 6.2, 0xdedbd2, 0, 2.35, -1.2); b.box(2, 0.4, 9, 0x222222, 0, 0.9, 0.2); [3.4, -1.8, -3.3].forEach(z => wheel(z, 0.55));
  } else {
    const color = kind === 'van' ? 0xeeece6 : kind === 'dark' ? 0x25282d : kind === 'red' ? 0x9b2a22 : 0xb9bec3;
    b.box(1.84, 0.62, 4.3, color, 0, 0.75, 0); b.box(1.7, kind === 'van' ? 0.95 : 0.6, kind === 'van' ? 3.3 : 2.3, 0x1f2a33, 0, kind === 'van' ? 1.5 : 1.33, -0.25);
    b.box(1.72, 0.12, kind === 'van' ? 3.1 : 1.7, color, 0, kind === 'van' ? 2.02 : 1.68, -0.4);
    for (const x of [-0.65, 0.65]) { b.box(0.4, 0.14, 0.05, 0xfff4cc, x, 0.85, 2.16); b.box(0.35, 0.16, 0.05, 0xd01e14, x, 0.9, -2.16); }
    wheel(1.4); wheel(-1.4);
  }
  const scene = new T.Group(); const m = b.mesh(scene, { roughness: 0.3, metalness: 0.35 });
  return { geometry: m.geometry, material: m.material };
}
/** Traffic flowing along a z-aligned lane; returns an update(dt). */
export function traffic(scene, lanes, { z0, z1, x, y }) {
  const kinds = ['silver', 'dark', 'van', 'red', 'lorry'], o = new T.Object3D();
  const sets = kinds.map((kind, k) => {
    const g = trafficGeometry(kind), cars = lanes.flatMap((lane, l) => Array.from({ length: 3 }, (_, i) => ({ lane, z: z0 + (z1 - z0) * hash(l * 9 + i, k), v: (11 + l * 2) * Math.sign(lane.dir) })));
    const take = cars.filter((_, i) => i % 3 === 0);
    const m = new T.InstancedMesh(g.geometry, g.material, take.length); m.castShadow = true; m.frustumCulled = false; scene.add(m);
    return { m, take };
  });
  return dt => {
    for (const { m, take } of sets) {
      take.forEach((c, i) => {
        c.z += c.v * dt; if (c.z > z1) c.z = z0; if (c.z < z0) c.z = z1;
        o.position.set(x(c.z) + c.lane.off, y, c.z); o.rotation.y = c.v > 0 ? 0 : Math.PI; o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    }
  };
}

// ---- race furniture shared by every stage
export function gantry(scene, terr, u = 0.014) {
  const p = terr.curve.getPointAt(u), t = terr.curve.getTangentAt(u);
  const g = new T.Group(); g.position.copy(p); g.rotation.y = Math.atan2(t.x, t.z); scene.add(g);
  const b = new Batch(), half = ROAD_HALF + 2;
  for (const s of [-1, 1]) {
    for (const dx of [-0.6, 0.6]) for (const dz of [-0.6, 0.6]) b.beam(V(s * half + dx, 0, dz), V(s * half + dx, 11, dz), 0.18, 0xb8bec4);
    for (let y = 0; y < 11; y += 1.2) for (const dz of [-0.6, 0.6]) b.beam(V(s * half - 0.6, y, dz), V(s * half + 0.6, y + 1.2, dz), 0.09, 0xb8bec4);
    b.cyl(0.35, 0.5, 0xffa21a, s * half, 11.3, 0);
  }
  for (const y of [9.4, 11]) for (const dz of [-0.6, 0.6]) b.beam(V(-half, y, dz), V(half, y, dz), 0.18, 0xb8bec4);
  for (let x = -half; x < half; x += 1.6) for (const dz of [-0.6, 0.6]) b.beam(V(x, 9.4, dz), V(x + 1.6, 11, dz), 0.09, 0xb8bec4);
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) b.box(0.6, 0.6, 0.12, (i + j) % 2 ? 0x111111 : 0xf5f5f2, s * (4.4 + i * 0.6), 9.6 + j * 0.6, -0.75);
  b.box(6.6, 3.2, 0.4, 0x16181b, 0, 9.2, -0.75);
  b.mesh(g, { metalness: 0.6, roughness: 0.35 });
  const banner = std(0xffffff, 0.5, 0.1, { map: canvas(1024, 96, (c, w, h) => {
    c.fillStyle = '#0b0d12'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff6a1f'; c.fillRect(0, h - 10, w, 10);
    c.font = '900 italic 60px system-ui,sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText('ZONDERTECH  RACING', w / 2, 66);
  }, false), side: T.DoubleSide });
  const board = new T.Mesh(new T.PlaneGeometry(18, 1.7), banner); board.position.set(0, 12.2, -0.6); board.rotation.y = Math.PI; g.add(board);
  const back = board.clone(); back.rotation.y = 0; back.position.z = 0.6; g.add(back);
  const lights = [];
  for (let i = 0; i < 5; i++) {
    const mat = std(0x220000, 0.4, 0, { emissive: 0xff2200, emissiveIntensity: 0.1 });
    let first;
    for (let j = 0; j < 3; j++) { const bulb = new T.Mesh(new T.SphereGeometry(0.4, 12, 10), mat); bulb.position.set((i - 2) * 1.2, 8.2 + j, -1); g.add(bulb); first ||= bulb; }
    lights.push(first);
  }
  return lights;
}

/** Teal / amber neon checkpoint arches. */
export function arches(scene, terr, us) {
  const steel = std(0x50565e, 0.35, 0.8), teal = std(0x0a2a28, 0.4, 0, { emissive: 0x3dfbe0, emissiveIntensity: 2.6 }), amber = std(0x2a1a05, 0.4, 0, { emissive: 0xffa024, emissiveIntensity: 2.6 });
  return us.map(u => {
    const p = terr.curve.getPointAt(u), t = terr.curve.getTangentAt(u), g = new T.Group();
    g.position.copy(p); g.rotation.y = Math.atan2(t.x, t.z); scene.add(g);
    const r = ROAD_HALF + 1.6, part = (tube, radius, m, z) => { const o = new T.Mesh(new T.TorusGeometry(radius, tube, 8, 48, Math.PI), m); o.position.z = z; o.castShadow = m === steel; g.add(o); };
    part(0.55, r, steel, 0); part(0.14, r + 0.18, teal, -0.52); part(0.14, r + 0.18, teal, 0.52); part(0.1, r - 0.48, amber, -0.35); part(0.1, r - 0.48, amber, 0.35);
    for (const s of [-1, 1]) { const foot = new T.Mesh(new T.BoxGeometry(1.5, 1.4, 1.8), steel); foot.position.set(s * r, 0.5, 0); g.add(foot); }
    return g;
  });
}
export function lightTower(scene, b, x, y, z, ry) {
  b.box(2.4, 1.6, 1.6, 0xe4e1d8, x, y + 1.3, z, ry); b.cyl(0.16, 8, 0x70767c, x, y + 5.6, z);
  for (const s of [-1, 1]) b.cyl(0.5, 0.4, 0x141414, x + s, y + 0.5, z, 12, 0.5, Math.PI / 2);
  const m = new T.Mesh(new T.BoxGeometry(2.2, 1.3, 0.25), std(0x222222, 0.3, 0.2, { emissive: 0xfff2d0, emissiveIntensity: 1.4 }));
  m.position.set(x, y + 10, z); m.rotation.y = ry; scene.add(m);
}
