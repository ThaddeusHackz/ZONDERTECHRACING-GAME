import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/*
  ZonderTech Island: the open-world master layout as a drivable diorama.
  Beach and sea to the south, harbour city to the south-east, red-dirt rally
  country to the north-east, dam and reservoir to the north, quarry mountain and
  tunnel to the west, service park in the middle. One closed 2+ km loop links them.
*/

export const BOUNDS = { x0: -440, x1: 440, z0: -350, z1: 280 };
export const ROAD_HALF = 9;
const { lerp, smoothstep: S, clamp } = T.MathUtils;

const ROUTE = [
  [-300, 3, 158], [-200, 3, 174], [-108, 6, 186], [-20, 4, 196], [70, 3, 204], [160, 3, 198], [240, 5, 214],
  [335, 9, 188], [374, 9, 105], [322, 9, 36], [366, 10, -55], [306, 13, -145], [222, 12, -96], [152, 14, -168],
  [82, 15, -122], [28, 17, -88], [-55, 18, -88], [-132, 18, -96], [-184, 21, -162], [-254, 25, -212],
  [-336, 22, -160], [-292, 17, -88], [-370, 11, -38], [-386, 6, 62], [-368, 3, 128],
];

const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, z) => {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return lerp(lerp(hash(ix, iz), hash(ix + 1, iz), u), lerp(hash(ix, iz + 1), hash(ix + 1, iz + 1), u), v);
};
const fbm = (x, z) => noise(x, z) * 0.6 + noise(x * 2.3, z * 2.3) * 0.28 + noise(x * 5.1, z * 5.1) * 0.12;

export const coastZ = x => 232 + Math.sin(x * 0.019) * 12 + Math.sin(x * 0.007 + 2) * 8;
export const riverX = z => -44 + Math.sin(z * 0.018) * 30 - Math.max(0, z) * 0.35;
const DAM_Z = -236;

export const isRed = (x, z) => S(x + fbm(x * 0.03, z * 0.03) * 40, 45, 85) * (1 - S(z + fbm(z * 0.03, x * 0.02) * 30, -15, 15)) > 0.5;
const inCity = (x, z) => x > 170 && x < 400 && z > 48 && z < 232;
const inPit = (x, z) => ((x - 50) / 118) ** 2 + ((z - 82) / 72) ** 2 < 1;

// Rally practice trails that wind across the red country.
const DIRT_TRAILS = [
  [[70, -40], [130, -52], [150, -22], [210, -30], [245, -62], [300, -50], [318, -20], [385, -40], [405, -95]],
  [[95, -150], [120, -195], [185, -188], [200, -232], [262, -228], [288, -190], [345, -205], [392, -170]],
  [[150, -78], [190, -115], [165, -142], [205, -152], [262, -140], [268, -95], [322, -100], [350, -130], [404, -125]],
  [[235, -165], [252, -192], [305, -160], [340, -172]],
];
const trailPoints = DIRT_TRAILS.map(t => new T.CatmullRomCurve3(t.map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal'));
const trailSamples = trailPoints.flatMap(c => c.getSpacedPoints(Math.round(c.getLength() / 5)));
const nearDirtTrack = (x, z) => x > 55 && z < 0 && trailSamples.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < 50);

/** Terrain before roads are cut in. */
export function natural(x, z) {
  let y = 3 + (fbm(x * 0.02, z * 0.02) - 0.5) * 3;
  // red-dirt plateau
  const red = S(x, 40, 120) * (1 - S(z, -60, 20));
  y = lerp(y, 12 + (fbm(x * 0.014, z * 0.014) - 0.5) * 16, red);
  // quarry mountain, cut into benches
  const q = 1 - S(Math.hypot(x + 282, (z + 135) * 1.15) + (fbm(x * 0.04, z * 0.04) - 0.5) * 34, 20, 170);
  if (q > 0) {
    const h = q * 84, bench = Math.floor(h / 12) * 12 + S(h % 12, 9, 12) * 12;
    y = Math.max(y, 3 + bench + (fbm(x * 0.09, z * 0.09) - 0.5) * 3);
  }
  // northern ranges
  const north = S(-z, 230, 320);
  y += north * (14 + fbm(x * 0.016, z * 0.016) ** 2 * 85);
  // reservoir basin
  const rx = (x + 30) / (95 + fbm(z * 0.02, 3) * 50), rz = (z + 300) / 75;
  if (z < DAM_Z && rx * rx + rz * rz < 1) y = lerp(16, y, S(rx * rx + rz * rz, 0.7, 1));
  // river gorge
  const d = Math.abs(x - riverX(z));
  if (z > DAM_Z) y = lerp(-5, y, S(d + (fbm(x * 0.08, z * 0.08) - 0.5) * 12, 17 + S(z, 100, 260) * 12, 36 + S(z, 100, 240) * 10));
  // beach, sea and harbour basin
  const c = z - coastZ(x);
  if (x < 392) y = lerp(y, 0.9, S(c, -30, -8));
  y = lerp(y, -8, S(c, -2, 22));
  if (z > 52) y = lerp(y, -8, S(x, 397, 406));
  // the sea wraps round the south-western shore
  const west = S(-x - (z - 30) * 0.06, 400, 436) * S(z, 20, 80);
  y = lerp(y, -6, west);
  return y;
}

// ------------------------------------------------------------------ road index
function buildRoute() {
  const curve = new T.CatmullRomCurve3(ROUTE.map(p => new T.Vector3(...p)), true, 'centripetal');
  curve.arcLengthDivisions = 3000; curve.elevated = true;
  const L = curve.getLength(), n = Math.round(L / 2);
  const pts = curve.getSpacedPoints(n); pts.pop();
  const bridge = pts.map(p => (p.y - natural(p.x, p.z) > 6 && Math.abs(p.x - riverX(p.z)) < 46) || (p.x > 300 && p.z > 20 && p.z < 205));
  const cells = new Map(), CELL = 32;
  pts.forEach((p, i) => {
    const k = Math.floor(p.x / CELL) + ',' + Math.floor(p.z / CELL);
    (cells.get(k) || cells.set(k, []).get(k)).push(i);
  });
  const near = (x, z) => {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    let best = 1e9, bi = -1;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const k of cells.get((cx + i) + ',' + (cz + j)) || []) {
      const d = (pts[k].x - x) ** 2 + (pts[k].z - z) ** 2;
      if (d < best) { best = d; bi = k; }
    }
    if (bi < 0) return { d: 1e9, y: 0, i: -1 };
    // project onto the neighbouring segments for a continuous height
    let res = { d: Math.sqrt(best), y: pts[bi].y, i: bi };
    for (const j of [bi - 1, bi + 1]) {
      const a = pts[bi], b = pts[(j + pts.length) % pts.length];
      const vx = b.x - a.x, vz = b.z - a.z, t = clamp(((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz), 0, 1);
      const d = Math.hypot(a.x + vx * t - x, a.z + vz * t - z);
      if (d <= res.d) res = { d, y: lerp(a.y, b.y, t), i: bi };
    }
    return res;
  };
  return { curve, L, pts, bridge, near };
}

export function createTerrain() {
  const route = buildRoute(), step = 3.5;
  const nx = Math.round((BOUNDS.x1 - BOUNDS.x0) / step), nz = Math.round((BOUNDS.z1 - BOUNDS.z0) / step);
  const heights = new Float32Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = BOUNDS.x0 + i * step, z = BOUNDS.z0 + j * step;
    let y = natural(x, z);
    const r = route.near(x, z);
    if (r.i >= 0 && !route.bridge[r.i]) y = lerp(r.y - 0.35, y, S(r.d, ROAD_HALF + 5, ROAD_HALF + 24));
    else if (r.i >= 0 && r.d < ROAD_HALF + 4) y = Math.min(y, r.y - 2.5);
    if (inPit(x, z) && r.d > ROAD_HALF + 3) y = 3.4;
    if (inCity(x, z) && z < coastZ(x) - 12) y = 3;
    heights[j * (nx + 1) + i] = y;
  }
  const sample = (x, z) => {
    const u = clamp((x - BOUNDS.x0) / step, 0, nx - 1e-3), v = clamp((z - BOUNDS.z0) / step, 0, nz - 1e-3);
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, w = nx + 1;
    return lerp(lerp(heights[j * w + i], heights[j * w + i + 1], fu), lerp(heights[(j + 1) * w + i], heights[(j + 1) * w + i + 1], fu), fv);
  };
  const heightAt = (x, z) => { const r = route.near(x, z); return r.d < ROAD_HALF + 2 ? r.y : sample(x, z); };
  return { ...route, nx, nz, step, heights, sample, heightAt };
}

