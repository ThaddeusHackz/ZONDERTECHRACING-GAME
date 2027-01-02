import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/*
  The ZonderTech service park, laid out after the reference render: glass showroom,
  two gabled workshops with lift bays, pit garages under a control tower, the solar
  fuel canopy and a perimeter road. Geometry is merged per material (~20 draw calls).
  Local frame: +z is the front of the site, x across; ground at y = 0.
*/
export const FACILITY_HALF = { x: 48, z: 38 };

export function facility() {
  const group = new T.Group();
  const bins = new Map();
  const mat = (color, roughness = 0.65, metalness = 0.1, extra) => new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const M = {
    base: mat(0xa9a8a3, 0.9), road: mat(0x35363a, 0.85), apron: mat(0x55565a, 0.88), pad: mat(0xb6afa3, 0.8),
    wall: mat(0xe9e7e1, 0.6), panel: mat(0xd4d3ce, 0.55, 0.25), roof: mat(0xc3c7ca, 0.4, 0.6), flat: mat(0x8f9191, 0.85),
    yellow: mat(0xf2b313, 0.42, 0.25), dark: mat(0x17191d, 0.7), steel: mat(0x9aa0a6, 0.35, 0.8),
    glass: mat(0x7fa3b6, 0.06, 0.85, { transparent: true, opacity: 0.38, depthWrite: false, envMapIntensity: 1.4 }),
    lit: mat(0x332a18, 0.6, 0, { emissive: 0xffd28a, emissiveIntensity: 1.5 }),
    red: mat(0xc0281c, 0.5, 0.3), blue: mat(0x1f5fae, 0.5, 0.3), solar: mat(0x12213d, 0.18, 0.7),
    white: mat(0xf4f3ee, 0.5), line: mat(0xe8b41c, 0.6), paint: mat(0xe6e4dc, 0.35, 0.4), tyre: mat(0x111113, 0.9, 0),
  };
  const put = (m, geo) => { if (!bins.has(m)) bins.set(m, []); bins.get(m).push(geo.index ? geo.toNonIndexed() : geo); };
  const box = (m, w, h, d, x, y, z, ry = 0, rz = 0) => {
    const g = new T.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); put(m, g.translate(x, y, z));
  };
  const cyl = (m, r, h, x, y, z, seg = 14) => put(m, new T.CylinderGeometry(r, r, h, seg).translate(x, y, z));
  const rail = (x0, z0, x1, z1, y) => {
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), a = Math.atan2(dx, dz);
    for (const h of [0.55, 1.05]) box(M.steel, 0.07, 0.07, len, (x0 + x1) / 2, y + h, (z0 + z1) / 2, a);
    for (let i = 0; i <= len; i += 1.8) box(M.steel, 0.07, 1.05, 0.07, x0 + dx * i / len, y + 0.52, z0 + dz * i / len);
  };
  const car = (x, z, ry, m) => {
    box(m, 1.9, 0.8, 4.2, x, 0.85, z, ry); box(M.dark, 1.75, 0.62, 2.3, x, 1.55, z, ry); box(m, 1.8, 0.1, 2.1, x, 1.9, z, ry);
    for (const dx of [-0.95, 0.95]) for (const dz of [-1.35, 1.35]) {
      put(M.tyre, new T.CylinderGeometry(0.38, 0.38, 0.28, 16).rotateZ(Math.PI / 2).translate(dx, 0.4, dz).rotateY(ry).translate(x, 0, z));
    }
  };

  // ---------------- ground
  box(M.base, 100, 0.5, 80, 0, -0.22, 0);
  box(M.road, 96, 0.06, 7, 0, 0.05, 34.5); box(M.road, 96, 0.06, 7, 0, 0.05, -34.5);
  box(M.road, 7, 0.06, 62, -44.5, 0.05, 0); box(M.road, 7, 0.06, 62, 44.5, 0.05, 0);
  box(M.apron, 82, 0.04, 62, 0, 0.04, 0);
  for (let x = -42; x <= 42; x += 5) for (const z of [34.5, -34.5]) box(M.line, 2.2, 0.02, 0.18, x, 0.1, z);
  for (let z = -28; z <= 28; z += 5) for (const x of [-44.5, 44.5]) box(M.line, 0.18, 0.02, 2.2, x, 0.1, z);
  for (let x = -38; x <= -16; x += 3.2) box(M.white, 0.12, 0.02, 4.6, x, 0.08, 13.5);
  for (let x = 14; x <= 42; x += 1.4) box(x % 2.8 < 1.4 ? M.yellow : M.dark, 1.4, 0.2, 0.4, x, 0.14, 30);

  // ---------------- showroom (front left): three glazed floors
  const showroom = (x, z, w, d, h) => {
    box(M.pad, w, 0.3, d, x, 0.15, z);
    box(M.wall, w, h, 0.4, x, h / 2, z - d / 2);
    for (const dx of [-w / 2, w / 2]) box(M.panel, 0.4, h, d * 0.5, x + dx, h / 2, z - d / 4);
    box(M.glass, w - 0.4, h - 1.4, 0.1, x, h / 2, z + d / 2);
    for (const dx of [-w / 2, w / 2]) box(M.glass, 0.1, h - 1.4, d * 0.5, x + dx, h / 2, z + d / 4);
    for (let dx = -w / 2; dx <= w / 2 + 0.1; dx += w / 10) box(M.steel, 0.12, h - 0.6, 0.14, x + dx, h / 2, z + d / 2 + 0.05);
    box(M.wall, w + 0.6, 0.45, d + 0.6, x, h * 0.48, z - 0.0001, 0);
    box(M.wall, w + 0.8, 0.7, d + 0.8, x, h, z); box(M.yellow, w + 0.9, 0.28, d + 0.9, x, h + 0.45, z);
    box(M.flat, w, 0.1, d, x, h + 0.62, z);
    rail(x - w / 2, z + d / 2, x + w / 2, z + d / 2, h + 0.6); rail(x - w / 2, z - d / 2, x - w / 2, z + d / 2, h + 0.6);
    for (let dx = -w / 2 + 2; dx < w / 2; dx += 3) for (const y of [h * 0.44, h - 0.5]) box(M.lit, 1.6, 0.06, d * 0.6, x + dx, y, z);
    car(x - w * 0.27, z + 1.5, 0.5, M.red); car(x + w * 0.05, z + 2, -0.35, M.paint); car(x + w * 0.32, z + 1.2, 0.8, M.blue);
  };
  showroom(-27, -1, 22, 15, 8.4);
  box(M.wall, 7, 12, 8, -34, 6, -5); box(M.glass, 5.6, 10, 0.12, -34, 5.8, -0.9); box(M.yellow, 7.5, 0.35, 8.5, -34, 12.1, -5);
  box(M.yellow, 8, 0.3, 4, -20, 4.1, 8); for (const x of [-23.6, -16.4]) cyl(M.yellow, 0.14, 4, x, 2, 9.6);

  // ---------------- gabled workshops
  const hangar = (x, z, w, d, h, rise) => {
    box(M.wall, w, h, 0.4, x, h / 2, z - d / 2);
    for (const dx of [-w / 2, w / 2]) box(M.wall, 0.4, h, d, x + dx, h / 2, z);
    const bays = 3, bw = w / bays, doorH = h * 0.58;
    for (let i = 0; i <= bays; i++) box(M.wall, 1.1, doorH, 0.5, x - w / 2 + i * bw, doorH / 2, z + d / 2);
    box(M.wall, w, h - doorH, 0.45, x, doorH + (h - doorH) / 2, z + d / 2);
    box(M.yellow, w + 0.2, 0.9, 0.55, x, doorH + 0.5, z + d / 2);
    for (let i = 0; i < bays; i++) {
      const bx = x - w / 2 + (i + 0.5) * bw;
      box(M.dark, bw - 1.1, doorH, 0.2, bx, doorH / 2, z - 1);
      for (const s of [-1, 1]) box(M.yellow, 0.18, doorH, 0.18, bx + s * (bw - 1.1) / 2, doorH / 2, z + d / 2 + 0.3);
      for (const s of [-1.4, 1.4]) box(M.blue, 0.22, 3.2, 0.22, bx + s, 1.6, z + d / 2 - 3);
      car(bx, z + d / 2 - 3, 0, i === 1 ? M.red : M.paint);
      box(M.lit, bw - 2, 0.1, 0.5, bx, doorH - 0.15, z + d / 2 - 1.5);
      box(M.red, 1.6, 1.3, 0.7, bx + bw * 0.28, 0.65, z + d / 2 - 5.4);
      box(M.glass, bw * 0.62, 1.5, 0.12, bx, h - 1.5, z + d / 2 + 0.26);
      box(M.dark, bw * 0.66, 1.65, 0.08, bx, h - 1.5, z + d / 2 + 0.2);
    }
    for (let dx = -w / 2 + 0.8; dx < w / 2; dx += 1.1) for (const s of [-1, 1]) box(M.panel, 0.12, h - doorH - 1.2, 0.08, x + dx, doorH + (h - doorH) / 2 + 0.4, z + s * (d / 2 + 0.22));
    // gable ends and pitched roof
    const tri = new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(0, rise)]);
    for (const dz of [-d / 2, d / 2 - 0.4]) put(M.wall, new T.ExtrudeGeometry(tri, { depth: 0.4, bevelEnabled: false }).translate(x, h, z + dz));
    const a = Math.atan2(rise, w / 2), slope = Math.hypot(w / 2, rise) + 0.6;
    for (const s of [-1, 1]) {
      box(M.roof, slope, 0.22, d + 1.2, x + s * w / 4, h + rise / 2 + 0.15, z, 0, -s * a);
      for (let dz = -d / 2; dz <= d / 2; dz += 1.5) box(M.steel, slope, 0.09, 0.09, x + s * w / 4, h + rise / 2 + 0.32, z + dz, 0, -s * a);
      for (const dz of [-d / 2 - 0.62, d / 2 + 0.62]) box(M.yellow, slope, 0.5, 0.18, x + s * w / 4, h + rise / 2 + 0.12, z + dz, 0, -s * a);
      box(M.yellow, 0.35, 0.4, d + 1.2, x + s * (w / 2 + 0.25), h, z);
      box(M.glass, 2.4, 0.08, 1.4, x + s * w / 4, h + rise / 2 + 0.42, z - d / 6, 0, -s * a);
    }
    for (let dz = -d / 3; dz <= d / 3; dz += d / 3) { cyl(M.steel, 0.45, 1.4, x, h + rise + 0.8, z + dz); cyl(M.steel, 0.65, 0.22, x, h + rise + 1.55, z + dz); }
  };
  hangar(-4, -13, 20, 18, 9, 3.2);
  hangar(19, -19, 22, 18, 11, 3.6);
  for (let x = 6; x <= 10; x += 4) box(M.yellow, 0.4, 7.5, 0.4, x, 3.75, -8);
  box(M.yellow, 5, 0.6, 0.6, 8, 7.4, -8); box(M.yellow, 0.6, 0.6, 8, 8, 7.4, -12);

  // ---------------- pit garages and control tower
  box(M.wall, 30, 4.6, 0.4, 25, 2.3, -3); box(M.flat, 30.6, 0.35, 10.6, 25, 4.75, 2);
  box(M.yellow, 30.8, 0.45, 0.25, 25, 4.75, 7.35); box(M.wall, 30.8, 0.9, 0.35, 25, 4.15, 7.15);
  for (let i = 0; i <= 6; i++) box(M.wall, 0.45, 4.6, 10, 10 + i * 5, 2.3, 2);
  for (let i = 0; i < 6; i++) {
    const x = 12.5 + i * 5;
    box(M.dark, 4.5, 3.6, 0.2, x, 1.8, -1.5); box(M.panel, 4.5, 0.9, 0.15, x, 3.35, 7);
    box(M.lit, 3.4, 0.1, 0.4, x, 3.8, 4); box(M.red, 1.1, 1.1, 0.6, x - 1.4, 0.55, 2);
    for (let k = 0; k < 3; k++) put(M.tyre, new T.TorusGeometry(0.34, 0.15, 8, 18).rotateX(Math.PI / 2).translate(x + 1.4, 0.18 + k * 0.3, 3.5));
    box(M.red, 0.6, 0.6, 0.05, x, 4.15, 7.36);
  }
  rail(10, 7, 40, 7, 4.9);
  box(M.wall, 9, 2, 7, 31, 5.9, 1); box(M.glass, 10, 2.4, 8, 31, 8.1, 1); box(M.lit, 7, 0.1, 5, 31, 9.1, 1);
  for (const dx of [-5, -2.5, 0, 2.5, 5]) for (const dz of [-4, 4]) box(M.dark, 0.14, 2.4, 0.14, 31 + dx, 8.1, 1 + dz);
  box(M.wall, 11, 0.4, 9, 31, 9.5, 1); box(M.yellow, 11.2, 0.24, 9.2, 31, 9.8, 1);
  for (const [x, h] of [[29, 3], [33, 2.2], [34.5, 3.6]]) cyl(M.steel, 0.06, h, x, 9.9 + h / 2, 0);

  // ---------------- barriers + timing gantry
  for (let x = 9; x < 41; x += 3.05) { box(M.pad, 3, 0.35, 0.65, x, 0.2, 17); box(M.white, 3, 0.55, 0.3, x, 0.65, 17); }
  for (const z of [18, 30]) { box(M.steel, 0.4, 5.4, 0.4, 39, 2.7, z); }
  for (const y of [5.4, 6.2]) box(M.steel, 0.16, 0.16, 12, 39, y, 24);
  for (let z = 18; z < 30; z++) box(M.steel, 0.09, 1.1, 0.09, 39, 5.8, z + 0.5, 0, 0);
  for (let z = 20; z <= 28; z += 2) box(M.dark, 0.3, 0.55, 0.9, 38.7, 5, z);
  for (let i = 0; i < 24; i++) box((i + (i >> 2)) % 2 ? M.white : M.dark, 0.7, 0.02, 0.7, 35 + (i % 4) * 0.7, 0.09, 31.5 + (i >> 2) * 0.7);

  // ---------------- solar fuel canopy
  box(M.pad, 20, 0.22, 12, -2, 0.11, 21);
  box(M.wall, 19, 0.7, 10, -2, 5.1, 21); box(M.yellow, 19.3, 0.28, 10.3, -2, 5.5, 21); box(M.yellow, 19.1, 0.16, 10.1, -2, 4.75, 21);
  for (let x = -9; x <= 5; x += 2.35) for (const z of [19, 23]) {
    const g = new T.BoxGeometry(2.1, 0.1, 3.3); g.rotateX(0.16); put(M.solar, g.translate(x, 6.05, z));
  }
  for (const x of [-8, 4]) for (const z of [18, 24]) cyl(M.wall, 0.28, 4.8, x, 2.4, z);
  for (const x of [-6, -2, 2]) {
    box(M.flat, 1.6, 0.25, 4.6, x, 0.34, 21);
    for (const z of [19.6, 22.4]) { box(M.wall, 0.75, 2, 0.55, x, 1.45, z); box(M.yellow, 0.8, 0.45, 0.6, x, 2.25, z); box(M.dark, 0.5, 0.45, 0.6, x, 1.6, z); }
    for (const z of [17.6, 24.4]) cyl(M.yellow, 0.1, 1.1, x, 0.75, z, 10);
    box(M.lit, 2.2, 0.06, 0.4, x, 4.65, 21);
  }

  // ---------------- industrial yard (prop pack 03), true sizes
  box(M.apron, 14, 0.04, 16, -38, 0.07, -22);
  const gravel = (x, z, r, h) => {
    const g = new T.ConeGeometry(r, h, 28, 6), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = 1 + Math.sin(p.getX(i) * 2.3 + p.getZ(i) * 3.1) * 0.08 + Math.sin(p.getZ(i) * 5.7) * 0.05;
      p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
    }
    g.computeVertexNormals(); put(M.flat, g.translate(x, h / 2, z));
  };
  gravel(-36, -26, 5.5, 4.5); gravel(-29, -28, 3.5, 2.8);
  const pallet = (x, y, z) => {
    for (const dz of [-0.33, 0, 0.33]) { box(M.pad, 1.2, 0.022, 0.14, x, y + 0.133, z + dz); box(M.pad, 1.2, 0.022, 0.1, x, y + 0.011, z + dz); }
    for (const dx of [-0.53, 0, 0.53]) box(M.pad, 0.14, 0.1, 0.8, x + dx, y + 0.072, z);
  };
  for (let i = 0; i < 6; i++) { pallet(-40, i * 0.15, -15); if (i < 4) pallet(-38.4, i * 0.15, -15); }
  for (let i = 0; i < 8; i++) {
    const x = -35 + (i % 4) * 0.65, z = -15 - (i >> 2) * 0.65;
    cyl(i % 3 ? M.red : M.blue, 0.29, 0.876, x, 0.44, z); for (const y of [0.3, 0.6]) cyl(M.steel, 0.3, 0.025, x, y, z);
  }
  for (const [x, z, m, len] of [[-41.5, -8, M.steel, 6.058], [-33, -34, M.blue, 12.192]]) {
    const ry = len > 7 ? Math.PI / 2 : 0;
    box(m, 2.438, 2.591, len, x, 1.3, z, ry);
    for (let k = -len / 2 + 0.3; k < len / 2; k += 0.45) box(M.dark, ry ? 0.05 : 2.48, 2.3, ry ? 2.48 : 0.05, x + (ry ? k : 0), 1.3, z + (ry ? 0 : k));
  }
  for (let i = 0; i < 9; i++) {
    const x = 12 + i * 2.2, z = 14.5;
    box(M.dark, 0.38, 0.04, 0.38, x, 0.09, z);
    put(M.red, new T.CylinderGeometry(0.03, 0.15, 0.72, 12).translate(x, 0.45, z));
    put(M.white, new T.CylinderGeometry(0.075, 0.1, 0.14, 12).translate(x, 0.5, z));
  }

  for (const [m, list] of bins) {
    const mesh = new T.Mesh(mergeGeometries(list), m);
    mesh.castShadow = !m.transparent; mesh.receiveShadow = true; group.add(mesh);
  }

  // signage
  if (typeof document !== 'undefined') {
    const sign = (text, w, h, x, y, z, bg = '#101216', fg = '#ffc21c') => {
      const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w);
      const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = fg; g.font = `italic 900 ${c.height * 0.66}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, c.width / 2, c.height / 2, c.width * 0.94);
      const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.55 }));
      m.position.set(x, y, z); group.add(m);
    };
    sign('ZONDERTECH', 12, 1.5, -27, 9.5, 7.2);
    sign('SERVICE CENTRE', 11, 1.2, -4, 10.4, -3.6);
    sign('ZT MOTORSPORT', 10, 0.75, 17, 4.15, 7.36);
    sign('ZONDERTECH ENERGY', 9, 0.65, -2, 5.1, 26.05);
  }
  return group;
}
