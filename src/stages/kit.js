import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ROAD_HALF } from './routes.js';
import dirtUrl from '../textures/dirt.jpg';
import savannaUrl from '../textures/savanna.jpg';
import rockUrl from '../textures/rock.jpg';
import jungleUrl from '../textures/jungle.jpg';
import facadeUrl from '../textures/facade.jpg';

export const { lerp, clamp, smoothstep: S } = T.MathUtils;
export const V = (x, y, z) => new T.Vector3(x, y, z);
export const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return lerp(lerp(hash(ix, iz), hash(ix + 1, iz), u), lerp(hash(ix, iz + 1), hash(ix + 1, iz + 1), u), v);
}
export const fbm = (x, z) => noise(x, z) * 0.57 + noise(x * 2.3, z * 2.3) * 0.28 + noise(x * 5.1, z * 5.1) * 0.15;

const loader = new T.TextureLoader(), texCache = {};
const URLS = { dirt: dirtUrl, savanna: savannaUrl, rock: rockUrl, jungle: jungleUrl, facade: facadeUrl };
export function photo(name) {
  if (!texCache[name]) {
    const t = loader.load(URLS[name]);
    t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 12;
    texCache[name] = t;
  }
  return texCache[name];
}
export function canvas(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 12;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
export const std = (color, roughness = 0.75, metalness = 0.05, extra = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });

/** Vertex-coloured batch: thousands of static props in one draw call. */
export class Batch {
  parts = [];
  add(geo, color, m) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.deleteAttribute('uv'); if (m) g.applyMatrix4(m);
    const c = new T.Color(color), a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; }
    g.setAttribute('color', new T.BufferAttribute(a, 3)); this.parts.push(g);
  }
  mat(x, y, z, ry = 0, rx = 0, rz = 0) { return new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z); }
  box(w, h, d, color, x, y, z, ry = 0, rx = 0, rz = 0) { this.add(new T.BoxGeometry(w, h, d), color, this.mat(x, y, z, ry, rx, rz)); }
  cyl(r, h, color, x, y, z, seg = 10, rTop = r, rx = 0, rz = 0, ry = 0) { this.add(new T.CylinderGeometry(rTop, r, h, seg), color, this.mat(x, y, z, ry, rx, rz)); }
  beam(a, b, w, color) {
    const d = a.distanceTo(b);
    const m = new T.Matrix4().lookAt(a, b, V(0, 1, 0)).setPosition(a.clone().add(b).multiplyScalar(0.5));
    this.add(new T.BoxGeometry(w, w, d), color, m);
  }
  mesh(scene, opts = {}) {
    if (!this.parts.length) return null;
    const m = new T.Mesh(mergeGeometries(this.parts), std(0xffffff, 0.72, 0.1, { vertexColors: true, ...opts }));
    m.castShadow = m.receiveShadow = true; scene.add(m); this.parts.length = 0; return m;
  }
}

export function instanced(scene, geo, mat, list, { shadow = true, tint } = {}) {
  if (!list.length) return null;
  const mesh = new T.InstancedMesh(geo, mat, list.length), o = new T.Object3D(), c = new T.Color();
  list.forEach((p, i) => {
    o.position.set(p.x, p.y, p.z); o.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0);
    o.scale.setScalar(p.s || 1); if (p.sy) o.scale.y *= p.sy; o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    if (tint) { tint(c, hash(i, 7), p); mesh.setColorAt(i, c); }
  });
  mesh.castShadow = shadow; mesh.receiveShadow = true; scene.add(mesh); return mesh;
}

