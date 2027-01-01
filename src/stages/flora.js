import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V, hash, canvas, std, photo, instanced, lerp } from './kit.js';

const wind = { value: 0 };
export const setWind = t => { wind.value = t; };
function sway(mat, amp) {
  mat.onBeforeCompile = s => {
    s.uniforms.uWind = wind;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float ph = instanceMatrix[3][0]*.13 + instanceMatrix[3][2]*.17;
        float k = ${amp.toFixed(3)} * clamp(position.y*.14, 0., 1.);
        transformed.x += sin(uWind*1.6+ph+position.y*.4)*k; transformed.z += cos(uWind*1.2+ph+position.x*.5)*k*.7;`);
  };
  return mat;
}

/** Alpha-cut sprays of individual leaves, painted once. */
function leafTexture(hues, n = 150, len = 22) { // painted at 256px, shown ~1-2 m wide
  return canvas(256, 256, g => {
    for (let i = 0; i < n; i++) {
      const a = hash(i, 1) * 6.28, r = Math.sqrt(hash(i, 2)) * 100;
      g.save(); g.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); g.rotate(hash(i, 3) * 6.28);
      g.fillStyle = hues[i % hues.length]; g.beginPath(); g.ellipse(0, 0, len * (0.6 + hash(i, 4) * 0.6), len * 0.34, 0, 0, 6.28); g.fill();
      g.restore();
    }
  }, false);
}
const leafMat = (map, amp = 0.16) => sway(std(0xffffff, 0.82, 0, { map, alphaTest: 0.45, side: T.DoubleSide, emissive: 0x18210a, emissiveMap: map }), amp);

/** Cards scattered through ellipsoids; normals point outward so the crown shades like a volume. */
function crown(blobs, cards, size) {
  const parts = [];
  let k = 0;
  for (const [cx, cy, cz, rx, ry, rz] of blobs) for (let i = 0; i < cards; i++, k++) {
    const a = hash(k, 11) * 6.28, z = hash(k, 12) * 2 - 1, r = 0.55 + hash(k, 13) * 0.45, s = Math.sqrt(1 - z * z);
    const dx = Math.cos(a) * s, dy = z, dz = Math.sin(a) * s;
    const q = new T.PlaneGeometry(size, size);
    q.rotateX(hash(k, 14) * 2 - 1); q.rotateY(hash(k, 15) * 6.28);
    q.translate(cx + dx * rx * r, cy + dy * ry * r, cz + dz * rz * r);
    const n = q.attributes.normal, u = V(dx, dy * 0.6 + 0.55, dz).normalize();
    for (let j = 0; j < n.count; j++) n.setXYZ(j, u.x, u.y, u.z);
    parts.push(q);
  }
  return mergeGeometries(parts);
}
const limb = (a, b, r0, r1, seg = 6) => {
  const d = b.clone().sub(a), g = new T.CylinderGeometry(r1, r0, d.length(), seg, 1, true);
  g.translate(0, d.length() / 2, 0);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z);
  return g;
};

const barkTex = () => canvas(128, 256, (g, w, h) => {
  g.fillStyle = '#8a7058'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { g.fillStyle = hash(i, 1) > 0.5 ? 'rgba(50,34,22,.4)' : 'rgba(205,180,150,.28)'; g.fillRect(hash(i, 2) * w, hash(i, 3) * h, 2 + hash(i, 4) * 12, 2 + hash(i, 5) * 3); }
});

// ---- coconut palm
function palmGeometry() {
  const top = V(1.1, 9, 0), path = new T.QuadraticBezierCurve3(V(0, 0, 0), V(-0.25, 5, 0), top);
  const trunk = new T.TubeGeometry(path, 14, 0.24, 8);
  const p = trunk.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / 9) / 14, c = path.getPointAt(t), k = 1.35 - t * 0.55 + (Math.floor(i / 9) % 2) * 0.08;
    p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, c.y + (p.getY(i) - c.y) * k, c.z + (p.getZ(i) - c.z) * k);
  }
  const fronds = [];
  for (let f = 0; f < 13; f++) {
    const a = f / 13 * 6.28 + hash(f, 2) * 0.5, len = 4.4 + hash(f, 3) * 1.2, lift = 0.55 - (f % 3) * 0.38;
    const g = new T.PlaneGeometry(len, 2.1, 10, 2).translate(len / 2, 0, 0).rotateX(-Math.PI / 2);
    const q = g.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const x = q.getX(i), t = x / len;
      q.setY(i, lift * x - 0.2 * x * x * 0.62 - Math.abs(q.getZ(i)) * 0.42);
    }
    g.computeVertexNormals();
    g.rotateY(a); g.translate(top.x, top.y + 0.1, top.z); fronds.push(g);
  }
  return { trunk, leaves: mergeGeometries(fronds) };
}
const frondTex = () => canvas(512, 128, (g, w, h) => {
  g.strokeStyle = '#8d9a3c'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
  for (let x = 12; x < w - 8; x += 9) for (const s of [-1, 1]) {
    const t = x / w, l = h * 0.52 * Math.sin(Math.PI * (t * 0.86 + 0.1));
    g.strokeStyle = ['#2f6a1f', '#3f7f27', '#5b9130', '#6f9a34'][(x + (s > 0 ? 1 : 0)) % 4]; g.lineWidth = 6.5;
    g.beginPath(); g.moveTo(x, h / 2); g.quadraticCurveTo(x + 18, h / 2 + s * l * 0.6, x + 34, h / 2 + s * l); g.stroke();
  }
}, false);

export function palms(scene, list) {
  const { trunk, leaves } = palmGeometry();
  instanced(scene, trunk, sway(std(0xc2a488, 0.92, 0, { map: barkTex() }), 0.07), list);
  instanced(scene, leaves, leafMat(frondTex(), 0.28), list);
}

// ---- umbrella acacia
export function acacias(scene, list) {
  const wood = [limb(V(0, 0, 0), V(0.2, 3, 0), 0.5, 0.32, 8)], blobs = [];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.07, r = 2.6 + hash(i, 4) * 2, end = V(Math.cos(a) * r, 5.6 + hash(i, 5) * 1.1, Math.sin(a) * r);
    wood.push(limb(V(0.2, 2.7, 0), V(end.x * 0.45, 4.3, end.z * 0.45), 0.24, 0.16), limb(V(end.x * 0.45, 4.3, end.z * 0.45), end, 0.16, 0.06));
    blobs.push([end.x, end.y + 0.35, end.z, 2.5, 0.55, 2.5]);
  }
  blobs.push([0, 6.9, 0, 3.4, 0.6, 3.4]);
  instanced(scene, mergeGeometries(wood), std(0x6b5442, 0.95, 0, { map: barkTex() }), list);
  instanced(scene, crown(blobs, 48, 1.25), leafMat(leafTexture(['#55652a', '#6d7a35', '#47571f', '#838a45'], 210, 13), 0.1), list);
}

// ---- baobab
export function baobabs(scene, list) {
  const profile = [[3.1, 0], [2.4, 0.8], [2.15, 2.5], [2.35, 5], [2.1, 8], [1.5, 10.2], [0.9, 11]].map(([x, y]) => new T.Vector2(x, y));
  const wood = [new T.LatheGeometry(profile, 18)], blobs = [];
  let k = 0;
  const branch = (from, dir, len, r, depth) => {
    const end = from.clone().addScaledVector(dir, len);
    wood.push(limb(from, end, r, r * 0.55));
    if (depth <= 0) { blobs.push([end.x, end.y, end.z, 0.9, 0.5, 0.9]); return; }
    for (let i = 0; i < 3; i++, k++) {
      const d = dir.clone().add(V(hash(k, 1) - 0.5, hash(k, 2) * 0.5 - 0.12, hash(k, 3) - 0.5).multiplyScalar(1.7)).normalize();
      branch(end, d, len * 0.72, r * 0.55, depth - 1);
    }
  };
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    branch(V(Math.cos(a) * 0.5, 10.2, Math.sin(a) * 0.5), V(Math.cos(a) * 0.9, 0.55, Math.sin(a) * 0.9).normalize(), 3.6, 0.62, 2);
  }
  instanced(scene, mergeGeometries(wood.map(g => g.index ? g.toNonIndexed() : g)), std(0xb09a86, 0.9, 0, { map: barkTex() }), list);
  instanced(scene, crown(blobs, 3, 0.95), leafMat(leafTexture(['#6d7434', '#7d7a38', '#59632a'], 70, 15), 0.1), list);
}

// ---- rainforest canopy
export function jungle(scene, list, low = false) {
  const trunk = mergeGeometries([limb(V(0, 0, 0), V(0, 5, 0), 0.34, 0.2), limb(V(0, 3.4, 0), V(1.2, 5.6, 0.4), 0.14, 0.07)]);
  const leaves = crown([[0, 6.4, 0, 2.9, 2.4, 2.9], [1.7, 5.2, 0.6, 1.8, 1.5, 1.8], [-1.5, 5.4, -0.8, 1.9, 1.5, 1.9]], low ? 14 : 34, 1.75);
  instanced(scene, trunk, std(0x665343, 0.95), list, { shadow: false });
  instanced(scene, leaves, leafMat(leafTexture(['#2c5520', '#3d6b28', '#51802f', '#264a1c', '#6b9138'], 260, 14), 0.12), list, {
    tint: (c, h) => c.setHSL(0.24 + h * 0.08, 0.15 + h * 0.3, 0.72 + hash(h, 3) * 0.28),
  });
}

export function bushes(scene, list, flowers = false) {
  const g = crown([[0, 0.55, 0, 1.1, 0.7, 1.1]], 16, 0.9);
  instanced(scene, g, leafMat(leafTexture(flowers ? ['#3f6b2a', '#55802f', '#3f6b2a', '#d9467c', '#f2c14e'] : ['#3b6426', '#527a2e', '#6b8a38'], 170, 16), 0.03), list);
}
export function dryBushes(scene, list) {
  instanced(scene, crown([[0, 0.5, 0, 0.9, 0.6, 0.9]], 10, 1), leafMat(leafTexture(['#8a7448', '#a08b55', '#6f6a3a'], 60, 20), 0.03), list);
}

export function grass(scene, list, colors = ['#c9a75a', '#dbc07a', '#a8874a', '#8f8a45']) {
  const map = canvas(256, 128, (g, w, h) => {
    for (let i = 0; i < 130; i++) {
      const x = 30 + hash(i, 1) * (w - 60);
      g.strokeStyle = colors[i % colors.length]; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + (hash(i, 2) - 0.5) * 30, h * 0.5, x + (x - w / 2) * 0.35 + (hash(i, 3) - 0.5) * 30, h * hash(i, 4) * 0.6); g.stroke();
    }
  }, false);
  const blades = mergeGeometries([0, 1.05, 2.1].map(a => new T.PlaneGeometry(1.7, 0.95).translate(0, 0.46, 0).rotateY(a)));
  const n = blades.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  instanced(scene, blades, sway(std(0xffffff, 0.95, 0, { map, alphaTest: 0.35, side: T.DoubleSide }), 0.9), list, { shadow: false });
}

export function rocks(scene, list, color = 0xffffff) {
  const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.72 + hash(Math.round(p.getX(i) * 50), Math.round(p.getY(i) * 50 + p.getZ(i) * 91)) * 0.55;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.7, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  instanced(scene, g, std(color, 0.9, 0.02, { map: photo('rock'), flatShading: true }), list, {
    tint: (c, h) => c.setScalar(lerp(0.75, 1.15, h)),
  });
}
