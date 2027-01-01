import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Six hero SUVs modelled procedurally after the ZonderTech studio photos.
// Local axes: +z forward, y up from the road, x across.

const std = (color, roughness = 0.5, metalness = 0.2, extra = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const M = {
  black: std(0x0d0e10, 0.55, 0.2),
  gloss: std(0x07080a, 0.14, 0.6),
  clad: std(0x1a1c1f, 0.82, 0.05),
  glass: std(0x10171e, 0.1, 0.35, { envMapIntensity: 0.35 }),
  chrome: std(0xe8eaee, 0.12, 1),
  silver: std(0xaeb3b9, 0.34, 0.9),
  gun: std(0x3a3d41, 0.38, 0.85),
  tyre: std(0x101012, 0.93, 0),
  led: std(0x111111, 0.3, 0, { emissive: 0xeaf4ff, emissiveIntensity: 3.2 }),
  lens: std(0x9aa6b2, 0.05, 1),
  tail: std(0x3a0000, 0.25, 0.1, { emissive: 0xff1505, emissiveIntensity: 1.6 }),
};

export const HERO_STYLE = {
  swift:  { grille: 'diamond', lamp: 'slim', wheel: 'dual5', roof: 'rails', hood: 0.98, belt: 1.05, rake: 1.0, tailCut: 0.45 },
  ridge:  { grille: 'diamondChrome', lamp: 'slim', wheel: 'ten', roof: 'rails', hood: 1.04, belt: 1.12, rake: 1.0, tailCut: 0.25 },
  cape:   { grille: 'diamond', lamp: 'hook', wheel: 'fine', roof: 'rails', hood: 1.06, belt: 1.14, rake: 1.0, tailCut: 0.18 },
  crown:  { grille: 'slats', lamp: 'wing', wheel: 'turbine', roof: 'rails', hood: 1.07, belt: 1.13, rake: 1.0, tailCut: 0.12, blackRoof: true },
  pulse:  { grille: 'band', lamp: 'post', wheel: 'six', roof: 'rack', hood: 1.08, belt: 1.15, rake: 0.55, tailCut: 0.02, blackRoof: true, boxy: true, allTerrain: true },
  spark:  { grille: 'retro', lamp: 'round', wheel: 'steel', roof: 'rack', hood: 1.1, belt: 1.17, rake: 0.32, tailCut: 0.01, boxy: true, allTerrain: true },
};

function canvasTex(w, h, draw) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

const cache = new Map();
function grilleMaterial(kind, w, h) {
  const key = kind + w.toFixed(2) + h.toFixed(2);
  if (cache.has(key)) return cache.get(key);
  const map = canvasTex(512, 256, (g, W, H) => {
    g.fillStyle = '#07080a'; g.fillRect(0, 0, W, H);
    if (kind.startsWith('diamond')) {
      const s = 46;
      g.strokeStyle = '#4b5058'; g.lineWidth = 4;
      for (let x = -H; x < W + H; x += s) {
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x + H, H); g.stroke();
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x - H, H); g.stroke();
      }
      for (let row = 0, y = 0; y <= H; y += s / 2, row++) for (let x = (row % 2) * s / 2; x <= W; x += s) {
        g.fillStyle = '#eef1f5'; g.beginPath(); g.moveTo(x, y - 8); g.lineTo(x + 9, y); g.lineTo(x, y + 3); g.lineTo(x - 9, y); g.fill();
        g.fillStyle = '#6a7078'; g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x, y + 3); g.lineTo(x + 9, y); g.lineTo(x, y + 9); g.fill();
      }
    } else {
      for (let x = 14; x < W; x += 36) {
        const gr = g.createLinearGradient(x, 0, x + 13, 0);
        gr.addColorStop(0, '#5c626a'); gr.addColorStop(0.5, '#f4f6f8'); gr.addColorStop(1, '#6d737b');
        g.fillStyle = gr; g.fillRect(x, 0, 13, H);
      }
    }
  });
  if (map) { map.repeat.set(1 / w, 1 / h); map.offset.set(0.5, 0.5); }
  const mat = new T.MeshStandardMaterial({ map, color: map ? 0xffffff : 0x222222, roughness: 0.28, metalness: 0.55, side: T.DoubleSide });
  cache.set(key, mat);
  return mat;
}

