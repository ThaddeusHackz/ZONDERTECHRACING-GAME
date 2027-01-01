import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ROUTES, type RouteId, type SkyId } from './data';
import { glowTexture } from './vehicles';

export const HW = 12;
export const N = 1000;

export const THEMES = {
  sunset: { top: 0x24185c, hor: 0xff7a3c, sun: 0xffc27a, sunDir: [-.6, .22, .77], sunI: 2.8, hemiS: 0xff9d7a, hemiG: 0x3a2038, hemiI: 1.1, fog: 0xb4584f, fogD: .0022, exp: 1.0, lamps: .55, rough: .48, stars: .25, cloud: .55, bloom: .55, ground: 0x7a3f28 },
  night: { top: 0x020416, hor: 0x2a1458, sun: 0x9fb8ff, sunDir: [.4, .6, -.5], sunI: .8, hemiS: 0x4658b0, hemiG: 0x1a0b26, hemiI: .9, fog: 0x120a2c, fogD: .0032, exp: 1.1, lamps: 1, rough: .22, stars: 1, cloud: .2, bloom: .85, ground: 0x171222 },
  day: { top: 0x1565c9, hor: 0xbfe4ff, sun: 0xfff4dc, sunDir: [.45, .8, .35], sunI: 3.0, hemiS: 0xcfe8ff, hemiG: 0x8a5a3a, hemiI: 1.1, fog: 0xbcd8ee, fogD: .0013, exp: .9, lamps: 0, rough: .82, stars: 0, cloud: .5, bloom: .18, ground: 0xa85e38 },
  storm: { top: 0x0a1018, hor: 0x46586a, sun: 0xa8c0d8, sunDir: [-.3, .7, .4], sunI: 1.0, hemiS: 0x8aa6c0, hemiG: 0x20262c, hemiI: 1.2, fog: 0x34424f, fogD: .0048, exp: 1.05, lamps: .9, rough: .12, stars: 0, cloud: 1, bloom: .6, ground: 0x3c2a22 },
} as const;

export interface Sample { p: THREE.Vector3; t: THREE.Vector3; r: THREE.Vector3; curve: number }
export interface Track { s: Sample[]; length: number; step: number }

export function makeTrack(route: RouteId): Track {
  const cfg = {
    motorway: { R: 430, a: [.2, 3, .5], b: [.07, 5, 2], sx: 1.35, hill: 6 },
    tema: { R: 370, a: [.16, 4, 1.2], b: [.1, 6, .3], sx: 1.15, hill: 3 },
    coastal: { R: 340, a: [.2, 5, .2], b: [.09, 8, 1.4], sx: 1, hill: 9 },
  }[route];
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < 40; i++) {
    const q = i / 40 * Math.PI * 2;
    const rad = cfg.R * (1 + cfg.a[0] * Math.sin(q * cfg.a[1] + cfg.a[2]) + cfg.b[0] * Math.sin(q * cfg.b[1] + cfg.b[2]));
    const y = cfg.hill * Math.pow(Math.max(0, Math.sin(q * 3 - 1)), 2);
    pts.push(new THREE.Vector3(Math.cos(q) * rad * cfg.sx, y, Math.sin(q) * rad));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  curve.arcLengthDivisions = 3000;
  const length = curve.getLength();
  const s: Sample[] = [];
  for (let i = 0; i < N; i++) {
    const p = curve.getPointAt(i / N), t = curve.getTangentAt(i / N);
    const r = new THREE.Vector3(-t.z, 0, t.x).normalize();
    s.push({ p, t, r, curve: 0 });
  }
  for (let i = 0; i < N; i++) {
    const a = s[i].t, b = s[(i + 6) % N].t;
    let d = Math.atan2(b.x, b.z) - Math.atan2(a.x, a.z);
    d = Math.atan2(Math.sin(d), Math.cos(d));
    s[i].curve = d / (6 * length / N); // + = left turn
  }
  return { s, length, step: length / N };
}

