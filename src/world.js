import * as THREE from 'three';
// Open world v2: downtown city, rolling hills, coastline and lakes, snowy mountain ring,
// spline circuit with street lamps and sponsor billboards, 1,500 instanced trees, checkpoints.
const S = THREE.MathUtils.smoothstep, L = THREE.MathUtils.lerp;
const CITY_R = 150, WATER_Y = -4;
const baseNoise = (x, z) => Math.sin(x * 0.01) * Math.cos(z * 0.013) * 8 + Math.sin(x * 0.031 + z * 0.02) * 3;
const mountains = (x, z) => { const r = Math.hypot(x, z); return S(r, 750, 1150) * (90 + Math.sin(x * 0.004) * 40 + Math.cos(z * 0.006) * 35 + Math.sin((x + z) * 0.02) * 10); };
const cityMask = (x, z) => 1 - S(Math.hypot(x, z), CITY_R, CITY_R + 40);
const terrainH = (x, z) => L(baseNoise(x, z) + mountains(x, z), 0.2, cityMask(x, z));
const roadH = (x, z) => baseNoise(x, z) * 0.6;

function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

export function buildWorld(scene) {
  const pts = []; const N = 14;
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; const r = 380 + Math.sin(a * 3) * 120 + Math.cos(a * 5) * 50; pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  const samples = curve.getSpacedPoints(1200);
  const roadDist = (x, z) => { let d = Infinity; for (let i = 0; i < samples.length; i += 4) { const s = samples[i]; d = Math.min(d, (s.x - x) ** 2 + (s.z - z) ** 2); } return Math.sqrt(d); };
  const heightAt = (x, z) => L(roadH(x, z), terrainH(x, z), S(roadDist(x, z), 8, 40));

  // Terrain with height-based vertex colours
  const tg = new THREE.PlaneGeometry(2400, 2400, 240, 240); tg.rotateX(-Math.PI / 2);
  const p = tg.attributes.position, col = [];
  const sand = new THREE.Color(0xc9b383), grass = new THREE.Color(0x587a35), dark = new THREE.Color(0x3d5a26), rock = new THREE.Color(0x6b665e), snow = new THREE.Color(0xf2f4f7), tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = heightAt(x, z) - 0.05; p.setY(i, y);
    if (y < WATER_Y + 1.5) tmp.copy(sand); else if (y < 30) tmp.copy(grass).lerp(dark, (Math.sin(x * 0.05) * Math.cos(z * 0.05) + 1) / 2); else if (y < 85) tmp.copy(rock); else tmp.copy(snow);
    col.push(tmp.r, tmp.g, tmp.b);
  }
  tg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); tg.computeVertexNormals();
  const terrain = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); terrain.receiveShadow = true; scene.add(terrain);

  // Water
  const water = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshPhysicalMaterial({ color: 0x1b5a78, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.88 }));
  water.rotation.x = -Math.PI / 2; water.position.y = WATER_Y; scene.add(water);

  // Circuit road
  const W = 9, verts = [], uvs = [], idx = [];
  samples.forEach((s, i) => { const t = curve.getTangentAt(i / samples.length); const n = new THREE.Vector3(-t.z, 0, t.x).normalize();
    [-1, 1].forEach(side => { const v = s.clone().addScaledVector(n, side * W); verts.push(v.x, roadH(v.x, v.z) + 0.03, v.z); uvs.push(side < 0 ? 0 : 1, i * 0.25); }); });
  for (let i = 0; i < samples.length - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); rg.setIndex(idx); rg.computeVertexNormals();
  const roadTex = canvasTex(256, 256, (g) => { g.fillStyle = '#2a2a2c'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`; g.fillRect(Math.random() * 256, Math.random() * 256, 1, 1); } g.fillStyle = '#eee'; g.fillRect(6, 0, 6, 256); g.fillRect(244, 0, 6, 256); g.fillStyle = '#e8c300'; g.fillRect(124, 0, 8, 128); });
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
  const road = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.7 })); road.receiveShadow = true; scene.add(road);

  // Downtown city: street grid + instanced towers with lit windows
  const streetTex = canvasTex(512, 512, (g, w) => { g.fillStyle = '#3a3a3d'; g.fillRect(0, 0, w, w); g.fillStyle = '#8a8a8a'; for (let i = 0; i < 8; i++) { g.fillRect(i * 64 + 12, 0, 40, w); } g.fillStyle = '#2b2b2e'; for (let i = 0; i < 8; i++) { g.fillRect(0, i * 64 + 52, w, 12); g.fillRect(i * 64 + 52, 0, 12, w); } });
  streetTex.wrapS = streetTex.wrapT = THREE.RepeatWrapping; streetTex.repeat.set(4.7, 4.7);
  const city = new THREE.Mesh(new THREE.CircleGeometry(CITY_R + 20, 64), new THREE.MeshStandardMaterial({ map: streetTex, roughness: 0.85 }));
  city.rotation.x = -Math.PI / 2; city.position.y = 0.22; city.receiveShadow = true; scene.add(city);
  const winTex = canvasTex(64, 128, (g) => { g.fillStyle = '#1a1f29'; g.fillRect(0, 0, 64, 128); for (let y = 4; y < 128; y += 8) for (let x = 4; x < 64; x += 8) { g.fillStyle = Math.random() > 0.55 ? '#ffd27a' : '#2b3442'; g.fillRect(x, y, 5, 5); } });
  const towers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ map: winTex, emissiveMap: winTex, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.4, metalness: 0.5 }), 220);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(); let ti = 0;
  for (let gx = -4; gx <= 4; gx++) for (let gz = -4; gz <= 4; gz++) {
    const cx = gx * 32, cz = gz * 32, r = Math.hypot(cx, cz); if (r < 30 || r > CITY_R - 10 || ti >= 220) continue;
    const h = 12 + Math.random() * (90 * (1 - r / CITY_R)) + Math.random() * 10;
    sc.set(16 + Math.random() * 6, h, 16 + Math.random() * 6); ps.set(cx, h / 2 + 0.2, cz);
    towers.setMatrixAt(ti++, m.compose(ps, q, sc));
  }
  towers.count = ti; towers.castShadow = towers.receiveShadow = true; scene.add(towers);

  // Street lamps along the circuit
  const lampN = Math.floor(samples.length / 10);
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.15, 7), new THREE.MeshStandardMaterial({ color: 0x555a60, metalness: 0.8, roughness: 0.4 }), lampN);
  const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.15, 1.2), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xfff2cc, emissiveIntensity: 4 }), lampN);
  for (let i = 0; i < lampN; i++) { const s = samples[i * 10]; const t = curve.getTangentAt((i * 10) / samples.length); const n = new THREE.Vector3(-t.z, 0, t.x).normalize(); const side = i % 2 ? 1 : -1;
    const x = s.x + n.x * side * 11, z = s.z + n.z * side * 11, y = roadH(x, z);
    poles.setMatrixAt(i, m.makeTranslation(x, y + 3.5, z)); heads.setMatrixAt(i, m.makeTranslation(x - n.x * side * 0.6, y + 7, z - n.z * side * 0.6)); }
  scene.add(poles, heads);

  // Sponsor billboards with the game logo
  const bbTex = canvasTex(1024, 384, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#0b0f1a'); gr.addColorStop(1, '#1a2340'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#ff3b1f'; g.font = 'italic 900 150px Arial Black, Arial'; g.fillText('Z', 40, 250); g.fillStyle = '#fff'; g.font = 'italic 900 92px Arial Black, Arial'; g.fillText('ZONDERTECH', 190, 190); g.fillStyle = '#ff3b1f'; g.fillText('RACING', 190, 300); g.fillStyle = '#00c3ff'; g.fillRect(190, 320, 600, 10); });
  for (let i = 0; i < 6; i++) { const u = (i + 0.5) / 6; const s = curve.getPointAt(u); const t = curve.getTangentAt(u); const n = new THREE.Vector3(-t.z, 0, t.x).normalize();
    const x = s.x + n.x * 22, z = s.z + n.z * 22, y = heightAt(x, z);
    const bb = new THREE.Mesh(new THREE.PlaneGeometry(16, 6), new THREE.MeshStandardMaterial({ map: bbTex, emissiveMap: bbTex, emissive: 0xffffff, emissiveIntensity: 0.6, side: THREE.DoubleSide }));
    bb.position.set(x, y + 7, z); bb.lookAt(s.x, y + 7, s.z); scene.add(bb);
    [-6, 6].forEach(o => { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4, 0.3), new THREE.MeshStandardMaterial({ color: 0x333333 })); leg.position.copy(bb.position).add(new THREE.Vector3(t.x * o, -5, t.z * o)); scene.add(leg); }); }

  // Instanced forest
  const TREES = 1500;
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.4, 4), new THREE.MeshStandardMaterial({ color: 0x4a3020 }), TREES);
  const crown = new THREE.InstancedMesh(new THREE.ConeGeometry(2.4, 7, 8), new THREE.MeshStandardMaterial({ color: 0x2d5a27, roughness: 0.9 }), TREES);
  let n = 0, guard = 0;
  while (n < TREES && guard++ < 20000) { const x = (Math.random() - 0.5) * 2200, z = (Math.random() - 0.5) * 2200;
    if (Math.hypot(x, z) < CITY_R + 30 || roadDist(x, z) < 22) continue; const y = heightAt(x, z); if (y < WATER_Y + 1.5 || y > 70) continue;
    trunk.setMatrixAt(n, m.makeTranslation(x, y + 2, z)); crown.setMatrixAt(n, m.makeTranslation(x, y + 7, z)); n++; }
  trunk.count = crown.count = n; trunk.castShadow = crown.castShadow = true; scene.add(trunk, crown);

  // Checkpoints / lap timer
  const cps = Array.from({ length: 8 }, (_, i) => curve.getPointAt(i / 8));
  const checkpoints = { next: 1, lap: 0, start: 0, lapTime: 0, best: null, update(pos, now) {
    if (!this.start) this.start = now; this.lapTime = now - this.start;
    if (pos.distanceTo(cps[this.next].clone().setY(pos.y)) < 18) { if (this.next === 0) { this.lap++; this.best = Math.min(this.best ?? Infinity, this.lapTime); this.start = now; } this.next = (this.next + 1) % cps.length; } } };
  const t0 = curve.getTangentAt(0);
  return { heightAt, checkpoints, spawn: { pos: samples[0].clone().setY(roadH(samples[0].x, samples[0].z)), heading: Math.atan2(t0.x, t0.z) } };
}
