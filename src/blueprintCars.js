import * as T from 'three';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/*
  Seven SUVs traced from the ZonderTech blueprint sheets.
  Every outline below is in the drawing's own pixel space (1344x756 sheets):
    side  = [x, y] on the SIDE view, nose to the left
    face  = front / rear view read as fractions: u = across (0 centre, 1 = body side), v = height / overall height
  wheels:[frontX, rearX] pins the drawing to the real wheelbase, ground/roof pin the height.
  Local axes: +z forward, y up from the road, x across.
*/
export const BLUEPRINTS = {
  vista: { // Haval Jolion, traced from the Zonda Tec 360 side frame
    wheels: [329, 868], ground: 503, roof: 182, r: 0.35, floor: 450, plan: 0.15, flare: 'black', rim: 'ten', tyre: 'road',
    hull: [[152,434],[140,400],[139,340],[150,322],[182,304],[262,287],[400,275],[470,282],[880,262],[950,258],[994,282],[999,335],[1004,388],[998,422],[946,438],[880,446]],
    cab: [[392,280],[520,203],[562,190],[660,183],[780,186],[870,198],[938,214],[976,262]],
    windows: [[[452,280],[530,215],[592,203],[640,202],[636,275]], [[667,274],[668,201],[742,202],[794,208],[808,268]], [[803,210],[850,214],[891,246],[840,265]]],
    glassFront: [[402,273],[526,204]], glassRear: [[975,252],[930,208]],
    doors: [[432,286,440],[648,276,440],[848,270,390]], handles: [[610,308],[810,298]], mirror: [470,275],
    rails: [565,870,184], spare: null,
  },
  tank300: { // GWM Tank 300
    wheels: [385, 820], ground: 512, roof: 215, r: 0.41, floor: 442, plan: 0.04, flare: 'dark', rim: 'six', tyre: 'at',
    hull: [[262,428],[256,392],[275,384],[277,336],[290,317],[332,308],[440,302],[482,300],[915,300],[929,316],[931,382],[946,390],[946,420],[890,430]],
    cab: [[478,302],[532,233],[552,227],[898,227],[912,237],[919,302]],
    windows: [[[520,306],[522,274],[542,240],[640,239],[637,306]], [[668,238],[782,237],[783,300],[668,302]], [[811,237],[896,238],[900,297],[812,298]]],
    glassFront: [[480,297],[533,238]], glassRear: [[914,296],[906,240]],
    doors: [[483,310,432],[650,308,432],[798,304,392]], handles: [[620,327],[770,324]], mirror: [512,303],
    rails: [592,872,214], spare: { u: 0.0, v: 0.56, r: 0.4, depth: 0.26, round: true }, blackPillars: false,
  },
  cape: { // Chery Tiggo 8 Pro (dealer side photo, mirrored nose-left)
    wheels: [206, 906], ground: 693, roof: 268, r: 0.36, floor: 612, plan: 0.14, flare: 'black', rim: 'dual5', tyre: 'road',
    hull: [[30,600],[17,560],[18,500],[30,452],[80,433],[268,398],[350,392],[1050,368],[1140,385],[1158,450],[1160,560],[1138,590],[1008,610]],
    cab: [[338,392],[440,320],[510,284],[630,270],[880,272],[1028,298],[1078,330],[1128,386]],
    windows: [[[368,385],[430,335],[510,300],[603,300],[590,388],[430,398]], [[631,385],[638,298],[828,298],[840,378]], [[853,298],[958,310],[983,352],[878,370]]],
    glassFront: [[353,388],[488,292]], glassRear: [[1128,378],[1060,305]],
    doors: [[325,398,600],[593,390,600],[883,390,480]], handles: [[551,441],[832,429]], mirror: [393,385],
    rails: [508,1013,270], spare: null,
  },
  hauler: { // GWM Poer double cab
    wheels: [340, 1025], ground: 682, roof: 300, r: 0.39, floor: 592, plan: 0.09, flare: 'paint', rim: 'six', tyre: 'at',
    hull: [[152,582],[148,545],[150,520],[168,480],[173,445],[215,420],[300,405],[420,396],[462,391],[900,392],[915,398],[1228,392],[1246,402],[1250,500],[1240,560],[1180,586],[1100,592]],
    cab: [[420,396],[540,326],[580,308],[700,300],[868,303],[894,312],[914,394]],
    windows: [[[485,399],[522,346],[600,320],[682,318],[680,399]], [[725,318],[855,320],[858,396],[726,399]]],
    glassFront: [[428,392],[548,321]], glassRear: [[908,385],[896,320]],
    doors: [[462,400,585],[703,318,585],[893,398,580]], handles: [[655,436],[848,432]], mirror: [495,395],
    rails: [600,840,302], spare: null,
    sportBar: [[904,312],[962,318],[1018,376],[1176,383],[1176,396],[914,396]],
  },
  summit: { // GWM Tank 700
    wheels: [701, 1094], ground: 697, roof: 437, r: 0.43, floor: 634, plan: 0.07, flare: 'paint', rim: 'six-twin', tyre: 'at',
    hull: [[596,628],[590,612],[590,582],[599,572],[599,545],[612,535],[660,527],[762,512],[800,508],[1150,511],[1186,516],[1196,545],[1199,575],[1200,606],[1190,634],[1150,640]],
    cab: [[772,512],[858,452],[882,446],[1160,446],[1178,456],[1188,516]],
    windows: [[[833,518],[866,470],[885,460],[930,458],[930,518]], [[950,460],[1043,460],[1047,517],[950,518]], [[1064,462],[1150,462],[1155,508],[1070,512]]],
    glassFront: [[786,505],[858,455]], glassRear: [[1183,505],[1174,464]],
    doors: [[812,522,630],[940,522,636],[1056,522,600]], handles: [[910,537],[1044,531]], mirror: [826,505],
    rails: [880,1142,436], spare: { u: -0.03, v: 0.57, r: 0.43, depth: 0.27, round: true },
  },
  swift: { // Chery Tiggo 2 Pro
    wheels: [695, 1083], ground: 672, roof: 429, r: 0.335, floor: 628, plan: 0.16, flare: 'black', rim: 'dual5', tyre: 'road',
    hull: [[580,622],[572,600],[570,575],[577,547],[592,532],[640,516],[730,499],[800,505],[1140,490],[1180,496],[1196,530],[1197,580],[1190,620],[1150,630]],
    cab: [[738,502],[842,443],[900,431],[1000,428],[1085,433],[1126,442],[1112,450],[1178,500]],
    windows: [[[787,503],[850,455],[885,449],[927,448],[930,503]], [[942,447],[1015,447],[1072,456],[1068,495],[942,501]], [[1083,458],[1116,468],[1136,486],[1082,493]]],
    glassFront: [[752,497],[840,447]], glassRear: [[1170,492],[1126,452]],
    doors: [[765,508,618],[936,505,622],[1075,500,590]], handles: [[902,522],[1048,517]], mirror: [786,503],
    rails: [880,1080,429], spare: null,
  },
  ridge: { // Chery Tiggo 7 Pro Max
    wheels: [504, 837], ground: 634, roof: 422, r: 0.355, floor: 599, plan: 0.16, flare: 'black', rim: 'ten', tyre: 'road',
    hull: [[406,594],[397,574],[396,546],[404,524],[420,505],[445,494],[502,482],[570,473],[620,483],[880,470],[915,474],[943,492],[949,520],[948,570],[936,592],[900,601]],
    cab: [[552,475],[628,437],[682,427],[770,425],[850,428],[914,437],[900,446],[940,488]],
    windows: [[[597,480],[642,449],[690,437],[705,437],[700,483]], [[713,437],[800,438],[806,479],[709,485]], [[815,440],[857,447],[884,466],[818,478]]],
    glassFront: [[566,470],[630,439]], glassRear: [[936,483],[914,447]],
    doors: [[568,482,590],[707,488,594],[814,482,560]], handles: [[680,503],[800,498]], mirror: [598,480],
    rails: [680,890,423], spare: null,
  },
  crown: { // Chery Tiggo 9
    wheels: [688, 1070], ground: 671, roof: 431, r: 0.355, floor: 630, plan: 0.13, flare: 'dark', rim: 'turbine', tyre: 'road',
    hull: [[578,626],[568,605],[567,560],[575,542],[592,527],[645,514],[762,500],[830,505],[1140,495],[1185,503],[1206,516],[1207,590],[1196,618],[1160,630]],
    cab: [[762,502],[850,444],[902,432],[990,431],[1095,435],[1160,447],[1166,452],[1142,456],[1186,505]],
    windows: [[[792,501],[860,453],[897,444],[905,443],[903,501]], [[913,443],[1033,446],[1040,498],[913,502]], [[1048,448],[1112,455],[1146,470],[1126,489],[1051,497]]],
    glassFront: [[772,498],[848,449]], glassRear: [[1180,497],[1144,458]],
    doors: [[762,510,620],[908,508,624],[1045,504,590]], handles: [[875,527],[1016,522]], mirror: [794,501],
    rails: [910,1110,431], spare: null,
  },
  pulse: { // iCAUR 03
    wheels: [193, 506], ground: 661, roof: 461, r: 0.37, floor: 624, plan: 0.04, flare: 'dark', rim: 'six', tyre: 'road',
    hull: [[108,614],[106,592],[113,585],[113,544],[120,533],[138,527],[243,521],[290,522],[575,522],[583,540],[585,578],[591,590],[588,614],[560,624]],
    cab: [[245,523],[291,465],[320,461],[560,461],[571,470],[580,522]],
    windows: [[[262,516],[299,473],[370,472],[370,516]], [[378,472],[468,473],[468,516],[378,516]], [[482,479],[540,479],[540,512],[482,512]]],
    glassFront: [[254,517],[290,470]], glassRear: [[577,515],[568,475]],
    doors: [[252,522,612],[373,520,615],[473,520,590]], handles: [[346,541],[450,541]], mirror: [262,517],
    rails: [325,545,458], spare: { u: 0.0, v: 0.54, r: 0.34, depth: 0.2, round: false }, blackPillars: true,
  },
  spark: { // iCAUR V23
    wheels: [741, 1080], ground: 682, roof: 448, r: 0.37, floor: 640, plan: 0.03, flare: 'dark', rim: 'five-broad', tyre: 'at',
    hull: [[662,622],[653,612],[652,595],[667,588],[668,558],[680,550],[705,544],[826,521],[860,522],[1160,522],[1165,545],[1168,590],[1165,622],[1135,638]],
    cab: [[828,522],[862,459],[895,450],[1145,450],[1155,462],[1161,522]],
    windows: [[[837,521],[868,466],[949,465],[949,521]], [[961,465],[1045,465],[1045,520],[961,521]]],
    glassFront: [[836,515],[862,464]], glassRear: [[1158,515],[1150,466]],
    doors: [[826,524,628],[954,524,628],[1058,524,600]], handles: [[920,545],[1030,542]], mirror: [846,515],
    rails: [885,1125,441], spare: { u: -0.3, v: 0.59, r: 0.34, depth: 0.22, round: false },
  },
};
BLUEPRINTS.tank700 = BLUEPRINTS.summit;
// No Rich 6 reference was available: it shares the traced double-cab outline with a different face.
BLUEPRINTS.delta = { ...BLUEPRINTS.hauler, flare: 'black', rim: 'five-broad' };