function emblemMaterial() {
  if (cache.has('emblem')) return cache.get('emblem');
  const map = canvasTex(256, 160, (g) => {
    g.strokeStyle = '#f5f7fa'; g.lineWidth = 15; g.lineJoin = 'miter';
    g.beginPath(); g.ellipse(128, 80, 112, 68, 0, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(54, 124); g.lineTo(128, 22); g.lineTo(202, 124); g.stroke();
    g.beginPath(); g.moveTo(92, 136); g.lineTo(128, 82); g.lineTo(164, 136); g.stroke();
  });
  const mat = new T.MeshStandardMaterial({ map, transparent: true, metalness: 0.7, roughness: 0.2, emissive: 0x333333, side: T.DoubleSide });
  cache.set('emblem', mat);
  return mat;
}

function add(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
const box = (p, w, h, l, mat, x, y, z) => add(p, new T.BoxGeometry(w, h, l), mat, x, y, z);
/** Box stretched between two points, used for slanted trim, pillars and light blades. */
function bar(parent, a, b, w, h, mat) {
  const A = new T.Vector3(...a), B = new T.Vector3(...b);
  const m = box(parent, w, h, A.distanceTo(B), mat, 0, 0, 0);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.lookAt(B.clone().add(parent.getWorldPosition(new T.Vector3())));
  return m;
}

/** Extrude a (z, y) side outline across the car, then taper it in plan and section. */
function extrude(points, width, bevel, shapeX) {
  const dense = [];
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.14));
    for (let k = 0; k < n; k++) dense.push(new T.Vector2(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n));
  });
  const geo = new T.ExtrudeGeometry(new T.Shape(dense), {
    depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 4,
  });
  geo.translate(0, 0, -(width - bevel * 2) / 2);
  geo.rotateY(-Math.PI / 2); // shape x becomes car z
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * shapeX(p.getZ(i), p.getY(i)));
  geo.computeVertexNormals();
  return geo;
}

function arch(cz, cy, r, from, to, n = 14) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = from + (to - from) * i / n;
    return [cz + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
}

