import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { harbour } from '../harbour.js';

/*
  BIOME 01 — Accra–Tema Coastal Expressway & Port Highway.
  Reference: documentation files 32 / 51 (Drive folder "ZONDERTECHRACING GAME - Documentation").
  Everything here is procedural so the track ships without licensed assets:
  four-lane marine asphalt expressway, concrete sea wall + breakwater groynes,
  palm-lined verges, Tema port gantry cranes and container yard, Atlantic city skyline,
  customs toll gantry, start/finish truss with a working five-light start rig.
*/

export const ROAD_Y = 2.2;
const SEA_Y = 0;
const HALF = 11;          // 22 m carriageway: two 10 m carriageways + 2 m painted median
const SHORE_X = -46;      // where the sea wall stands
const CORRIDOR = 1200;    // land plane half width

/* ---------------------------------------------------------------- utilities */

const clamp = T.MathUtils.clamp;
const smooth = T.MathUtils.smoothstep;

function canvasTexture(w, h, draw, { repeat = false, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new T.CanvasTexture(c);
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; }
  t.anisotropy = 8;
  return t;
}

function hash(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/* Collects coloured primitives into a single merged, vertex-coloured mesh so the
   whole port / city / signage kit is a handful of draw calls. */
class Kit {
  constructor() { this.parts = []; }
  add(geo, color, m) {
    const g = geo.clone();
    if (m) g.applyMatrix4(m);
    const c = new T.Color(color);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    g.setAttribute('color', new T.BufferAttribute(arr, 3));
    if (g.index) g.deleteAttribute('uv');
    this.parts.push(g);
  }
  box(w, h, d, color, x, y, z, ry = 0, rx = 0, rz = 0) {
    const m = new T.Matrix4()
      .makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))
      .setPosition(x, y, z);
    this.add(new T.BoxGeometry(w, h, d), color, m);
    return this;
  }
  cyl(r, h, color, x, y, z, seg = 7, rx = 0, rz = 0) {
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, 0, rz)).setPosition(x, y, z);
    this.add(new T.CylinderGeometry(r, r, h, seg), color, m);
    return this;
  }
  mesh(material) {
    if (!this.parts.length) return null;
    const merged = mergeGeometries(this.parts, false);
    this.parts.length = 0;
    merged.computeBoundingSphere();
    const mesh = new T.Mesh(merged, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

const kitMaterial = (o = {}) => new T.MeshStandardMaterial({
  vertexColors: true, roughness: 0.78, metalness: 0.08, ...o,
});

/* --------------------------------------------------------------- the route */

export function coastalRoute() {
  const pts = [
    [-6, -880], [2, -700], [8, -520], [-4, -360], [-20, -200], [-12, -40],
    [6, 120], [2, 280], [-14, 430], [-2, 600], [10, 770], [6, 900],
    [96, 980], [150, 830], [126, 660], [156, 480], [128, 300], [158, 120],
    [130, -60], [160, -250], [128, -450], [150, -660], [104, -860], [60, -960],
  ].map(([x, z]) => new T.Vector3(x, ROAD_Y, z));
  const curve = new T.CatmullRomCurve3(pts, true, 'centripetal', 0.5);
  curve.arcLengthDivisions = 4000;
  return curve;
}

/* ------------------------------------------------------------- height field */

export function coastalHeight(x, z) {
  if (x < SHORE_X) {
    // Beach ramp, then sea floor. The sea wall itself is a mesh, this is just the ground.
    const t = clamp((x + 110) / (110 + SHORE_X), 0, 1);
    return SEA_Y - 3 + Math.pow(t, 1.6) * (ROAD_Y + 3 - 0.4);
  }
  // Distant Aburi foothills stay well outside the racing corridor.
  const hills = smooth(x, 700, 1350) * (52 + Math.sin(z * 0.0032) * 24 + Math.cos(x * 0.0021) * 16);
  return ROAD_Y + hills + hash(Math.round(x * 0.2), Math.round(z * 0.2)) * 0.02;
}

export function buildCoastal(scene, { low = false } = {}) {
  const curve = coastalRoute();
  const L = curve.getLength();
  const step = 4;
  const count = Math.max(64, Math.round(L / step));

  // Frame cache: position + tangent + right normal for every sample.
  const P = [], TAN = [], NRM = [];
  for (let i = 0; i <= count; i++) {
    const u = i / count;
    const p = curve.getPointAt(u); const t = curve.getTangentAt(u).normalize();
    P.push(p); TAN.push(t);
    NRM.push(new T.Vector3(-t.z, 0, t.x).normalize());
  }
  const frames = { P, TAN, NRM, count, L, step, at(u) { return P[Math.round((((u % 1) + 1) % 1) * count)]; } };

  /* --- terrain: flat coastal plain, sand at the waterline, city ground inland.
         Kept flat on purpose: the expressway is a sea-level marine highway and a
         flat ground plane keeps the bicycle-model physics honest. */
  {
    const geo = new T.PlaneGeometry(2600, 3000, 130, 150);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const sand = new T.Color(0xd9c9a0); const gold = new T.Color(0xb69a63);
    const grass = new T.Color(0x6f7c42); const dry = new T.Color(0x93925c);
    const concrete = new T.Color(0x9b9a92); const rock = new T.Color(0x7c7568);
    const c = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i) + 40;
      pos.setZ(i, z);
      const y = coastalHeight(x, z) - (x < SHORE_X ? 0 : 0.06);
      pos.setY(i, y);
      if (x < SHORE_X + 6) c.copy(gold).lerp(sand, smooth(x, SHORE_X - 40, SHORE_X + 4));
      else if (x < 70) c.copy(grass).lerp(dry, hash(Math.round(x * 0.05), Math.round(z * 0.05)));
      else if (x < 320) c.copy(concrete).lerp(sand, 0.35 + hash(x * 0.02, z * 0.02) * 0.3);
      else c.copy(rock).lerp(grass, 0.4);
      if (y > ROAD_Y + 8) c.lerp(rock, 0.5);
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new T.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const terrain = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0 }));
    terrain.receiveShadow = true; terrain.name = 'coastal-terrain';
    scene.add(terrain);
  }

  /* --- ocean: gerstner-ish normals, fresnel, sun glitter, surf line on the sand. */
  const oceanUniforms = {
    uTime: { value: 0 },
    uSun: { value: new T.Vector3(-0.9, 0.16, 0.4).normalize() },
    uDeep: { value: new T.Color(0x0d3a52) },
    uShallow: { value: new T.Color(0x2e7f90) },
    uHorizon: { value: new T.Color(0xf2c9a0) },
    uShore: { value: SHORE_X - 6 },
  };
  const ocean = new T.Mesh(
    new T.PlaneGeometry(2400, 3200, low ? 60 : 150, low ? 80 : 200),
    new T.ShaderMaterial({
      uniforms: oceanUniforms,
      transparent: false,
      vertexShader: /* glsl */`
        uniform float uTime;
        varying vec3 vWorld; varying float vCrest;
        float wave(vec2 p, vec2 dir, float freq, float speed, float amp) {
          return amp * sin(dot(p, dir) * freq + uTime * speed);
        }
        void main() {
          vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz;
          float d = length(wp.xz);
          float h = wave(wp.xz, normalize(vec2(1.0, 0.35)), 0.052, 1.1, 0.34)
                  + wave(wp.xz, normalize(vec2(-0.6, 1.0)), 0.11, 1.7, 0.16)
                  + wave(wp.xz, normalize(vec2(0.2, -1.0)), 0.23, 2.6, 0.07);
          h *= clamp(d / 60.0, 0.25, 1.0);
          wp.y += h;
          vCrest = h;
          vWorld = wp;
          gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform float uTime; uniform vec3 uSun, uDeep, uShallow, uHorizon; uniform float uShore;
        varying vec3 vWorld; varying float vCrest;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          vec3 V = normalize(cameraPosition - vWorld);
          vec2 p = vWorld.xz;
          // procedural normal from a drifting slope field
          vec2 g = vec2(
            sin(p.x * 0.35 + uTime * 1.3) * 0.035 + sin(p.x * 0.13 + p.y * 0.21 - uTime * 0.7) * 0.05,
            cos(p.y * 0.29 - uTime * 1.1) * 0.035 + cos(p.x * 0.17 - p.y * 0.11 + uTime * 0.5) * 0.05);
          vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
          float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 4.0);
          float dfar = clamp(length(cameraPosition - vWorld) / 1300.0, 0.0, 1.0);
          vec3 col = mix(uDeep, uShallow, 0.35 + vCrest * 0.7);
          col = mix(col, uHorizon, fres * 0.85);
          // sun glitter: sharp specular plus sparkle band toward the sun azimuth
          vec3 R = reflect(-uSun, N);
          float spec = pow(max(dot(R, V), 0.0), 260.0);
          float sparkle = pow(max(dot(R, V), 0.0), 40.0) * (0.35 + 0.65 * hash(floor(p * 22.0) + uTime));
          col += vec3(1.0, 0.82, 0.58) * (spec * 2.4 + sparkle * 0.35);
          // surf: foam where the water meets the sand
          float shore = smoothstep(uShore + 16.0, uShore - 4.0, vWorld.x);
          float foam = shore * smoothstep(0.35, 0.9, 0.5 + 0.5 * sin(p.y * 0.09 - uTime * 1.6 + vCrest * 6.0));
          col = mix(col, vec3(0.93, 0.95, 0.96), foam * 0.7);
          col = mix(col, uHorizon * 1.05, dfar * 0.72);
          gl_FragColor = vec4(col, 1.0);
        }`,
    })
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(-620, SEA_Y, 0);
  ocean.name = 'ocean';
  scene.add(ocean);

  /* --- asphalt: four lanes, dashed dividers, solid edges, tyre-worn wheel paths. */
  const roadTex = canvasTexture(1024, 1024, (g, w, h) => {
    g.fillStyle = '#3b3b3d'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) {
      const v = Math.random();
      g.fillStyle = `rgba(${v > 0.5 ? 210 : 20},${v > 0.5 ? 210 : 20},${v > 0.5 ? 205 : 20},${Math.random() * 0.05})`;
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    const px = w / 22; // pixels per metre across the carriageway
    // wheel paths (slightly polished / lighter)
    for (const lane of [3.1, 7.1, 14.9, 18.9]) {
      const grd = g.createLinearGradient((lane - 1.4) * px, 0, (lane + 1.4) * px, 0);
      grd.addColorStop(0, 'rgba(255,255,255,0)');
      grd.addColorStop(0.5, 'rgba(255,255,255,0.075)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd; g.fillRect((lane - 1.4) * px, 0, 2.8 * px, h);
    }
    g.fillStyle = '#e9e6dc';
    g.fillRect(0.35 * px, 0, 0.18 * px, h);                   // outer edge lines
    g.fillRect(21.5 * px, 0, 0.18 * px, h);
    // median: painted yellow pair, then the median surface itself
    g.fillStyle = '#d9b23c';
    g.fillRect(10.55 * px, 0, 0.14 * px, h); g.fillRect(11.3 * px, 0, 0.14 * px, h);
    // dashed lane dividers inside each carriageway (3 m mark, 6 m gap over a 9 m tile)
    g.fillStyle = '#e9e6dc';
    for (const lane of [5.5, 16.5]) {
      g.fillRect(lane * px - 0.09 * px, 0, 0.18 * px, h * (3 / 9));
    }
    // rubber marks and cracks
    for (let i = 0; i < 90; i++) {
      g.strokeStyle = `rgba(10,10,10,${0.05 + Math.random() * 0.12})`;
      g.lineWidth = 1 + Math.random() * 3;
      g.beginPath(); const x = Math.random() * w; g.moveTo(x, Math.random() * h);
      g.lineTo(x + (Math.random() - 0.5) * 40, Math.random() * h); g.stroke();
    }
  }, { repeat: true });
  roadTex.wrapS = T.ClampToEdgeWrapping;
  roadTex.wrapT = T.RepeatWrapping;

  const roadGeo = new T.BufferGeometry();
  {
    const verts = [], uvs = [], idx = [], norm = [];
    for (let i = 0; i <= count; i++) {
      const p = P[i], n = NRM[i], v = (i * step) / 9;
      for (let s = 0; s < 2; s++) {
        const side = s ? 1 : -1;
        verts.push(p.x + n.x * side * HALF, ROAD_Y + 0.02, p.z + n.z * side * HALF);
        uvs.push(s, v);
        norm.push(0, 1, 0);
      }
    }
    for (let i = 0; i < count; i++) {
      const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    roadGeo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    roadGeo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    roadGeo.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
    roadGeo.setIndex(idx);
    roadGeo.computeBoundingSphere();
  }
  const road = new T.Mesh(roadGeo, new T.MeshStandardMaterial({
    map: roadTex, roughness: 0.8, metalness: 0.05, color: 0xffffff,
  }));
  road.receiveShadow = true; road.name = 'coastal-road';
  scene.add(road);

  /* --- verge, kerbs, sea wall and rock armour. */
  const kerb = new Kit();
  for (let i = 0; i < count; i += 2) {
    const p = P[i], n = NRM[i], t = TAN[i];
    const yaw = Math.atan2(t.x, t.z);
    for (const side of [-1, 1]) {
      const x = p.x + n.x * side * (HALF + 0.55), z = p.z + n.z * side * (HALF + 0.55);
      kerb.box(1.1, 0.34, step * 2.05, 0xd8d4c9, x, ROAD_Y + 0.1, z, yaw);
    }
  }
  // concrete sea wall on the ocean side, and the grass shoulder inland
  for (let i = 0; i < count; i += 1) {
    const p = P[i], n = NRM[i], t = TAN[i]; const yaw = Math.atan2(t.x, t.z);
    const wx = p.x - n.x * (HALF + 2.4), wz = p.z - n.z * (HALF + 2.4);
    if (p.x < 34) {
      // coastal stretch: concrete sea wall with a rock shoulder
      kerb.box(2.6, 1.5, step * 1.2, 0xbdb9ac, wx, ROAD_Y - 0.55, wz, yaw);
      kerb.box(0.9, 0.5, step * 1.2, 0x9c978c, wx - n.x * 1.5, ROAD_Y + 0.35, wz - n.z * 1.5, yaw);
    } else {
      // inland return leg: planted verge between the rail and the city blocks
      kerb.box(3.4, 0.3, step * 1.2, 0x6f7b45, wx, ROAD_Y + 0.05, wz, yaw);
      if (i % 6 === 0) kerb.box(0.5, 0.5, step * 1.2, 0x8d8878, wx - n.x * 1.2, ROAD_Y + 0.3, wz - n.z * 1.2, yaw);
    }
  }
  const kerbMesh = kerb.mesh(kitMaterial({ roughness: 0.86, metalness: 0.03 }));
  kerbMesh.name = 'sea-wall'; scene.add(kerbMesh);

  /* --- guardrails: W-beam + posts, instanced by the metre. */
  const railGeo = new T.BoxGeometry(0.08, 0.44, step * 1.05);
  const railMat = new T.MeshStandardMaterial({ color: 0x9aa0a4, metalness: 0.75, roughness: 0.42 });
  const rails = new T.InstancedMesh(railGeo, railMat, count * 2);
  const postGeo = new T.BoxGeometry(0.14, 1.0, 0.14);
  const posts = new T.InstancedMesh(postGeo, railMat, count * 2);
  const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
  for (let i = 0; i < count; i++) {
    const p = P[i], n = NRM[i], t = TAN[i]; const yaw = Math.atan2(t.x, t.z);
    e.set(0, yaw, 0); q.setFromEuler(e);
    for (let s = 0; s < 2; s++) {
      const side = s ? 1 : -1; const k = i * 2 + s;
      const x = p.x + n.x * side * (HALF + 1.15), z = p.z + n.z * side * (HALF + 1.15);
      m4.compose(new T.Vector3(x, ROAD_Y + 0.78, z), q, new T.Vector3(1, 1, 1));
      rails.setMatrixAt(k, m4);
      m4.compose(new T.Vector3(x, ROAD_Y + 0.4, z), q, new T.Vector3(1, 1, 1));
      posts.setMatrixAt(k, m4);
    }
  }
  rails.castShadow = posts.castShadow = true;
  rails.name = 'guardrail'; scene.add(rails, posts);

  /* --- breakwater groynes: rock armour fingers running out into the Atlantic. */
  {
    const rockGeo = new T.IcosahedronGeometry(1, 0);
    const rockMat = new T.MeshStandardMaterial({ color: 0x6d6a63, roughness: 0.95, flatShading: true });
    const per = low ? 90 : 190;
    const rocks = new T.InstancedMesh(rockGeo, rockMat, per * 9);
    let ri = 0;
    for (let g = 0; g < 9; g++) {
      const u = 0.055 + g * 0.104;
      const p = curve.getPointAt(u); const t = curve.getTangentAt(u); const n = new T.Vector3(-t.z, 0, t.x);
      if (p.x > 34) continue; // only where the expressway faces the Atlantic
      for (let k = 0; k < per; k++) {
        const out = (k / per) * 62 + 4;
        const x = p.x - n.x * (HALF + out) - t.x * Math.sin(k) * 3;
        const z = p.z - n.z * (HALF + out) - t.z * Math.sin(k) * 3;
        const s = 0.8 + hash(k, g) * 1.8;
        m4.compose(new T.Vector3(x, SEA_Y + 0.15 + (1 - out / 70) * 0.6, z),
          q.setFromEuler(e.set(hash(k, g) * 3, hash(g, k) * 3, hash(k + g, 2) * 3)),
          new T.Vector3(s * 1.5, s, s * 1.4));
        rocks.setMatrixAt(ri++, m4);
      }
    }
    rocks.count = ri; rocks.receiveShadow = true; rocks.castShadow = true;
    rocks.name = 'breakwater'; scene.add(rocks);
  }

  /* --- palms: merged trunk + drooping fronds, instanced down both verges. */
  {
    const palmParts = [];
    const trunkPts = [];
    for (let i = 0; i <= 6; i++) {
      trunkPts.push(new T.Vector3(Math.sin(i * 0.5) * 0.34 * (i / 6), i * 1.35, 0));
    }
    const trunkGeo = new T.TubeGeometry(new T.CatmullRomCurve3(trunkPts), 10, 0.19, 6, false);
    palmParts.push(trunkGeo);
    for (let f = 0; f < 9; f++) {
      const a = (f / 9) * Math.PI * 2;
      const len = 3.5 + (f % 3) * 0.5;
      const leaf = new T.PlaneGeometry(0.62, len, 1, 5);
      const lp = leaf.attributes.position;
      for (let i = 0; i < lp.count; i++) {
        const y = lp.getY(i), t = (y + len / 2) / len;
        lp.setY(i, y + len / 2);
        lp.setZ(i, -Math.pow(t, 2.1) * 1.9);              // droop
        lp.setX(i, lp.getX(i) * (1 - t * 0.82));           // taper to a point
      }
      leaf.computeVertexNormals();
      const m = new T.Matrix4().makeRotationY(a)
        .multiply(new T.Matrix4().makeRotationX(-0.5))
        .setPosition(Math.sin(a) * 0.16, 8.1, Math.cos(a) * 0.16);
      leaf.applyMatrix4(m);
      palmParts.push(leaf);
    }
    const palmGeo = mergeGeometries(palmParts.map((g) => {
      if (g.index) return g.toNonIndexed();
      return g;
    }), false);
    const palmMat = new T.MeshStandardMaterial({ color: 0x4a7338, roughness: 0.85, side: T.DoubleSide, flatShading: true });
    const palmCount = Math.floor(L / 17);
    const palms = new T.InstancedMesh(palmGeo, palmMat, palmCount * 2);
    let pi = 0;
    for (let i = 0; i < palmCount; i++) {
      const u = (i * 17) / L; const p = curve.getPointAt(u % 1); const t = curve.getTangentAt(u % 1);
      const n = new T.Vector3(-t.z, 0, t.x);
      for (const side of [-1, 1]) {
        const off = side < 0 ? HALF + 4.6 : HALF + 6.2;
        const x = p.x + n.x * side * off, z = p.z + n.z * side * off;
        const y = coastalHeight(x, z);
        const s = 0.82 + hash(i, side + 3) * 0.5;
        m4.compose(new T.Vector3(x, y, z),
          q.setFromEuler(e.set(0, hash(i, side) * 6.28, 0)),
          new T.Vector3(s, s * (0.9 + hash(i, 7) * 0.35), s));
        palms.setMatrixAt(pi++, m4);
      }
    }
    palms.count = pi; palms.castShadow = true; palms.receiveShadow = true;
    palms.name = 'palms'; scene.add(palms);
  }

  /* --- street lighting: poles with sodium heads down the inland verge. */
  {
    const lamps = new Kit(); const glow = new Kit();
    const lampCount = Math.floor(L / 46);
    for (let i = 0; i < lampCount; i++) {
      const u = (i * 46) / L; const p = curve.getPointAt(u % 1); const t = curve.getTangentAt(u % 1);
      const n = new T.Vector3(-t.z, 0, t.x);
      const x = p.x + n.x * (HALF + 2.2), z = p.z + n.z * (HALF + 2.2);
      lamps.cyl(0.11, 9, 0x5a6066, x, ROAD_Y + 4.5, z, 6);
      lamps.box(0.35, 0.28, 2.4, 0x5a6066, x - n.x * 1.1, ROAD_Y + 9, z - n.z * 1.1, Math.atan2(t.x, t.z));
      glow.box(0.5, 0.12, 1.5, 0xffe0a8, x - n.x * 2.1, ROAD_Y + 8.86, z - n.z * 2.1, Math.atan2(t.x, t.z));
    }
    scene.add(lamps.mesh(kitMaterial({ metalness: 0.55, roughness: 0.45 })));
    const g = glow.mesh(new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(2.4, 2.2, 1.7) }));
    if (g) g.name = 'street-lamps'; scene.add(g);
  }

  /* --- Tema port: gantry cranes, container yard, ships, quay. */
  {
    const port = new Kit();
    const yard = new Kit();
    const concrete = 0xa9a69c, steel = 0xc85a2c, dark = 0x4c4f52, glass = 0x8fb0be;
    const portOrigin = new T.Vector3(-300, SEA_Y, -150);
    // quay slab
    port.box(330, 1.2, 620, concrete, portOrigin.x - 40, SEA_Y + 1.4, portOrigin.z, 0);
    port.box(330, 3.2, 620, 0x8f8d84, portOrigin.x - 40, SEA_Y - 0.4, portOrigin.z, 0);
    const crane = (cx, cz, yaw) => {
      const H = 34, span = 46;
      for (const sx of [-8, 8]) for (const sz of [-7, 7]) {
        port.box(1.5, H, 1.5, steel, cx + sx, SEA_Y + 17, cz + sz, yaw);
        port.box(2.4, 1.0, 2.4, dark, cx + sx, SEA_Y + 1.2, cz + sz, yaw);
      }
      port.box(19, 2.2, 17, steel, cx, SEA_Y + H, cz, yaw);
      port.box(2.6, 3.4, 2.6, 0xd9d4c6, cx, SEA_Y + H + 2.8, cz, yaw);
      port.box(span, 2.0, 3.2, steel, cx - span * 0.42, SEA_Y + H + 1.2, cz, yaw);
      port.box(2.0, 12, 3.0, steel, cx - span * 0.9, SEA_Y + H - 4, cz, yaw);
      port.box(3.2, 2.4, 4.2, 0x2f3438, cx - span * 0.5, SEA_Y + 26, cz, yaw);
      for (let k = 0; k < 7; k++) {
        port.box(2.6, 0.5, 2.2, 0x8f8b82, cx - span * 0.15 - k * 5.2, SEA_Y + H + 2.6, cz, yaw);
      }
      port.box(22, 0.6, 4.2, 0x707070, cx + 6, SEA_Y + 20, cz, yaw);
    };
    crane(-270, -300, 0.0); crane(-270, -60, 0.0); crane(-270, 180, 0.0);
    crane(-430, -180, 0.9);
    // container stacks — instanced with per-box colour
    const boxGeo = new T.BoxGeometry(2.5, 2.6, 12.2);
    const boxMat = new T.MeshStandardMaterial({ roughness: 0.62, metalness: 0.25 });
    const stack = new T.InstancedMesh(boxGeo, boxMat, 520);
    const palette = [0xb2452f, 0x2f6f9c, 0x2f7d55, 0xd0a03a, 0x8e8e8e, 0x1f4f73, 0xa8452f];
    let si = 0; const col = new T.Color();
    for (let row = 0; row < 7 && si < 520; row++) {
      for (let colI = 0; colI < 8 && si < 520; colI++) {
        const hgt = 1 + Math.floor(hash(row, colI) * 4);
        for (let h = 0; h < hgt && si < 520; h++) {
          const x = -430 + row * 26, z = -420 + colI * 15;
          m4.compose(new T.Vector3(x, SEA_Y + 3.4 + h * 2.65, z),
            q.setFromEuler(e.set(0, h % 2 ? 0.02 : -0.02, 0)),
            new T.Vector3(1, 1, 1));
          stack.setMatrixAt(si, m4);
          stack.setColorAt(si, col.setHex(palette[(row + colI + h) % palette.length]));
          si++;
        }
      }
    }
    stack.count = si; stack.castShadow = stack.receiveShadow = true;
    stack.name = 'containers'; scene.add(stack);
    // port administration block + customs booths
    yard.box(70, 16, 26, glass, -330, SEA_Y + 9, 40);
    yard.box(76, 2, 30, 0xd6d2c6, -330, SEA_Y + 17.5, 40);
    for (let i = 0; i < 4; i++) {
      yard.box(3.4, 3.2, 3.4, 0xe6e2d6, -180 - i * 12, SEA_Y + 4.4, 120);
      yard.box(5.6, 0.5, 5.6, 0x2f6f9c, -180 - i * 12, SEA_Y + 6.2, 120);
    }
    scene.add(port.mesh(kitMaterial({ metalness: 0.35, roughness: 0.6 })));
    scene.add(yard.mesh(kitMaterial({ metalness: 0.2, roughness: 0.7 })));

    // two container ships riding at anchor
    const ships = new Kit();
    for (const [sx, sz, yaw, len] of [[-560, -240, 0.06, 220], [-700, 260, -0.1, 180]]) {
      ships.box(len, 12, 34, 0x2c3b48, sx, SEA_Y + 4, sz, yaw);
      ships.box(len, 3.4, 30, 0x7a2f2a, sx, SEA_Y + 10.4, sz, yaw);
      ships.box(26, 22, 30, 0xe4e0d2, sx + len * 0.36, SEA_Y + 20, sz, yaw);
      ships.box(8, 6, 6, 0x8f2f28, sx + len * 0.36, SEA_Y + 33, sz, yaw);
      for (let b = 0; b < 8; b++) for (let lvl = 0; lvl < 3; lvl++) {
        ships.box(10, 2.7, 3.1, palette[(b + lvl) % palette.length],
          sx - len * 0.3 + b * 11, SEA_Y + 13 + lvl * 2.8, sz - 9 + (lvl % 2) * 8, yaw);
      }
    }
    scene.add(ships.mesh(kitMaterial({ roughness: 0.6, metalness: 0.3 })));
  }

  /* --- Atlantic skyline: instanced towers with a lit-window atlas. */
  {
    const winTex = canvasTexture(128, 256, (g, w, h) => {
      g.fillStyle = '#c8ccc9'; g.fillRect(0, 0, w, h);
      for (let y = 6; y < h - 6; y += 12) for (let x = 6; x < w - 6; x += 12) {
        const lit = Math.random();
        g.fillStyle = lit > 0.82 ? '#ffe0a8' : lit > 0.4 ? '#6e8493' : '#43555f';
        g.fillRect(x, y, 7, 7);
      }
      g.fillStyle = 'rgba(30,40,50,0.25)'; g.fillRect(0, 0, w, 6);
    }, { repeat: true });
    winTex.wrapS = winTex.wrapT = T.RepeatWrapping;
    const towerMat = new T.MeshStandardMaterial({
      map: winTex, emissiveMap: winTex, emissive: 0xffffff, emissiveIntensity: 0.12,
      roughness: 0.35, metalness: 0.42,
    });
    const towers = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), towerMat, 150);
    let ti = 0;
    for (let gx = 0; gx < 12 && ti < 150; gx++) {
      for (let gz = 0; gz < 16 && ti < 150; gz++) {
        const x = 305 + gx * 34 + hash(gx, gz) * 14;
        const z = -760 + gz * 105 + hash(gz, gx) * 40;
        if (hash(x, z) < 0.18) continue;
        const h = 22 + hash(gx, gz) * 86 + (gz > 8 ? 0 : 34);
        const w = 16 + hash(gz, gx) * 16, d = 16 + hash(x, z + 3) * 16;
        m4.compose(new T.Vector3(x, ROAD_Y + h / 2, z), q.identity(), new T.Vector3(w, h, d));
        towers.setMatrixAt(ti++, m4);
      }
    }
    towers.count = ti; towers.castShadow = true; towers.receiveShadow = true;
    towers.name = 'skyline'; scene.add(towers);
    // low-rise blocks that front the expressway (an urban wall of pastel facades)
    const lowRise = new Kit();
    for (let i = 0; i < 46; i++) {
      const z = -880 + i * 42 + hash(i, 2) * 10;
      const x = 214 + hash(i, 5) * 30;
      const h = 8 + hash(i, 7) * 18;
      lowRise.box(24 + hash(i, 9) * 16, h, 30, [0xd9cfc0, 0xc9beb0, 0xb7b0a4, 0xd7d2c6][i % 4], x, ROAD_Y + h / 2, z);
      lowRise.box(26, 0.8, 32, 0xb0aaa0, x, ROAD_Y + h + 0.4, z);
    }
    scene.add(lowRise.mesh(kitMaterial({ roughness: 0.85, metalness: 0.05 })));
  }

  /* --- roadside furniture: chevrons, km markers, toll/start gantry, overpass. */
  const startLights = [];
  {
    const kit = new Kit();
    // start / finish truss across the road at u = 0
    const p0 = curve.getPointAt(0), t0 = curve.getTangentAt(0);
    const yaw0 = Math.atan2(t0.x, t0.z);
    const gx = p0.x, gz = p0.z;
    for (const side of [-1, 1]) {
      const x = gx + Math.cos(yaw0) * side * (HALF + 2.2);
      const z = gz - Math.sin(yaw0) * side * (HALF + 2.2);
      kit.box(1.2, 9.2, 1.2, 0x2b3038, x, ROAD_Y + 4.6, z, yaw0);
      kit.box(0.7, 0.7, 3.4, 0x2b3038, x, ROAD_Y + 8.2, z, yaw0);
    }
    kit.box(2 * HALF + 5.4, 2.1, 1.6, 0x1d222a, gx, ROAD_Y + 9.1, gz, yaw0);
    kit.box(2 * HALF + 5.8, 0.4, 1.9, 0xf2ece0, gx, ROAD_Y + 10.3, gz, yaw0);

    // toll gantry further round, mirrors the reference's customs barrier
    const tollU = 0.62; const tp = curve.getPointAt(tollU), tt = curve.getTangentAt(tollU);
    const tyaw = Math.atan2(tt.x, tt.z);
    for (const side of [-1, 1]) {
      kit.box(1.4, 7.6, 1.4, 0xcfc9bb, tp.x + Math.cos(tyaw) * side * (HALF + 1.6), ROAD_Y + 3.8,
        tp.z - Math.sin(tyaw) * side * (HALF + 1.6), tyaw);
    }
    kit.box(2 * HALF + 4, 2.6, 3.2, 0xe2dccd, tp.x, ROAD_Y + 6.6, tp.z, tyaw);
    kit.box(2 * HALF + 4.4, 0.5, 3.5, 0x2f6f9c, tp.x, ROAD_Y + 8, tp.z, tyaw);
    for (let i = 0; i < 4; i++) {
      kit.box(2.2, 2.2, 2.2, 0xf0ece0, tp.x + Math.cos(tyaw) * (i - 1.5) * 4.4,
        ROAD_Y + 2.4, tp.z - Math.sin(tyaw) * (i - 1.5) * 4.4, tyaw);
    }

    // curve chevrons
    for (let i = 0; i < count; i += Math.round(60 / step)) {
      const p = P[i], t = TAN[i], n = NRM[i];
      const yaw = Math.atan2(t.x, t.z);
      const bend = Math.abs(Math.sin(curve.getTangentAt(((i + 14) / count) % 1).x - t.x));
      if (bend < 0.06) continue;
      for (const side of [-1, 1]) {
        const x = p.x + n.x * side * (HALF + 3.2), z = p.z + n.z * side * (HALF + 3.2);
        kit.box(0.2, 2.2, 1.0, 0x2c3138, x, ROAD_Y + 1.6, z, yaw);
        kit.box(0.3, 0.9, 0.9, 0xf2b134, x + n.x * -side * 0.1, ROAD_Y + 2.3, z + n.z * -side * 0.1, yaw);
      }
    }
    // km markers + advertiser boards with the game wordmark
    const boardTex = canvasTexture(1024, 320, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, '#0a1120'); gr.addColorStop(1, '#182a44');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ff4b2b'; g.fillRect(0, h - 12, w, 12);
      g.fillStyle = '#fff'; g.font = 'italic 900 118px Arial Black, Arial';
      g.fillText('ZONDERTECH', 40, 150);
      g.fillStyle = '#ffb347'; g.font = 'italic 900 86px Arial Black, Arial';
      g.fillText('COASTAL EXPRESSWAY', 40, 250);
    });
    for (let i = 0; i < 6; i++) {
      const u = 0.08 + i * 0.145;
      const p = curve.getPointAt(u), t = curve.getTangentAt(u), n = new T.Vector3(-t.z, 0, t.x);
      const x = p.x - n.x * (HALF + 12), z = p.z - n.z * (HALF + 12);
      const board = new T.Mesh(new T.PlaneGeometry(17, 5.2), new T.MeshStandardMaterial({
        map: boardTex, emissiveMap: boardTex, emissive: 0xffffff, emissiveIntensity: 0.28,
        roughness: 0.6, side: T.DoubleSide,
      }));
      board.position.set(x, ROAD_Y + 7, z);
      board.lookAt(p.x, ROAD_Y + 7, p.z);
      scene.add(board);
      kit.box(0.4, 7, 0.4, 0x3a3f45, x, ROAD_Y + 3.5, z, Math.atan2(t.x, t.z));
    }
    scene.add(kit.mesh(kitMaterial({ metalness: 0.3, roughness: 0.62 })));

    // five-light start rig: red pair, amber pair, green pair (lit by the feature)
    const rigGeo = new T.SphereGeometry(0.42, 10, 8);
    for (let i = 0; i < 5; i++) {
      const material = new T.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2200, emissiveIntensity: 0 });
      const bulb = new T.Mesh(rigGeo, material);
      const off = (i - 2) * 1.6;
      bulb.position.set(gx + Math.cos(yaw0) * off, ROAD_Y + 8.4, gz - Math.sin(yaw0) * off);
      scene.add(bulb); startLights.push(bulb);
    }
  }

  /* --- overpass flyover crossing the expressway (the port interchange). */
  {
    const u = 0.36; const p = curve.getPointAt(u), t = curve.getTangentAt(u);
    const yaw = Math.atan2(t.x, t.z);
    const n = new T.Vector3(-t.z, 0, t.x);
    const kit = new Kit();
    kit.box(120, 1.2, 12, 0xbfbaad, p.x + n.x * 2, ROAD_Y + 8.4, p.z + n.z * 2, yaw + Math.PI / 2);
    kit.box(120, 1.6, 1.0, 0xd6d1c4, p.x + n.x * 2, ROAD_Y + 9.6, p.z + n.z * 2, yaw + Math.PI / 2);
    for (const s of [-1, 1]) {
      kit.box(1.8, 8.4, 5.4, 0xa8a396, p.x + n.x * s * 18 + Math.cos(yaw) * s * 6, ROAD_Y + 4.2,
        p.z + n.z * s * 18 - Math.sin(yaw) * s * 6, yaw);
    }
    scene.add(kit.mesh(kitMaterial({ roughness: 0.85 })));
  }

  /* --- distant headland + Aburi ridge silhouettes to close the horizon. */
  {
    const ridge = new Kit();
    for (let i = 0; i < 14; i++) {
      const x = 620 + i * 74, z = -900 + i * 145;
      const h = 70 + Math.sin(i * 1.7) * 40 + hash(i, 1) * 50;
      ridge.box(160, h, 260, 0x6b7c78, x, ROAD_Y + h / 2 - 5, z, hash(i, 3) * 0.6);
    }
    scene.add(ridge.mesh(kitMaterial({ roughness: 1, metalness: 0 })));
  }

  /* --------------------------------------------------------------- world API */
  const spawnPoint = curve.getPointAt(0.998);
  const spawnTangent = curve.getTangentAt(0.998);
  const checkpoints = {
    next: 1, lap: 0, start: 0, lapTime: 0, best: null, total: 2,
    update(pos, now) {
      if (!this.start) this.start = now;
      this.lapTime = now - this.start;
      const cp = curve.getPointAt((this.next / 8) % 1);
      if (pos.distanceTo(cp) < 26) {
        if (this.next === 0) { this.lap++; this.best = Math.min(this.best ?? Infinity, this.lapTime); this.start = now; }
        this.next = (this.next + 1) % 8;
      }
    },
  };

  return {
    id: 'coast',
    curve, frames, motorway: true,
    road, ocean, oceanUniforms, startLights,
    heightAt: coastalHeight,
    spawn: { pos: new T.Vector3(spawnPoint.x, ROAD_Y, spawnPoint.z), heading: Math.atan2(spawnTangent.x, spawnTangent.z) },
    checkpoints,
    look: { sun: 3.1, fog: 0.00072 },
    mu: 0.98, dry: true, fx: null,
    route: { length: L, halfWidth: HALF },
  };
}

export const track = {
  id: 'coast',
  name: 'Coastal Expressway',
  venue: 'ACCRA–TEMA · N1 COASTAL EXPRESSWAY',
  order: 0,
  build(scene, opts) {
    try {
      return buildCoastal(scene, opts);
    } catch (error) {
      // A venue must never take the whole game down: fall back to Tema harbour.
      console.error('Coastal expressway failed to build, loading the harbour instead', error);
      return harbour(scene, true);
    }
  },
};