// ------------------------------------------------------------------ materials
const std = (color, roughness = 0.5, metalness = 0.2, extra = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const M = {
  black: std(0x0b0c0e, 0.55, 0.2),
  gloss: std(0x08090b, 0.12, 0.6),
  clad: std(0x1b1d20, 0.78, 0.08),
  dark: std(0x45484c, 0.6, 0.35),
  glass: new T.MeshPhysicalMaterial({ color: 0x3a4c58, roughness: 0.04, metalness: 0.65, clearcoat: 1, envMapIntensity: 1.3, side: T.DoubleSide }),
  chrome: std(0xeef0f4, 0.1, 1),
  silver: std(0xb9bec4, 0.3, 0.92),
  gun: std(0x4a4e53, 0.35, 0.9),
  tyre: std(0x0e0e10, 0.92, 0),
  led: std(0x111111, 0.3, 0, { emissive: 0xeaf4ff, emissiveIntensity: 3.6 }),
  lens: std(0x8796a4, 0.04, 1),
  tail: std(0x3a0000, 0.22, 0.15, { emissive: 0xd10e05, emissiveIntensity: 1.5 }),
  amber: std(0x522600, 0.3, 0.1, { emissive: 0xff8a10, emissiveIntensity: 1.2 }),
  disc: std(0x6d7176, 0.35, 0.95),
  caliper: std(0xc8141b, 0.35, 0.4),
  line: new T.LineBasicMaterial({ color: 0x24272b, transparent: true, opacity: 0.7 }),
  plate: std(0xf1f1ec, 0.5, 0.1),
};

function add(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
const box = (p, w, h, l, mat, x, y, z) => add(p, new T.BoxGeometry(w, h, l), mat, x, y, z);

/** Rounded slab facing ±z. */
function slab(p, w, h, d, r, mat, x, y, z) {
  const s = new T.Shape(), a = w / 2, b = h / 2, c = Math.min(r, a - 0.001, b - 0.001);
  s.moveTo(-a + c, -b); s.lineTo(a - c, -b); s.quadraticCurveTo(a, -b, a, -b + c); s.lineTo(a, b - c); s.quadraticCurveTo(a, b, a - c, b);
  s.lineTo(-a + c, b); s.quadraticCurveTo(-a, b, -a, b - c); s.lineTo(-a, -b + c); s.quadraticCurveTo(-a, -b, -a + c, -b);
  const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 8 });
  g.translate(0, 0, -d / 2);
  return add(p, g, mat, x, y, z);
}