export function heroBody(body, spec, paint) {
  const S = HERO_STYLE[spec.id];
  const L = spec.dimensions.length, W = spec.dimensions.width + 0.06;
  const H = spec.dimensions.height + (S.roof === 'rack' ? 0.02 : 0.04);
  const nose = L / 2, tail = -L / 2;
  const zf = spec.axles[0].z, zr = spec.axles[1].z, R = spec.axles[0].r;
  const floor = S.allTerrain ? 0.42 : 0.32, belt = S.belt, hood = S.hood, archR = R + 0.09;
  const half = W / 2;

  // Plan taper: rounded nose and tail. Boxy models keep nearly straight flanks.
  const plan = z => {
    const f = T.MathUtils.smoothstep(z, nose - (S.boxy ? 0.5 : 1.15), nose);
    const r = T.MathUtils.smoothstep(-z, -tail - (S.boxy ? 0.35 : 0.8), -tail);
    return 1 - f * (S.boxy ? 0.05 : 0.15) - r * (S.boxy ? 0.03 : 0.1);
  };
  const flank = (z, y) => plan(z) * (1 - Math.max(0, 0.55 - y) * 0.12);

  // ---- lower body with real wheel-arch cut-outs
  const a0 = Math.asin(Math.max(-1, Math.min(1, (floor - R) / archR)));
  const outline = [
    [tail + 0.06, floor + 0.1],
    ...arch(zr, R, archR, Math.PI - a0, a0),
    ...arch(zf, R, archR, Math.PI - a0, a0),
    [nose - 0.06, floor],
    [nose, floor + 0.14],
    [nose - 0.01, hood - 0.22],
    [nose - (S.boxy ? 0.05 : 0.14), hood - (S.boxy ? 0.05 : 0.1)],
    [nose - 0.5, hood + 0.01],
    [zf - 0.45, belt + 0.02],
    [tail + 0.35, belt + 0.04],
    [tail + 0.02, belt - 0.06],
    [tail, 0.7],
  ];
  add(body, extrude(outline, W, 0.11, flank), paint);

  // ---- greenhouse
  const cowl = zf - (S.boxy ? 0.62 : 0.42);
  const roofFront = cowl - (H - belt) * 1.35 * S.rake - 0.05;
  const roofRear = tail + 0.22 + S.tailCut;
  const roofY = H - 0.06;
  const tumble = (z, y) => plan(z) * (0.965 - Math.max(0, y - belt) / (H - belt) * (S.boxy ? 0.08 : 0.17));
  const glass = [
    [cowl, belt - 0.03], [roofFront, roofY - 0.04], [roofFront - 0.3, roofY],
    [roofRear + 0.25, roofY - (S.boxy ? 0 : 0.07)], [tail + 0.05 + S.tailCut * 0.3, belt - 0.02],
  ];
  add(body, extrude(glass, W - 0.08, 0.06, tumble), M.glass);

  const roofMat = S.blackRoof ? M.gloss : paint;
  add(body, extrude([
    [roofFront + 0.03, roofY - 0.05], [roofFront - 0.28, roofY + 0.035],
    [roofRear + 0.24, roofY + (S.boxy ? 0.035 : -0.035)], [roofRear - 0.05, roofY - (S.boxy ? 0.08 : 0.14)],
    [roofRear + 0.3, roofY - (S.boxy ? 0.05 : 0.11)],
  ], W - 0.06, 0.03, tumble), roofMat);

  // Pillars: thin slabs following the glasshouse section, mostly hidden inside the glass.
  const pillar = (z0, z1, w, mat, grow = 0.012) => add(body, extrude([
    [z0 + w / 2, belt], [z1 + w / 2, roofY - 0.03], [z1 - w / 2, roofY - 0.03], [z0 - w / 2, belt],
  ], W - 0.08 + grow, 0, tumble), mat);
  pillar(cowl - 0.02, roofFront - 0.02, 0.07, S.blackRoof ? M.gloss : paint, 0.02);
  const bz = (cowl + roofRear) / 2 - 0.12;
  pillar(bz, bz - 0.03, 0.09, M.gloss);
  pillar(bz - 0.92, bz - 0.95, 0.07, M.gloss);
  pillar(tail + 0.28 + S.tailCut * 0.4, roofRear + 0.18, S.boxy ? 0.34 : 0.2, S.blackRoof ? M.gloss : paint, 0.016);

  // Chrome window line, sills, door cuts, handles, mirrors
  for (const s of [-1, 1]) {
    const x = s * half;
    if (!S.boxy) {
      bar(body, [x * 0.962, belt + 0.015, cowl - 0.08], [x * 0.958 * 0.99, belt + 0.05, roofRear - 0.02], 0.014, 0.022, M.chrome);
      bar(body, [x * 0.96, belt + 0.03, cowl - 0.1], [x * 0.815, roofY - 0.04, roofFront - 0.05], 0.014, 0.022, M.chrome);
    }
    box(body, 0.05, 0.2, zf - zr - archR * 2 + 0.16, M.clad, x * 0.985, floor + 0.08, (zf + zr) / 2);
    if (spec.id !== 'spark' && spec.id !== 'pulse') box(body, 0.03, 0.035, zf - zr - archR * 2 - 0.1, M.silver, x * 1.012, floor + 0.14, (zf + zr) / 2);
    for (const z of [cowl - 0.22, bz - 0.02, bz - 0.98]) box(body, 0.006, belt - floor - 0.28, 0.012, M.black, x * 1.001, (belt + floor) / 2 + 0.06, z);
    for (const z of [bz + 0.17, bz - 0.76]) box(body, 0.035, 0.04, 0.17, spec.id === 'crown' ? paint : M.silver, x * 1.012, belt - 0.14, z);
    // Mirror
    box(body, 0.2, 0.05, 0.08, M.black, s * (half + 0.04), belt + 0.04, cowl - 0.14);
    add(body, new T.CapsuleGeometry(0.085, 0.14, 6, 12).rotateZ(Math.PI / 2), spec.id === 'cape' || S.boxy ? M.gloss : paint, s * (half + 0.17), belt + 0.11, cowl - 0.15);
    // Arch cladding and (boxy) fender flares
    for (const z of [zf, zr]) {
      const flare = S.allTerrain ? 0.16 : 0.09;
      const pts = [...arch(z, R, archR + (S.allTerrain ? 0.12 : 0.085), a0, Math.PI - a0, 18), ...arch(z, R, archR - 0.015, Math.PI - a0, a0, 18)];
      const g = extrude(pts, flare, S.allTerrain ? 0.025 : 0.012, () => 1);
      add(body, g, spec.id === 'spark' && z === zf ? M.clad : M.clad, s * (half * plan(z) - flare / 2 + (S.allTerrain ? 0.07 : 0.018)));
    }
    // Tail lamp and wheel-well liner
    box(body, 0.08, 0.24, 0.1, M.tail, x * plan(tail) * 0.9, belt - 0.1, tail + 0.07);
    for (const z of [zf, zr]) add(body, new T.CircleGeometry(archR, 24), M.black, x * 0.45, R, z).rotation.y = s * Math.PI / 2;
  }
  box(body, W * 0.72, floor - 0.05, L * 0.8, M.black, 0, floor / 2 + 0.17, 0);
  // Wipers, high-mount lamp, rear bumper, exhausts
  for (const s of [-0.4, 0.2]) bar(body, [s, belt + 0.035, cowl - 0.03], [s + 0.42, belt + 0.16, cowl - 0.2 * Math.max(0.4, S.rake)], 0.015, 0.012, M.black);
  box(body, W * 0.88 * plan(tail), 0.26, 0.14, M.clad, 0, floor + 0.16, tail + 0.04);
  box(body, W * 0.3, 0.04, 0.03, M.tail, 0, roofY - 0.13, roofRear - 0.06);
  for (const s of [-1, 1]) box(body, 0.24, 0.09, 0.06, M.chrome, s * W * 0.27, floor + 0.14, tail - 0.04);

  // ---- tailgate detail from the blueprint: gloss band, emblem, plate, rear wiper
  box(body, W * 0.74 * plan(tail), 0.085, 0.03, M.gloss, 0, belt - 0.12, tail - 0.012);
  add(body, new T.PlaneGeometry(0.22, 0.138), emblemMaterial(), 0, belt - 0.12, tail - 0.032).rotation.y = Math.PI;
  box(body, 0.52, 0.14, 0.02, M.silver, 0, belt - 0.4, tail - 0.012);
  box(body, W * 0.6, 0.012, 0.02, M.chrome, 0, belt - 0.26, tail - 0.01);
  bar(body, [0.02, belt + 0.05, tail + 0.02 + S.tailCut * 0.3], [0.38, belt + 0.16, tail + 0.08 + S.tailCut * 0.4], 0.018, 0.018, M.black);

  // ---- roof furniture
  const roofHalf = half * (S.boxy ? 0.8 : 0.68);
  if (S.roof === 'rails') {
    for (const s of [-1, 1]) {
      bar(body, [s * roofHalf, roofY + 0.09, roofFront - 0.35], [s * roofHalf, roofY + 0.07, roofRear + 0.3], 0.045, 0.035, spec.id === 'crown' ? M.gloss : M.silver);
      for (const z of [roofFront - 0.32, roofRear + 0.32]) box(body, 0.05, 0.08, 0.14, M.black, s * roofHalf, roofY + 0.045, z);
    }
    box(body, 0.03, 0.09, 0.22, M.gloss, 0, roofY + 0.06, roofRear + 0.25);
  } else {
    const len = roofFront - roofRear - 0.25, mid = (roofFront + roofRear) / 2 - 0.1;
    for (const s of [-1, 1]) {
      box(body, 0.07, 0.07, len, M.clad, s * roofHalf, roofY + 0.18, mid);
      for (const z of [-0.4, 0, 0.4]) box(body, 0.08, 0.16, 0.12, M.black, s * roofHalf, roofY + 0.1, mid + z * len);
    }
    for (let i = 0; i <= 6; i++) box(body, roofHalf * 2, 0.035, 0.09, M.clad, 0, roofY + 0.2, mid - len / 2 + i * len / 6);
  }
  front(body, spec, S, paint, { nose, floor, hood, W: W * plan(nose), full: W });
}

