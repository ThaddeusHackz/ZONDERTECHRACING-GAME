import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
// Procedural West African plants. Each kind is one merged, vertex-coloured geometry, so a whole species is one draw call.
function tint(g, hex, fade = .25) {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
  g.computeBoundingBox(); const { min, max } = g.boundingBox, c = new T.Color(hex), p = g.attributes.position, out = [];
  for (let i = 0; i < p.count; i++) { const k = 1 - fade + fade * (p.getY(i) - min.y) / Math.max(.01, max.y - min.y); out.push(c.r * k, c.g * k, c.b * k); }
  g.setAttribute('color', new T.Float32BufferAttribute(out, 3)); g.computeVertexNormals(); return g;
}
const limb = (a, b, r0, r1, sides = 6) => {
  const from = new T.Vector3(...a), dir = new T.Vector3(...b).sub(from), g = new T.CylinderGeometry(r1, r0, dir.length(), sides, 1);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.clone().normalize()));
  return g.translate(...from.addScaledVector(dir, .5).toArray());
};
const puff = (x, y, z, sx, sy, sz, seed) => {
  const g = new T.IcosahedronGeometry(1, 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), n = 1 + .16 * Math.sin(a * 5 + seed) * Math.cos(c * 6 + seed) + .1 * Math.sin(b * 9 + a * 7); p.setXYZ(i, a * n * sx + x, b * n * sy + y, c * n * sz + z); }
  return g;
};
const builders = {
  palm() {
    const parts = [], bend = y => .018 * y * y;
    for (let i = 0; i < 6; i++) parts.push(tint(limb([bend(i * 1.35), i * 1.35, 0], [bend((i + 1) * 1.35), (i + 1) * 1.35, 0], .24 - i * .02, .22 - i * .02), i % 2 ? 0x7d6a52 : 0x8d7960));
    for (let k = 0; k < 13; k++) {
      const g = new T.PlaneGeometry(1.05, 4.1, 2, 6), p = g.attributes.position, lift = k % 3 === 0 ? 1.7 : k % 3 === 1 ? .9 : .1; g.rotateX(-Math.PI / 2); g.translate(0, 0, 2.05);
      for (let i = 0; i < p.count; i++) { const t = p.getZ(i) / 4.1, x = p.getX(i) * (.35 + 1.3 * t * (1 - t) * 2); p.setXYZ(i, x, lift * t * 1.6 - 3 * t * t - Math.abs(x) * .55, p.getZ(i) * (1 - .12 * t)); }
      g.rotateY(k * 2.399); g.translate(bend(8.1), 8.1, 0); parts.push(tint(g, k % 2 ? 0x3f7a2c : 0x55892f, .35));
    }
    for (let k = 0; k < 4; k++) parts.push(tint(new T.IcosahedronGeometry(.17, 0).translate(bend(8) + Math.cos(k * 1.6) * .3, 7.85, Math.sin(k * 1.6) * .3), 0x7a5a2c));
    return parts;
  },
  baobab() {
    const parts = [tint(new T.LatheGeometry([[2.1, 0], [1.65, .7], [1.5, 3], [1.62, 5.4], [1.1, 6.8], [.2, 7.2]].map(p => new T.Vector2(...p)), 12), 0x8b7b6a)];
    for (let k = 0; k < 8; k++) { const a = k * .785 + (k % 2) * .2, c = Math.cos(a), s = Math.sin(a), h = 8.6 + k % 3 * .9; parts.push(tint(limb([c * .7, 6.2, s * .7], [c * 3.1, h, s * 3.1], .42, .16), 0x84735f), tint(puff(c * 3.6, h + .5, s * 3.6, 1.35, .75, 1.35, k), k % 2 ? 0x5f7d35 : 0x6f8a3c, .4)); }
    return parts;
  },
  acacia() {
    const parts = [tint(limb([0, 0, 0], [.3, 3, 0], .26, .18), 0x5e4a36)];
    for (let k = 0; k < 5; k++) { const a = k * 1.257, c = Math.cos(a), s = Math.sin(a); parts.push(tint(limb([.3, 2.9, 0], [.3 + c * 2, 5, s * 2], .15, .06, 5), 0x5e4a36), tint(puff(.3 + c * 1.9, 5.35 + k % 2 * .3, s * 1.9, 1.9, .5, 1.9, k), k % 2 ? 0x6d8232 : 0x5d752c, .45)); }
    return parts;
  },
  shrub: () => [tint(puff(0, .55, 0, 1, .7, 1, 1), 0x44702b, .5), tint(puff(.9, .4, .3, .7, .5, .7, 4), 0x568036, .5)],
  grass() {
    const parts = [];
    for (let k = 0; k < 11; k++) { const g = new T.PlaneGeometry(.13, 1.5, 1, 3).translate(0, .75, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / 1.5; p.setX(i, p.getX(i) * (1 - t * .85)); p.setZ(i, t * t * .55); } parts.push(tint(g.rotateY(k * 2.4).translate(Math.cos(k * 2) * .3, 0, Math.sin(k * 2) * .3), k % 2 ? 0xb39a4c : 0x9a9a45, .5)); }
    return parts;
  }
};
export const FLORA = Object.keys(builders);
export const plantGeometry = kind => mergeGeometries(builders[kind]());
const time = { value: 0 };
export const wind = dt => { time.value += dt; };
let material;
function leaf() {
  if (material) return material;
  material = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .86 });
  material.onBeforeCompile = s => { s.uniforms.uTime = time; s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
      float gust = sin(uTime * 1.3 + instanceMatrix[3].x * .11 + instanceMatrix[3].z * .07) + .4 * sin(uTime * 3.7 + position.z * 1.7);
      transformed.x += gust * position.y * position.y * .0032;
    #endif`); };
  return material;
}
// places: [{x,y,z,s,r}]
export function plant(scene, kind, places, shadows = true) {
  if (!places.length) return null;
  const mesh = new T.InstancedMesh(plantGeometry(kind), leaf(), places.length), o = new T.Object3D(), c = new T.Color();
  places.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.y = p.r; o.scale.setScalar(p.s); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, c.setHSL(.25, 0, .82 + (i * 7 % 10) * .025)); });
  mesh.castShadow = shadows; mesh.receiveShadow = true; scene.add(mesh); return mesh;
}