function densify(pts, step = 0.11) {
  const out = [];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step));
    for (let k = 0; k < n; k++) out.push(new T.Vector2(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n));
  });
  return out;
}

/** Extrude a (z, y) outline across the car, then shape its plan and section. */
function extrude(pts, width, bevel, shapeX) {
  let geo = new T.ExtrudeGeometry(new T.Shape(densify(pts)), {
    depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 5,
  });
  geo.translate(0, 0, -(width - bevel * 2) / 2);
  geo.rotateY(-Math.PI / 2);
  // subdivide the flat caps so the section can curve, then smooth everything but real creases
  geo = new TessellateModifier(0.16, 7).modify(geo);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * shapeX(p.getZ(i), p.getY(i)));
  return toCreasedNormals(geo, 0.62);
}

/** Foremost (+1) or rearmost (-1) z of an outline at height y, so details sit on the skin. */
function edgeZ(pts, y, dir) {
  let best = null;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    if ((p[1] - y) * (q[1] - y) > 0 || p[1] === q[1]) return;
    const z = p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]);
    if (best === null || z * dir > best * dir) best = z;
  });
  if (best !== null) return best;
  return dir > 0 ? Math.max(...pts.map(p => p[0])) : Math.min(...pts.map(p => p[0]));
}

const cache = new Map();
function grilleMat(kind, w, h) {
  const key = kind + w.toFixed(2) + h.toFixed(2);
  if (cache.has(key)) return cache.get(key);
  let map = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#0a0b0d'; g.fillRect(0, 0, 512, 256);
    if (kind === 'diamond') {
      for (let row = 0, y = 12; y < 256; y += 24, row++) for (let x = (row % 2) * 22; x <= 512; x += 44) {
        g.fillStyle = '#e4e8ee'; g.beginPath(); g.moveTo(x, y - 10); g.lineTo(x + 13, y); g.lineTo(x, y + 2); g.lineTo(x - 13, y); g.fill();
        g.fillStyle = '#545a62'; g.beginPath(); g.moveTo(x - 13, y); g.lineTo(x, y + 2); g.lineTo(x + 13, y); g.lineTo(x, y + 11); g.fill();
      }
    } else if (kind === 'vertical') {
      for (let x = 8; x < 512; x += 31) {
        const gr = g.createLinearGradient(x, 0, x + 12, 0);
        gr.addColorStop(0, '#5a6068'); gr.addColorStop(0.5, '#fbfcfd'); gr.addColorStop(1, '#666d75');
        g.fillStyle = gr; g.fillRect(x, 0, 12, 256);
      }
    } else if (kind === 'bars') {
      for (let y = 18; y < 256; y += 58) {
        const gr = g.createLinearGradient(0, y, 0, y + 24);
        gr.addColorStop(0, '#f6f7f9'); gr.addColorStop(1, '#6b7178');
        g.fillStyle = gr; g.fillRect(0, y, 512, 22);
      }
    } else for (let x = 4; x < 512; x += 12) { g.fillStyle = '#9aa0a8'; g.fillRect(x, 0, 4, 256); }
    map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    map.repeat.set(1 / w, 1 / h); map.offset.set(0.5, 0.5);
  }
  const mat = new T.MeshStandardMaterial({ map, color: map ? 0xffffff : 0x222222, roughness: 0.25, metalness: 0.6 });
  cache.set(key, mat);
  return mat;
}