/** Rounded polygon flat panel facing +z. */
function panel(parent, pts, mat, y, z) {
  return add(parent, new T.ShapeGeometry(new T.Shape(pts.map(p => new T.Vector2(p[0], p[1])))), mat, 0, y, z);
}
const mirrored = half => [...half, ...half.slice().reverse().map(([x, y]) => [-x, y])];

function front(body, spec, S, paint, { nose, floor, hood, W }) {
  const z = nose + 0.012, h = W / 2;
  const gy = hood - 0.3;
  const emblem = (y, w, dz) => add(body, new T.PlaneGeometry(w, w * 0.625), emblemMaterial(), 0, y, z + dz);
  const plate = y => box(body, 0.5, 0.13, 0.03, S.boxy ? M.clad : M.silver, 0, y, z + 0.04);
  const projector = (x, y, r) => {
    add(body, new T.CylinderGeometry(r, r, 0.04, 20).rotateX(Math.PI / 2), M.lens, x, y, z + 0.02);
    add(body, new T.SphereGeometry(r * 0.5, 12, 8), M.led, x, y, z + 0.035);
  };

  if (S.grille === 'diamond' || S.grille === 'diamondChrome') {
    const gw = W * 0.6, gh = 0.46;
    const pts = mirrored([[gw * 0.36, -gh / 2], [gw * 0.47, -gh * 0.05], [gw * 0.5, gh * 0.34], [gw * 0.4, gh / 2]]);
    panel(body, pts.map(p => [p[0] * 1.06, p[1] * 1.1]), S.grille === 'diamondChrome' ? M.silver : M.chrome, gy, z);
    panel(body, pts, grilleMaterial(S.grille, gw, gh), gy, z + 0.006);
    emblem(gy + 0.05, 0.28, 0.025);
    plate(gy - 0.2);
  } else if (S.grille === 'slats') {
    const gw = W * 0.58, gh = 0.52;
    const pts = mirrored([[gw * 0.38, -gh / 2], [gw * 0.48, -gh * 0.28], [gw * 0.5, gh * 0.28], [gw * 0.4, gh / 2]]);
    panel(body, pts.map(p => [p[0] * 1.07, p[1] * 1.09]), M.chrome, gy - 0.01, z);
    panel(body, pts, grilleMaterial('slats', gw, gh), gy - 0.01, z + 0.006);
    emblem(gy + 0.08, 0.27, 0.025);
  } else if (S.grille === 'band') {
    box(body, W * 0.94, 0.16, 0.04, M.gloss, 0, hood - 0.14, z);
    box(body, 0.07, 0.3, 0.03, M.chrome, 0, hood - 0.22, z + 0.03);
    box(body, 0.028, 0.2, 0.03, M.black, 0, hood - 0.24, z + 0.045);
  } else {
    box(body, W * 0.94, 0.38, 0.05, M.gloss, 0, hood - 0.25, z);
    box(body, W * 0.38, 0.11, 0.04, paint, 0, hood - 0.25, z + 0.035);
    for (const y of [-0.12, 0.12]) box(body, W * 0.4, 0.022, 0.04, M.gun, 0, hood - 0.25 + y, z + 0.035);
    box(body, W * 0.52, 0.04, 0.05, M.black, 0, hood - 0.015, z - 0.06);
  }

  for (const s of [-1, 1]) {
    const x = f => s * h * f;
    if (S.lamp === 'slim') {
      bar(body, [x(0.62), hood - 0.13, z + 0.015], [x(0.99), hood - 0.04, z - 0.07], 0.035, 0.11, M.gloss);
      bar(body, [x(0.63), hood - 0.095, z + 0.04], [x(0.98), hood - 0.015, z - 0.045], 0.02, 0.026, M.led);
      if (spec.id === 'swift') { // lower projector pod
        box(body, h * 0.3, 0.24, 0.05, M.gloss, x(0.78), floor + 0.28, z);
        projector(x(0.76), floor + 0.33, 0.055);
        box(body, h * 0.2, 0.025, 0.02, M.chrome, x(0.79), floor + 0.22, z + 0.03);
      } else { // slanted vents and lower blade
        box(body, h * 0.3, 0.22, 0.04, M.black, x(0.77), floor + 0.32, z);
        for (let i = -2; i <= 2; i++) bar(body, [x(0.77) + i * 0.05 - s * 0.05, floor + 0.23, z + 0.025], [x(0.77) + i * 0.05 + s * 0.05, floor + 0.41, z + 0.025], 0.009, 0.009, M.silver);
        box(body, h * 0.34, 0.025, 0.03, M.led, x(0.72), floor + 0.14, z + 0.03);
        for (let i = -1; i <= 1; i++) projector(x(0.74) + i * 0.08, hood - 0.085, 0.028);
      }
    } else if (S.lamp === 'hook') {
      bar(body, [x(0.62), hood - 0.14, z + 0.01], [x(0.99), hood - 0.07, z - 0.07], 0.035, 0.13, M.gloss);
      bar(body, [x(0.64), hood - 0.19, z + 0.04], [x(0.95), hood - 0.13, z - 0.015], 0.02, 0.024, M.led);
      bar(body, [x(0.95), hood - 0.13, z - 0.015], [x(0.99), hood - 0.03, z - 0.05], 0.02, 0.024, M.led);
      bar(body, [x(0.7), hood - 0.085, z + 0.04], [x(0.9), hood - 0.05, z + 0.005], 0.02, 0.02, M.led);
      projector(x(0.83), hood - 0.12, 0.042);
      box(body, h * 0.28, 0.22, 0.04, M.black, x(0.78), floor + 0.3, z);
      for (const y of [0.25, 0.32]) bar(body, [x(0.66), floor + y, z + 0.03], [x(0.92), floor + y + 0.04, z], 0.018, 0.018, M.chrome);
    } else if (S.lamp === 'wing') {
      bar(body, [x(0.64), hood - 0.14, z + 0.012], [x(1.0), hood - 0.08, z - 0.08], 0.035, 0.12, M.gloss);
      bar(body, [x(0.65), hood - 0.095, z + 0.04], [x(0.99), hood - 0.045, z - 0.05], 0.014, 0.018, M.led);
      for (const f of [0.76, 0.86]) projector(x(f), hood - 0.135, 0.03);
      bar(body, [x(0.75), floor + 0.52, z], [x(0.82), floor + 0.12, z], 0.07, 0.035, M.gloss);
      bar(body, [x(0.82), floor + 0.12, z + 0.01], [x(0.56), floor + 0.12, z + 0.02], 0.03, 0.02, M.chrome);
    } else if (S.lamp === 'post') {
      box(body, h * 0.34, 0.08, 0.04, M.lens, x(0.68), hood - 0.14, z + 0.02);
      for (const f of [0.6, 0.74]) box(body, 0.08, 0.035, 0.02, M.led, x(f), hood - 0.14, z + 0.05);
      box(body, 0.12, 0.52, 0.07, M.gloss, x(0.94), hood - 0.26, z);
      for (const dx of [-0.032, 0.032]) box(body, 0.015, 0.46, 0.015, M.led, x(0.94) + dx, hood - 0.26, z + 0.045);
      for (let i = 0; i < 4; i++) for (const d of [-1, 1]) bar(body, [x(0.94) - 0.03, hood - 0.47 + i * 0.115 + (d < 0 ? 0.1 : 0), z + 0.045], [x(0.94) + 0.03, hood - 0.47 + i * 0.115 + (d > 0 ? 0.1 : 0), z + 0.046], 0.008, 0.008, M.led);
    } else { // round retro lamps
      add(body, new T.CylinderGeometry(0.165, 0.165, 0.07, 32).rotateX(Math.PI / 2), M.gloss, x(0.66), hood - 0.25, z + 0.025);
      add(body, new T.TorusGeometry(0.122, 0.016, 10, 36), M.led, x(0.66), hood - 0.25, z + 0.07);
      projector(x(0.66), hood - 0.25, 0.062);
      box(body, h * 0.17, 0.035, 0.03, M.led, x(0.9), hood - 0.22, z + 0.02);
      box(body, h * 0.22, 0.09, 0.08, M.gloss, x(0.72), floor + 0.17, z + 0.1);
    }
  }
  // Bumper, lower intake and skid plate
  if (S.boxy) {
    box(body, W * 1.02, 0.28, 0.26, M.clad, 0, floor + 0.13, nose - 0.01);
    if (spec.id === 'spark') box(body, W * 0.7, 0.18, 0.06, paint, 0, floor + 0.2, nose + 0.13);
    plate(floor + 0.2);
    box(body, W * 0.5, 0.09, 0.05, M.black, 0, floor + 0.02, nose + 0.12);
  } else {
    box(body, W * 0.62, 0.15, 0.05, M.black, 0, floor + 0.14, z);
    for (const y of [0.11, 0.17]) box(body, W * 0.58, 0.012, 0.02, M.gun, 0, floor + y, z + 0.03);
    box(body, W * 0.74, 0.055, 0.12, M.silver, 0, floor + 0.035, nose - 0.01);
  }
}