// ------------------------------------------------------------------- helpers
function tex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 12;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
const speckle = (g, w, h, base, n, cols) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(hash(i, 1) * w, hash(i, 2) * h, 1 + hash(i, 3) * 2, 1 + hash(i, 4) * 2); }
};

/** Vertex-coloured batch: thousands of props in a handful of draw calls. */
class Batch {
  parts = [];
  add(geo, color, matrix) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.deleteAttribute('uv'); if (matrix) g.applyMatrix4(matrix);
    const c = new T.Color(color), a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; }
    g.setAttribute('color', new T.BufferAttribute(a, 3)); this.parts.push(g);
  }
  box(w, h, d, color, x, y, z, ry = 0, rx = 0, rz = 0) {
    this.add(new T.BoxGeometry(w, h, d), color, new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z));
  }
  cyl(r, h, color, x, y, z, seg = 8, r2 = r, rx = 0, rz = 0) {
    this.add(new T.CylinderGeometry(r2, r, h, seg), color, new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, 0, rz)).setPosition(x, y, z));
  }
  beam(a, b, w, color) {
    const d = new T.Vector3().subVectors(b, a), m = new T.Matrix4().lookAt(a, b, new T.Vector3(0, 1, 0)).setPosition(a.clone().add(b).multiplyScalar(0.5));
    this.add(new T.BoxGeometry(w, w, d.length()), color, m);
  }
  mesh(scene, opts = {}) {
    const m = new T.Mesh(mergeGeometries(this.parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.08, ...opts }));
    m.castShadow = m.receiveShadow = true; scene.add(m); this.parts.length = 0; return m;
  }
}