/** Flat polygon (metres, centred) used for grilles and shaped lamps. */
function plate(p, pts, depth, mat, x, y, z) {
  const g = new T.ExtrudeGeometry(new T.Shape(pts.map(([a, b]) => new T.Vector2(a, b))), { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  return add(p, g, mat, x, y, z);
}

// ------------------------------------------------------------------ body
export function blueprintBody(body, spec, paint) {
  const B = BLUEPRINTS[spec.id];
  const L = spec.dimensions.length, W = spec.dimensions.width, H = spec.dimensions.height;
  const half = W / 2;
  const sz = spec.wheelbase / (B.wheels[1] - B.wheels[0]), sy = (H - 0.03) / (B.ground - B.roof);
  const mid = (B.wheels[0] + B.wheels[1]) / 2;
  const zy = ([x, y]) => [(mid - x) * sz, (B.ground - y) * sy];
  const hull = B.hull.map(zy), cab = B.cab.map(zy);
  const floor = (B.ground - B.floor) * sy, R = B.r, archR = R + 0.075;
  const zf = spec.wheelbase / 2, zr = -zf;
  const nose = Math.max(...hull.map(p => p[0])), tail = Math.min(...hull.map(p => p[0]));
  const belt = Math.min(cab[0][1], cab[cab.length - 1][1]);
  const top = Math.max(...cab.map(p => p[1]));

  const plan = z => {
    const f = T.MathUtils.smoothstep(z, nose - (B.plan > 0.1 ? 1.1 : 0.4), nose);
    const r = T.MathUtils.smoothstep(-z, -tail - (B.plan > 0.1 ? 0.8 : 0.3), -tail);
    return 1 - f * f * B.plan - r * r * B.plan * 0.7;
  };
  const flank = (z, y) => {
    const tuck = Math.max(0, 0.6 - y) * 0.1;                      // rocker tuck
    const shoulder = Math.max(0, y - (belt - 0.16)) * 0.22;       // roll into the glasshouse
    const haunch = 0.018 * Math.max(Math.exp(-((z - zf) ** 2) * 5), Math.exp(-((z - zr) ** 2) * 5)) * (y < belt - 0.1 ? 1 : 0);
    return plan(z) * (0.982 - tuck - shoulder + haunch);
  };
  const tumble = (z, y) => plan(z) * (0.935 - Math.max(0, y - belt) / Math.max(0.2, top - belt) * (B.plan > 0.1 ? 0.17 : 0.085));

  // lower body: traced top line + computed wheel-arch cut-outs along the floor
  const a0 = Math.asin(T.MathUtils.clamp((floor - R) / archR, -1, 1));
  const arch = cz => Array.from({ length: 19 }, (_, i) => {
    const a = (Math.PI - a0) + (a0 - (Math.PI - a0)) * i / 18;
    return [cz + Math.cos(a) * archR, R + Math.sin(a) * archR];
  });
  // hull is listed nose-bottom -> over the top -> tail-bottom; close it underneath, tail to nose
  const outline = [...hull, ...arch(zr), ...arch(zf)];
  add(body, extrude(outline, W, 0.12, flank), paint);
  // dark inner wells and underbody so the arches never show daylight
  box(body, W * 0.6, 0.34, L * 0.8, M.black, 0, floor + 0.16, 0);

  // glasshouse
  add(body, extrude(cab, W, 0.09, tumble), paint);

  // side glass, laid exactly on the tumblehome
  for (const s of [-1, 1]) {
    for (const win of B.windows) {
      const pts = densify(win.map(zy), 0.09);
      const shape = new T.Shape(pts);
      for (const [grow, mat, off] of [[1, M.gloss, 0.004], [0, M.glass, 0.01]]) {
        const g = new T.ShapeGeometry(shape);
        const p = g.attributes.position;
        const cz = pts.reduce((a, v) => a + v.x, 0) / pts.length, cy = pts.reduce((a, v) => a + v.y, 0) / pts.length;
        for (let i = 0; i < p.count; i++) {
          let z = p.getX(i), y = p.getY(i);
          if (grow) { z += Math.sign(z - cz) * 0.028; y += Math.sign(y - cy) * 0.028; }
          p.setXYZ(i, s * (tumble(z, y) * half + off), y, z);
        }
        if (s > 0) g.index.array.reverse();
        g.computeVertexNormals();
        add(body, g, mat);
      }
    }
  }
  // windscreen and rear glass
  for (const [pair, dir] of [[B.glassFront, 1], [B.glassRear, -1]]) {
    const [lo, hi] = pair.map(zy);
    const pos = [], idx = [], N = 8, K = 6;
    for (let j = 0; j <= K; j++) {
      const t = j / K, y = lo[1] + (hi[1] - lo[1]) * t;
      const z = edgeZ(cab, y, dir);
      for (let i = 0; i <= N; i++) {
        const u = i / N * 2 - 1;
        pos.push(u * (tumble(z, y) * half - 0.1), y, z + dir * (0.014 - u * u * 0.012));
      }
    }
    for (let j = 0; j < K; j++) for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i, b = a + N + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    add(body, g, M.glass);
  }

  // door shut lines, handles, mirrors, sill
  const skin = (z, y, off = 0.004) => flank(z, y) * half + off;
  const lines = [];
  for (const s of [-1, 1]) {
    for (const [x, y0, y1] of B.doors) {
      const z = (mid - x) * sz;
      for (let i = 0; i < 12; i++) for (const k of [i, i + 1]) {
        const y = (B.ground - (y0 + (y1 - y0) * k / 12)) * sy;
        lines.push(s * skin(z, y), y, z);
      }
    }
    for (const h of B.handles) { const [z, y] = zy(h); box(body, 0.03, 0.035, 0.17, M.chrome, s * skin(z, y, 0.012), y, z); }
    const [mz, my] = zy(B.mirror);
    box(body, 0.2, 0.05, 0.09, M.black, s * (half * 0.95), my, mz + 0.02);
    const cap = add(body, new T.SphereGeometry(0.11, 20, 14), paint, s * (half + 0.1), my + 0.07, mz);
    cap.scale.set(1.25, 0.8, 0.75);
    box(body, 0.2, 0.1, 0.012, M.lens, s * (half + 0.1), my + 0.07, mz - 0.085);
    box(body, 0.17, 0.018, 0.02, M.amber, s * (half + 0.11), my + 0.03, mz + 0.085);
    // rocker cladding and side step
    const run = spec.wheelbase - archR * 2 - 0.04;
    box(body, 0.08, 0.17, run, M.clad, s * (half * 0.94), floor + 0.07, 0);
    if (B.tyre === 'at' || spec.id === 'pulse') box(body, 0.2, 0.045, run, M.gun, s * (half * 0.99), floor - 0.03, 0);
    else box(body, 0.014, 0.03, run, M.silver, s * (half * 0.94 + 0.046), floor + 0.1, 0);
  }
  const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(lines, 3));
  body.add(new T.LineSegments(lg, M.line));

  // wheel-arch flares
  const flareMat = B.flare === 'paint' ? paint : B.flare === 'dark' ? M.dark : M.clad;
  const flareW = B.tyre === 'at' ? 0.17 : 0.12;
  for (const z of [zf, zr]) for (const s of [-1, 1]) {
    const ring = (inner, outer, depth, mat, x) => {
      const sh = new T.Shape(), boxy = B.plan < 0.1;
      const pts = r => boxy
        ? [[-r, -0.08], [-r * 0.86, r * 0.62], [-r * 0.5, r], [r * 0.5, r], [r * 0.86, r * 0.62], [r, -0.08]]
        : Array.from({ length: 19 }, (_, i) => { const a = Math.PI * 1.06 - Math.PI * 1.12 * i / 18; return [Math.cos(a) * r, Math.sin(a) * r]; });
      [...pts(outer), ...pts(inner).reverse()].forEach(([a, b], i) => i ? sh.lineTo(a, b) : sh.moveTo(a, b));
      const g = new T.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 });
      g.translate(0, 0, -depth / 2); g.rotateY(-Math.PI / 2);
      add(body, g, mat, x, R, z);
    };
    ring(archR - 0.04, archR + flareW * 0.62, 0.1, flareMat, s * (skin(z, R + archR, 0) - 0.025));
    ring(archR - 0.03, archR + 0.03, 0.11, M.black, s * (skin(z, R + archR, 0) - 0.02));
  }

  // roof rails / rack
  const [ra, rb, ry] = B.rails;
  const za = (mid - ra) * sz, zb = (mid - rb) * sz, y = (B.ground - ry) * sy;
  for (const s of [-1, 1]) {
    const x = s * tumble(0, top) * half * 0.88;
    box(body, 0.055, 0.04, za - zb, B.tyre === 'at' ? M.black : M.silver, x, y, (za + zb) / 2);
    for (const z of [za - 0.05, (za + zb) / 2, zb + 0.05]) box(body, 0.05, Math.max(0.04, y - top + 0.07), 0.13, M.black, x, (y + top - 0.07) / 2, z);
  }
  if (B.tyre === 'at') for (let i = 0; i < 3; i++) box(body, tumble(0, top) * W * 0.86, 0.025, 0.06, M.black, 0, y - 0.015, za - 0.25 - i * (za - zb - 0.5) / 2);
  // sunroof
  box(body, W * 0.52, 0.012, (za - zb) * (B.tyre === 'at' ? 0.34 : 0.42), M.gloss, 0, top + 0.006, za - (za - zb) * 0.3);
  // shark fin and roof spoiler
  box(body, 0.05, 0.07, 0.22, M.black, 0, top + 0.03, zb + 0.3);
  const [sz1, sy1] = cab[spec.id === 'swift' || spec.id === 'ridge' || spec.id === 'crown' ? cab.length - 3 : cab.length - 2];
  box(body, tumble(sz1, sy1) * W * 0.88, 0.045, 0.2, spec.id === 'summit' ? M.gun : paint, 0, sy1 + 0.005, sz1 + 0.04);

  // wipers
  const [wz, wy] = zy(B.glassFront[0]);
  for (const x of [-0.35, 0.22]) box(body, 0.46, 0.014, 0.02, M.black, x * W * 0.6, wy + 0.06, edgeZ(cab, wy + 0.06, 1) + 0.035);

  // ---------------- faces
  const front = (v, off = 0.012) => edgeZ(hull, v * H, 1) + off;
  const back = (v, off = 0.012) => edgeZ(hull, v * H, -1) - off;
  const X = (u, v = 0.5, z = nose - 0.05) => u * flank(z, v * H) * half;
  const both = fn => { fn(-1); fn(1); };
  const quad = (u0, v0, u1, v1, mat, d = 0.04, r = 0.03, end = 1) => {
    const v = (v0 + v1) / 2, z = end > 0 ? front(v, d / 2 - 0.012) : back(v, d / 2 - 0.012);
    return slab(body, Math.abs(u1 - u0) * half * plan(z), Math.abs(v1 - v0) * H, d, r, mat, (u0 + u1) / 2 * half * plan(z), v * H, z);
  };
  const grille = (pts, kind, v, frame = true) => {
    const m = pts.map(([u, vv]) => [u * half * plan(nose), (vv - v) * H]);
    const w = Math.max(...m.map(p => p[0])) * 2, h = Math.max(...m.map(p => p[1])) - Math.min(...m.map(p => p[1]));
    const z = front(v, 0.03);
    if (frame) plate(body, m.map(([a, b]) => [a * 1.08, b * 1.14]), 0.05, M.chrome, 0, v * H, z - 0.018);
    plate(body, m, 0.05, grilleMat(kind, w, h), 0, v * H, z);
  };
  const badge = (v, z, dir = 1) => {
    add(body, new T.TorusGeometry(0.062, 0.011, 8, 28), M.chrome, 0, v * H, z + dir * 0.004).scale.set(1.5, 0.9, 1);
    for (const s of [-1, 1]) { const b = box(body, 0.012, 0.085, 0.012, M.chrome, s * 0.024, v * H - 0.003, z + dir * 0.006); b.rotation.z = s * 0.52; }
  };
  const numberPlate = (v, end) => box(body, 0.42, 0.11, 0.012, M.plate, 0, v * H, end > 0 ? front(v, 0.075) : back(v, 0.04));

  switch (spec.id) {
    case 'vista': {
      const mouth = [[-0.46, 0.53], [0.46, 0.53], [0.5, 0.45], [0.4, 0.31], [-0.4, 0.31], [-0.5, 0.45]];
      grille(mouth, 'vertical', 0.43);
      badge(0.52, front(0.52, 0.07));
      both(s => {
        quad(s * 0.55, 0.52, s * 0.88, 0.57, M.gloss, 0.07, 0.02);
        quad(s * 0.58, 0.54, s * 0.86, 0.552, M.led, 0.09, 0.002);
        quad(s * 0.66, 0.26, s * 0.9, 0.5, M.gloss, 0.05, 0.09);
        for (let i = 0; i < 5; i++) quad(s * 0.7, 0.3 + i * 0.035, s * 0.84, 0.312 + i * 0.035, M.led, 0.07, 0.003);
        quad(s * 0.64, 0.58, s * 0.93, 0.655, M.tail, 0.05, 0.03, -1);
      });
      quad(-0.52, 0.19, 0.52, 0.27, grilleMat('mesh', 0.9, 0.1));
      quad(-0.6, 0.165, 0.6, 0.185, M.silver, 0.07);
      numberPlate(0.34, 1);
      quad(-0.82, 0.19, 0.82, 0.34, M.clad, 0.05, 0.07, -1);
      numberPlate(0.48, -1);
      break;
    }
    case 'tank300': {
      grille([[-0.5, 0.56], [0.5, 0.56], [0.5, 0.45], [-0.5, 0.45]], 'bars', 0.505);
      box(body, 0.13, 0.13, 0.03, M.chrome, 0, 0.505 * H, front(0.505, 0.065));
      both(s => {
        const x = X(s * 0.7), y = 0.505 * H, z = front(0.505, 0.06);
        add(body, new T.CylinderGeometry(0.14, 0.14, 0.05, 32).rotateX(Math.PI / 2), M.gloss, x, y, z);
        add(body, new T.TorusGeometry(0.11, 0.018, 10, 32), M.led, x, y, z + 0.035);
        add(body, new T.SphereGeometry(0.08, 20, 14), M.lens, x, y, z + 0.02).scale.z = 0.5;
        quad(s * 0.68, 0.3, s * 0.82, 0.34, M.led, 0.16, 0.02);
        quad(s * 0.78, 0.44, s * 0.9, 0.64, M.tail, 0.06, 0.03, -1);
      });
      quad(-0.94, 0.24, 0.94, 0.38, M.clad, 0.2, 0.05);
      quad(-0.5, 0.25, 0.5, 0.32, grilleMat('mesh', 0.9, 0.1), 0.23, 0.01);
      numberPlate(0.36, 1);
      quad(-0.94, 0.25, 0.94, 0.38, M.clad, 0.16, 0.05, -1);
      numberPlate(0.31, -1);
      break;
    }
    case 'cape': {
      grille([[-0.54, 0.52], [0.54, 0.52], [0.62, 0.45], [0.38, 0.3], [-0.38, 0.3], [-0.62, 0.45]], 'diamond', 0.42);
      badge(0.47, front(0.47, 0.07));
      both(s => {
        quad(s * 0.58, 0.53, s * 0.92, 0.575, M.gloss, 0.07, 0.015);
        quad(s * 0.6, 0.556, s * 0.9, 0.566, M.led, 0.09, 0.002);
        quad(s * 0.68, 0.24, s * 0.9, 0.44, M.gloss, 0.05, 0.08);
        quad(s * 0.72, 0.4, s * 0.86, 0.415, M.led, 0.08, 0.003);
        quad(s * 0.52, 0.575, s * 0.93, 0.635, M.tail, 0.05, 0.03, -1);
        quad(s * 0.48, 0.225, s * 0.74, 0.275, M.chrome, 0.05, 0.03, -1);
      });
      quad(-0.5, 0.2, 0.5, 0.27, grilleMat('mesh', 0.9, 0.1));
      quad(-0.52, 0.595, 0.52, 0.612, M.tail, 0.05, 0.004, -1);
      badge(0.6, back(0.6, 0.048), -1);
      numberPlate(0.27, 1);
      quad(-0.84, 0.2, 0.84, 0.33, M.clad, 0.05, 0.07, -1);
      numberPlate(0.45, -1);
      break;
    }
    case 'hauler': case 'delta': {
      const own = spec.id === 'hauler';
      const oval = own
        ? Array.from({ length: 28 }, (_, i) => { const a = i / 28 * Math.PI * 2; return [Math.cos(a) * 0.52, 0.47 + Math.sin(a) * 0.105]; })
        : [[-0.5, 0.57], [0.5, 0.57], [0.44, 0.39], [-0.44, 0.39]];
      grille(oval, own ? 'diamond' : 'bars', own ? 0.47 : 0.48);
      badge(own ? 0.47 : 0.49, front(0.47, 0.075));
      both(s => {
        quad(s * 0.56, 0.52, s * 0.9, 0.575, M.gloss, 0.07, 0.02);
        quad(s * 0.6, 0.545, s * 0.87, 0.558, M.led, 0.09, 0.003);
        quad(s * 0.66, 0.31, s * 0.86, 0.37, M.gloss, 0.08, 0.02);
        quad(s * 0.7, 0.33, s * 0.82, 0.348, M.led, 0.1, 0.003);
        quad(s * 0.82, 0.47, s * 0.95, 0.64, M.tail, 0.05, 0.03, -1);
      });
      quad(-0.94, 0.22, 0.94, 0.33, M.clad, 0.14, 0.04);
      numberPlate(0.34, 1);
      quad(-0.9, 0.23, 0.9, 0.34, M.silver, 0.14, 0.04, -1);
      numberPlate(0.42, -1);
      break;
    }
    case 'summit': {
      grille([[-0.47, 0.585], [0.47, 0.585], [0.45, 0.47], [-0.45, 0.47]], 'bars', 0.527);
      box(body, 0.12, 0.13, 0.03, M.chrome, 0, 0.527 * H, front(0.527, 0.065));
      box(body, 0.04, 0.09, 0.03, M.black, 0, 0.535 * H, front(0.527, 0.08));
      both(s => {
        const x = X(s * 0.68), y = 0.535 * H, z = front(0.535, 0.025);
        slab(body, 0.38, 0.25, 0.06, 0.09, M.gloss, x, y, z);
        add(body, new T.TorusGeometry(0.094, 0.016, 10, 32, Math.PI * 1.75), M.led, x, y, z + 0.04).rotation.z = s > 0 ? -2.3 : -0.8;
        add(body, new T.SphereGeometry(0.06, 20, 12), M.lens, x, y, z + 0.02).scale.z = 0.6;
        quad(s * 0.62, 0.335, s * 0.86, 0.41, M.gloss);
        for (const v of [0.358, 0.388]) quad(s * 0.65, v, s * 0.83, v + 0.012, M.led, 0.056, 0.005);
        box(body, 0.46, 0.035, 0.05, M.led, s * W * 0.2, top + 0.08, front(0.6, 0) - 1.62);
      });
      slab(body, W * 0.66, 0.05, 0.16, 0.02, M.black, 0, top + 0.075, edgeZ(cab, top - 0.04, 1) - 0.1);
      quad(-0.55, 0.335, 0.55, 0.42, grilleMat('mesh', half, 0.16));
      quad(-0.66, 0.17, 0.66, 0.3, M.clad, 0.07, 0.07);
      box(body, 0.5, 0.09, 0.09, M.gun, 0, 0.22 * H, front(0.22, 0.05));
      both(s => box(body, 0.06, 0.06, 0.08, M.chrome, s * 0.13, 0.22 * H, front(0.22, 0.08)));
      box(body, 0.6, 0.045, 0.16, M.black, 0, (B.ground - 520) * sy + 0.005, nose - 1.0);
      numberPlate(0.375, 1);
      both(s => {
        quad(s * 0.72, 0.43, s * 0.9, 0.635, M.tail, 0.05, 0.04, -1);
        quad(s * 0.74, 0.5, s * 0.88, 0.515, M.black, 0.06, 0.003, -1);
        quad(s * 0.66, 0.34, s * 0.88, 0.39, M.tail, 0.05, 0.02, -1);
      });
      quad(-0.86, 0.2, 0.86, 0.3, M.clad, 0.08, 0.06, -1);
      break;
    }
    case 'swift': {
      grille([[-0.46, 0.545], [0.46, 0.545], [0.56, 0.47], [0.38, 0.33], [-0.38, 0.33], [-0.56, 0.47]], 'diamond', 0.44);
      badge(0.5, front(0.5, 0.06));
      both(s => {
        quad(s * 0.5, 0.548, s * 0.86, 0.578, M.gloss, 0.08, 0.01);
        quad(s * 0.52, 0.556, s * 0.84, 0.57, M.led, 0.1, 0.005);
        quad(s * 0.64, 0.24, s * 0.9, 0.43, M.clad, 0.05, 0.1);
        add(body, new T.CylinderGeometry(0.06, 0.06, 0.03, 20).rotateX(Math.PI / 2), M.led, X(s * 0.76, 0.36), 0.37 * H, front(0.37, 0.05));
        quad(s * 0.68, 0.275, s * 0.86, 0.29, M.silver, 0.065, 0.005);
        quad(s * 0.62, 0.615, s * 0.94, 0.7, M.tail, 0.05, 0.05, -1);
        quad(s * 0.5, 0.235, s * 0.74, 0.285, M.chrome, 0.05, 0.03, -1);
        quad(s * 0.52, 0.245, s * 0.72, 0.275, M.black, 0.065, 0.02, -1);
      });
      quad(-0.5, 0.235, 0.5, 0.31, grilleMat('mesh', 0.9, 0.12));
      quad(-0.45, 0.155, 0.45, 0.19, M.silver, 0.07);
      numberPlate(0.285, 1);
      quad(-0.6, 0.645, 0.6, 0.675, M.gloss, 0.04, 0.005, -1);
      badge(0.66, back(0.66, 0.045), -1);
      quad(-0.82, 0.2, 0.82, 0.38, M.clad, 0.05, 0.07, -1);
      numberPlate(0.43, -1);
      break;
    }
    case 'ridge': {
      grille([[-0.52, 0.5], [0.52, 0.5], [0.62, 0.43], [0.36, 0.315], [-0.36, 0.315], [-0.62, 0.43]], 'diamond', 0.41);
      badge(0.455, front(0.455, 0.06));
      both(s => {
        quad(s * 0.57, 0.515, s * 0.91, 0.565, M.gloss, 0.07, 0.015);
        for (let i = 0; i < 4; i++) quad(s * (0.61 + i * 0.07), 0.528, s * (0.655 + i * 0.07), 0.552, M.led, 0.09, 0.004);
        quad(s * 0.66, 0.25, s * 0.86, 0.43, M.gloss, 0.05, 0.08);
        for (const [v, w] of [[0.3, 0.16], [0.335, 0.13], [0.37, 0.1]]) quad(s * 0.69, v, s * (0.69 + w), v + 0.012, M.silver, 0.065, 0.003);
        quad(s * 0.5, 0.575, s * 0.93, 0.63, M.tail, 0.05, 0.03, -1);
        quad(s * 0.5, 0.225, s * 0.76, 0.28, M.chrome, 0.05, 0.03, -1);
        quad(s * 0.53, 0.238, s * 0.73, 0.268, M.black, 0.065, 0.02, -1);
      });
      quad(-0.52, 0.23, 0.52, 0.285, grilleMat('mesh', 0.9, 0.1));
      quad(-0.62, 0.195, 0.62, 0.215, M.silver, 0.07);
      numberPlate(0.275, 1);
      quad(-0.5, 0.59, 0.5, 0.615, M.tail, 0.05, 0.005, -1);
      badge(0.603, back(0.603, 0.048), -1);
      quad(-0.84, 0.2, 0.84, 0.34, M.clad, 0.05, 0.07, -1);
      numberPlate(0.43, -1);
      break;
    }
    case 'crown': {
      const oval = Array.from({ length: 28 }, (_, i) => {
        const a = i / 28 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        return [Math.sign(c) * Math.abs(c) ** 0.6 * 0.55, 0.395 + Math.sign(s) * Math.abs(s) ** 0.7 * 0.118];
      });
      grille(oval, 'vertical', 0.395);
      badge(0.43, front(0.43, 0.062));
      both(s => {
        quad(s * 0.62, 0.505, s * 0.92, 0.55, M.gloss, 0.07, 0.02);
        quad(s * 0.65, 0.533, s * 0.9, 0.542, M.led, 0.09, 0.002);
        for (const u of [0.67, 0.75, 0.83]) quad(s * u, 0.512, s * (u + 0.05), 0.527, M.lens, 0.085, 0.01);
        quad(s * 0.72, 0.22, s * 0.92, 0.42, M.gloss, 0.05, 0.09);
        quad(s * 0.74, 0.25, s * 0.765, 0.4, M.silver, 0.065, 0.005);
        quad(s * 0.48, 0.61, s * 0.92, 0.65, M.tail, 0.05, 0.015, -1);
        quad(s * 0.46, 0.235, s * 0.74, 0.285, M.chrome, 0.05, 0.03, -1);
        quad(s * 0.49, 0.247, s * 0.71, 0.273, M.black, 0.065, 0.02, -1);
      });
      quad(-0.66, 0.19, 0.66, 0.24, grilleMat('mesh', 1.2, 0.1));
      quad(-0.75, 0.155, 0.75, 0.175, M.chrome, 0.06);
      numberPlate(0.255, 1);
      quad(-0.48, 0.618, 0.48, 0.642, M.tail, 0.045, 0.003, -1);
      quad(-0.86, 0.2, 0.86, 0.32, M.clad, 0.05, 0.06, -1);
      numberPlate(0.48, -1);
      break;
    }
    case 'pulse': {
      quad(-0.82, 0.515, 0.82, 0.59, M.gloss, 0.06, 0.02);
      quad(-0.56, 0.53, 0.56, 0.578, grilleMat('fine', 1.1, 0.09), 0.08, 0.005);
      box(body, 0.07, 0.17, 0.03, M.silver, 0, 0.52 * H, front(0.52, 0.07));
      both(s => {
        quad(s * 0.6, 0.548, s * 0.8, 0.566, M.led, 0.09, 0.003);
        quad(s * 0.8, 0.33, s * 0.92, 0.56, M.gloss, 0.07, 0.015);
        quad(s * 0.845, 0.36, s * 0.87, 0.54, M.led, 0.09, 0.005);
        quad(s * 0.64, 0.23, s * 0.84, 0.31, M.clad, 0.08, 0.02);
        quad(s * 0.7, 0.25, s * 0.78, 0.29, M.lens, 0.1, 0.01);
        quad(s * 0.8, 0.37, s * 0.93, 0.66, M.gloss, 0.05, 0.015, -1);
        quad(s * 0.825, 0.4, s * 0.9, 0.63, M.tail, 0.065, 0.01, -1);
        quad(s * 0.72, 0.28, s * 0.82, 0.33, M.tail, 0.07, 0.01, -1);
      });
      quad(-0.92, 0.185, 0.92, 0.345, M.silver, 0.07, 0.04);
      quad(-0.44, 0.205, 0.44, 0.285, grilleMat('mesh', 0.8, 0.14), 0.1, 0.02);
      numberPlate(0.34, 1);
      quad(-0.92, 0.2, 0.92, 0.34, M.silver, 0.08, 0.04, -1);
      numberPlate(0.265, -1);
      break;
    }
    case 'spark': {
      quad(-0.78, 0.39, 0.78, 0.52, M.gloss, 0.08, 0.06);
      quad(-0.33, 0.43, 0.33, 0.48, M.silver, 0.11, 0.015);
      both(s => {
        const x = X(s * 0.55), y = 0.455 * H, z = front(0.455, 0.075);
        add(body, new T.CylinderGeometry(0.12, 0.12, 0.05, 28).rotateX(Math.PI / 2), M.gun, x, y, z);
        add(body, new T.TorusGeometry(0.095, 0.014, 10, 32), M.led, x, y, z + 0.03);
        add(body, new T.SphereGeometry(0.068, 20, 14), M.lens, x, y, z + 0.015).scale.z = 0.5;
        quad(s * 0.66, 0.45, s * 0.76, 0.465, M.led, 0.11, 0.004);
        quad(s * 0.64, 0.285, s * 0.84, 0.325, M.gloss, 0.14, 0.02);
        quad(s * 0.68, 0.295, s * 0.8, 0.315, M.amber, 0.16, 0.008);
        quad(s * 0.7, 0.39, s * 0.93, 0.45, M.gloss, 0.05, 0.015, -1);
        quad(s * 0.72, 0.402, s * 0.91, 0.438, M.tail, 0.065, 0.012, -1);
      });
      quad(-0.9, 0.255, 0.9, 0.355, M.silver, 0.1, 0.03);
      quad(-0.9, 0.17, 0.9, 0.255, M.clad, 0.09, 0.03);
      quad(-0.5, 0.18, 0.5, 0.23, grilleMat('mesh', 0.9, 0.09), 0.11, 0.01);
      numberPlate(0.305, 1);
      quad(-0.93, 0.3, 0.93, 0.37, M.silver, 0.09, 0.03, -1);
      quad(0.12, 0.47, 0.62, 0.54, M.plate, 0.02, 0.01, -1);
      // A-pillar intake blade on the front fender, as drawn
      both(s => { const [z, y] = zy([806, 570]); box(body, 0.025, 0.4, 0.13, M.gloss, s * skin(z, y, 0.008), y, z); });
      break;
    }
  }

  if (B.sportBar) { // moulded sail panel and tonneau behind a pickup cab
    const geo = extrude(B.sportBar.map(zy), W * 0.9, 0.04, z => plan(z));
    add(body, geo, M.clad);
  }

  if (B.spare) {
    const S = B.spare, y = S.v * H, z = back(S.v, S.depth / 2 - 0.02);
    const x = S.u * half;
    if (S.round) {
      add(body, new T.CylinderGeometry(S.r, S.r, S.depth, 48).rotateX(Math.PI / 2), paint, x, y, z);
      add(body, new T.TorusGeometry(S.r - 0.04, 0.012, 8, 48), M.silver, x, y, z - S.depth / 2 - 0.004);
      for (const dy of [-0.18, 0.16]) box(body, S.r * 1.6, 0.008, 0.006, M.silver, x, y + dy, z - S.depth / 2 - 0.004);
      box(body, 0.13, 0.15, 0.02, M.chrome, x, y, z - S.depth / 2 - 0.01);
      box(body, 0.04, 0.1, 0.02, M.black, x, y + 0.01, z - S.depth / 2 - 0.022);
    } else {
      slab(body, S.r * 2, S.r * 1.8, S.depth, 0.11, paint, x, y, z);
      slab(body, S.r * 1.55, S.r * 1.35, 0.03, 0.07, paint, x, y, z - S.depth / 2 - 0.012);
      box(body, 0.06, 0.24, 0.02, M.silver, x, y, z - S.depth / 2 - 0.035);
    }
    box(body, 0.06, 0.3, 0.07, M.chrome, x + S.r + 0.16, y, back(S.v, 0.035));
  }
  // exhaust / tow points and plates common to all
  if (B.tyre === 'at') both(s => box(body, 0.09, 0.09, 0.1, M.caliper, s * W * 0.22, 0.17 * H, back(0.22, 0.02)));
  return { tail, nose };
}