// ---------------------------------------------------------------- wheels
const wheelCache = new Map();
function wheelParts(id, r) {
  const key = id + r;
  if (wheelCache.has(key)) return wheelCache.get(key);
  const S = HERO_STYLE[id], w = S.allTerrain ? 0.31 : 0.27, rim = r * (S.allTerrain ? 0.66 : 0.72);
  const lathe = new T.LatheGeometry([
    [rim, -w / 2], [r * 0.93, -w / 2], [r, -w * 0.32], [r, w * 0.32], [r * 0.93, w / 2], [rim, w / 2],
  ].map(([x, y]) => new T.Vector2(x, y)), 36).rotateZ(Math.PI / 2);
  const tyre = [lathe];
  if (S.allTerrain) for (let i = 0; i < 30; i++) for (const s of [-1, 1]) {
    tyre.push(new T.BoxGeometry(w * 0.34, 0.05, 0.075).translate(s * w * 0.31, r - 0.004, 0).rotateX((i + (s > 0 ? 0.5 : 0)) / 30 * Math.PI * 2));
  }
  const face = w / 2 - 0.035;
  const bright = [], dark = [];
  const disc = (rad, d, x) => new T.CylinderGeometry(rad, rad, d, 32).rotateZ(Math.PI / 2).translate(x, 0, 0);
  const spoke = (a, width, off = 0, x = face) => new T.BoxGeometry(0.035, rim * 0.8, width).translate(x, rim * 0.52, off).rotateX(a);
  const ring = n => Array.from({ length: n }, (_, i) => i / n * Math.PI * 2);
  dark.push(disc(rim * 0.97, 0.05, face - 0.09));
  const lip = new T.TorusGeometry(rim * 0.95, 0.018, 8, 40).rotateY(Math.PI / 2).translate(face, 0, 0);
  if (S.wheel === 'steel') {
    dark.push(disc(rim * 0.9, 0.05, face - 0.02), lip, disc(rim * 0.38, 0.08, face));
    // dished steel rim with eight windows
    for (const a of ring(8)) bright.push(new T.CircleGeometry(rim * 0.13, 16).rotateY(Math.PI / 2).translate(face + 0.008, rim * 0.62, 0).rotateX(a));
  } else {
    const target = S.wheel === 'six' ? dark : bright;
    target.push(lip, disc(rim * 0.24, 0.07, face));
    if (S.wheel === 'dual5') for (const a of ring(5)) { bright.push(spoke(a - 0.12, 0.042), spoke(a + 0.12, 0.042)); dark.push(spoke(a, 0.05, 0, face - 0.02)); }
    if (S.wheel === 'ten') for (const a of ring(5)) bright.push(spoke(a - 0.17, 0.052), spoke(a + 0.17, 0.052));
    if (S.wheel === 'fine') for (const a of ring(9)) bright.push(spoke(a - 0.08, 0.022), spoke(a + 0.08, 0.022));
    if (S.wheel === 'turbine') for (const a of ring(14)) { bright.push(spoke(a, 0.03)); dark.push(spoke(a + 0.17, 0.045, 0.025, face - 0.015)); }
    if (S.wheel === 'six') for (const a of ring(6)) dark.push(spoke(a - 0.11, 0.045), spoke(a + 0.11, 0.045));
  }
  const merge = (list, fallback) => list.length ? mergeGeometries(list.map(g => g.index ? g.toNonIndexed() : g)) : fallback;
  const parts = {
    tyre: merge(tyre),
    bright: merge(bright),
    dark: merge(dark),
    brightMat: S.wheel === 'steel' ? M.black : M.silver,
    darkMat: S.wheel === 'six' || S.wheel === 'steel' ? M.gun : M.gloss,
    hub: disc(rim * 0.1, 0.09, face + 0.01),
  };
  if (S.wheel === 'steel') parts.darkMat = std(0x17181a, 0.5, 0.7);
  wheelCache.set(key, parts);
  return parts;
}

export function heroWheel(spin, id, r, side) {
  const p = wheelParts(id, r);
  const g = new T.Group(); g.rotation.y = side > 0 ? 0 : Math.PI; spin.add(g);
  add(g, p.tyre, M.tyre);
  if (p.dark) add(g, p.dark, p.darkMat);
  if (p.bright) add(g, p.bright, p.brightMat);
  add(g, p.hub, M.gloss);
}