function ribbon(samples, from, to, yOff, vScale = 12) {
  const pos = [], uv = [], idx = [];
  samples.forEach((s, i) => {
    for (const [off, u] of [[from, 0], [to, 1]]) { pos.push(s.p.x + s.n.x * off, s.p.y + yOff, s.p.z + s.n.z * off); uv.push(u, s.d / vScale); }
    if (i) { const a = i * 2 - 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  // make sure the surface faces the sky whichever way the offsets run
  if (g.attributes.normal.getY(0) < 0) { g.index.array.reverse(); g.computeVertexNormals(); }
  return g;
}
const samplesOf = (curve, n) => Array.from({ length: n + 1 }, (_, i) => {
  const u = i / n, p = curve.getPointAt(u % 1), t = curve.getTangentAt(u % 1);
  return { p, t, n: new T.Vector3(t.z, 0, -t.x).normalize(), d: u * curve.getLength() };
});

// --------------------------------------------------------------------- water
function waterMaterial(uniforms, deep, shallow, opacity, flow = 0) {
  return new T.ShaderMaterial({
    uniforms: { ...uniforms, uDeep: { value: new T.Color(deep) }, uShallow: { value: new T.Color(shallow) }, uOpacity: { value: opacity }, uFlow: { value: flow } },
    transparent: true, depthWrite: false,
    vertexShader: `uniform float uTime; varying vec3 vW;
      void main(){ vec4 w = modelMatrix*vec4(position,1.); w.y += sin(w.x*.08+uTime*1.4)*.22 + cos(w.z*.11+uTime*1.1)*.18; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uTime,uOpacity,uFlow,uNight; uniform vec3 uDeep,uShallow,uSunDir; varying vec3 vW;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){
        vec2 p = vW.xz + vec2(0., -uTime*uFlow);
        float a=n(p*.11+uTime*.25), b=n(p*.23-uTime*.32);
        vec3 nrm=normalize(vec3((a-.5)*.9,1.,(b-.5)*.9));
        vec3 view=normalize(cameraPosition-vW);
        float fres=pow(1.-max(dot(view,nrm),0.),4.);
        float coast = 232.+sin(vW.x*.019)*12.+sin(vW.x*.007+2.)*8.;
        float shore = smoothstep(34.,0.,vW.z-coast)*step(vW.y,1.5);
        vec3 col=mix(uDeep,uShallow,clamp(shore*.9+a*b*.5,0.,1.));
        col=mix(col,vec3(.72,.83,.9),fres*.6);
        col+=pow(max(dot(reflect(-uSunDir,nrm),view),0.),120.)*vec3(1.6,1.4,1.1);
        float surf = smoothstep(.75,1.,sin((vW.z-coast)*.55-uTime*2.2+a*3.))*shore*smoothstep(.35,.7,b);
        col=mix(col,vec3(1.),surf);
        col*=1.-uNight*.65;
        gl_FragColor=vec4(col,uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// ------------------------------------------------------------------- terrain
function terrainMesh(scene, terr) {
  const { nx, nz, step, heights } = terr, w = nx + 1;
  const g = new T.PlaneGeometry(nx * step, nz * step, nx, nz);
  g.rotateX(-Math.PI / 2); g.translate((BOUNDS.x0 + BOUNDS.x1) / 2, 0, (BOUNDS.z0 + BOUNDS.z1) / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, heights[i]);
  g.computeVertexNormals();
  const col = new Float32Array(p.count * 3), c = new T.Color(), c2 = new T.Color(), nrm = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = fbm(x * 0.06, z * 0.06), slope = 1 - nrm.getY(i);
    const red = isRed(x, z), quarry = Math.hypot(x + 282, (z + 135) * 1.15) < 150;
    c.set(0x62773a).lerp(c2.set(0x3f5a2a), S(f, 0.35, 0.7)).lerp(c2.set(0x8c8a4e), S(fbm(x * 0.02, z * 0.02), 0.55, 0.75));
    if (red) c.set(0x9a583b).lerp(c2.set(0xaf7450), f).lerp(c2.set(0x77753a), S(fbm(x * 0.05, z * 0.05), 0.66, 0.75));
    if (quarry && y > 7) c.set(0xb8a488).lerp(c2.set(0x66773d), S(f, 0.64, 0.76));
    if (slope > 0.2) c.lerp(c2.set(red ? 0x8f4a2e : 0x8a7a66).offsetHSL(0, 0, (noise(x * 0.4, y * 0.9) - 0.5) * 0.16), S(slope, 0.2, 0.42));
    if (inCity(x, z)) c.set(0x8d8c88);
    if (inPit(x, z)) c.set(0x6f7175).offsetHSL(0, 0, (f - 0.5) * 0.04);
    const cz = z - coastZ(x);
    if (x < 398 && cz > -20 && y < 2.6) c.set(0xe2c99a).lerp(c2.set(0xcdb07e), f);
    if (y < -0.4) c.set(0x8a7b5c).lerp(c2.set(0x243f45), S(-y, 0.4, 7));
    c.toArray(col, i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3));
  const grain = tex(256, 256, (cx, a, b) => speckle(cx, a, b, '#e8e8e8', 9000, ['#ffffff', '#bdbdbd', '#d2d2d2']), true);
  grain.repeat.set(90, 64);
  const mesh = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, map: grain, roughness: 0.96 }));
  mesh.receiveShadow = mesh.castShadow = true; scene.add(mesh);

  // Cut-away sides with rock strata, like a museum model.
  const strata = tex(512, 256, (cx, a, b) => {
    [['#6d7a3c', 0], ['#a5713f', 14], ['#7d5032', 60], ['#9b7a55', 105], ['#5d4030', 150], ['#8a6a4c', 190], ['#46342a', 225]].forEach(([k, y]) => { cx.fillStyle = k; cx.fillRect(0, y, a, b); });
    for (let i = 0; i < 2600; i++) { cx.fillStyle = i % 2 ? 'rgba(30,18,10,.4)' : 'rgba(230,200,160,.28)'; cx.beginPath(); cx.ellipse(hash(i, 7) * a, 16 + hash(i, 8) * b, 1 + hash(i, 9) * 7, 1 + hash(i, 10) * 3, 0, 0, 7); cx.fill(); }
  }, true);
  const wall = new T.MeshStandardMaterial({ map: strata, roughness: 1, side: T.DoubleSide });
  const glass = new T.MeshStandardMaterial({ color: 0x1f8fa6, transparent: true, opacity: 0.62, roughness: 0.08, metalness: 0.3, side: T.DoubleSide, depthWrite: false });
  const BASE = -46;
  const skirt = (points, mat, top, bottom) => {
    const pos = [], uv = [], idx = []; let dist = 0, n = 0;
    points.forEach(([i, j], k) => {
      const x = BOUNDS.x0 + i * step, z = BOUNDS.z0 + j * step, h = heights[j * w + i];
      const t = top(h), b = bottom(h); dist += k ? step : 0;
      pos.push(x, t, z, x, b, z); uv.push(dist / 140, 1, dist / 140, 1 - (t - b) / 62);
      if (k) idx.push(n - 2, n - 1, n, n - 1, n + 1, n); n += 2;
    });
    const s = new T.BufferGeometry();
    s.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); s.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    s.setIndex(idx); s.computeVertexNormals();
    const m = new T.Mesh(s, mat); scene.add(m);
  };
  const edges = [
    Array.from({ length: nx + 1 }, (_, i) => [i, 0]), Array.from({ length: nx + 1 }, (_, i) => [i, nz]),
    Array.from({ length: nz + 1 }, (_, j) => [0, j]), Array.from({ length: nz + 1 }, (_, j) => [nx, j]),
  ];
  for (const e of edges) { skirt(e, wall, h => h, () => BASE); skirt(e, glass, h => Math.max(h, 0.1), h => Math.min(h, 0.1)); }
  const floor = new T.Mesh(new T.PlaneGeometry(nx * step, nz * step), wall);
  floor.rotation.x = Math.PI / 2; floor.position.set(0, BASE, (BOUNDS.z0 + BOUNDS.z1) / 2); scene.add(floor);
}

// --------------------------------------------------------------------- roads
function roads(scene, terr) {
  const { curve, L, pts, bridge } = terr;
  const samples = samplesOf(curve, Math.round(L / 3));
  const asphalt = tex(512, 512, (g, w, h) => {
    speckle(g, w, h, '#3b3d42', 14000, ['#4a4d53', '#2d2f33', '#55585e']);
    g.fillStyle = 'rgba(0,0,0,.22)'; for (const x of [.18, .35, .65, .82]) g.fillRect(x * w - 14, 0, 28, h);
    g.fillStyle = '#eceae2'; g.fillRect(14, 0, 9, h); g.fillRect(w - 23, 0, 9, h);
    for (const x of [.27, .73]) for (let y = 0; y < h; y += 256) g.fillRect(x * w - 4, y + 30, 8, 130);
    g.fillStyle = '#e9b72f'; g.fillRect(w / 2 - 11, 0, 7, h); g.fillRect(w / 2 + 4, 0, 7, h);
  }, true);
  const dirt = tex(512, 512, (g, w, h) => {
    speckle(g, w, h, '#a8603e', 12000, ['#bd7853', '#864a30', '#c99470', '#9a7a62']);
    g.fillStyle = 'rgba(80,30,10,.28)'; for (const x of [.22, .36, .64, .78]) g.fillRect(x * w - 13, 0, 26, h);
  }, true);
  const road = new T.Mesh(ribbon(samples, -ROAD_HALF, ROAD_HALF, 0.06, 22), new T.MeshStandardMaterial({ map: asphalt, roughness: 0.82, metalness: 0.06, side: T.DoubleSide }));
  road.receiveShadow = true; scene.add(road);
  // Rally sections get a red-dirt surface laid over the asphalt.
  let run = [];
  const flush = () => {
    if (run.length > 1) {
      const m = new T.Mesh(ribbon(run, -ROAD_HALF - 0.4, ROAD_HALF + 0.4, 0.11, 22), new T.MeshStandardMaterial({ map: dirt, roughness: 0.98, side: T.DoubleSide }));
      m.receiveShadow = true; scene.add(m);
    }
    run = [];
  };
  samples.forEach(s => { if (isRed(s.p.x, s.p.z)) run.push(s); else flush(); }); flush();

  const b = new Batch();
  const up = (p, n, off, y) => new T.Vector3(p.x + n.x * off, p.y + y, p.z + n.z * off);
  const isBridge = p => { const r = terr.near(p.x, p.z); return r.i >= 0 && bridge[r.i]; };
  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i], c = samples[i + 1], red = isRed(a.p.x, a.p.z), onBridge = isBridge(a.p);
    const turn = Math.abs(Math.atan2(a.t.x * c.t.z - a.t.z * c.t.x, a.t.x * c.t.x + a.t.z * c.t.z));
    for (const s of [-1, 1]) {
      if (red) { // tyre walls
        if (turn > 0.02) for (let k = 0; k < 2; k++) { const q = up(a.p, a.n, s * (ROAD_HALF + 1), 0.4 + k * 0.5); b.cyl(0.75, 0.48, k ? 0x17181a : 0x232426, q.x, q.y, q.z, 9); }
        continue;
      }
      if (turn > 0.028) b.beam(up(a.p, a.n, s * (ROAD_HALF + 0.55), 0.1), up(c.p, c.n, s * (ROAD_HALF + 0.55), 0.1), 0.9, i % 2 ? 0xd32f27 : 0xf2efe8);
      if (onBridge) b.beam(up(a.p, a.n, s * (ROAD_HALF + 1.1), 0.5), up(c.p, c.n, s * (ROAD_HALF + 1.1), 0.5), 1, 0xb9b6ad);
      b.beam(up(a.p, a.n, s * (ROAD_HALF + 1.15), 1.15), up(c.p, c.n, s * (ROAD_HALF + 1.15), 1.15), 0.24, 0xcfd5da);
      if (i % 2 === 0) { const q = up(a.p, a.n, s * (ROAD_HALF + 1.15), 0.6); b.box(0.22, 1.2, 0.22, 0x8d949a, q.x, q.y, q.z); }
    }
    if (onBridge) {
      b.beam(up(a.p, a.n, 0, -0.75), up(c.p, c.n, 0, -0.75), 1.3, 0x777a7c);
      const q = up(a.p, a.n, 0, -0.5), yaw = Math.atan2(a.t.x, a.t.z);
      b.box(ROAD_HALF * 2 + 2.6, 0.7, 3.4, 0x9b9a93, q.x, q.y, q.z, yaw);
      if (i % 10 === 0 && Math.abs(a.p.x - riverX(a.p.z)) > 20) {
        const low = Math.min(terr.sample(q.x, q.z), a.p.y - 2);
        b.box(8, a.p.y - low, 2.6, 0xa9a79e, q.x, (a.p.y + low) / 2 - 0.5, q.z, yaw);
      }
    }
  }
  b.mesh(scene);
  return { road, samples };
}

// ------------------------------------------------------------------- scenery
function instanced(scene, geo, mat, list) {
  const mesh = new T.InstancedMesh(geo, mat, list.length), o = new T.Object3D();
  list.forEach((t, i) => { o.position.set(t.x, t.y, t.z); o.rotation.set(0, t.r, 0); o.scale.setScalar(t.s); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
  mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); return mesh;
}
function swaying(mat, uniforms, amount) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = uniforms.uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
      float k = max(transformed.y - 2.0, 0.0) * ${amount.toFixed(3)};
      transformed.x += sin(uTime*1.7 + instanceMatrix[3][0]*.13) * k;
      transformed.z += cos(uTime*1.3 + instanceMatrix[3][2]*.11) * k;`);
  };
  return mat;
}
const colored = (geo, color) => { const b = new Batch(); b.add(geo, color); return b.parts[0]; };
const at = (geo, color, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
  const g = colored(geo, color);
  g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(sx, sy, sz)));
  return g;
};

function vegetation(scene, terr, uniforms, low) {
  const palm = [];
  for (let i = 0; i < 5; i++) palm.push(at(new T.CylinderGeometry(0.3 - i * 0.03, 0.36 - i * 0.03, 2, 6), i % 2 ? 0x8a6a44 : 0x77593a, i * i * 0.05, 1 + i * 1.9, 0, 0, 0, -i * 0.05));
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2;
    palm.push(at(new T.ConeGeometry(0.85, 3.2, 4), i % 2 ? 0x2f6b2c : 0x43822f, 1 + Math.sin(a) * 1.4, 9.8, Math.cos(a) * 1.4, Math.PI * 0.56, a, 0, 1, 1, 0.14));
    palm.push(at(new T.ConeGeometry(0.6, 2.6, 4), 0x3b7a2d, 1 + Math.sin(a) * 3.5, 9, Math.cos(a) * 3.5, Math.PI * 0.72, a, 0, 1, 1, 0.14));
  }
  const bush = [at(new T.CylinderGeometry(0.28, 0.4, 2.2, 5), 0x6e533a, 0, 1.1, 0)];
  for (const [x, y, z, r] of [[0, 3.6, 0, 2], [1.4, 2.9, 0.4, 1.4], [-1.2, 3, -0.6, 1.5], [0.2, 3, 1.3, 1.2]]) bush.push(at(new T.IcosahedronGeometry(r, 0), y > 3.2 ? 0x4f7a32 : 0x395f27, x, y, z));
  const baobab = [at(new T.CylinderGeometry(0.8, 1.5, 6, 8), 0x9a7b63, 0, 3, 0)];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    baobab.push(at(new T.CylinderGeometry(0.2, 0.42, 3.4, 5), 0x9a7b63, Math.sin(a) * 1.4, 6.8, Math.cos(a) * 1.4, Math.cos(a) * 0.8, 0, -Math.sin(a) * 0.8));
    baobab.push(at(new T.IcosahedronGeometry(1.7, 0), i % 2 ? 0x5b7d35 : 0x6c8a3a, Math.sin(a) * 2.9, 8.5, Math.cos(a) * 2.9, 0, a, 0, 1, 0.55, 1));
  }
  const rock = [at(new T.DodecahedronGeometry(2, 0), 0x9b8b76, 0, 0.5, 0, 0.3, 0.5, 0, 1, 1.25, 0.9)];
  const lists = { palm: [], bush: [], baobab: [], rock: [] };
  const N = low ? 3500 : 9000;
  const quarryZone = (x, z) => Math.hypot(x + 282, (z + 135) * 1.15) < 140;
  for (let i = 0; i < N; i++) {
    const x = lerp(BOUNDS.x0 + 8, BOUNDS.x1 - 8, hash(i, 11)), z = lerp(BOUNDS.z0 + 8, BOUNDS.z1 - 8, hash(i, 23));
    const y = terr.sample(x, z), road = terr.near(x, z);
    if (y < 1.4 || nearDirtTrack(x, z) || road.d < ROAD_HALF + 6 || inCity(x, z) || inPit(x, z) || (z < DAM_Z + 8 && y < 27 && Math.abs(x + 30) < 150)) continue;
    const t = { x, y: y - 0.3, z, r: hash(i, 5) * 6.28, s: 0.65 + hash(i, 6) * 0.65 };
    const slope = Math.abs(terr.sample(x + 4, z) - y) + Math.abs(terr.sample(x, z + 4) - y);
    if (slope > 4) { if (hash(i, 9) < 0.5) lists.rock.push(t); else lists.bush.push({ ...t, s: t.s * 0.55 }); }
    else if (isRed(x, z)) { if (hash(i, 9) < 0.055) lists.baobab.push({ ...t, s: t.s * 1.35 }); else if (hash(i, 9) < 0.3) lists.bush.push({ ...t, s: t.s * 0.38 }); }
    else if (z > coastZ(x) - 75 || Math.abs(x - riverX(z)) < 52 && z > 20) lists.palm.push(t);
    else if (!quarryZone(x, z) || hash(i, 14) < 0.3) lists.bush.push(t);
  }
  // palm avenue along the coast road
  for (let i = 0; i < terr.pts.length; i += 11) {
    const p = terr.pts[i], q = terr.pts[(i + 1) % terr.pts.length];
    if (p.z < 120 || terr.bridge[i]) continue;
    const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
    for (const s of [-1, 1]) {
      const x = p.x + dz / d * s * 13.5, z = p.z - dx / d * s * 13.5, y = terr.sample(x, z);
      if (y > 1) lists.palm.push({ x, y: y - 0.2, z, r: i, s: 0.9 });
    }
  }
  const mat = amt => swaying(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true, side: T.DoubleSide }), uniforms, amt);
  instanced(scene, mergeGeometries(palm), mat(0.022), lists.palm);
  instanced(scene, mergeGeometries(bush), mat(0.012), lists.bush);
  instanced(scene, mergeGeometries(baobab), mat(0.004), lists.baobab);
  instanced(scene, mergeGeometries(rock), new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }), lists.rock);
}

