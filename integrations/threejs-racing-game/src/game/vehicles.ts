import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Vehicle } from './data';

export interface CarModel {
  root: THREE.Group;          // position + heading
  body: THREE.Group;          // roll / pitch / stunts
  wheels: { steer: THREE.Group; spin: THREE.Group; front: boolean; r: number }[];
  brake: THREE.MeshStandardMaterial;
  flames: THREE.Mesh[];
  paint: THREE.MeshPhysicalMaterial;
  underglow: THREE.Mesh;
  halfW: number;
}

let glowTex: THREE.Texture | null = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(.25, 'rgba(255,255,255,.55)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

const std = (color: THREE.ColorRepresentation, roughness: number, metalness: number) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
const emissive = (color: THREE.ColorRepresentation, i: number) =>
  new THREE.MeshStandardMaterial({ color: 0x111111, emissive: color, emissiveIntensity: i, roughness: .3 });

/** Collects geometry per material and merges it, keeping draw calls low. */
class Builder {
  parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  add(mat: THREE.Material, geo: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
    g.translate(x, y, z);
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat)!.push(g);
  }
  box(mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, round = .05, rx = 0) {
    const r = Math.min(round, w / 2 - .001, h / 2 - .001, d / 2 - .001);
    this.add(mat, r > .005 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d), x, y, z, rx);
  }
  build(group: THREE.Group) {
    this.parts.forEach((list, mat) => {
      const m = new THREE.Mesh(mergeGeometries(list), mat);
      m.castShadow = true; m.receiveShadow = true;
      group.add(m);
    });
  }
}

/** Extrude a side profile (z,y) across the width. */
function profile(shape: THREE.Shape, width: number, bevel: number) {
  const depth = width - bevel * 2;
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 14,
  });
  g.translate(0, 0, -depth / 2);
  g.rotateY(-Math.PI / 2);
  return g;
}

function poly(pts: [number, number][]) {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
}

/** Narrows geometry towards the top (tumblehome). */
function taper(g: THREE.BufferGeometry, y0: number, y1: number, amt: number) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = THREE.MathUtils.clamp((p.getY(i) - y0) / (y1 - y0), 0, 1);
    p.setX(i, p.getX(i) * (1 - amt * t));
  }
  g.computeVertexNormals();
  return g;
}

