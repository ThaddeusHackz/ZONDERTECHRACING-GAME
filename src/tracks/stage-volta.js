import * as T from 'three';
import { Batch, V, hash, fbm, S, lerp, terrainMesh, road, guardrail, water, horizon, std, canvas, samplesOf, ribbon } from '../stages/kit.js';
import { ROAD_HALF } from '../stages/routes.js';
import * as P from '../stages/props.js';
import { palms, bushes, jungle } from '../stages/flora.js';
import { assemble, scatter } from '../stages/stage.js';

// Reference: Volta dam with four spillways beside a steel suspension bridge over a teal reservoir.
const oval = (x, z, cx, cz, rx, rz) => Math.hypot((x - cx) / rx, (z - cz) / rz);
const DAM = [[-186, 24, -14], [-158, 24, 22], [-116, 24, 45], [-72, 24, 52], [-34, 24, 52]];
const damCurve = new T.CatmullRomCurve3(DAM.map(p => V(...p)));
const damZ = (() => { const pts = damCurve.getPoints(80); return x => pts.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)).z; })();
const lake = (x, z) => {
  const d = Math.min(oval(x, z, 40, -82, 196, 100), oval(x, z, -92, -66, 108, 92), oval(x, z, -30, -210, 80, 100), oval(x, z, 240, -40, 150, 70));
  return x < -30 && x > -192 && z > damZ(x) - 4 ? 2 : d;
};
const gorge = (x, z) => (x > -190 && x < -28 ? z - damZ(x) : -1);
function natural(x, z) {
  let y = 13 + fbm(x * 0.012, z * 0.012) * 26 + S(-z, 310, 420) * 30 * fbm(x * 0.01, 2) + S(Math.abs(x), 270, 400) * 26;
  const w = lake(x, z) + (fbm(x * 0.04, z * 0.04) - 0.5) * 0.28;
  y = lerp(-2, y, S(w, 0.9, 1.22));
  const g = gorge(x, z);
  if (g > -2) y = lerp(y, -9 + fbm(x * 0.1, z * 0.1) * 1.5, S(g, -2, 6) * S(Math.min(x + 190, -28 - x), 0, 22));
  // river continues downstream
  y = lerp(y, -9, (1 - S(Math.abs(x + 128 + (z - 60) * 0.55), 22, 52)) * S(z, 70, 100));
  return y;
}