function city(scene, terr, glow) {
  const b = new Batch();
  const windows = tex(64, 64, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64); for (let y = 6; y < 60; y += 16) for (let x = 5; x < 60; x += 15) { g.fillStyle = hash(x, y) > 0.35 ? '#ffd48a' : '#1b2430'; g.fillRect(x, y, 9, 9); } }, true);
  const day = tex(64, 64, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#4c6072'; for (let y = 6; y < 60; y += 16) for (let x = 5; x < 60; x += 15) g.fillRect(x, y, 9, 9); }, true);
  const palette = [0xe8dcc0, 0xc8694a, 0xe6a64c, 0x8fb4c4, 0xd9d6cf, 0xb7523e, 0x9cbf8f, 0xf0e6d2];
  const buildings = new Map();
  for (let gx = 0; gx < 11; gx++) for (let gz = 0; gz < 9; gz++) {
    const x = 186 + gx * 20 + hash(gx, gz) * 4, z = 60 + gz * 19 + hash(gz, gx) * 4;
    if (x > 390 || z > coastZ(x) - 22 || terr.near(x, z).d < ROAD_HALF + 11 || Math.hypot(x - 292, z - 100) < 36) continue;
    const tall = x > 355 ? 2.4 : 1, w = 10 + hash(gx, 3) * 5, d = 9 + hash(gz, 5) * 5, h = (6 + hash(gx * 3, gz * 7) * 16) * tall;
    const k = Math.floor(hash(gx * 5, gz * 3) * palette.length);
    const geo = new T.BoxGeometry(w, h, d).toNonIndexed(), uv = geo.attributes.uv, n = geo.attributes.normal;
    for (let i = 0; i < uv.count; i++) {
      if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, 0.02, 0.02);
      else uv.setXY(i, uv.getX(i) * Math.round((Math.abs(n.getX(i)) > 0.5 ? d : w) / 5), uv.getY(i) * Math.round(h / 5));
    }
    geo.translate(x, 3 + h / 2, z);
    (buildings.get(k) || buildings.set(k, []).get(k)).push(geo);
    b.box(w + 0.8, 0.7, d + 0.8, 0x9d9a94, x, 3 + h + 0.35, z);
    b.box(3, 1.4, 2.4, 0x6f747a, x - w / 4, 4 + h, z);
    b.cyl(1.1, 2, 0x2d3033, x + w / 4, 4.4 + h, z + d / 5);
  }
  for (const [k, list] of buildings) {
    const m = new T.MeshStandardMaterial({ color: palette[k], map: day, emissiveMap: windows, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.6, metalness: 0.1 });
    glow.push({ m, night: 0.75 });
    const mesh = new T.Mesh(mergeGeometries(list), m); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
  }
  // stadium
  const ring = (r, h, y, color, open = true) => b.add(new T.CylinderGeometry(r, r * 0.86, h, 40, 1, open), color, new T.Matrix4().makeScale(1.25, 1, 0.9).setPosition(292, y, 100));
  ring(27, 10, 8, 0xd8d6d0); ring(23, 8, 7.6, 0x8c9096); ring(20, 0.5, 3.5, 0x3f8a3a, false);
  for (let i = -2; i <= 2; i++) b.box(0.4, 0.1, 26, 0xeeeeee, 292 + i * 9, 3.85, 100);
  const flood = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeaf3ff, emissiveIntensity: 0.2 }); glow.push({ m: flood, day: 0.2, night: 3.5 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.cyl(0.5, 26, 0x8b9096, 292 + sx * 33, 16, 100 + sz * 24);
    const lamp = new T.Mesh(new T.BoxGeometry(6, 3, 1), flood); lamp.position.set(292 + sx * 33, 30, 100 + sz * 24); lamp.lookAt(292, 3, 100); scene.add(lamp);
  }
  // market stalls and footbridge
  for (let i = 0; i < 60; i++) {
    const x = 215 + hash(i, 31) * 80, z = 140 + hash(i, 32) * 45;
    if (terr.near(x, z).d > ROAD_HALF + 5) { b.box(3.4, 0.35, 3.4, [0xd8342b, 0xf2c230, 0x2f6fc4, 0xf1efe9, 0x2e9a62][i % 5], x, 6.2, z, hash(i, 3) * 0.3); b.box(0.2, 3, 0.2, 0x555555, x, 4.6, z); }
  }
  // harbour: quay, piers, boats, containers
  b.box(6, 3, 180, 0xb5b0a4, 396, 1.7, 142);
  for (const z of [80, 130, 180, 225]) { b.box(30, 0.8, 5, 0x9a7b58, 413, 1.6, z); for (let i = 0; i < 5; i++) b.cyl(0.4, 6, 0x6d553c, 402 + i * 6, -1, z - 2); }
  for (let i = 0; i < 40; i++) b.box(7, 3, 3, [0xc0392b, 0x2471a3, 0xd68910, 0x1e8449][i % 4], 384 - (i % 2) * 8, 4.6 + (i % 3 === 0) * 3, 196 + (i % 9) * 3.6 - 30);
  // beach jetties and grandstands
  for (const x of [-150, -70, 40]) { const z = coastZ(x); b.box(5, 0.6, 44, 0xa3825c, x, 1.5, z + 14); for (let i = 0; i < 6; i++) b.cyl(0.35, 6, 0x6d553c, x, -1.4, z - 2 + i * 7); }
  for (const [x, z, ry] of [[-235, 142, 0], [15, 174, 0], [100, 176, 0]]) {
    for (let i = 0; i < 4; i++) { b.box(34, 1.4, 2.6, 0x8f959c, x, 4 + i * 1.4, z - i * 2.4, ry); for (let k = 0; k < 20; k++) b.box(0.8, 1, 0.8, [0xe53935, 0xfdd835, 0x1e88e5, 0xffffff, 0x43a047][(k + i * 3) % 5], x - 15 + k * 1.6, 5.2 + i * 1.4, z - i * 2.4); }
    b.box(36, 0.5, 12, 0xf2f2ee, x, 12, z - 4, ry, 0.12);
    for (const s of [-17, -6, 6, 17]) b.cyl(0.25, 9, 0x666d75, x + s, 7.5, z - 9);
  }
  b.mesh(scene);
}