// ------------------------------------------------------------------ terrain + route
export function createRoute(points) {
  const curve = new T.CatmullRomCurve3(points.map(p => V(...p)), true, 'centripetal');
  curve.arcLengthDivisions = 4000; curve.elevated = true;
  const L = curve.getLength(), n = Math.round(L / 2);
  const pts = curve.getSpacedPoints(n); pts.pop();
  const cells = new Map(), CELL = 32;
  pts.forEach((p, i) => {
    const k = Math.floor(p.x / CELL) + ',' + Math.floor(p.z / CELL);
    (cells.get(k) || cells.set(k, []).get(k)).push(i);
  });
  /** Nearest road sample within ~2 cells, height interpolated along the segment. */
  const near = (x, z) => {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    let best = 1e18, bi = -1;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const k of cells.get((cx + i) + ',' + (cz + j)) || []) {
      const d = (pts[k].x - x) ** 2 + (pts[k].z - z) ** 2;
      if (d < best) { best = d; bi = k; }
    }
    if (bi < 0) return { d: 1e9, y: 0, i: -1 };
    let res = { d: Math.sqrt(best), y: pts[bi].y, i: bi };
    for (const j of [bi - 1, bi + 1]) {
      const a = pts[bi], b = pts[(j + pts.length) % pts.length];
      const vx = b.x - a.x, vz = b.z - a.z, t = clamp(((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz), 0, 1);
      const d = Math.hypot(a.x + vx * t - x, a.z + vz * t - z);
      if (d <= res.d) res = { d, y: lerp(a.y, b.y, t), i: bi };
    }
    return res;
  };
  return { curve, L, pts, near };
}

export function createTerrain(route, natural, bounds, step = 4) {
  const bridge = route.pts.map(p => p.y - natural(p.x, p.z) > 5);
  const nx = Math.round((bounds.x1 - bounds.x0) / step), nz = Math.round((bounds.z1 - bounds.z0) / step);
  const heights = new Float32Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = bounds.x0 + i * step, z = bounds.z0 + j * step;
    let y = natural(x, z);
    const r = route.near(x, z);
    if (r.i >= 0 && !bridge[r.i]) y = lerp(r.y - 0.3, y, S(r.d, ROAD_HALF + 4, ROAD_HALF + 18));
    else if (r.i >= 0 && r.d < ROAD_HALF + 4) y = Math.min(y, r.y - 3);
    heights[j * (nx + 1) + i] = y;
  }
  const sample = (x, z) => {
    const u = clamp((x - bounds.x0) / step, 0, nx - 1e-3), v = clamp((z - bounds.z0) / step, 0, nz - 1e-3);
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, w = nx + 1;
    return lerp(lerp(heights[j * w + i], heights[j * w + i + 1], fu), lerp(heights[(j + 1) * w + i], heights[(j + 1) * w + i + 1], fu), fv);
  };
  const heightAt = (x, z) => { const r = route.near(x, z); return r.d < ROAD_HALF + 1.5 ? r.y : sample(x, z); };
  return { ...route, bridge, bounds, step, nx, nz, heights, sample, heightAt };
}

/** Photo-textured terrain: ground A, ground B by weight, triplanar rock on slopes. */
export function terrainMesh(scene, terr, { a, b, blend, tint, scaleA = 0.09, scaleB = 0.07, rockAt = 0.28 }) {
  const { nx, nz, step, bounds, heights } = terr;
  const geo = new T.PlaneGeometry(bounds.x1 - bounds.x0, bounds.z1 - bounds.z0, nx, nz).rotateX(-Math.PI / 2);
  geo.translate((bounds.x0 + bounds.x1) / 2, 0, (bounds.z0 + bounds.z1) / 2);
  const p = geo.attributes.position, w = new Float32Array(p.count), col = new Float32Array(p.count * 3), c = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const ix = i % (nx + 1), iz = Math.floor(i / (nx + 1)), x = bounds.x0 + ix * step, z = bounds.z0 + iz * step, y = heights[iz * (nx + 1) + ix];
    p.setY(i, y);
    w[i] = clamp(blend(x, z, y), 0, 1);
    c.setRGB(1, 1, 1); tint?.(c, x, z, y);
    const v = 0.82 + fbm(x * 0.045, z * 0.045) * 0.36; col.set([c.r * v, c.g * v, c.b * v], i * 3);
  }
  geo.setAttribute('aBlend', new T.BufferAttribute(w, 1)); geo.setAttribute('color', new T.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mat = std(0xffffff, 0.94, 0, { vertexColors: true });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tA: { value: photo(a) }, tB: { value: photo(b) }, tR: { value: photo('rock') } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aBlend; varying float vB; varying vec3 vW; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=aBlend; vW=(modelMatrix*vec4(position,1.)).xyz; vWN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tA,tB,tR; varying float vB; varying vec3 vW; varying vec3 vWN;')
      .replace('#include <map_fragment>', `
        vec3 ga = texture2D(tA, vW.xz*${scaleA.toFixed(3)}).rgb * .7 + texture2D(tA, vW.xz*${(scaleA * 0.17).toFixed(4)}).rgb * .3;
        vec3 gb = texture2D(tB, vW.xz*${scaleB.toFixed(3)}).rgb * .7 + texture2D(tB, vW.zx*${(scaleB * 0.19).toFixed(4)}).rgb * .3;
        vec3 ground = mix(ga, gb, smoothstep(.25,.75, vB + (ga.g-.35)*.5));
        vec3 an = abs(normalize(vWN));
        vec3 rk = texture2D(tR, vW.zy*.032).rgb*an.x/(an.x+an.z+1e-4) + texture2D(tR, vW.xy*.032).rgb*an.z/(an.x+an.z+1e-4);
        diffuseColor.rgb *= mix(ground, rk*1.15, smoothstep(${rockAt.toFixed(2)}, ${(rockAt + 0.16).toFixed(2)}, 1.-an.y));`);
  };
  const m = new T.Mesh(geo, mat); m.receiveShadow = true; m.castShadow = true; scene.add(m); return m;
}

