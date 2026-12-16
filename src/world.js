import * as THREE from 'three';
// Procedural open world: rolling terrain, spline circuit, trees, checkpoints.
function noise(x, z) { return Math.sin(x * 0.01) * Math.cos(z * 0.013) * 8 + Math.sin(x * 0.031 + z * 0.02) * 3; }
export function buildWorld(scene) {
  const pts = []; const N = 14;
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; const r = 380 + Math.sin(a * 3) * 120 + Math.cos(a * 5) * 50; pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  const samples = curve.getSpacedPoints(1200);
  const flatten = (x, z) => { let d = Infinity; for (let i = 0; i < samples.length; i += 4) { const s = samples[i]; d = Math.min(d, (s.x - x) ** 2 + (s.z - z) ** 2); } return Math.sqrt(d); };
  const heightAt = (x, z) => { const h = noise(x, z); const d = flatten(x, z); const t = THREE.MathUtils.smoothstep(d, 8, 40); return THREE.MathUtils.lerp(roadH(x, z), h, t); };
  const roadH = (x, z) => noise(x, z) * 0.6;
  // terrain
  const tg = new THREE.PlaneGeometry(2400, 2400, 240, 240); tg.rotateX(-Math.PI / 2);
  const p = tg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)) - 0.05);
  tg.computeVertexNormals();
  const terrain = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ color: 0x5f7d3a, roughness: 0.95 })); terrain.receiveShadow = true; scene.add(terrain);
  // road ribbon
  const W = 9, verts = [], uvs = [], idx = [];
  samples.forEach((s, i) => { const t = curve.getTangentAt(i / samples.length); const n = new THREE.Vector3(-t.z, 0, t.x).normalize();
    [-1, 1].forEach(side => { const v = s.clone().addScaledVector(n, side * W); verts.push(v.x, roadH(v.x, v.z) + 0.03, v.z); uvs.push(side < 0 ? 0 : 1, i * 0.25); }); });
  for (let i = 0; i < samples.length - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); rg.setIndex(idx); rg.computeVertexNormals();
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#2a2a2c'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`; g.fillRect(Math.random() * 256, Math.random() * 256, 1, 1); }
  g.fillStyle = '#eee'; g.fillRect(6, 0, 6, 256); g.fillRect(244, 0, 6, 256); g.fillStyle = '#e8c300'; g.fillRect(124, 0, 8, 128);
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 16; tex.colorSpace = THREE.SRGBColorSpace;
  const road = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 })); road.receiveShadow = true; scene.add(road);
  // instanced trees
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.4, 4), new THREE.MeshStandardMaterial({ color: 0x4a3020 }), 1500);
  const crown = new THREE.InstancedMesh(new THREE.ConeGeometry(2.4, 7, 8), new THREE.MeshStandardMaterial({ color: 0x2d5a27, roughness: 0.9 }), 1500);
  const m = new THREE.Matrix4(); let n = 0;
  while (n < 1500) { const x = (Math.random() - 0.5) * 2200, z = (Math.random() - 0.5) * 2200; if (flatten(x, z) < 22) continue; const y = heightAt(x, z);
    m.makeTranslation(x, y + 2, z); trunk.setMatrixAt(n, m); m.makeTranslation(x, y + 7, z); crown.setMatrixAt(n, m); n++; }
  trunk.castShadow = crown.castShadow = true; scene.add(trunk, crown);
  // checkpoints / lap timer
  const cps = Array.from({ length: 8 }, (_, i) => curve.getPointAt(i / 8));
  const checkpoints = { next: 1, lap: 0, start: 0, lapTime: 0, best: null, update(pos, now) {
    if (!this.start) this.start = now; this.lapTime = now - this.start;
    if (pos.distanceTo(cps[this.next].clone().setY(pos.y)) < 18) { if (this.next === 0) { this.lap++; this.best = Math.min(this.best ?? Infinity, this.lapTime); this.start = now; } this.next = (this.next + 1) % cps.length; } } };
  const t0 = curve.getTangentAt(0);
  return { heightAt, checkpoints, spawn: { pos: samples[0].clone().setY(roadH(samples[0].x, samples[0].z)), heading: Math.atan2(t0.x, t0.z) } };
}