function compound(scene) {
  const b = new Batch();
  const building = (x, z, w, d, h, wall, roof, ry = 0) => {
    b.box(w, h, d, wall, x, 3.4 + h / 2, z, ry);
    b.box(w + 1.4, 0.7, d + 1.4, roof, x, 3.6 + h, z, ry);
    for (let i = -2; i <= 2; i++) b.box(w / 7, h * 0.6, 0.3, 0x2c3e50, x + i * w / 5.5 * Math.cos(ry), 3.4 + h * 0.34, z + d / 2 * Math.cos(ry) - i * w / 5.5 * Math.sin(ry), ry);
  };
  building(30, 52, 34, 17, 10, 0xf1f1ee, 0x9ea5ac); building(82, 44, 26, 13, 7, 0xeceae4, 0x7f878f); building(-5, 88, 20, 12, 7, 0xd9dde0, 0x5b6670); building(118, 72, 18, 14, 6, 0xf4f4f0, 0xa7aeb5);
  // fuel station canopy
  b.box(34, 1.4, 20, 0xf5f5f2, 60, 10.4, 88); b.box(34.4, 0.6, 20.4, 0xd32f2f, 60, 9.6, 88);
  for (const x of [48, 72]) for (const z of [82, 94]) b.cyl(0.6, 6.4, 0xd0d3d6, x, 6.4, z);
  for (const x of [54, 66]) b.box(1.6, 2.4, 3, 0xd32f2f, x, 4.6, 88);
  // tents
  for (const [x, z] of [[8, 112], [28, 116], [104, 105], [126, 97], [-28, 72]]) {
    b.box(13, 0.6, 8, 0xfafafa, x, 7.4, z); b.cyl(7, 2, 0xf4f4f4, x, 8.6, z, 4, 0.2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(0.2, 4, 0x888888, x + sx * 6, 5.4, z + sz * 3.5);
  }
  // parked fleet and service trucks
  for (let i = 0; i < 44; i++) {
    const x = -25 + (i % 11) * 5.6 + (i > 32 ? 70 : 0), z = [28, 70, 128, 112][Math.floor(i / 11)];
    const c = [0xffffff, 0xc62828, 0x1565c0, 0xf9a825, 0x222428, 0x9ea4aa][i % 6];
    b.box(2.4, 1.1, 4.6, c, x, 4.4, z); b.box(2.2, 0.9, 2.4, 0x28333d, x, 5.4, z - 0.3); b.box(2.3, 0.18, 2.2, c, x, 5.9, z - 0.3);
    for (const sx of [-1, 1]) for (const sz of [-1.5, 1.5]) b.cyl(0.55, 0.4, 0x151515, x + sx * 1.2, 3.95, z + sz, 10, 0.55, 0, Math.PI / 2);
  }
  // helipad
  b.cyl(22, 0.3, 0x55595f, 80, 3.65, 122, 48); b.add(new T.TorusGeometry(16, 0.7, 4, 48).rotateX(Math.PI / 2), 0xf2f2f2, new T.Matrix4().makeTranslation(80, 3.9, 122));
  for (const x of [-5, 5]) b.box(1.6, 0.2, 13, 0xf2f2f2, 80 + x, 3.9, 122); b.box(9, 0.2, 1.6, 0xf2f2f2, 80, 3.9, 122);
  // security fence
  for (let i = 0; i < 120; i++) {
    const a = i / 120 * Math.PI * 2, c = (i + 1) / 120 * Math.PI * 2;
    const p = new T.Vector3(50 + Math.cos(a) * 116, 5.4, 82 + Math.sin(a) * 70), q = new T.Vector3(50 + Math.cos(c) * 116, 5.4, 82 + Math.sin(c) * 70);
    b.beam(p, q, 0.22, 0x5b6066); b.box(0.3, 2.4, 0.3, 0x5b6066, p.x, 4.4, p.z);
  }
  b.mesh(scene, { roughness: 0.55 });
}

function landmarks(scene, terr, uniforms, glow) {
  const b = new Batch();
  // arch-gravity dam with four spillways
  const cx = riverX(DAM_Z);
  const dam = new T.Shape();
  dam.absarc(0, 0, 118, Math.PI * 0.26, Math.PI * 0.74, false); dam.absarc(0, 0, 106, Math.PI * 0.74, Math.PI * 0.26, true);
  b.add(new T.ExtrudeGeometry(dam, { depth: 40, bevelEnabled: false, curveSegments: 40 }).rotateX(Math.PI / 2), 0xc9c4b8, new T.Matrix4().makeTranslation(cx, 30, DAM_Z - 112));
  const dz = DAM_Z + 7;
  for (let i = -2; i <= 2; i++) b.box(3.2, 36, 6, 0xb4afa3, cx + i * 11, 14, dz - 1 - i * i * 0.55);
  b.box(20, 9, 14, 0xe6e2d8, cx + 42, 5, DAM_Z + 20); b.box(21, 1.2, 15, 0x7d8288, cx + 42, 10, DAM_Z + 20);
  for (let i = 0; i < 5; i++) b.box(2, 3, 0.4, 0x34495e, cx + 35 + i * 3.6, 5, DAM_Z + 27.1);
  const fall = new T.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime, uNight: uniforms.uNight }, transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv; vec3 p=position; p.z+=pow(1.-uv.y,2.2)*9.; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader: `uniform float uTime,uNight; varying vec2 vUv; float h(float n){return fract(sin(n)*43758.5453);}
      void main(){ float col=floor(vUv.x*22.); float s=fract(vUv.y*2.6+uTime*(1.4+h(col))+h(col*7.));
        float a=.55+.45*smoothstep(0.,.5,s)*smoothstep(1.,.5,s); a*=smoothstep(0.,.08,vUv.x)*smoothstep(1.,.92,vUv.x);
        gl_FragColor=vec4(mix(vec3(.65,.83,.9),vec3(1.),s)*(1.-uNight*.45),a); }`,
  });
  for (let i = -2; i < 2; i++) {
    const f = new T.Mesh(new T.PlaneGeometry(7.6, 30, 1, 20), fall); f.position.set(cx + i * 11 + 5.5, 14, dz - (i + 0.5) ** 2 * 0.55); scene.add(f);
  }
  // mist
  const puff = tex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const mist = Array.from({ length: 26 }, (_, i) => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: 0.5 }));
    s.userData = { x: cx - 22 + hash(i, 2) * 44, z: DAM_Z + 14 + hash(i, 3) * 10, o: hash(i, 4) }; scene.add(s); return s;
  });
  // substation pylons and hilltop masts
  const mast = (x, z, h, c = 0x9aa0a6) => {
    const y = terr.sample(x, z);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.beam(new T.Vector3(x + sx * 3, y, z + sz * 3), new T.Vector3(x + sx * 0.5, y + h, z + sz * 0.5), 0.35, c);
    for (let i = 1; i < 6; i++) { const w = 6 - i * 0.82; b.box(w, 0.25, 0.25, c, x, y + i * h / 6, z); b.box(0.25, 0.25, w, c, x, y + i * h / 6, z); }
    b.box(8, 0.3, 0.3, c, x, y + h * 0.92, z);
  };
  for (const [x, z] of [[48, -262], [68, -250], [88, -268], [62, -282]]) mast(x, z, 22);
  mast(-300, -145, 30, 0xd04a3a); mast(-276, -132, 24);
  // suspension bridge over the gorge
  const deckY = 18, bz = -88;
  const towers = [riverX(bz) - 25, riverX(bz) + 27];
  for (const x of towers) {
    for (const s of [-1, 1]) b.box(3.2, 64, 3.2, 0xaab3ba, x, 26, bz + s * 12.4);
    for (const y of [31, 44, 57]) b.box(2.4, 2.4, 26, 0xaab3ba, x, y, bz);
    b.box(9, 7, 31, 0xb0aca2, x, -2, bz);
  }
  for (const s of [-1, 1]) {
    const z = bz + s * 12.4, [l, r] = towers;
    const cable = [[l - 45, deckY + 1], [l - 20, deckY + 9], [l, 58], [(l + r) / 2, deckY + 5], [r, 58], [r + 20, deckY + 9], [r + 45, deckY + 1]];
    const line = new T.CatmullRomCurve3(cable.map(([x, y]) => new T.Vector3(x, y, z))).getPoints(60);
    line.slice(1).forEach((p, i) => { b.beam(line[i], p, 0.55, 0x767f88); if (i % 3 === 0 && p.y > deckY + 1.5) b.beam(p, new T.Vector3(p.x, deckY, z), 0.18, 0x9aa2a9); });
  }
  // tunnel through the western headland
  const { curve, L } = terr;
  const near = p => { let best = 0, d = 1e9; for (let i = 0; i < 600; i++) { const q = curve.getPointAt(i / 600), k = (q.x - p[0]) ** 2 + (q.z - p[1]) ** 2; if (k < d) { d = k; best = i / 600; } } return best; };
  const u0 = near([-386, 45]), du = 62 / L, shell = (radius, rough) => {
    const pos = [], idx = [], SEG = 14, RING = 16;
    for (let i = 0; i <= SEG; i++) {
      const u = u0 + du * i / SEG, p = curve.getPointAt(u % 1), t = curve.getTangentAt(u % 1), nx = t.z, nz = -t.x;
      for (let j = 0; j <= RING; j++) {
        const a = j / RING * Math.PI, k = radius + (rough ? fbm(i * 0.6, j * 0.7) * rough * Math.sin(Math.PI * i / SEG * 0.8 + 0.3) : 0);
        pos.push(p.x + nx * Math.cos(a) * k * 1.15, p.y + Math.sin(a) * k - 0.5, p.z + nz * Math.cos(a) * k * 1.15);
        if (i && j) { const v = i * (RING + 1) + j; idx.push(v - RING - 2, v - RING - 1, v, v - RING - 2, v, v - 1); }
      }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const inner = shell(11, 0), outer = shell(13.5, 13);
  scene.add(new T.Mesh(inner, new T.MeshStandardMaterial({ color: 0x4a4744, roughness: 1, side: T.DoubleSide })));
  const hill = new T.Mesh(outer, new T.MeshStandardMaterial({ color: 0x8b7c68, roughness: 1, flatShading: true, side: T.DoubleSide })); hill.castShadow = true; scene.add(hill);
  const strip = new T.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb050, emissiveIntensity: 2.5 });
  for (let i = 0; i < 9; i++) {
    const u = (u0 + du * (i + 0.5) / 9) % 1, p = curve.getPointAt(u), t = curve.getTangentAt(u);
    const m = new T.Mesh(new T.BoxGeometry(0.6, 0.25, 3), strip); m.position.set(p.x, p.y + 10.1, p.z); m.rotation.y = Math.atan2(t.x, t.z); scene.add(m);
  }
  for (const u of [u0, u0 + du]) {
    const p = curve.getPointAt(u % 1), t = curve.getTangentAt(u % 1);
    const face = new T.Shape(); face.absellipse(0, 0, 17, 15, 0, Math.PI, false);
    const hole = new T.Path(); hole.absellipse(0, 0, 12.6, 10.8, Math.PI, 0, true); face.holes.push(hole);
    b.add(new T.ExtrudeGeometry(face, { depth: 1.6, bevelEnabled: false }).translate(0, 0, -0.8), 0xbdb7aa, new T.Matrix4().makeRotationY(Math.atan2(t.x, t.z)).setPosition(p.x, p.y - 0.4, p.z));
  }
  // quarry benches: haul tracks, excavators and dump trucks
  const tan = [];
  for (const [rad, a0] of [[62, 0.2], [96, 2.4], [40, 3.9]]) {
    const path = new T.CatmullRomCurve3(Array.from({ length: 22 }, (_, i) => {
      const a = a0 + i / 21 * 4.2, r = rad + Math.sin(i * 1.4) * 9, x = -282 + Math.cos(a) * r, z = -135 + Math.sin(a) * r / 1.15;
      return new T.Vector3(x, terr.sample(x, z) + 0.9, z);
    }));
    tan.push(path);
    const m = new T.Mesh(ribbon(samplesOf(path, 120).slice(0, -1), -3, 3, 0), new T.MeshStandardMaterial({ color: 0xd2b088, roughness: 1, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })); scene.add(m);
  }
  const yellow = 0xf2b01e, rigs = [];
  for (let i = 0; i < 8; i++) {
    const p = tan[i % 3].getPointAt(0.12 + (i * 0.23) % 0.8);
    b.box(7, 1.2, 3.6, 0x2a2a2a, p.x, p.y + 0.7, p.z, i); b.box(5.5, 2.2, 3.4, yellow, p.x, p.y + 2.2, p.z, i); b.box(2, 2, 2, 0x34495e, p.x, p.y + 3.8, p.z, i);
    if (i % 2) {
      const arm = new T.Group(); arm.position.set(p.x, p.y + 3, p.z);
      const m = new T.MeshStandardMaterial({ color: yellow, roughness: 0.5 });
      const a = new T.Mesh(new T.BoxGeometry(0.9, 0.9, 8), m); a.position.set(0, 2, 3.4); a.rotation.x = -0.5; arm.add(a);
      const c = new T.Mesh(new T.BoxGeometry(0.7, 5, 0.7), m); c.position.set(0, 1.6, 7); arm.add(c);
      scene.add(arm); rigs.push(arm);
    }
  }
  for (const c of trailPoints) {
    const path = new T.CatmullRomCurve3(c.getSpacedPoints(90).map(p => new T.Vector3(p.x, terr.sample(p.x, p.z) + 0.8, p.z)));
    const sm = samplesOf(path, 180).slice(0, -1);
    // break the trail wherever it would paint over the race road
    const trailMat = new T.MeshStandardMaterial({ color: 0xc4805a, roughness: 1, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
    let run = [];
    for (const s of [...sm, null]) {
      if (s && terr.near(s.p.x, s.p.z).d > ROAD_HALF + 4.5) run.push(s);
      else { if (run.length > 1) scene.add(new T.Mesh(ribbon(run, -3.6, 3.6, 0), trailMat)); run = []; }
    }
    sm.forEach((s, i) => { if (i % 3 === 0 && Math.sin(i * 0.11) > 0.35 && terr.near(s.p.x, s.p.z).d > ROAD_HALF + 9) { const x = s.p.x + s.n.x * 5, z = s.p.z + s.n.z * 5; b.cyl(0.9, 0.9, 0x1d1e20, x, terr.sample(x, z) + 0.6, z, 8); } });
  }
  // red-country homesteads
  for (const [x, z] of [[190, -45], [205, -38], [118, -60], [250, -205]]) { const y = terr.sample(x, z); b.box(11, 5, 7, 0xd9a066, x, y + 2.5, z, x); b.box(12, 0.5, 8, 0x8b3a2a, x, y + 5.4, z, x, 0.12); }
  b.mesh(scene, { roughness: 0.65, metalness: 0.2 });
  // street lamps with glowing heads
  const poles = new Batch(), heads = [];
  for (let i = 0; i < terr.pts.length; i += 17) {
    const p = terr.pts[i], q = terr.pts[(i + 1) % terr.pts.length];
    if (isRed(p.x, p.z)) continue;
    const dx = q.x - p.x, dz2 = q.z - p.z, d = Math.hypot(dx, dz2), s = (i / 17) % 2 ? 1 : -1;
    const x = p.x + dz2 / d * s * 11.4, z = p.z - dx / d * s * 11.4;
    poles.box(0.25, 9, 0.25, 0x6c737b, x, p.y + 4.5, z);
    poles.beam(new T.Vector3(x, p.y + 9, z), new T.Vector3(x - dz2 / d * s * 3, p.y + 9, z + dx / d * s * 3), 0.2, 0x6c737b);
    heads.push({ x: x - dz2 / d * s * 3, y: p.y + 8.8, z: z + dx / d * s * 3, r: Math.atan2(dx, dz2), s: 1 });
  }
  poles.mesh(scene);
  const lamp = new T.MeshStandardMaterial({ color: 0xdddddd, emissive: 0xffc676, emissiveIntensity: 0 }); glow.push({ m: lamp, night: 4 });
  instanced(scene, new T.BoxGeometry(0.9, 0.25, 1.6), lamp, heads);
  const pool = tex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,190,100,1)'); r.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const poolMat = new T.MeshBasicMaterial({ map: pool, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
  instanced(scene, new T.PlaneGeometry(18, 18).rotateX(-Math.PI / 2), poolMat, heads.map(h => ({ ...h, y: h.y - 8.55 })));
  return { mist, rigs, poolMat };
}