export function samplesOf(curve, n) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const u = (i / n) % 1, p = curve.getPointAt(u), t = curve.getTangentAt(u);
    return { p, t, n: V(t.z, 0, -t.x).normalize(), d: (i / n) * curve.getLength() };
  });
}
/** Flat strip between two lateral offsets (also used for walls: set h for the second edge). */
export function ribbon(samples, from, to, y0, vScale = 12, y1 = y0) {
  const pos = [], uv = [], idx = [];
  samples.forEach((s, i) => {
    pos.push(s.p.x + s.n.x * from, s.p.y + y0, s.p.z + s.n.z * from, s.p.x + s.n.x * to, s.p.y + y1, s.p.z + s.n.z * to);
    uv.push(0, s.d / vScale, 1, s.d / vScale);
    if (i) { const a = i * 2 - 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  if (y0 === y1 && g.attributes.normal.getY(0) < 0) { g.index.array.reverse(); g.computeVertexNormals(); }
  return g;
}

export function road(scene, terr, style) {
  const samples = samplesOf(terr.curve, Math.round(terr.L / 2.5));
  const map = canvas(1024, 1024, (g, W, H) => {
    const dirt = style === 'dirt';
    g.fillStyle = dirt ? '#a5482a' : style === 'quarry' ? '#5d5852' : style === 'bridge' ? '#55555a' : '#48474a'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 60000; i++) {
      const v = hash(i, 3);
      g.fillStyle = dirt ? (v > 0.5 ? 'rgba(220,130,80,.25)' : 'rgba(70,25,12,.25)') : (v > 0.5 ? 'rgba(190,188,185,.09)' : 'rgba(10,10,12,.12)');
      g.beginPath(); g.arc(hash(i, 1) * W, hash(i, 2) * H, 0.8 + v * 2.2, 0, 7); g.fill();
    }
    // tyre tracks polished into the lanes
    for (const x of [0.17, 0.33, 0.67, 0.83]) {
      const gr = g.createLinearGradient((x - 0.055) * W, 0, (x + 0.055) * W, 0), c = dirt ? '60,20,8' : '12,12,14';
      gr.addColorStop(0, `rgba(${c},0)`); gr.addColorStop(0.5, `rgba(${c},${dirt ? 0.26 : 0.28})`); gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr; g.fillRect((x - 0.055) * W, 0, 0.11 * W, H);
      if (dirt) for (let y = 0; y < H; y += 20) { g.strokeStyle = 'rgba(55,18,6,.24)'; g.lineWidth = 6; const cx = x * W + Math.sin(y * 0.012) * 9; g.beginPath(); g.moveTo(cx - 20, y); g.lineTo(cx, y + 9); g.lineTo(cx + 20, y); g.stroke(); }
    }
    const line = (x, color, w, dash) => { g.fillStyle = color; for (let y = 0; y < H; y += dash ? 256 : H) g.fillRect(x * W - w / 2, y, w, dash ? 110 : H); };
    if (style === 'asphalt') { line(0.035, '#e9e6dc', 13); line(0.965, '#e6b23c', 13); line(0.34, '#e9e6dc', 9, true); line(0.66, '#e9e6dc', 9, true); }
    if (style === 'bridge') { line(0.04, '#e9e6dc', 12); line(0.96, '#e9e6dc', 12); line(0.5, '#eabd3a', 12, true); }
    if (style === 'quarry') {
      line(0.05, 'rgba(225,220,205,.55)', 9); line(0.95, 'rgba(225,220,205,.55)', 9);
      g.strokeStyle = 'rgba(8,8,8,.35)'; g.lineWidth = 11;
      for (let i = 0; i < 9; i++) { g.beginPath(); const x = hash(i, 9) * W; g.moveTo(x, 0); g.bezierCurveTo(x + 220 * (hash(i, 4) - 0.5), H * 0.3, x - 260 * (hash(i, 5) - 0.5), H * 0.7, x, H); g.stroke(); }
    }
    if (style !== 'asphalt' && style !== 'bridge') for (const [x0, x1] of [[0, 0.16], [1, 0.84]]) {
      const gr = g.createLinearGradient(x0 * W, 0, x1 * W, 0);
      gr.addColorStop(0, 'rgba(168,75,38,.95)'); gr.addColorStop(1, 'rgba(168,75,38,0)');
      g.fillStyle = gr; g.fillRect(Math.min(x0, x1) * W, 0, 0.16 * W, H);
    }
  });
  const mat = std(0xffffff, style === 'dirt' ? 0.97 : 0.82, 0.04, { map, side: T.DoubleSide });
  if (style === 'dirt') { mat.bumpMap = photo('dirt'); mat.bumpScale = 1.6; }
  const m = new T.Mesh(ribbon(samples, -ROAD_HALF, ROAD_HALF, 0.06, 20), mat);
  m.receiveShadow = true; scene.add(m);
  return { mesh: m, samples };
}

/** Galvanised W-beam guardrail on both verges. */
export function guardrail(scene, samples, sides = [-1, 1], skip) {
  const batch = new Batch(), mat = std(0xc3c9ce, 0.34, 0.85, { side: T.DoubleSide });
  for (const side of sides) {
    const off = side * (ROAD_HALF + 0.6);
    for (const [y0, y1, dx] of [[0.45, 0.62, 0.08], [0.62, 0.79, -0.08]]) {
      const m = new T.Mesh(ribbon(samples, off + (dx > 0 ? 0 : 0.09), off + (dx > 0 ? 0.09 : 0), y0, 4, y1), mat);
      m.castShadow = true; scene.add(m);
    }
    samples.forEach((s, i) => { if (i % 2 === 0 && !skip?.(s.p)) batch.box(0.16, 0.85, 0.16, 0x8f969c, s.p.x + s.n.x * (off + side * 0.16), s.p.y + 0.4, s.p.z + s.n.z * (off + side * 0.16)); });
  }
  batch.mesh(scene, { metalness: 0.7, roughness: 0.4 });
}

// ------------------------------------------------------------------ sky + water
export function skyDome(uniforms) {
  const mat = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position=p.xyww; }',
    fragmentShader: `uniform vec3 uZenith,uHorizon,uSunColor,uSunDir; uniform float uClouds,uTime,uStars; varying vec3 vD;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p*=2.17;a*=.5;}return s;}
      void main(){ vec3 d=normalize(vD); float up=max(d.y,0.);
        vec3 col=mix(uHorizon,uZenith,pow(up,.55));
        float s=max(dot(d,normalize(uSunDir)),0.);
        col+=uSunColor*(pow(s,6.)*.28+pow(s,48.)*.55+smoothstep(.9993,.9997,s)*9.);
        vec2 p=d.xz/(up+.12)*1.6+vec2(uTime*.006,0.);
        float c=smoothstep(1.-uClouds,1.-uClouds+.28,fb(p)) * smoothstep(.015,.14,d.y);
        vec3 cc=mix(vec3(.86,.87,.9),vec3(1.05,1.02,.98),fb(p*2.3))*mix(vec3(1.),uSunColor+.25,.35*s);
        col=mix(col,cc,c*.9);
        col+=vec3(step(.9985,h(floor(d.xz/(up+.2)*420.))))*uStars*up;
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new T.Mesh(new T.SphereGeometry(900, 32, 20), mat); m.frustumCulled = false; m.renderOrder = -10; return m;
}

/** Wave normals, sky reflection, sun glitter path and shoreline foam. */
export function water(scene, terr, uniforms, { y, x0, x1, z0, z1, deep, shallow }) {
  const geo = new T.PlaneGeometry(x1 - x0, z1 - z0, 180, 180).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  const p = geo.attributes.position, depth = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), b = terr.bounds;
    depth[i] = x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1 ? 20 : y - terr.sample(x, z);
  }
  geo.setAttribute('aDepth', new T.BufferAttribute(depth, 1));
  const mat = new T.ShaderMaterial({
    fog: true,
    uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), ...uniforms, uDeep: { value: new T.Color(deep) }, uShallow: { value: new T.Color(shallow) } },
    vertexShader: `#include <fog_pars_vertex>
      attribute float aDepth; varying float vDepth; varying vec3 vW; uniform float uTime;
      void main(){ vDepth=aDepth; vec3 q=position; q.y+=sin(q.x*.11+uTime*1.3)*.16+sin(q.z*.17-uTime)*.12; vW=q;
        vec4 mvPosition=viewMatrix*vec4(q,1.); gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `#include <fog_pars_fragment>
      uniform float uTime; uniform vec3 uDeep,uShallow,uZenith,uHorizon,uSunColor,uSunDir; varying float vDepth; varying vec3 vW;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float wave(vec2 p){return n(p*.14+vec2(uTime*.22,uTime*.13))*.62+n(p*.47-vec2(uTime*.3,-uTime*.21))*.28+n(p*1.6+uTime*.7)*.1;}
      void main(){ vec2 p=vW.xz; float e=.6, c=wave(p);
        vec3 nr=normalize(vec3((c-wave(p+vec2(e,0.)))*1.6,1.,(c-wave(p+vec2(0.,e)))*1.6));
        vec3 v=normalize(cameraPosition-vW), r=reflect(-v,nr); r.y=abs(r.y);
        float f=.04+.96*pow(1.-max(dot(v,nr),0.),5.);
        vec3 sky=mix(uHorizon,uZenith,pow(r.y,.5));
        vec3 body=mix(uShallow,uDeep,smoothstep(0.,7.,vDepth));
        vec3 col=mix(body,sky,clamp(f*1.25,0.,.92));
        float s=max(dot(r,normalize(uSunDir)),0.);
        col+=uSunColor*(pow(s,380.)*7.+pow(s,40.)*.5);
        float shore=1.-smoothstep(0.,2.6,vDepth);
        float surf=smoothstep(.55,.95,sin(vDepth*2.3+uTime*2.1+n(p*.2)*5.))*(1.-smoothstep(1.,4.5,vDepth));
        col=mix(col,vec3(.95,.97,.98),clamp((shore*.8+surf*.75)*(.45+n(p*1.3+uTime)*.8),0.,1.));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  Object.assign(mat.uniforms, uniforms);
  const m = new T.Mesh(geo, mat); scene.add(m); return m;
}

/** Layered ridge silhouettes that close every horizon. */
export function horizon(scene, { radius = 620, height = 70, color, flat = false, y = -4, cx = 0, cz = 0, from = 0, to = Math.PI * 2 }) {
  const N = 220, pos = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const a = from + (to - from) * i / N;
    let h = fbm(i * 0.075 + radius, radius * 0.01) ** 2 * height * 2.1;
    if (flat) h = Math.min(h, height * (noise(i * 0.04, 5) > 0.5 ? 0.62 : 0.3));
    const x = cx + Math.cos(a) * radius, z = cz + Math.sin(a) * radius;
    pos.push(x, y, z, x, y + 4 + h, z);
    if (i) { const k = i * 2 - 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  scene.add(new T.Mesh(g, new T.MeshBasicMaterial({ color, side: T.DoubleSide })));
}