export function buildCar(v: Vehicle, color: string, glow: string): CarModel {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: .28, metalness: .55, clearcoat: 1, clearcoatRoughness: .05 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x08121c, roughness: .03, metalness: .9, clearcoat: 1 });
  const trim = std(0x0c0e11, .55, .3);
  const chrome = std(0xdfe6ee, .15, 1);
  const head = emissive(0xdfefff, 2.4);
  const brake = emissive(0xff1808, 1.6);
  const amber = emissive(0xff9a10, 2);
  const b = new Builder();
  const { L, W, H, r, kind } = v;
  const hl = L / 2, gc = r * .75;
  const truck = kind === 'tipper' || kind === 'tractor';
  let axles: number[] = [L * .31, -L * .31];

  if (kind === 'suv' || kind === 'boxy' || kind === 'pickup') {
    const boxy = kind === 'boxy', pick = kind === 'pickup';
    const belt = H * (boxy ? .6 : .59), hood = H * (boxy ? .56 : .5);
    const a = r * 1.17;
    axles = [hl - L * .2, -hl + L * .2];
    const s = new THREE.Shape();
    s.moveTo(-hl, gc + .08);
    [...axles].reverse().forEach(z => {
      s.lineTo(z - a, gc); s.lineTo(z - a, r);
      s.absarc(z, r, a, Math.PI, 0, true);
      s.lineTo(z + a, gc);
    });
    s.lineTo(hl - .15, gc);
    s.quadraticCurveTo(hl + .02, gc + .05, hl, gc + .3);
    s.lineTo(hl - (boxy ? .02 : .08), hood - .12);
    s.quadraticCurveTo(hl - .12, hood, hl - .42, hood + .03);
    const wz = pick ? L * .2 : L * (boxy ? .14 : .2); // windscreen base
    s.lineTo(wz, belt);
    s.lineTo(-hl + .12, belt + (pick ? -.04 : .03));
    s.quadraticCurveTo(-hl - .02, belt, -hl, belt - .18);
    s.closePath();
    b.add(paint, profile(s, W, .16));

    const rearBase = pick ? -L * .13 : -hl + .1;
    const roofF = wz - (boxy ? .28 : .78);
    const roofR = pick ? -L * .11 : rearBase + (boxy ? .08 : .45);
    const cab = poly([[rearBase, belt - .06], [wz, belt - .06], [roofF, H - .07], [roofR, H - .07]]);
    b.add(glass, taper(profile(cab, W * .91, .09), belt, H, .17));
    const roof = poly([[roofR - .02, H - .11], [roofF + .06, H - .11], [roofF - .1, H + .02], [roofR + .06, H + .02]]);
    b.add(boxy ? trim : paint, taper(profile(roof, W * .79, .05), belt, H, .03));
    // pillars
    const pillar = (z0: number, z1: number, th: number, mat: THREE.Material) => {
      const g = poly([[z0 - th, belt - .03], [z0 + th, belt - .03], [z1 + th, H - .06], [z1 - th, H - .06]]);
      b.add(mat, taper(profile(g, W * .925, .03), belt, H, .17));
    };
    const mid = (wz + rearBase) / 2 - .1;
    pillar(mid, mid - .05, .055, trim);
    if (!pick) pillar(rearBase + .24, roofR + .15, .14, paint);

    if (pick) {
      const bz = (-hl + rearBase) / 2, len = rearBase + hl - .1;
      [-1, 1].forEach(sd => b.box(paint, .14, .34, len, sd * (W / 2 - .1), belt + .12, bz));
      b.box(paint, W - .1, .34, .12, 0, belt + .12, -hl + .12);
      b.box(trim, W - .3, .05, len, 0, belt + .01, bz);
      b.box(chrome, W * .8, .07, .07, 0, belt + .62, rearBase - .14);
      [-1, 1].forEach(sd => b.box(chrome, .07, .65, .07, sd * W * .4, belt + .32, rearBase - .14));
    }

    // cladding, skirts, arches
    b.box(trim, W + .03, .2, L * .34, 0, gc + .08, 0);
    axles.forEach(z => [-1, 1].forEach(sd =>
      b.add(trim, new THREE.TorusGeometry(a + .03, .055, 6, 22, Math.PI), sd * (W / 2 - .01), r, z, 0, Math.PI / 2, 0)));
    // nose
    b.box(trim, W * .62, H * .15, .08, 0, hood - .26, hl - .02);
    for (let i = 0; i < 4; i++) b.box(chrome, W * .56, .018, .03, 0, hood - .35 + i * .06, hl + .025, 0);
    b.box(trim, W * .9, .2, .14, 0, gc + .1, hl - .04);
    b.box(chrome, W * .5, .05, .1, 0, gc + .02, hl + .02);
    [-1, 1].forEach(sd => {
      if (boxy) {
        b.add(head, new THREE.TorusGeometry(.13, .032, 8, 24), sd * W * .36, hood - .2, hl + .05);
        b.add(head, new THREE.CircleGeometry(.06, 16), sd * W * .36, hood - .2, hl + .05);
      } else {
        b.box(head, W * .24, .065, .09, sd * W * .33, hood - .1, hl - .045, .03);
        b.box(head, W * .09, .12, .06, sd * W * .38, gc + .24, hl + .02, .02);
      }
      b.box(amber, .12, .05, .06, sd * W * .45, hood - .16, hl - .07);
      b.box(brake, W * .2, .11, .07, sd * W * .35, belt - .14, -hl - .015);
      b.box(paint, .26, .15, .2, sd * (W / 2 + .1), belt + .1, wz - .1, .06);
      b.box(chrome, .02, .04, .2, sd * (W / 2 + .005), belt - .12, mid + .3);
      b.box(chrome, .02, .04, .2, sd * (W / 2 + .005), belt - .12, mid - .55);
      if (!pick) b.box(trim, .06, .05, (roofF - roofR) * .85, sd * W * .31, H + .07, (roofF + roofR) / 2);
      b.add(chrome, new THREE.CylinderGeometry(.075, .085, .2, 14, 1, true), sd * W * .28, gc + .1, -hl - .02, Math.PI / 2);
    });
    if (!boxy) b.box(brake, W * .5, .035, .04, 0, belt - .12, -hl - .02);
    b.box(trim, W * .92, .24, .14, 0, gc + .16, -hl + .02);
    b.box(head, .48, .13, .02, 0, belt - .34, -hl - .035);
    if (!pick) {
      b.box(paint, W * .68, .05, .34, 0, H - .03, roofR - .08, .02, -.12);
      b.box(brake, .28, .03, .03, 0, H - .05, roofR - .26);
    }
    if (boxy) {
      b.add(trim, new THREE.CylinderGeometry(r * .82, r * .82, .22, 24), 0, belt - .06, -hl - .15, Math.PI / 2);
      b.add(chrome, new THREE.TorusGeometry(r * .45, .03, 6, 24), 0, belt - .06, -hl - .27);
    }
    if (v.id === 'tank' || v.id === 'v23') {
      b.box(trim, W * .7, .08, .28, 0, H + .14, roofF - .2);
      for (let i = -2; i <= 2; i++) b.box(head, .17, .07, .04, i * W * .13, H + .14, roofF - .06);
    }
  } else if (truck) {
    const cabL = 2.5, cz = hl - cabL / 2, base = r * 1.9;
    axles = kind === 'tipper' ? [hl - 1.2, hl - 3, -hl + 2.7, -hl + 1.2] : [hl - 1.2, -hl + 2.5, -hl + 1.05];
    b.box(trim, W * .45, .38, L - .4, 0, r * 1.5, -.1);
    b.add(paint, profile(poly([[cz - cabL / 2, base - .2], [hl, base - .2], [hl, base + .9], [hl - .22, H - .25], [hl - .7, H], [cz - cabL / 2, H]]), W, .18));
    b.box(glass, W * .9, H * .25, .08, 0, H - .78, hl - .09, .03, -.17);
    [-1, 1].forEach(sd => {
      b.box(glass, .05, H * .24, 1.1, sd * W / 2, H - .78, cz + .2, .02);
      b.box(head, .42, .17, .08, sd * W * .34, base + .02, hl + .02);
      b.box(amber, .1, .17, .08, sd * W * .46, base + .02, hl - .01);
      b.box(trim, .16, .7, .22, sd * (W / 2 + .28), H - .9, hl - .3);
      b.box(brake, .42, .2, .08, sd * W * .33, r * 1.5, -hl + .05);
      b.add(chrome, new THREE.CylinderGeometry(.34, .34, 1.3, 20), sd * (W / 2 - .3), r * 1.35, cz - 2, Math.PI / 2);
      b.add(chrome, new THREE.CylinderGeometry(.1, .1, 2, 12), sd * W * .36, H - .6, cz - cabL / 2 - .15);
    });
    b.box(trim, W * .7, .55, .07, 0, base + .42, hl + .01);
    for (let i = 0; i < 5; i++) b.box(chrome, W * .62, .03, .04, 0, base + .22 + i * .1, hl + .06, 0);
    b.box(chrome, W, .26, .2, 0, base - .42, hl - .02);
    for (let i = -2; i <= 2; i++) b.box(amber, .12, .08, .12, i * .4, H + .03, hl - .8);
    if (kind === 'tipper') {
      const len = L - cabL - .35, z = -hl + len / 2, y = r * 1.8;
      b.box(paint, W, .16, len, 0, y, z);
      [-1, 1].forEach(sd => {
        b.box(paint, .14, 1.35, len, sd * (W / 2 - .07), y + .7, z);
        for (let i = 0; i < 6; i++) b.box(trim, .06, 1.25, .12, sd * (W / 2 + .01), y + .7, z - len / 2 + .3 + i * (len - .6) / 5);
      });
      [-1, 1].forEach(e => b.box(paint, W, 1.35, .14, 0, y + .7, z + e * (len / 2 - .07)));
      b.add(std(0x8a4b2a, 1, 0), new THREE.CylinderGeometry(.1, W * .55, .8, 14), 0, y + 1.15, z);
    } else {
      b.box(trim, 1.4, .16, 1.3, 0, r * 2.15, -hl + 1.8);
      b.box(paint, W * .95, .3, 1.6, 0, H + .1, cz - .4, .14);
    }
  } else {
    // coach
    const base = r * .9;
    axles = [hl - 2.3, -hl + 2.6];
    b.box(paint, W, H - base - .1, L, 0, (H + base) / 2, 0, .34);
    b.box(glass, W + .04, H * .29, L - 1.1, 0, H * .68, -.15, .02);
    b.box(glass, W * .93, H * .46, .1, 0, H * .62, hl - .01, .04);
    for (let i = 0; i < 8; i++) b.box(trim, W + .07, H * .29, .09, 0, H * .68, -hl + 1.2 + i * (L - 2.6) / 7, 0);
    b.box(chrome, W + .05, .09, L - .5, 0, H * .46, 0);
    b.box(std(0xffd21f, .3, .5), W + .045, .16, L - 1.5, 0, H * .39, -.3);
    b.box(paint, W * .7, .24, L * .45, 0, H + .02, -1, .1);
    b.box(amber, W * .55, .2, .05, 0, H - .28, hl + .02);
    [-1, 1].forEach(sd => {
      b.box(head, .5, .14, .08, sd * W * .33, base + .42, hl);
      b.box(brake, .14, .7, .08, sd * W * .43, H * .42, -hl);
      b.box(trim, .14, .55, .2, sd * (W / 2 + .2), H * .68, hl + .05);
    });
    b.box(trim, W + .02, .22, L - .3, 0, base + .14, 0);
  }
  b.build(body);

  // wheels
  const tire = std(0x0a0a0b, .85, .05);
  const rim = std(truck || kind === 'bus' ? 0x9aa3ad : 0xcfd8e3, .2, 1);
  const hub = emissive(glow, 2.2);
  const tw = truck || kind === 'bus' ? .44 : .3;
  const wb = new Builder();
  wb.add(tire, new THREE.TorusGeometry(r - tw * .36, tw * .36, 10, 32), 0, 0, 0, 0, Math.PI / 2, 0);
  wb.add(tire, new THREE.CylinderGeometry(r - .03, r - .03, tw * .55, 32, 1, true), 0, 0, 0, 0, 0, Math.PI / 2);
  wb.add(trim, new THREE.CylinderGeometry(r * .64, r * .64, tw * .5, 24), 0, 0, 0, 0, 0, Math.PI / 2);
  [-1, 1].forEach(sd => {
    const x = sd * tw * .4;
    wb.add(rim, new THREE.TorusGeometry(r * .62, .03, 8, 32), x, 0, 0, 0, Math.PI / 2, 0);
    for (let i = 0; i < 5; i++) {
      const g = new THREE.BoxGeometry(.04, r * .56, r * .14);
      g.translate(0, r * .32, 0);
      wb.add(rim, g, x, 0, 0, i * Math.PI * 2 / 5);
    }
    wb.add(rim, new THREE.CylinderGeometry(r * .17, r * .17, .08, 14), x, 0, 0, 0, 0, Math.PI / 2);
    wb.add(hub, new THREE.TorusGeometry(r * .22, .014, 6, 24), sd * (tw * .4 + .05), 0, 0, 0, Math.PI / 2, 0);
  });
  const proto = new THREE.Group();
  wb.build(proto);
  const wheels: CarModel['wheels'] = [];
  const track = W / 2 - tw * .32;
  axles.forEach((z, i) => [-1, 1].forEach(sd => {
    const steer = new THREE.Group(), spin = proto.clone();
    steer.position.set(sd * track, r, z);
    steer.add(spin);
    root.add(steer);
    wheels.push({ steer, spin, front: kind === 'tipper' ? i < 2 : i === 0, r });
  }));

  // exhaust flames
  const flames: THREE.Mesh[] = [];
  const fg = new THREE.ConeGeometry(.15, 1.6, 12, 1, true);
  fg.translate(0, .8, 0); fg.rotateX(-Math.PI / 2);
  [-1, 1].forEach(sd => {
    const m = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: 0xff7a18, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(sd * W * .28, gc + .1, -hl - .1);
    const core = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    core.scale.set(.45, .45, .5);
    m.add(core);
    m.visible = false;
    body.add(m); flames.push(m);
  });

  const underglow = new THREE.Mesh(
    new THREE.PlaneGeometry(W * 2.3, L * 1.45),
    new THREE.MeshBasicMaterial({ map: glowTexture(), color: glow, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  underglow.rotation.x = -Math.PI / 2;
  underglow.position.y = .06;
  root.add(underglow);

  return { root, body, wheels, brake, flames, paint, underglow, halfW: W / 2 };
}