// ------------------------------------------------------------- living things
function traffic(scene, terr) {
  const loop = (pts, y) => new T.CatmullRomCurve3(pts.map(([x, z]) => new T.Vector3(x, y ?? 0, z)), true, 'centripetal');
  const city = loop([[205, 78], [262, 58], [315, 66], [345, 120], [340, 168], [285, 186], [210, 172], [188, 125]], 3.5);
  const pit = loop([[-35, 80], [0, 40], [60, 28], [125, 55], [145, 92], [120, 130], [40, 135], [-20, 112]], 3.75);
  const ring = new T.Mesh(ribbon(samplesOf(city, 160), -5, 5, 0), new T.MeshStandardMaterial({ color: 0x404247, roughness: 0.85, side: T.DoubleSide })); ring.receiveShadow = true; scene.add(ring);
  const line = new T.Mesh(ribbon(samplesOf(city, 160), -0.25, 0.25, 0.06), new T.MeshStandardMaterial({ color: 0xe9b72f, side: T.DoubleSide })); scene.add(line);
  const b = new Batch();
  b.box(2.2, 1, 4.4, 0xffffff, 0, 0.9, 0); b.box(2, 0.85, 2.3, 0x2b3742, 0, 1.75, -0.2);
  for (const x of [-1.05, 1.05]) for (const z of [-1.4, 1.4]) b.box(0.4, 0.9, 0.9, 0x111111, x, 0.45, z);
  const geo = mergeGeometries(b.parts);
  const routes = [...Array(22)].map((_, i) => ({ c: i < 15 ? city : pit, u: i / (i < 15 ? 15 : 7), v: (i % 2 ? -1 : 1) * (i < 15 ? 14 : 7), lane: i % 2 ? -2.4 : 2.4 }));
  const mesh = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.35 }), routes.length);
  routes.forEach((r, i) => mesh.setColorAt(i, new T.Color([0xffffff, 0xd93a2f, 0x2d6fd2, 0xf4b21b, 0x3a3d42, 0x8fd0c0][i % 6])));
  mesh.castShadow = true; mesh.frustumCulled = false; scene.add(mesh);
  const o = new T.Object3D();
  return dt => {
    routes.forEach((r, i) => {
      r.u = (r.u + r.v * dt / r.c.getLength() + 1) % 1;
      const p = r.c.getPointAt(r.u), t = r.c.getTangentAt(r.u);
      o.position.set(p.x + t.z * r.lane, p.y, p.z - t.x * r.lane);
      o.rotation.y = Math.atan2(t.x * Math.sign(r.v), t.z * Math.sign(r.v)); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
}

function flyers(scene) {
  const heli = new T.Group(), mat = new T.MeshStandardMaterial({ color: 0xd8322a, metalness: 0.4, roughness: 0.35 }), dark = new T.MeshStandardMaterial({ color: 0x20252b, roughness: 0.2, metalness: 0.5 });
  const part = (g, m, x, y, z) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; heli.add(o); return o; };
  part(new T.SphereGeometry(2.2, 20, 14).scale(1, 0.9, 1.5), mat, 0, 0, 0); part(new T.SphereGeometry(1.7, 16, 12), dark, 0, 0.2, 2); part(new T.BoxGeometry(0.6, 0.6, 7), mat, 0, 0.4, -5.4); part(new T.BoxGeometry(0.2, 2.6, 1), mat, 0, 1.4, -8.6);
  for (const x of [-1.6, 1.6]) part(new T.BoxGeometry(0.2, 0.2, 5), dark, x, -2.4, 0);
  const rotor = part(new T.BoxGeometry(14, 0.08, 0.5), dark, 0, 2.4, 0), rotor2 = new T.Mesh(rotor.geometry, dark); rotor2.rotation.y = Math.PI / 2; rotor.add(rotor2);
  scene.add(heli);
  const boats = [...Array(9)].map((_, i) => {
    const g = new T.Group(), hull = new T.Mesh(new T.CapsuleGeometry(1.6, 6, 4, 8).rotateX(Math.PI / 2).scale(1, 0.6, 1), new T.MeshStandardMaterial({ color: [0xf4f4f0, 0xc0392b, 0x2471a3][i % 3] }));
    const cab = new T.Mesh(new T.BoxGeometry(2, 1.6, 2.6), new T.MeshStandardMaterial({ color: 0xeeeeee })); cab.position.set(0, 1.4, -1);
    g.add(hull, cab); g.position.set(i < 6 ? 417 + (i % 2) * 10 : -260 + (i - 6) * 190, 0.5, i < 6 ? 62 + i * 31 : 262); g.rotation.y = i < 6 ? Math.PI / 2 : 1.4 + i; scene.add(g); return g;
  });
  const birds = [...Array(18)].map((_, i) => {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1.6, 0, 0, 0, 0, 0.6, 0, 0, -0.2, 1.6, 0, 0, 0, 0, 0.6, 0, 0, -0.2], 3));
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide })); m.userData.o = hash(i, 91); scene.add(m); return m;
  });
  return (t) => {
    const a = t * 0.12;
    heli.position.set(80 + Math.cos(a) * 190, 62 + Math.sin(t * 0.7) * 3, -20 + Math.sin(a) * 120);
    heli.rotation.set(0.12, Math.atan2(-Math.sin(a) * 190, Math.cos(a) * 120), 0); rotor.rotation.y = t * 28;
    boats.forEach((g, i) => { g.position.y = 0.5 + Math.sin(t * 1.5 + i) * 0.25; g.rotation.z = Math.sin(t * 1.1 + i * 2) * 0.04; });
    birds.forEach((m, i) => {
      const o = m.userData.o, k = t * (0.18 + o * 0.08) + i * 0.4;
      m.position.set(-130 + Math.cos(k) * (70 + o * 90), 48 + o * 24 + Math.sin(k * 3) * 2, 170 + Math.sin(k) * (40 + o * 40));
      m.rotation.y = -k; const p = m.geometry.attributes.position, f = Math.sin(t * 9 + i) * 0.7; p.setY(0, f); p.setY(3, f); p.needsUpdate = true;
    });
  };
}