export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Strip following the track between two lateral offsets / heights. */
function ribbon(tr: Track, o0: number, o1: number, h0: number, h1: number, vScale: number) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const { p, r } = tr.s[i % N];
    pos.push(p.x + r.x * o0, p.y + h0, p.z + r.z * o0, p.x + r.x * o1, p.y + h1, p.z + r.z * o1);
    const v = i * tr.step / vScale;
    uv.push(0, v, 1, v);
    if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const skyMaterial = (th: (typeof THEMES)[SkyId]) => new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: {
    top: { value: new THREE.Color(th.top) }, hor: { value: new THREE.Color(th.hor) }, sunC: { value: new THREE.Color(th.sun) },
    sunDir: { value: new THREE.Vector3(...th.sunDir).normalize() }, stars: { value: th.stars }, cloud: { value: th.cloud },
    time: { value: 0 }, flash: { value: 0 },
  },
  vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
    uniform vec3 top,hor,sunC,sunDir; uniform float stars,cloud,time,flash; varying vec3 vD;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p*=2.1;a*=.5;}return s;}
    void main(){
      vec3 d=normalize(vD); float y=max(d.y,0.);
      vec3 col=mix(hor,top,pow(y,.45));
      float s=max(dot(d,sunDir),0.);
      col+=sunC*(pow(s,900.)*6.+pow(s,40.)*.45+pow(s,6.)*.15)*(1.-cloud*.5*step(.9,cloud));
      vec3 sp=floor(d*260.); float st=step(.9975,h(sp.xy+sp.z*17.));
      col+=st*stars*y*(1.5+sin(time*3.+sp.x));
      vec2 uv=d.xz/(d.y+.18);
      float c=smoothstep(.45,.85,fbm(uv*1.4+time*.015))*cloud*smoothstep(0.,.18,d.y);
      col=mix(col,mix(hor*1.2,sunC*.8,pow(s,3.))*.85,c*.75);
      col+=flash*(.4+c)*vec3(.7,.8,1.);
      gl_FragColor=vec4(col,1.);
    }`,
});

export function buildWorld(renderer: THREE.WebGLRenderer, route: RouteId, sky: SkyId, low: boolean) {
  const th = THEMES[sky];
  const scene = new THREE.Scene();
  const track = makeTrack(route);
  const routeInfo = ROUTES.find(r => r.id === route)!;
  scene.fog = new THREE.FogExp2(th.fog, th.fogD);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // sky + reflections
  const skyMat = skyMaterial(th);
  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 20), skyMat);
  skyMesh.frustumCulled = false;
  scene.add(skyMesh);
  {
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat));
    const panel = (c: number, i: number, x: number, y: number, z: number, w: number, h: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
    };
    const night = th.lamps > .7;
    panel(night ? 0xff2ea6 : 0xffe2c0, night ? 5 : 2, -40, 10, 0, 60, 5);
    panel(night ? 0x20d8ff : 0xcfe6ff, night ? 5 : 2, 40, 16, 0, 60, 5);
    panel(0xffffff, 1.5, 0, 50, 0, 20, 60);
    panel(th.ground, .6, 0, -20, 0, 200, 200);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, .02).texture;
    scene.environmentIntensity = sky === 'day' ? .7 : .85;
    pm.dispose();
  }

  const hemi = new THREE.HemisphereLight(th.hemiS, th.hemiG, th.hemiI);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(th.sun, th.sunI);
  const sunOff = new THREE.Vector3(...th.sunDir).normalize().multiplyScalar(120);
  sun.castShadow = !low;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 10, far: 300 });
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .04;
  scene.add(sun, sun.target);

  // ground
  const groundTex = canvasTex(256, 256, g => {
    g.fillStyle = '#ddd'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3000; i++) { const v = 150 + rnd() * 105 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 3, 2 + rnd() * 3); }
  }, true);
  groundTex.repeat.set(260, 260);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3200, 3200), new THREE.MeshStandardMaterial({ color: th.ground, map: groundTex, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -.35; ground.receiveShadow = true;
  scene.add(ground);

  // road
  const roadTex = canvasTex(1024, 1024, g => {
    g.fillStyle = '#2b2d33'; g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 16000; i++) { const v = 25 + rnd() * 50 | 0; g.fillStyle = `rgb(${v},${v},${v + 4})`; g.fillRect(rnd() * 1024, rnd() * 1024, 3, 3); }
    g.fillStyle = 'rgba(0,0,0,.22)';
    [.22, .42, .58, .78].forEach(x => g.fillRect(x * 1024 - 22, 0, 44, 1024));
    g.fillStyle = '#e8edf2'; g.fillRect(1024 - 40, 0, 14, 1024);
    g.fillStyle = '#ffc61a'; g.fillRect(26, 0, 14, 1024);
    g.fillStyle = '#e8edf2';
    [1 / 3, 2 / 3].forEach(x => { g.fillRect(x * 1024 - 6, 60, 12, 380); g.fillRect(x * 1024 - 6, 572, 12, 380); });
  }, true);
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: th.rough, metalness: sky === 'storm' || sky === 'night' ? .45 : .1, side: THREE.DoubleSide });
  const road = new THREE.Mesh(ribbon(track, -HW, HW, 0, 0, 24), roadMat);
  road.receiveShadow = true;
  scene.add(road);

  const curbTex = canvasTex(32, 64, g => { g.fillStyle = '#e5231b'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#eee'; g.fillRect(0, 32, 32, 32); }, true);
  const curbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: .6, side: THREE.DoubleSide });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x8d939c, roughness: .6, metalness: .3, side: THREE.DoubleSide });
  const neonL = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff1f8f).multiplyScalar(.4 + th.lamps * 2.2), side: THREE.DoubleSide });
  const neonR = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x12d6ff).multiplyScalar(.4 + th.lamps * 2.2), side: THREE.DoubleSide });
  [-1, 1].forEach(sd => {
    scene.add(new THREE.Mesh(ribbon(track, sd * HW, sd * (HW + 1.2), .03, .05, 6), curbMat));
    const wall = new THREE.Mesh(ribbon(track, sd * (HW + 1.3), sd * (HW + 1.35), -.4, .9, 6), wallMat);
    wall.receiveShadow = true;
    scene.add(wall, new THREE.Mesh(ribbon(track, sd * (HW + 1.34), sd * (HW + 1.4), .92, 1.05, 6), sd < 0 ? neonL : neonR));
    scene.add(new THREE.Mesh(ribbon(track, sd * (HW + 1.35), sd * (HW + 9), -.1, -1.5 - 0, 8), new THREE.MeshStandardMaterial({ color: th.ground, roughness: 1, side: THREE.DoubleSide })));
  });

  // helpers
  const coarse = track.s.filter((_, i) => i % 4 === 0);
  const maxX = Math.max(...track.s.map(s => s.p.x));
  const clear = (x: number, z: number, d: number) => coarse.every(s => (s.p.x - x) ** 2 + (s.p.z - z) ** 2 > d * d);
  const sea = route === 'coastal' ? maxX + 45 : route === 'tema' ? maxX + 70 : Infinity;
  const dummy = new THREE.Object3D();
  const instanced = (geo: THREE.BufferGeometry, mat: THREE.Material, list: { x: number; y: number; z: number; ry?: number; sx?: number; sy?: number; sz?: number; c?: number }[], shadow = false) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((o, i) => {
      dummy.position.set(o.x, o.y, o.z);
      dummy.rotation.set(0, o.ry ?? 0, 0);
      dummy.scale.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      if (o.c !== undefined) m.setColorAt(i, new THREE.Color(o.c));
    });
    m.castShadow = shadow;
    scene.add(m);
    return m;
  };
  const beside = (i: number, off: number) => {
    const s = track.s[((i % N) + N) % N];
    return { x: s.p.x + s.r.x * off, y: s.p.y, z: s.p.z + s.r.z * off, ry: Math.atan2(s.t.x, s.t.z) };
  };

  // street lamps
  const poles: ReturnType<typeof beside>[] = [], heads: ReturnType<typeof beside>[] = [], pools: ReturnType<typeof beside>[] = [];
  for (let i = 10; i < N; i += 14) {
    const sd = (i / 14 | 0) % 2 ? 1 : -1;
    const b = beside(i, sd * (HW + 2.4));
    b.ry += sd > 0 ? 0 : Math.PI; // arm (+x local) points to road
    poles.push(b);
    heads.push({ ...beside(i, sd * (HW - 1.2)), y: b.y + 9 });
    pools.push({ ...beside(i, sd * (HW - 4)), y: b.y + .08 });
  }
  const pole = new THREE.CylinderGeometry(.1, .18, 9.2, 8); pole.translate(0, 4.6, 0);
  const arm = new THREE.BoxGeometry(3.8, .12, .12); arm.translate(1.8, 9.15, 0);
  instanced(mergeGeometries([pole, arm]), wallMat, poles);
  const lampColor = new THREE.Color(sky === 'night' ? 0xffc48a : 0xffd9a0);
  instanced(new THREE.BoxGeometry(.6, .16, 1), new THREE.MeshBasicMaterial({ color: lampColor.clone().multiplyScalar(.6 + th.lamps * 4) }), heads);
  if (th.lamps > 0) {
    const poolGeo = new THREE.PlaneGeometry(16, 22); poolGeo.rotateX(-Math.PI / 2);
    instanced(poolGeo, new THREE.MeshBasicMaterial({ map: glowTexture(), color: lampColor, transparent: true, opacity: .34 * th.lamps, blending: THREE.AdditiveBlending, depthWrite: false }), pools);
    const pg = new THREE.BufferGeometry().setFromPoints(heads.map(h => new THREE.Vector3(h.x, h.y - .2, h.z)));
    scene.add(new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTexture(), color: lampColor, size: 7, transparent: true, opacity: th.lamps * .8, blending: THREE.AdditiveBlending, depthWrite: false })));
  }

  // palms
  {
    const trunk: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) {
      const c = new THREE.CylinderGeometry(.22 - i * .018, .26 - i * .018, 1.35, 7);
      c.translate(i * i * .035, .65 + i * 1.3, 0); trunk.push(c);
    }
    const leaves: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 9; k++) {
      const g = new THREE.PlaneGeometry(4.6, 1.3, 8, 2);
      g.rotateX(-Math.PI / 2); g.translate(2.3, 0, 0);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) / 4.6;
        p.setZ(i, p.getZ(i) * (1 - u * .9));
        p.setY(i, Math.sin(u * 2.3) * 1.2 - u * u * 1.6 - Math.abs(p.getZ(i)) * .4);
      }
      g.rotateY(k * Math.PI * 2 / 9 + (k % 2) * .2);
      g.translate(1.26, 7.9, 0); g.computeVertexNormals(); leaves.push(g);
    }
    const list: { x: number; y: number; z: number; ry: number; sx: number; sy: number; sz: number }[] = [];
    for (let k = 0; k < 900 && list.length < (low ? 140 : 320); k++) {
      const b = beside(rnd() * N | 0, (rnd() < .5 ? -1 : 1) * (HW + 5 + rnd() * 26));
      if (!clear(b.x, b.z, HW + 4) || b.x > sea - 4) continue;
      const s = .8 + rnd() * .55;
      list.push({ x: b.x, y: -.4, z: b.z, ry: rnd() * 6.3, sx: s, sy: s, sz: s });
    }
    instanced(mergeGeometries(trunk), new THREE.MeshStandardMaterial({ color: 0x6b4a30, roughness: 1 }), list, true);
    instanced(mergeGeometries(leaves), new THREE.MeshStandardMaterial({ color: 0x2c8a3a, roughness: .8, side: THREE.DoubleSide }), list, true);
  }

  // city
  {
    const win = canvasTex(128, 256, g => {
      g.fillStyle = '#000'; g.fillRect(0, 0, 128, 256);
      const cols = ['#ffd58a', '#8fe4ff', '#fff2d0', '#ff7ac8'];
      for (let y = 8; y < 250; y += 16) for (let x = 6; x < 122; x += 15) {
        g.fillStyle = rnd() < .5 ? cols[rnd() * 4 | 0] : '#0a0c12'; g.fillRect(x, y, 9, 9);
      }
    });
    const bmat = new THREE.MeshStandardMaterial({ roughness: .5, metalness: .3, emissive: 0xffffff, emissiveMap: win, emissiveIntensity: th.lamps * 1.4, map: sky === 'day' ? win : null });
    if (sky === 'day') { bmat.emissiveMap = null; bmat.emissive.set(0); bmat.map = canvasTex(64, 128, g => { g.fillStyle = '#eee'; g.fillRect(0, 0, 64, 128); g.fillStyle = '#4a6c88'; for (let y = 4; y < 124; y += 10) g.fillRect(3, y, 58, 5); }); }
    const colors = sky === 'night' ? [0x232a44, 0x2e2244, 0x18303c] : [0xd9c8a8, 0xb86b4b, 0x8aa0b4, 0xe8e0d0, 0x5a7a8a];
    const list: Parameters<typeof instanced>[2] = [];
    const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, .5, 0);
    for (let k = 0; k < 1500 && list.length < (low ? 120 : 280); k++) {
      const far = rnd() < .45;
      const b = beside(rnd() * N | 0, (rnd() < .5 ? -1 : 1) * (HW + (far ? 70 + rnd() * 160 : 34 + rnd() * 30)));
      const sx = 9 + rnd() * 15, sz = 9 + rnd() * 15;
      if (!clear(b.x, b.z, HW + 24) || b.x > sea - 15) continue;
      const tall = route === 'tema' ? .5 : route === 'coastal' ? .65 : 1;
      list.push({ x: b.x, y: -.4, z: b.z, ry: b.ry, sx, sz, sy: (6 + rnd() * rnd() * (far ? 75 : 26)) * tall, c: colors[rnd() * colors.length | 0] });
    }
    instanced(box, bmat, list);
  }

  // roadside kiosks
  {
    const list: Parameters<typeof instanced>[2] = [], roofs: Parameters<typeof instanced>[2] = [];
    for (let i = 30; i < N; i += 23) {
      const b = beside(i, (rnd() < .5 ? -1 : 1) * (HW + 7));
      if (!clear(b.x, b.z, HW + 5) || b.x > sea - 6) continue;
      const c = [0xffc400, 0x0a9d58, 0xd93025, 0x1a73e8][rnd() * 4 | 0];
      list.push({ ...b, y: 1, c });
      roofs.push({ ...b, y: 2.5 });
    }
    instanced(new THREE.BoxGeometry(2.6, 2.6, 3.4), new THREE.MeshStandardMaterial({ roughness: .7 }), list, true);
    instanced(new THREE.BoxGeometry(3.6, .2, 4.4), new THREE.MeshStandardMaterial({ color: 0x9a4a3a, roughness: .6, metalness: .4 }), roofs, true);
  }

  // harbour containers & cranes
  if (route === 'tema') {
    const list: Parameters<typeof instanced>[2] = [];
    for (let k = 0; k < 500 && list.length < 220; k++) {
      const b = beside(rnd() * N | 0, (rnd() < .5 ? -1 : 1) * (HW + 12 + rnd() * 14));
      if (!clear(b.x, b.z, HW + 10) || b.x > sea - 6) continue;
      const stack = 1 + (rnd() * 3 | 0);
      for (let j = 0; j < stack; j++) list.push({ x: b.x, z: b.z, ry: b.ry, y: .95 + j * 2.65, c: [0xc0392b, 0x2471a3, 0x229954, 0xd68910, 0x7d3c98][rnd() * 5 | 0] });
    }
    const ridged = canvasTex(64, 32, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 32); g.fillStyle = '#aaa'; for (let x = 0; x < 64; x += 8) g.fillRect(x, 0, 4, 32); });
    instanced(new THREE.BoxGeometry(2.5, 2.6, 6.2), new THREE.MeshStandardMaterial({ map: ridged, roughness: .5, metalness: .4 }), list, true);
    const parts = [[-9, 20, 0, 1.6, 40, 1.6], [9, 20, 0, 1.6, 40, 1.6], [0, 40, 0, 20, 2, 3], [18, 43, 0, 60, 2, 2], [0, 48, 0, 1, 12, 1]].map(([x, y, z, w, h, d]) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; });
    const cranes = [-260, -130, 0, 130, 260].map(z => ({ x: sea + 8, y: 0, z, ry: 0 }));
    instanced(mergeGeometries(parts), new THREE.MeshStandardMaterial({ color: 0xf2a900, roughness: .5, metalness: .5 }), cranes);
    const lp = new THREE.BufferGeometry().setFromPoints(cranes.flatMap(c => [new THREE.Vector3(c.x + 46, 44, c.z), new THREE.Vector3(c.x, 55, c.z)]));
    scene.add(new THREE.Points(lp, new THREE.PointsMaterial({ map: glowTexture(), color: 0xff2020, size: 12, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));
  }

  // ocean
  let seaMat: THREE.MeshStandardMaterial | null = null;
  const seaTime = { value: 0 };
  if (sea < Infinity) {
    seaMat = new THREE.MeshStandardMaterial({ color: sky === 'night' ? 0x081a38 : 0x0b5a78, roughness: .12, metalness: .75 });
    seaMat.onBeforeCompile = sh => {
      sh.uniforms.uTime = seaTime;
      sh.fragmentShader = 'uniform float uTime;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
         vec2 wp = -vViewPosition.xz;
         vec2 q = (inverse(viewMatrix) * vec4(-vViewPosition,1.)).xz;
         vec3 wn = vec3(sin(q.x*.31+uTime*1.7)+sin(q.y*.23+q.x*.11+uTime), 9., sin(q.y*.37-uTime*1.3)+sin((q.x+q.y)*.19+uTime*.8));
         normal = normalize((viewMatrix*vec4(normalize(wn),0.)).xyz);`);
    };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1400, 3200), seaMat);
    m.rotation.x = -Math.PI / 2; m.position.set(sea + 700, -.2, 0);
    scene.add(m);
  }

  // distant ridge
  {
    const g = new THREE.CylinderGeometry(1150, 1150, 90, 120, 1, true);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { const a = Math.atan2(p.getZ(i), p.getX(i)); p.setY(i, 10 + Math.sin(a * 7) * 25 + Math.sin(a * 17) * 14 + Math.sin(a * 37) * 6); }
    const ridge = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(th.fog).multiplyScalar(.55), side: THREE.BackSide, fog: false }));
    ridge.position.y = 20; scene.add(ridge);
  }

  // signs + billboards
  const sign = (text: string, bg: string, fg: string, w = 768, h = 144) => canvasTex(w, h, g => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = text.split('\n');
    lines.forEach((l, i) => { g.font = `italic 900 ${i ? h * .2 : h / (lines.length + 1.2)}px system-ui,sans-serif`; g.fillText(l, w / 2, h * (i + 1) / (lines.length + 1), w - 50); });
  });
  const gantry = (i: number, tex: THREE.Texture) => {
    const g = new THREE.Group();
    [-1, 1].forEach(sd => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(.5, 9, .5), wallMat);
      p.position.set(sd * (HW + 2), 4.5, 0); g.add(p);
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2 * HW + 4.5, .5, .5), wallMat); beam.position.y = 9; g.add(beam);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.7), new THREE.MeshBasicMaterial({ map: tex }));
    panel.position.set(0, 8.2, -.3); panel.rotation.y = Math.PI; g.add(panel);
    const b = beside(i, 0); g.position.set(b.x, b.y, b.z); g.rotation.y = b.ry;
    scene.add(g); return g;
  };
  routeInfo.signs.forEach((t, k) => gantry(110 + k * 190, sign(t, '#006244', '#fff')));
  const start = gantry(2, sign('ZONDERTECH RACING\nACCRA – TEMA · N1', '#0b0f1a', '#ff4a2a'));
  const startLights = [-2, -1, 0, 1, 2].map(k => {
    const m = new THREE.MeshBasicMaterial({ color: 0x220000 });
    const l = new THREE.Mesh(new THREE.SphereGeometry(.34, 16, 10), m);
    l.position.set(k * 1.1, 6.4, -.4); start.add(l); return m;
  });
  const checker = canvasTex(256, 32, g => { for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * 16, y * 16, 16, 16); } });
  const line = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, 3), new THREE.MeshBasicMaterial({ map: checker, polygonOffset: true, polygonOffsetFactor: -2 }));
  line.rotation.x = -Math.PI / 2; line.position.set(0, .04, 0); start.add(line);

  const ads = [['ZONDERTECH\nBUILD FASTER', '#ff3b1f', '#fff'], ['CHERY TIGGO 9\nFLAGSHIP POWER', '#07132b', '#7fe0ff'], ['iCAUR 03\nPURE ELECTRIC', '#04241f', '#47ffc7'], ['GWM TANK 300\nGO ANYWHERE', '#2a1c05', '#ffc83d'], ['AKWAABA\nDRIVE TO TEMA', '#006b3f', '#fcd116'], ['SINOTRUK HOWO\nHEAVY DUTY', '#510b0b', '#fff']];
  ads.forEach(([t, bg, fg], k) => {
    const i = 60 + k * 160, sd = k % 2 ? 1 : -1, b = beside(i, sd * (HW + 9));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(13, 6), new THREE.MeshBasicMaterial({ map: sign(t, bg, fg, 768, 356), side: THREE.DoubleSide, color: new THREE.Color(1, 1, 1).multiplyScalar(1 + th.lamps * .35) }));
    m.position.set(b.x, b.y + 6.5, b.z); m.rotation.y = b.ry + Math.PI + sd * .45; scene.add(m);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(.4, 4, .4), wallMat); leg.position.set(b.x, b.y + 1.8, b.z); scene.add(leg);
  });

  // light tunnel: pulsing neon arches
  const arches: THREE.MeshBasicMaterial[] = [];
  const archGeo = new THREE.TorusGeometry(HW + 2, .22, 8, 40, Math.PI);
  for (let k = 0; k < 16; k++) {
    const m = new THREE.MeshBasicMaterial();
    const a = new THREE.Mesh(archGeo, m);
    const b = beside(560 + k * 6, 0);
    a.position.set(b.x, b.y, b.z); a.rotation.y = b.ry; a.scale.y = .72;
    scene.add(a); arches.push(m);
  }

  // boost pads & ramps
  const padTex = canvasTex(128, 256, g => {
    g.strokeStyle = '#4ff6ff'; g.lineWidth = 22;
    for (let y = 20; y < 256; y += 70) { g.beginPath(); g.moveTo(10, y + 45); g.lineTo(64, y); g.lineTo(118, y + 45); g.stroke(); }
  }, true);
  const padMat = new THREE.MeshBasicMaterial({ map: padTex, color: new THREE.Color(1.8, 2.2, 2.4), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, side: THREE.DoubleSide });
  const pads = [[90, -5], [270, 4], [455, 0], [700, -4], [880, 5]].map(([i, off]) => {
    const g = new THREE.PlaneGeometry(4.5, 9); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, padMat); const b = beside(i, off);
    m.position.set(b.x, b.y + .09, b.z); m.rotation.y = b.ry + Math.PI; scene.add(m);
    return { i, off };
  });
  const rampMat = new THREE.MeshStandardMaterial({ color: 0xffb000, roughness: .4, metalness: .5, side: THREE.DoubleSide });
  const ramps = [[175, 5], [380, -5], [790, 0]].map(([i, off]) => {
    const s = new THREE.Shape(); s.moveTo(-4, 0); s.lineTo(3, 0); s.lineTo(3, 1.5); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 6, bevelEnabled: false });
    g.translate(0, 0, -3); g.rotateY(-Math.PI / 2);
    const m = new THREE.Mesh(g, rampMat); const b = beside(i, off);
    m.position.set(b.x, b.y, b.z); m.rotation.y = b.ry; m.castShadow = true; scene.add(m);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(6, .12, .2), neonR); lip.position.set(0, 1.55, 3); m.add(lip);
    return { i, off };
  });

  // searchlights
  const beams: THREE.Mesh[] = [];
  if (th.lamps > .5) {
    const g = new THREE.CylinderGeometry(14, .6, 260, 16, 1, true); g.translate(0, 130, 0);
    for (let k = 0; k < 6; k++) {
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: [0x3355ff, 0xff22aa, 0x22ddff][k % 3], transparent: true, opacity: .055, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      const b = beside(k * 166 + 40, (k % 2 ? 1 : -1) * 80); m.position.set(b.x, 0, b.z); scene.add(m); beams.push(m);
    }
  }

  let flash = 0;
  const col = new THREE.Color();
  return {
    scene, track, pads, ramps, startLights, theme: th,
    update(time: number, dt: number, cam: THREE.Vector3, focus: THREE.Vector3, onThunder: () => void) {
      skyMesh.position.copy(cam);
      skyMat.uniforms.time.value = time;
      seaTime.value = time;
      padTex.offset.y = -time * 1.6;
      sun.position.copy(focus).add(sunOff);
      sun.target.position.copy(focus);
      arches.forEach((m, k) => m.color.copy(col.setHSL((time * .25 + k * .06) % 1, 1, .55)).multiplyScalar(.6 + th.lamps * 1.6 + Math.max(0, Math.sin(time * 8 - k * .8)) * 1.4));
      beams.forEach((b, k) => { b.rotation.z = Math.sin(time * .5 + k) * .6; b.rotation.x = Math.cos(time * .37 + k * 2) * .5; });
      if (sky === 'storm') {
        if (Math.random() < dt * .14) { flash = 1; setTimeout(onThunder, 500 + Math.random() * 900); }
        flash = Math.max(0, flash - dt * 3.5);
        const f = flash * (.5 + .5 * Math.sin(time * 60));
        skyMat.uniforms.flash.value = f;
        hemi.intensity = th.hemiI + f * 5;
      }
    },
  };
}

export type World = ReturnType<typeof buildWorld>;