// ------------------------------------------------------------------ wheels
const wheelCache = new Map();
function wheelParts(B) {
  const key = B.rim + B.r;
  if (wheelCache.has(key)) return wheelCache.get(key);
  const r = B.r, at = B.tyre === 'at', w = at ? 0.31 : 0.25, rim = r * (at ? 0.66 : 0.72);
  const lathe = (pts) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), 48).rotateZ(Math.PI / 2);
  const tyre = [lathe([[rim, -w / 2 + 0.02], [rim + 0.02, -w / 2], [r * 0.9, -w / 2 - 0.004], [r * 0.97, -w / 2 + 0.018], [r, -w * 0.3], [r - 0.012, -w * 0.18], [r, -w * 0.14],
    [r, w * 0.14], [r - 0.012, w * 0.18], [r, w * 0.3], [r * 0.97, w / 2 - 0.018], [r * 0.9, w / 2 + 0.004], [rim + 0.02, w / 2], [rim, w / 2 - 0.02]])];
  const blocks = at ? 34 : 56;
  for (let i = 0; i < blocks; i++) for (const s of [-1, 1]) tyre.push(new T.BoxGeometry(w * (at ? 0.3 : 0.22), at ? 0.035 : 0.01, at ? 0.045 : 0.02)
    .rotateY(s * 0.25).translate(s * w * 0.33, r - (at ? 0.006 : 0.002), 0).rotateX((i + (s > 0 ? 0.5 : 0)) / blocks * Math.PI * 2));

  const face = w / 2 - 0.028;
  const bright = [], dark = [];
  const disc = (rad, d, x) => new T.CylinderGeometry(rad, rad, d, 40).rotateZ(Math.PI / 2).translate(x, 0, 0);
  const ring = n => Array.from({ length: n }, (_, i) => i / n * Math.PI * 2);
  const spoke = (a, w0, w1, x = face, off = 0) => {
    const s = new T.Shape();
    s.moveTo(-w0 / 2, rim * 0.16); s.lineTo(w0 / 2, rim * 0.16); s.lineTo(w1 / 2, rim * 0.94); s.lineTo(-w1 / 2, rim * 0.94);
    return new T.ExtrudeGeometry(s, { depth: 0.028, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 })
      .rotateY(Math.PI / 2).translate(x - 0.028, 0, off).rotateX(a);
  };
  dark.push(disc(rim * 0.96, 0.03, face - 0.13));
  bright.push(new T.TorusGeometry(rim * 0.95, 0.019, 10, 48).rotateY(Math.PI / 2).translate(face, 0, 0), disc(rim * 0.23, 0.05, face - 0.015));
  if (B.rim === 'six-twin') for (const a of ring(6)) { bright.push(spoke(a - 0.11, 0.035, 0.05), spoke(a + 0.11, 0.035, 0.05)); dark.push(spoke(a, 0.03, 0.04, face - 0.03)); }
  if (B.rim === 'six') for (const a of ring(6)) { bright.push(spoke(a, 0.055, 0.085)); dark.push(spoke(a + Math.PI / 6, 0.02, 0.025, face - 0.035)); }
  if (B.rim === 'dual5') for (const a of ring(5)) { bright.push(spoke(a - 0.14, 0.028, 0.045), spoke(a + 0.14, 0.028, 0.045)); dark.push(spoke(a, 0.06, 0.085, face - 0.022)); }
  if (B.rim === 'ten') for (const a of ring(5)) bright.push(spoke(a - 0.19, 0.04, 0.052), spoke(a + 0.19, 0.04, 0.052));
  if (B.rim === 'turbine') for (const a of ring(12)) { bright.push(spoke(a, 0.016, 0.06)); dark.push(spoke(a + 0.26, 0.02, 0.05, face - 0.018, 0.02)); }
  if (B.rim === 'five-broad') for (const a of ring(5)) bright.push(spoke(a, 0.075, 0.13));
  for (const a of ring(5)) bright.push(disc(0.012, 0.03, face + 0.012).translate(0, rim * 0.14, 0).rotateX(a + 0.3));
  const merge = list => mergeGeometries(list.map(g => g.index ? g.toNonIndexed() : g));
  const parts = {
    tyre: merge(tyre), bright: merge(bright), dark: merge(dark),
    rotor: merge([disc(rim * 0.72, 0.022, face - 0.09), disc(rim * 0.3, 0.06, face - 0.075)]),
    caliper: new T.BoxGeometry(0.06, rim * 0.5, rim * 0.3).translate(face - 0.085, 0, -rim * 0.56),
    hub: disc(rim * 0.09, 0.06, face),
    brightMat: M.silver,
  };
  wheelCache.set(key, parts);
  return parts;
}

export function blueprintWheel(spin, id, side) {
  const p = wheelParts(BLUEPRINTS[id]);
  const g = new T.Group(); g.rotation.y = side > 0 ? 0 : Math.PI; spin.add(g);
  add(g, p.tyre, M.tyre);
  add(g, p.dark, M.gloss);
  add(g, p.bright, p.brightMat);
  add(g, p.rotor, M.disc);
  add(g, p.hub, M.chrome);
  // caliper stays put while the wheel turns
  const fixed = new T.Group(); fixed.rotation.y = g.rotation.y; spin.parent.add(fixed);
  add(fixed, p.caliper, M.caliper);
}