function gantry(scene, terr) {
  const p = terr.curve.getPointAt(0.012), t = terr.curve.getTangentAt(0.012), yaw = Math.atan2(t.x, t.z);
  const g = new T.Group(); g.position.copy(p); g.rotation.y = yaw; scene.add(g);
  const steel = new T.MeshStandardMaterial({ color: 0x22252b, metalness: 0.7, roughness: 0.35 });
  for (const s of [-1, 1]) { const post = new T.Mesh(new T.BoxGeometry(1, 11, 1), steel); post.position.set(s * 11.6, 5.5, 0); g.add(post); }
  const banner = new T.MeshStandardMaterial({ map: tex(1024, 96, (c, w, h) => {
    c.fillStyle = '#0b0d12'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff6a1f'; c.fillRect(0, h - 10, w, 10);
    c.font = '900 italic 60px system-ui,sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText('ZONDERTECH  RACING', w / 2, 66);
  }), side: T.DoubleSide, roughness: 0.5 });
  const board = new T.Mesh(new T.BoxGeometry(24, 2.6, 0.5), banner); board.position.y = 11; g.add(board);
  return [...Array(5)].map((_, i) => {
    const bulb = new T.Mesh(new T.SphereGeometry(0.42, 12, 10), new T.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2200, emissiveIntensity: 0.1 }));
    bulb.position.set((i - 2) * 1.5, 9.1, -0.2); g.add(bulb); return bulb;
  });
}