function build(scene, low, { terr, uniforms, every }) {
  terrainMesh(scene, terr, {
    a: 'jungle', b: 'dirt', rockAt: 0.3,
    blend: (x, z, y) => (terr.near(x, z).d < ROAD_HALF + 7 || (y > 7 && y < 14.5 && lake(x, z) < 1.35) || fbm(x * 0.025 + 3, z * 0.025) > 0.72 ? 1 : 0),
    tint: (c, x, z, y) => { c.setRGB(0.95, 1.08, 0.95); },
  });
  const main = road(scene, terr, 'bridge');
  guardrail(scene, main.samples);
  water(scene, terr, uniforms, { y: 11, x0: -200, x1: 420, z0: -340, z1: 54, deep: 0x17626a, shallow: 0x3f9488 });
  // cut the reservoir surface at the dam face
  const lakeMesh = scene.children[scene.children.length - 1];
  const p = lakeMesh.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); if (x > -192 && x < -30 && z > damZ(x) - 5) p.setZ(i, damZ(x) - 5); }
  water(scene, terr, uniforms, { y: 0, x0: -260, x1: -20, z0: -10, z1: 330, deep: 0x1c5c5c, shallow: 0x55a096 });
  const low2 = scene.children[scene.children.length - 1].geometry.attributes.position;
  for (let i = 0; i < low2.count; i++) { const x = low2.getX(i), z = low2.getZ(i); if (z < damZ(x) + 2) low2.setZ(i, damZ(x) + 2); }

  const b = new Batch(), concrete = 0xc2bbac;
  // dam wall with sloped face, crest road, gate piers, intake towers, powerhouse
  const samples = samplesOf(new T.CatmullRomCurve3(damCurve.getPoints(20)), 60).slice(0, 60);
  const faceMat = std(0xbfb7a6, 0.92, 0, { side: T.DoubleSide, map: canvas(256, 256, (g, w, h) => {
    g.fillStyle = '#cfc8b8'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) { g.fillStyle = 'rgba(90,75,55,.12)'; g.fillRect(hash(i, 1) * w, hash(i, 2) * h, 2 + hash(i, 3) * 4, 6 + hash(i, 4) * 50); }
    for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, 0, 2, h); }
  }) });
  const side = samples[10].n.z > 0 ? 1 : -1;
  for (const [a, c, y0, y1] of [[side * 5, side * 15, 0, -27], [-side * 5, -side * 6, 0, -27], [-side * 5, side * 5, 0.05, 0.05]]) {
    const m = new T.Mesh(ribbon(samples, a, c, y0, 22, y1), faceMat); m.castShadow = m.receiveShadow = true; scene.add(m);
  }
  samples.forEach((s, i) => { for (const o of [-4.8, 4.8]) { b.box(0.14, 1.1, 0.14, 0x7c858c, s.p.x + s.n.x * o, s.p.y + 0.6, s.p.z + s.n.z * o); if (samples[i + 1]) b.beam(V(s.p.x + s.n.x * o, s.p.y + 1.15, s.p.z + s.n.z * o), V(samples[i + 1].p.x + samples[i + 1].n.x * o, s.p.y + 1.15, samples[i + 1].p.z + samples[i + 1].n.z * o), 0.12, 0x8d969d); } });
  const fall = new T.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime }, transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv; vec3 p=position; p.z+=pow(1.-uv.y,1.7)*15.; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader: `uniform float uTime; varying vec2 vUv; float h(float n){return fract(sin(n)*43758.5453);}
      void main(){ float col=floor(vUv.x*34.); float s=fract(vUv.y*2.4+uTime*(1.3+h(col))+h(col*7.));
        float a=.62+.38*smoothstep(0.,.5,s)*smoothstep(1.,.5,s); a*=smoothstep(0.,.1,vUv.x)*smoothstep(1.,.9,vUv.x);
        vec3 c=mix(vec3(.66,.84,.86),vec3(1.),max(s,1.-vUv.y*2.)); gl_FragColor=vec4(c,a);
        #include <colorspace_fragment>
      }`,
  });
  const feet = [];
  [0.28, 0.42, 0.56, 0.7].forEach(u => {
    const q = damCurve.getPointAt(u), t = damCurve.getTangentAt(u), yaw = Math.atan2(-t.z, t.x);
    const m = new T.Mesh(new T.PlaneGeometry(9, 22, 1, 20), fall); m.position.set(q.x, 11, q.z + 7.2); m.rotation.y = yaw; scene.add(m);
    for (const s of [-1, 1]) b.box(2, 14, 13, concrete, q.x + t.x * s * 5.8, 20, q.z + t.z * s * 5.8 + 3, yaw);
    b.box(9.4, 5, 1.2, 0x59636b, q.x, 20, q.z + 5.6, yaw);
    feet.push(V(q.x, 1, q.z + 23));
  });
  for (const u of [0.1, 0.2]) {
    const q = damCurve.getPointAt(u), z = q.z - 24;
    b.box(7, 38, 7, concrete, q.x + 6, 13, z); b.box(9, 4, 9, 0xa9a294, q.x + 6, 33, z); b.box(10, 0.8, 10, 0x77716a, q.x + 6, 35.4, z); b.box(2.4, 1.2, 22, concrete, q.x + 6, 27, z + 13);
    for (let k = 0; k < 3; k++) b.box(1.2, 2, 0.2, 0x2c3a45, q.x + 4 + k * 2, 33, z + 4.6);
  }
  b.box(26, 9, 14, 0xddd7c8, -166, 4.5, 66, 0.5); b.box(27, 1.2, 15, 0x79807f, -166, 9.6, 66, 0.5);
  for (let i = 0; i < 6; i++) b.box(2, 3.4, 0.3, 0x2c3e50, -174 + i * 3.6, 5, 76 - i * 1.9, 0.5);

  // suspension bridge: lattice towers, deep truss, main cables and hangers
  const { curve, L, near } = terr, uOf = (x, z) => near(x, z).i / terr.pts.length;
  const a = uOf(4, 22), z = uOf(182, -112), span = (z - a + 1) % 1, steel = 0x7e8890, at = u => {
    const q = curve.getPointAt((a + u * span) % 1), t = curve.getTangentAt((a + u * span) % 1); return { q, n: V(t.z, 0, -t.x) };
  };
  const off = (u, o, y) => { const { q, n } = at(u); return V(q.x + n.x * o, y, q.z + n.z * o); };
  const W = ROAD_HALF + 1.6, towers = [0.22, 0.82];
  for (const u of towers) {
    for (const s of [-1, 1]) {
      for (const d of [-0.006, 0.006]) b.beam(off(u + d, s * W, -2), off(u + d * 0.5, s * W, 70), 1.3, steel);
      for (let y = 2; y < 68; y += 7) b.beam(off(u - 0.006, s * W, y), off(u + 0.006, s * W, y + 7), 0.4, steel);
    }
    for (const y of [36, 52, 68]) { b.beam(off(u, -W, y), off(u, W, y), 1.6, steel); if (y < 68) { b.beam(off(u, -W, y), off(u, W, y + 16), 0.5, steel); b.beam(off(u, W, y), off(u, -W, y + 16), 0.5, steel); } }
    const c = at(u).q; b.cyl(15, 12, concrete, c.x, 12, c.z, 20);
  }
  const cableY = u => {
    const [l, r] = towers;
    if (u < l) return lerp(25, 70, (u / l) ** 1.7);
    if (u > r) return lerp(25, 70, ((1 - u) / (1 - r)) ** 1.7);
    return 29 + 41 * ((u - (l + r) / 2) / ((r - l) / 2)) ** 2;
  };
  for (const s of [-1, 1]) {
    let last = off(0, s * W, cableY(0));
    for (let i = 1; i <= 90; i++) {
      const u = i / 90, next = off(u, s * W, cableY(u));
      b.beam(last, next, 0.6, 0xa7afb5); last = next;
      if (i % 2 === 0 && cableY(u) > 26) b.beam(next, off(u, s * W, 22), 0.14, 0xb5bcc2);
      b.beam(off(u, s * W, 23.6), off(u - 1 / 90, s * W, 23.6), 0.5, steel);
      b.beam(off(u, s * W, 19), off(u - 1 / 90, s * W, 19), 0.5, steel);
      b.beam(off(u, s * W, i % 2 ? 19 : 23.6), off(u - 1 / 90, s * W, i % 2 ? 23.6 : 19), 0.3, steel);
    }
  }
  for (const s of main.samples.filter((_, i) => i % 16 === 0)) P.lamp(b, s.p.x + s.n.x * 11, s.p.y - 0.5, s.p.z + s.n.z * 11, Math.atan2(s.n.z, -s.n.x), 8);
  // substation pylons and hillside kiosks
  for (const [x, z2] of [[-244, -30], [-262, -52], [-250, -74], [-270, -14]]) {
    const y = terr.sample(x, z2);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.beam(V(x + sx * 3, y, z2 + sz * 3), V(x + sx * 0.5, y + 22, z2 + sz * 0.5), 0.3, 0x8f979d);
    for (let i = 1; i < 6; i++) { b.box(6 - i * 0.8, 0.2, 0.2, 0x8f979d, x, y + i * 3.6, z2); b.box(0.2, 0.2, 6 - i * 0.8, 0x8f979d, x, y + i * 3.6, z2); }
  }
  P.kiosk(b, -118, terr.sample(-118, 158), 158, 1); P.shelter(b, -226, terr.sample(-226, 80), 80, 1.6);
  b.mesh(scene, { roughness: 0.55, metalness: 0.25 });

  const clear = (x, z, y, d) => y > 12.4 && d > ROAD_HALF + 8 && Math.abs(z - damZ(x)) > (x > -196 && x < -28 ? 20 : -1);
  jungle(scene, scatter(terr, low ? 1100 : 3400, [-420, 420, -420, 320], (x, z, y, d) => clear(x, z, y, d) || (gorge(x, z) > 18 && y > 1 && d > ROAD_HALF + 10), { s0: 0.7, s1: 1.6 }), low);
  palms(scene, scatter(terr, 70, [-230, 120, 20, 220], (x, z, y, d) => y > 0.8 && y < 22 && d > ROAD_HALF + 6, { seed: 4 }));
  bushes(scene, scatter(terr, low ? 400 : 1400, [-300, 300, -360, 240], (x, z, y, d) => y > 11.6 && d > ROAD_HALF + 3 && d < ROAD_HALF + 34, { seed: 7, s0: 0.8, s1: 2.4 }));

  // spray at the spillway toes and boats leaving wakes
  const puff = canvas(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }, false);
  const mist = Array.from({ length: 44 }, (_, i) => { const s = new T.Sprite(new T.SpriteMaterial({ map: puff, transparent: true, depthWrite: false })); scene.add(s); return { s, o: hash(i, 4), f: feet[i % 4] }; });
  const boats = [0, 1].map(i => {
    const g = new T.Group(), hull = new T.Mesh(new T.CapsuleGeometry(1.3, 6, 4, 10).rotateX(Math.PI / 2).scale(1, 0.55, 1), std(0xf2f0e8, 0.4));
    const cab = new T.Mesh(new T.BoxGeometry(1.8, 1.2, 2.4), std(0x9a3328, 0.5)); cab.position.set(0, 1, -1);
    const wake = new T.Mesh(new T.PlaneGeometry(9, 30).rotateX(-Math.PI / 2).translate(0, -0.35, -18), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvas(64, 256, (c, w, h) => { for (let y = 0; y < h; y += 3) { c.fillStyle = `rgba(255,255,255,${0.75 * (y / h)})`; const s = 3 + (1 - y / h) * 26; c.fillRect(32 - s - 2, y, 4, 2); c.fillRect(32 + s - 2, y, 4, 2); c.fillRect(30, y, 5, 2); } }, false) }));
    g.add(hull, cab, wake); scene.add(g); return { g, a: i * 3 };
  });
  every((dt, time) => {
    for (const m of mist) { const k = (time * 0.3 + m.o) % 1; m.s.position.set(m.f.x + (hash(m.o, 1) - 0.5) * 11, 0.6 + k * 9, m.f.z + k * 9 - 3); m.s.scale.setScalar(4 + k * 13); m.s.material.opacity = 0.62 * (1 - k); }
    for (const o of boats) { o.a += dt * 0.07; const x = 40 + Math.cos(o.a) * 90, z2 = -110 + Math.sin(o.a) * 40; o.g.position.set(x, 11.7 + Math.sin(time * 2 + o.a) * 0.1, z2); o.g.rotation.y = Math.atan2(-Math.sin(o.a) * 90, Math.cos(o.a) * 40); }
  });
  horizon(scene, { radius: 540, height: 60, color: 0x668a6e, cz: -80 });
  horizon(scene, { radius: 740, height: 92, color: 0x92abad, cz: -80 });
  return { road: main.mesh };
}

export const track = {
  id: 'volta', name: 'Volta Dam Bridge', venue: 'AKOSOMBO GORGE · DAM · SUSPENSION BRIDGE · 2 LAPS', order: -2,
  build: (scene, { low }) => assemble(scene, 'volta', {
    natural, bounds: { x0: -440, x1: 440, z0: -440, z1: 340 }, step: 4,
    hero: { pos: [-132, 84, 208], look: [-22, 8, -20] },
    look: { dir: [0.5, 0.68, 0.42], sunGlow: 0xfff0d0, sun: 0xfff0da, sunI: 4.0, hemiSky: 0xcfe4ff, hemiGround: 0x4d5b38, hemiI: 1.05, zenith: 0x5f93cf, horizon: 0xdce9f2, fog: 0xbfd3dd, fogD: 0.00095, exposure: 0.82, bloom: 0.14, clouds: 0.52 },
    build: env => build(scene, low, env),
  }),
};
