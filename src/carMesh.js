import * as THREE from 'three';
import { HERO_STYLE, heroBody, heroWheel } from './heroCars.js';
import { BLUEPRINTS, blueprintBody, blueprintWheel } from './blueprintCars.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
// Procedural vehicle visuals. Passenger cars use carBody/pickupBody; heavy kinds use heavyBody.
// Shapes are generic placeholders for each vehicle type, not OEM-faithful models.
// If spec.model points to a licensed .glb it replaces the procedural body.
const M = {
  carbon: new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.4, metalness: 0.3 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x0d141c, roughness: 0.03, metalness: 0.2, clearcoat: 1 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 1, roughness: 0.12 }),
  steel: new THREE.MeshStandardMaterial({ color: 0xcfd6dc, metalness: 0.9, roughness: 0.25 }),
  head: new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 6, color: 0x000000 }),
  tail: new THREE.MeshStandardMaterial({ emissive: 0xff1100, emissiveIntensity: 3, color: 0x000000 }),
  tyre: new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 0.9 }),
  rim: new THREE.MeshStandardMaterial({ color: 0xc8c8c8, metalness: 1, roughness: 0.2 })
};
// Kinds drawn by heavyBody(). Everything else is a passenger car or pickup.
const HEAVY = new Set(['tipper', 'tractor', 'mixer', 'tanker', 'box', 'bus', 'excavator', 'dozer', 'loader', 'grader', 'roller', 'backhoe']);
function box(parent, w, h, l, mat, x, y, z) {
  const r = Math.min(0.12, Math.min(w, h, l) * 0.3);
  const m = new THREE.Mesh(r > 0.02 ? new RoundedBoxGeometry(w, h, l, 2, r) : new THREE.BoxGeometry(w, h, l), mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m;
}
function carBody(body, spec, paint) {
  const lift = spec.lift || 0;
  const shape = new THREE.Shape();
  shape.moveTo(-2.3, 0.25); shape.lineTo(2.25, 0.25); shape.quadraticCurveTo(2.45, 0.35, 2.3, 0.6);
  const roof = spec.kind === 'hyper' ? 1.1 : spec.kind === 'sport' ? 1.2 : 1.32;
  shape.quadraticCurveTo(1.2, 0.85, 0.5, roof); shape.quadraticCurveTo(-0.5, roof + 0.12, -1.4, roof - 0.15);
  shape.quadraticCurveTo(-2.3, 0.95, -2.35, 0.7); shape.lineTo(-2.3, 0.25);
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 1.9, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.15, bevelSegments: 6, curveSegments: 24 }), paint);
  hull.geometry.center(); hull.rotation.y = -Math.PI / 2; hull.position.y = 0.65 + lift; hull.castShadow = true; body.add(hull);
  const cabin = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.glass);
  cabin.scale.set(0.8, roof - 0.65, 1.4); cabin.position.set(0, 1.0 + lift, -0.1); body.add(cabin);
  if (spec.wing) { box(body, 2.0, 0.05, 0.4, M.carbon, 0, 1.35, -2.1); [-0.7, 0.7].forEach(x => box(body, 0.05, 0.35, 0.2, M.carbon, x, 1.15, -2.05)); }
  if (spec.kind === 'muscle') { box(body, 0.7, 0.18, 1.0, M.carbon, 0, 1.12, 1.2); box(body, 1.9, 0.08, 0.25, M.carbon, 0, 1.1, -2.25); }
  if (spec.kind === 'rally') { box(body, 1.6, 0.06, 1.4, M.carbon, 0, 1.75 + lift - 0.2, -0.3); box(body, 1.2, 0.12, 0.1, M.head, 0, 1.62 + lift - 0.2, 0.45); box(body, 2.2, 0.3, 4.6, M.carbon, 0, 0.45 + lift * 0.5, 0); }
  [-0.7, 0.7].forEach(x => { box(body, 0.4, 0.06, 0.05, M.head, x, 0.75 + lift, 2.4); box(body, 0.5, 0.07, 0.05, M.tail, x, 0.85 + lift, -2.42); });
}
function pickupBody(body, paint) {
  box(body, 2.0, 0.75, 5.4, paint, 0, 0.95, 0.1);
  box(body, 1.95, 0.9, 2.0, paint, 0, 1.75, 0.55);
  box(body, 1.85, 0.6, 0.05, M.glass, 0, 1.85, 1.56);
  box(body, 1.97, 0.45, 1.6, M.glass, 0, 1.85, 0.55).scale.set(1.0, 1, 0.98);
  [-0.96, 0.96].forEach(x => box(body, 0.08, 0.45, 2.3, paint, x, 1.55, -1.5));
  box(body, 1.95, 0.45, 0.08, paint, 0, 1.55, -2.62);
  box(body, 1.4, 0.4, 0.05, M.chrome, 0, 1.0, 2.82);
  box(body, 2.1, 0.22, 0.25, M.chrome, 0, 0.62, 2.85);
  [-0.75, 0.75].forEach(x => { box(body, 0.35, 0.15, 0.05, M.head, x, 1.15, 2.83); box(body, 0.12, 0.4, 0.05, M.tail, x * 1.25, 1.4, -2.67); });
}
// Road trucks: shaped cab-over at the nose, load behind it. Local +z is forward, as for the passenger bodies.
function cyl(parent, r, len, mat, x, y, z, axis = 'x', seg = 24) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  if (axis === 'x') m.rotation.z = Math.PI / 2; else if (axis === 'z') m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m;
}
/** Extrude a side outline ([z, y] points) across the truck with rounded edges. */
function profile(parent, pts, width, mat, bevel = 0.09) {
  const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 4 });
  g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function roadTruckBody(body, spec, paint) {
  const { length: L, width: W, height: H } = spec.dimensions;
  const nose = L / 2, tail = -L / 2, rearFace = tail + 0.1;
  const cabLen = Math.min(2.2, L * 0.28), cabBack = nose - cabLen;
  const low = H < 3.2;
  const cabBottom = low ? 0.75 : 1.15, cabTop = H * (low ? 0.88 : 0.92), cabH = cabTop - cabBottom;
  const belt = cabBottom + cabH * 0.46, brow = cabTop - cabH * 0.17;
  const rearZ = spec.axles[spec.axles.length - 1].z;
  [-1, 1].forEach(s => box(body, 0.14, 0.26, L * 0.94, M.carbon, s * W * 0.2, 0.85, 0));
  profile(body, [[cabBack, cabBottom], [nose - 0.08, cabBottom], [nose, cabBottom + 0.25], [nose, belt], [nose - 0.22, brow], [nose - 0.38, cabTop], [cabBack + 0.08, cabTop], [cabBack, cabTop - 0.15]], W * 0.94, paint, 0.14);
  // raked windscreen, side glass, visor, grille and lamps
  const screen = box(body, W * 0.84, Math.hypot(brow - belt, 0.22) * 0.9, 0.04, M.glass, 0, (belt + brow) / 2, nose - 0.095);
  screen.rotation.x = -Math.atan2(0.22, brow - belt);
  box(body, W * 0.9, 0.08, 0.36, M.carbon, 0, brow + 0.08, nose - 0.2);
  box(body, W * 0.62, cabH * 0.3, 0.05, M.carbon, 0, cabBottom + cabH * 0.25, nose + 0.01);
  for (let i = 0; i < 4; i++) box(body, W * 0.56, 0.035, 0.05, M.chrome, 0, cabBottom + cabH * (0.14 + i * 0.072), nose + 0.035);
  box(body, W * 0.3, 0.07, 0.05, M.chrome, 0, belt - 0.12, nose + 0.03);
  box(body, W * 0.97, 0.3, 0.34, M.carbon, 0, cabBottom - 0.08, nose - 0.08);
  [-1, 1].forEach(s => {
    box(body, 0.34, 0.16, 0.06, M.head, s * W * 0.37, cabBottom - 0.06, nose + 0.1);
    box(body, 0.04, brow - belt - 0.08, cabLen * 0.52, M.glass, s * W * 0.472, (belt + brow) / 2, nose - cabLen * 0.5);
    box(body, 0.02, cabH * 0.8, 0.03, M.carbon, s * W * 0.473, cabBottom + cabH * 0.45, nose - cabLen * 0.82);
    box(body, 0.05, 0.05, 0.22, M.chrome, s * W * 0.485, belt - 0.15, nose - cabLen * 0.7);
    box(body, 0.22, 0.05, 0.05, M.carbon, s * (W * 0.47 + 0.14), brow - 0.15, nose - 0.25);
    box(body, 0.1, 0.52, 0.2, M.carbon, s * (W * 0.47 + 0.25), brow - 0.4, nose - 0.25);
    box(body, 0.14, 0.09, 0.1, M.head, s * W * 0.22, cabTop + 0.02, nose - 0.45);
  });
  // mudguards, mudflaps, saddle tank and air tanks
  spec.axles.forEach(ax => [-1, 1].forEach(s => {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(ax.r + 0.1, 0.07, 6, 20, Math.PI * 0.9), M.carbon);
    arc.rotation.y = Math.PI / 2; arc.rotateZ(Math.PI * 0.05); arc.scale.z = 2.6; arc.position.set(s * (ax.track + 0.1), ax.r, ax.z); body.add(arc);
  }));
  [-1, 1].forEach(s => box(body, 0.42, 0.5, 0.04, M.carbon, s * W * 0.36, 0.58, rearZ - 0.78));
  const midZ = (cabBack + rearZ) / 2;
  if (cabBack - rearZ > 2) {
    cyl(body, 0.34, Math.min(1.3, (cabBack - rearZ) * 0.35), M.steel, W * 0.36, 0.72, midZ + 0.25, 'z');
    cyl(body, 0.16, 0.9, M.carbon, -W * 0.34, 0.7, midZ + 0.25, 'z');
  }
  box(body, W * 0.9, 0.2, 0.16, M.carbon, 0, 0.7, rearFace - 0.03);
  [-1, 1].forEach(s => box(body, 0.3, 0.18, 0.05, M.tail, s * W * 0.37, 0.88, rearFace - 0.08));
  if (!low) {
    const stackH = H - 0.9;
    cyl(body, 0.09, stackH, M.chrome, W * 0.43, 0.9 + stackH / 2, cabBack - 0.08, 'y', 14);
  }
  const loadFront = cabBack - 0.15, loadLen = loadFront - rearFace, loadZ = (loadFront + rearFace) / 2;
  switch (spec.kind) {
    case 'tipper': {
      const floorY = 1.25, wallH = 1.1;
      box(body, W * 0.9, 0.12, loadLen, M.carbon, 0, floorY, loadZ);
      [-1, 1].forEach(s => {
        box(body, 0.1, wallH, loadLen, paint, s * W * 0.45, floorY + wallH / 2, loadZ);
        box(body, 0.16, 0.1, loadLen, M.carbon, s * W * 0.46, floorY + wallH, loadZ);
        for (let z = rearFace + 0.25; z < loadFront; z += 0.75) box(body, 0.07, wallH, 0.12, paint, s * (W * 0.45 + 0.07), floorY + wallH / 2, z);
      });
      box(body, W * 0.9, wallH, 0.1, paint, 0, floorY + wallH / 2, rearFace);
      box(body, W * 0.9, wallH, 0.1, paint, 0, floorY + wallH / 2, loadFront);
      break;
    }
    case 'box': {
      if (spec.id === 'forland-l5') {
        box(body, W * 0.95, 0.15, loadLen, M.carbon, 0, 1.3, loadZ);
        [-1, 1].forEach(s => box(body, 0.06, 0.35, loadLen, paint, s * W * 0.47, 1.55, loadZ));
      } else {
        const boxBottom = 1.1, boxH = H - boxBottom - 0.1;
        box(body, W * 0.96, boxH, loadLen, paint, 0, boxBottom + boxH / 2, loadZ);
        for (let z = rearFace + 0.3; z < loadFront; z += 0.55) [-1, 1].forEach(s => box(body, 0.03, boxH * 0.88, 0.07, M.steel, s * W * 0.485, boxBottom + boxH / 2, z));
        [-0.33, -0.04, 0.04, 0.33].forEach(x => cyl(body, 0.018, boxH * 0.86, M.chrome, x * W, boxBottom + boxH / 2, rearFace - 0.02, 'y', 8));
      }
      break;
    }
    case 'mixer': {
      const drumLen = loadLen - 0.2;
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.2, drumLen, 28), paint);
      drum.rotation.x = Math.PI / 2; drum.position.set(0, 2.0, loadZ); drum.castShadow = true; body.add(drum);
      box(body, W * 0.5, 0.6, drumLen * 0.8, M.carbon, 0, 1.2, loadZ);
      break;
    }
    case 'tanker': {
      const R = 1.0, tankLen = loadLen - 0.2;
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(R, R, tankLen, 32), M.steel);
      tank.rotation.x = Math.PI / 2; tank.position.set(0, 1.1 + R, loadZ); tank.castShadow = true; body.add(tank);
      for (let i = 0; i < 4; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(R + 0.02, 0.04, 8, 32), paint);
        ring.position.set(0, 1.1 + R, loadZ - tankLen / 2 + 0.4 + i * (tankLen - 0.8) / 3); body.add(ring);
      }
      box(body, 0.6, 0.2, 0.6, M.chrome, 0, 1.1 + 2 * R + 0.05, loadZ);
      break;
    }
    case 'tractor':
      // Bare unit: fifth-wheel plate just ahead of the rear axle.
      box(body, W * 0.6, 0.1, 0.7, M.carbon, 0, 1.2, rearZ + 0.8);
      break;
  }
}
// Coach bus: long glazed body, windscreen at the nose.
function coachBody(body, spec, paint) {
  const { length: L, width: W, height: H } = spec.dimensions;
  const len = L - 0.6, floor = 0.9, top = H * 0.92, h = top - floor, front = len / 2;
  box(body, W * 0.96, h, len, paint, 0, floor + h / 2, 0);
  [-1, 1].forEach(s => {
    box(body, 0.04, h * 0.42, len * 0.82, M.glass, s * (W * 0.48 + 0.01), floor + h * 0.62, 0);
    box(body, 0.2, 0.3, 0.05, M.tail, s * W * 0.36, floor + 0.6, -front - 0.02);
    box(body, 0.3, 0.18, 0.05, M.head, s * W * 0.36, floor + 0.35, front + 0.02);
  });
  box(body, 0.04, h * 0.75, 0.8, M.glass, W * 0.48 + 0.01, floor + h * 0.42, front - 0.5);
  box(body, W * 0.86, h * 0.6, 0.05, M.glass, 0, floor + h * 0.55, front + 0.01);
  box(body, W * 0.5, 0.18, 0.05, M.head, 0, top - 0.25, front + 0.02);
  box(body, W * 0.7, 0.3, 0.1, M.carbon, 0, floor + 0.12, front + 0.03);
}
// Tracked running gear: two track units either side of the centreline.
function trackUnits(body, spec, trackLen) {
  const { width: W } = spec.dimensions;
  [-1, 1].forEach(s => box(body, 0.6, 0.8, trackLen, M.carbon, s * (W / 2 - 0.3), 0.4, 0));
}
// Crawler excavator: tracked house with counterweight at the tail and a boom forward.
function excavatorBody(body, spec, paint) {
  const { length: L, width: W } = spec.dimensions;
  const tail = -L / 2;
  trackUnits(body, spec, spec.wheelbase + 1.0);
  box(body, W * 0.9, 0.35, 3.4, paint, 0, 1.0, -1.2);
  box(body, W * 0.92, 1.3, 1.5, M.carbon, 0, 1.6, tail + 0.75);
  box(body, W * 0.85, 1.0, 1.9, paint, 0, 1.7, -2.55);
  box(body, 1.5, 1.5, 1.6, paint, 0.7, 2.2, -0.8);
  box(body, 1.3, 0.9, 0.05, M.glass, 0.7, 2.35, 0.01);
  const arm = new THREE.Group(); arm.position.set(0.5, 1.6, -0.5); arm.rotation.x = -0.2; body.add(arm);
  box(arm, 0.55, 0.6, 4.0, paint, 0, 0, 2.0);
  const stick = new THREE.Group(); stick.position.set(0, 0, 4.0); stick.rotation.x = 0.95; arm.add(stick);
  box(stick, 0.42, 0.42, 2.3, paint, 0, 0, 1.15);
  box(stick, 0.9, 0.7, 0.6, M.carbon, 0, -0.2, 2.45);
}
// Crawler bulldozer: deck and cab over the tracks, blade and ripper.
function dozerBody(body, spec, paint) {
  const { length: L, width: W } = spec.dimensions;
  const front = L / 2;
  trackUnits(body, spec, spec.wheelbase + 0.9);
  box(body, W * 0.7, 0.7, 3.2, paint, 0, 1.15, -0.4);
  box(body, 1.6, 1.6, 1.5, paint, 0, 2.3, -1.9);
  box(body, 1.4, 0.9, 0.05, M.glass, 0, 2.4, -1.14);
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.2, 12), M.chrome);
  stack.position.set(1.0, 2.6, -2.2); body.add(stack);
  [-1, 1].forEach(s => box(body, 0.22, 0.22, 1.4, M.steel, s * 1.0, 1.0, 1.9));
  const blade = box(body, W * 0.98, 1.5, 0.3, paint, 0, 1.25, front - 0.4);
  blade.rotation.x = -0.15;
  box(body, 0.12, 1.0, 0.12, M.steel, 0, 1.4, -front + 0.2);
}
// Articulated wheel loader: rear frame with cab and hood, front frame with lift arms and bucket.
function loaderBody(body, spec, paint) {
  const { length: L, width: W } = spec.dimensions;
  const nose = L / 2;
  box(body, W * 0.86, 1.0, 3.0, paint, 0, 1.55, -2.4);
  box(body, W * 0.8, 0.8, 2.2, paint, 0, 2.45, -3.0);
  box(body, W * 0.7, 1.4, 1.6, paint, 0, 2.7, -1.2);
  box(body, W * 0.6, 0.9, 0.05, M.glass, 0, 2.8, -0.38);
  box(body, W * 0.5, 0.6, 0.5, M.carbon, 0, 1.3, 0);
  box(body, W * 0.92, 1.1, 2.0, paint, 0, 1.45, 1.7);
  [-1, 1].forEach(s => {
    box(body, 0.18, 0.18, 2.0, M.steel, s * 0.9, 1.9, 3.2);
    box(body, 0.3, 0.2, 0.05, M.head, s * 1.1, 1.9, 2.72);
    box(body, 0.2, 0.3, 0.05, M.tail, s * 0.9, 1.6, -4.2);
  });
  box(body, W * 0.98, 1.0, 0.8, M.steel, 0, 0.75, nose - 0.4);
}
// Tandem motor grader: long frame, cab at the rear, moldboard blade at the front.
function graderBody(body, spec, paint) {
  const { length: L, width: W, height: H } = spec.dimensions;
  const nose = L / 2;
  box(body, W * 0.5, 0.5, L * 0.8, M.carbon, 0, 0.95, 0.1);
  box(body, W * 0.72, 1.1, 2.4, paint, 0, 1.75, 0.2);
  box(body, W * 0.65, 0.65, 1.5, M.carbon, 0, 1.5, -2.3);
  box(body, W * 0.7, 1.3, 1.5, paint, 0, 2.5, -2.3);
  box(body, W * 0.6, 0.9, 0.05, M.glass, 0, 2.6, -1.53);
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, H - 1.2, 12), M.chrome);
  stack.position.set(W * 0.4, 1.2 + (H - 1.2) / 2, -1.8); body.add(stack);
  box(body, 0.16, 0.16, 1.0, M.steel, 0, 0.85, 3.9);
  const blade = box(body, 3.4, 0.6, 0.14, paint, 0, 0.95, nose - 0.3);
  blade.rotation.y = 0.2;
  [-1, 1].forEach(s => box(body, 0.25, 0.2, 0.05, M.tail, s * W * 0.33, 2.0, -3.08));
}
// Single-drum road roller: drums at both axles, canopy on posts.
function rollerBody(body, spec, paint) {
  const { width: W } = spec.dimensions;
  const front = spec.axles[0].z, back = spec.axles[spec.axles.length - 1].z;
  const drumW = W * 0.98;
  const fd = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, drumW, 36), paint);
  fd.rotation.z = Math.PI / 2; fd.position.set(0, 0.85, front); fd.castShadow = true; body.add(fd);
  const rd = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, drumW, 36), paint);
  rd.rotation.z = Math.PI / 2; rd.position.set(0, 0.8, back); rd.castShadow = true; body.add(rd);
  box(body, W * 0.7, 0.6, 2.8, paint, 0, 1.45, 0);
  box(body, W * 0.85, 0.12, 2.2, paint, 0, 3.05, -0.3);
  [-1, 1].forEach(s => [-1.3, 0.7].forEach(z => box(body, 0.08, 1.25, 0.08, M.carbon, s * W * 0.4, 2.4, z)));
  box(body, W * 0.6, 0.9, 1.2, paint, 0, 1.9, -2.2);
}
// Backhoe loader: 4WD chassis, cab, front bucket and a rear dig arm.
function backhoeBody(body, spec, paint) {
  const { width: W } = spec.dimensions;
  box(body, W * 0.8, 0.5, 4.4, M.carbon, 0, 0.85, -0.5);
  box(body, W * 0.85, 0.5, 1.5, M.carbon, 0, 1.35, -0.5);
  box(body, W * 0.8, 1.0, 1.6, paint, 0, 1.6, 1.2);
  box(body, W * 0.85, 1.4, 1.5, paint, 0, 2.3, -0.5);
  box(body, W * 0.6, 0.9, 0.05, M.glass, 0, 2.5, 0.26);
  [-1, 1].forEach(s => {
    box(body, 0.18, 0.18, 1.8, M.steel, s * 0.8, 1.35, 1.9);
    box(body, 0.2, 0.25, 1.2, M.carbon, s * 0.9, 0.45, -2.3);
  });
  box(body, W * 0.95, 0.7, 0.7, M.steel, 0, 0.65, 2.6);
  const arm = new THREE.Group(); arm.position.set(0, 1.7, -1.4); arm.rotation.x = -0.35; body.add(arm);
  box(arm, 0.28, 0.3, 2.6, paint, 0, 0, -1.3);
  box(arm, 0.7, 0.6, 0.5, M.carbon, 0, 0, -2.75);
}
function heavyBody(body, spec, paint) {
  switch (spec.kind) {
    case 'bus': return coachBody(body, spec, paint);
    case 'excavator': return excavatorBody(body, spec, paint);
    case 'dozer': return dozerBody(body, spec, paint);
    case 'loader': return loaderBody(body, spec, paint);
    case 'grader': return graderBody(body, spec, paint);
    case 'roller': return rollerBody(body, spec, paint);
    case 'backhoe': return backhoeBody(body, spec, paint);
    default: return roadTruckBody(body, spec, paint);
  }
}
/** One mesh per material: a traced car drops from ~100 draw calls to ~15, so a full grid is affordable. */
function bake(group) {
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert(), bins = new Map(), used = [];
  group.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material)) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.morphAttributes = {}; g.clearGroups(); g.applyMatrix4(inverse.clone().multiply(o.matrixWorld));
    (bins.get(o.material) || bins.set(o.material, []).get(o.material)).push(g); used.push(o);
  });
  used.forEach(o => o.removeFromParent());
  for (const [mat, list] of bins) {
    const merged = mergeGeometries(list, false);
    const m = new THREE.Mesh(merged, mat); m.castShadow = !mat.transparent; m.receiveShadow = true; group.add(m);
  }
}
let blob;
/** Soft ambient-occlusion patch that plants the car on the road. */
function contactShadow(spec) {
  if (typeof document === 'undefined') return null;
  if (!blob) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), grad = g.createRadialGradient(64, 64, 8, 64, 64, 64);
    grad.addColorStop(0, 'rgba(0,0,0,.72)'); grad.addColorStop(0.6, 'rgba(0,0,0,.42)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    blob = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  }
  const d = spec.dimensions || { width: 1.9, length: 4.6 };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(d.width * 1.45, d.length * 1.22), blob);
  m.rotation.x = -Math.PI / 2; m.position.y = 0.1; m.renderOrder = 1; return m;
}
/** Twin exhaust flames, shown while nitro burns. */
function nitroFlames(spec) {
  const d = spec.dimensions || { width: 1.9, length: 4.6 };
  const group = new THREE.Group(), outer = new THREE.ConeGeometry(0.13, 1.2, 12, 1, true), inner = new THREE.ConeGeometry(0.06, 0.65, 10, 1, true);
  outer.rotateX(-Math.PI / 2).translate(0, 0, -0.6); inner.rotateX(-Math.PI / 2).translate(0, 0, -0.32);
  const glow = (r, g, b, opacity) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const a = glow(0.3, 1.1, 3.4, 0.75), c = glow(3, 3.2, 3.6, 0.9);
  for (const s of [-1, 1]) for (const [geo, mat] of [[outer, a], [inner, c]]) {
    const m = new THREE.Mesh(geo, mat); m.position.set(s * d.width * 0.28, 0.4, -d.length / 2 - 0.02); group.add(m);
  }
  group.visible = false; return group;
}
export function createCarMesh(spec) {
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const paint = new THREE.MeshPhysicalMaterial({ color: spec.color ?? 0xd4140c, metalness: 0.6, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.03 });
  const traced = !!(BLUEPRINTS[spec.id] && spec.dimensions);
  const hero = !traced && !!(HERO_STYLE[spec.id] && spec.dimensions);
  if (traced) {
    // Pearl automotive paint, as on the blueprint sheets.
    paint.metalness = 0.32; paint.roughness = 0.26; paint.envMapIntensity = 1.15;
    blueprintBody(body, spec, paint);
  }
  else if (hero) {
    heroBody(body, spec, paint);
    // Matte paint for the iCAUR 03, studio gloss for the rest.
    if (spec.id === 'pulse') { paint.roughness = 0.48; paint.clearcoat = 0.25; }
    else if (spec.id === 'swift' || spec.id === 'crown') { paint.metalness = 0.25; paint.roughness = 0.22; }
  }
  else if (spec.id === 'tank300') tank(body, paint);
  else if (spec.kind === 'pickup') pickupBody(body, paint);
  else if (HEAVY.has(spec.kind)) heavyBody(body, spec, paint);
  else carBody(body, spec, paint);
  // Tracked machines and rollers draw their own running gear, so tyre meshes are skipped.
  // Wheel groups are still created so sync() stays valid.
  const drawTyres = !(spec.tracked || spec.kind === 'roller');
  const wheels = [];
  spec.axles.forEach(ax => {
    [-1, 1].forEach(side => {
      const w = new THREE.Group(); const spin = new THREE.Group(); w.add(spin);
      if (traced) blueprintWheel(spin, spec.id, side);
      else if (hero) heroWheel(spin, spec.id, ax.r, side);
      else if (drawTyres) {
        const widths = ax.dual ? [0, -0.32] : [0];
        widths.forEach(off => {
          const x = off * side;
          cyl(spin, ax.r, 0.3, M.tyre, x, 0, 0, 'x', 32);
          for (const e of [-1, 1]) {
            const wall = new THREE.Mesh(new THREE.TorusGeometry(ax.r * 0.8, ax.r * 0.07, 8, 32), M.tyre); wall.rotation.y = Math.PI / 2; wall.position.x = x + e * 0.14; spin.add(wall);
          }
          cyl(spin, ax.r * 0.62, 0.31, M.rim, x, 0, 0);
          cyl(spin, ax.r * 0.47, 0.33, M.carbon, x, 0, 0);
          cyl(spin, ax.r * 0.22, 0.4, M.steel, x, 0, 0, 'x', 16);
          for (let i = 0; i < 8; i++) { const q = i / 8 * Math.PI * 2; cyl(spin, ax.r * 0.04, 0.37, M.chrome, x, Math.sin(q) * ax.r * 0.35, Math.cos(q) * ax.r * 0.35, 'x', 8); }
        });
      }
      w.position.set(side * (ax.track + (ax.r > 0.45 ? 0.15 : 0)), ax.r, ax.z); root.add(w);
      wheels.push({ w, spin, steer: !!ax.steer, r: ax.r });
    });
  });
  bake(body);
  wheels.forEach(o => bake(o.spin));
  const shadow = contactShadow(spec); if (shadow) root.add(shadow);
  if (spec.model) new GLTFLoader().load(spec.model, g => { body.clear(); g.scene.traverse(o => { if (o.isMesh) o.castShadow = true; }); body.add(g.scene); }, undefined, () => {});
  let flames;
  let dist = 0;
  return { root, paint, sync(v, dt) {
    root.position.copy(v.pos); root.rotation.set(0, v.heading, 0);
    body.rotation.set(v.pitch * 1.4, 0, v.roll * 1.7);
    dist += v.localV.x * dt;
    if (v.nitroActive && !flames) { flames = nitroFlames(spec); root.add(flames); }
    if (flames) { flames.visible = !!v.nitroActive; if (flames.visible) flames.children.forEach(f => { f.scale.z = 0.75 + Math.random() * 0.6; }); }
    wheels.forEach(o => { o.spin.rotation.x = dist / o.r; if (o.steer) o.w.rotation.y = v.steerAngle * 1.25; });
  } };
}
function tank(body, paint) {
 const panel = (x, y, z, w, h, d, m) => box(body, w, h, d, m, x, y, z); panel(0, .86, 0, 1.92, .75, 4.38, paint); panel(0, 1.49, -.55, 1.81, .62, 3.12, M.glass); panel(0, 1.83, -.55, 1.89, .11, 3.22, paint);
 panel(0, 1.23, 1.55, 1.76, .09, 1.25, paint); panel(0, .94, 2.21, 1.82, .52, .1, M.carbon);
 for (const y of [.82, .95, 1.08]) panel(0, y, 2.27, 1.18, .035, .04, M.chrome);
 function disc(x, y, z, r, d, m) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d, 36), m); o.rotation.x = Math.PI / 2; o.position.set(x, y, z); body.add(o) }
 for (const s of [-1, 1]) {
  for (const z of [-1.35, 1.4]) for (let i = 0; i <= 10; i++) {
   const a = i * Math.PI / 10; const lip = box(body, .14, .1, .19, M.carbon, s * 1.036, .51 + .54 * Math.sin(a), z + .54 * Math.cos(a)); lip.rotation.x = -a;
  }
  for (const z of [-1.08, .15]) panel(.97 * s, .84, z, .022, .64, .023, M.steel);
  panel(.984 * s, .61, -.37, .04, .045, 1.48, M.chrome);
  panel(0, .52, s * 2.19, 2, .26, .26, M.carbon); panel(s * .75, 1.94, -.57, .055, .08, 2.9, M.steel);
  for (const z of [-2.02, -1.13, -.21, .95]) panel(s * .9, 1.5, z, .08, .62, .12, paint);
  for (const z of [-.94, .04]) panel(.973 * s, 1.09, z, .055, .045, .23, M.carbon);
  for (const z of [-1.35, 1.4]) panel(s * .985, .88, z, .22, .13, 1.1, M.carbon);
  panel(1.04 * s, 1.32, .84, .29, .16, .2, M.carbon); panel(.96 * s, .43, 0, .22, .09, 1.68, M.steel);
  panel(s * .81, 1, -2.21, .18, .44, .09, M.tail); disc(.74 * s, .96, 2.27, .19, .08, M.chrome); disc(.74 * s, .96, 2.32, .145, .04, M.head);
 }
 disc(0, 1.1, -2.31, .43, .31, M.tyre); disc(0, 1.1, -2.48, .345, .05, paint); disc(0, 1.1, -2.52, .15, .05, M.chrome);
}