export function buildIsland(scene, { low = false } = {}) {
  const uniforms = { uTime: { value: 0 }, uNight: { value: 0 }, uSunDir: { value: new T.Vector3(-0.4, 0.8, 0.45).normalize() } };
  const glow = [];
  const terr = createTerrain();
  terrainMesh(scene, terr);
  const { road } = roads(scene, terr);

  const sea = new T.Mesh(new T.PlaneGeometry(880, 520, 220, 130).rotateX(-Math.PI / 2), waterMaterial(uniforms, 0x0b5e76, 0x45c4bd, 0.86));
  sea.position.set(0, 0, 20); scene.add(sea);
  const res = new T.Mesh(new T.CircleGeometry(1, 48).rotateX(-Math.PI / 2), waterMaterial(uniforms, 0x145d72, 0x2a8c98, 0.94));
  res.scale.set(140, 1, 76); res.position.set(-30, 25, -300);
  // keep the reservoir inside the slab and behind the dam wall
  const rp = res.geometry.attributes.position;
  for (let i = 0; i < rp.count; i++) rp.setZ(i, clamp(rp.getZ(i), -0.65, 0.72));
  scene.add(res);

  vegetation(scene, terr, uniforms, low);
  city(scene, terr, glow);
  compound(scene);
  const marks = landmarks(scene, terr, uniforms, glow);
  const drive = traffic(scene, terr);
  const fly = flyers(scene);
  const startLights = gantry(scene, terr);

  const { curve, L } = terr;
  const spawnPoint = curve.getPointAt(0), spawnTangent = curve.getTangentAt(0);
  const checkpoints = {
    next: 1, lap: 0, start: 0, lapTime: 0, best: null, total: 2,
    update(pos, now) {
      if (!this.start) this.start = now;
      this.lapTime = now - this.start;
      if (pos.distanceTo(curve.getPointAt(this.next / 8 % 1)) < 26) {
        if (this.next === 0) { this.lap++; this.best = Math.min(this.best ?? Infinity, this.lapTime); this.start = now; }
        this.next = (this.next + 1) % 8;
      }
    },
  };

  let time = 0;
  const animate = (dt) => {
    time += dt; uniforms.uTime.value = time;
    drive(dt); fly(time);
    marks.rigs.forEach((r, i) => { r.rotation.y = Math.sin(time * 0.5 + i * 2) * 1.2; });
    marks.mist.forEach(s => {
      const k = (time * 0.22 + s.userData.o) % 1;
      s.position.set(s.userData.x, 0.5 + k * 13, s.userData.z + k * 8); s.scale.setScalar(5 + k * 16); s.material.opacity = 0.55 * (1 - k);
    });
  };
  const setNight = n => {
    uniforms.uNight.value = n; marks.poolMat.opacity = n * 0.55;
    for (const g of glow) g.m.emissiveIntensity = lerp(g.day || 0, g.night, n);
  };

  return {
    id: 'island', studio: true, curve, road, startLights,
    heightAt: terr.heightAt, surfaceAt: (x, z) => isRed(x, z) ? 'dirt' : 'asphalt',
    spawn: { pos: spawnPoint.clone(), heading: Math.atan2(spawnTangent.x, spawnTangent.z) },
    checkpoints, look: { sun: 2.6, fog: 0 }, mu: 1.04, dry: true, fx: null, motorway: false,
    route: { length: L, halfWidth: ROAD_HALF }, animate, setNight, uniforms,
  };
}

export const track = {
  id: 'island',
  name: 'ZonderTech Island',
  venue: 'OPEN WORLD · COAST · CITY · DIRT · QUARRY · DAM',
  order: -1,
  build: buildIsland,
};
