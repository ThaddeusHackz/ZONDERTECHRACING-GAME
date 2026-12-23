import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
// Procedural vehicle visuals for every class. If spec.model points to a licensed .glb it replaces the body.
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
function box(parent, w, h, l, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m;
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
function truckBody(body, spec, paint) {
  const f = spec.axles[0].z, len = spec.length, rear = f + 1.0 - len;
  box(body, 1.1, 0.35, len, M.carbon, 0, 0.95, f + 1.0 - len / 2);
  box(body, 2.45, 2.3, 2.1, paint, 0, 2.25, f + 0.6);
  box(body, 2.3, 0.7, 1.5, paint, 0, 3.75, f + 0.35);
  box(body, 2.3, 0.95, 0.05, M.glass, 0, 2.85, f + 1.66);
  [-1.23, 1.23].forEach(x => box(body, 0.05, 0.8, 1.0, M.glass, x, 2.8, f + 1.0));
  box(body, 1.5, 0.9, 0.05, M.chrome, 0, 1.75, f + 1.67);
  box(body, 2.55, 0.35, 0.35, M.carbon, 0, 0.95, f + 1.75);
  [-0.9, 0.9].forEach(x => { box(body, 0.4, 0.2, 0.05, M.head, x, 1.35, f + 1.68); box(body, 0.3, 0.15, 0.05, M.tail, x, 1.1, rear - 0.03); });
  box(body, 2.5, 0.12, 0.6, M.head, 0, 4.15, f + 0.8).scale.set(0.5, 1, 0.2);
  if (spec.kind === 'tanker') {
    const tLen = (f - 0.6) - rear;
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, tLen, 32), M.steel);
    tank.rotation.x = Math.PI / 2; tank.position.set(0, 2.35, rear + tLen / 2); tank.castShadow = true; body.add(tank);
    for (let i = 0; i < 4; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(1.17, 0.04, 8, 32), paint); ring.position.set(0, 2.35, rear + 0.3 + i * (tLen - 0.6) / 3); body.add(ring); }
    box(body, 0.6, 0.2, 0.6, M.chrome, 0, 3.55, rear + tLen / 2);
  } else {
    [-0.95, 0.95].forEach(x => { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 12), M.chrome); st.position.set(x * 1.0, 3.0, f - 0.55); body.add(st); });
    const fw = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.12, 24), M.carbon); fw.position.set(0, 1.2, -1.9); body.add(fw);
    [-1.1, 1.1].forEach(x => box(body, 0.5, 0.06, 2.4, M.carbon, x, 1.25, -1.9));
  }
}
export function createCarMesh(spec) {
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const paint = new THREE.MeshPhysicalMaterial({ color: spec.color ?? 0xd4140c, metalness: 0.6, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.03 });
  if (spec.id === 'tank300') tank(body,paint);
  else if (spec.kind === 'pickup') pickupBody(body, paint);
  else if (spec.kind === 'tractor' || spec.kind === 'tanker') truckBody(body, spec, paint);
  else carBody(body, spec, paint);
  const wheels = [];
  spec.axles.forEach(ax => {
    [-1, 1].forEach(side => {
      const w = new THREE.Group(); const spin = new THREE.Group(); w.add(spin);
      const widths = ax.dual ? [0, -0.32] : [0];
      widths.forEach(off => {
        const t = new THREE.Mesh(new THREE.CylinderGeometry(ax.r, ax.r, 0.3, 32), M.tyre); t.rotation.z = Math.PI / 2; t.position.x = off * side; t.castShadow = true; spin.add(t);
        const r = new THREE.Mesh(new THREE.CylinderGeometry(ax.r * 0.68, ax.r * 0.68, 0.31, 10), M.rim); r.rotation.z = Math.PI / 2; r.position.x = off * side; spin.add(r);
      });
      w.position.set(side * (ax.track + (ax.r > 0.45 ? 0.15 : 0)), ax.r, ax.z); root.add(w);
      wheels.push({ w, spin, steer: !!ax.steer, r: ax.r });
    });
  });
  if (spec.model) new GLTFLoader().load(spec.model, g => { body.clear(); g.scene.traverse(o => { if (o.isMesh) o.castShadow = true; }); body.add(g.scene); }, undefined, () => {});
  let dist = 0;
  return { root, paint, sync(v, dt) {
    root.position.copy(v.pos); root.rotation.set(0, v.heading, 0);
    body.rotation.set(v.pitch, 0, v.roll);
    dist += v.localV.x * dt;
    wheels.forEach(o => { o.spin.rotation.x = dist / o.r; if (o.steer) o.w.rotation.y = v.steerAngle; });
  } };
}
function tank(body,paint){
 const panel=(x,y,z,w,h,d,m)=>box(body,w,h,d,m,x,y,z);
 panel(0,.86,0,1.92,.75,4.38,paint);panel(0,1.49,-.55,1.81,.62,3.12,M.glass);panel(0,1.83,-.55,1.89,.11,3.22,paint);
 panel(0,1.23,1.55,1.76,.09,1.25,paint);panel(0,.94,2.21,1.82,.52,.1,M.carbon);
 for(const y of [.82,.95,1.08])panel(0,y,2.27,1.18,.035,.04,M.chrome);
 function disc(x,y,z,r,d,m){const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,d,36),m);o.rotation.x=Math.PI/2;o.position.set(x,y,z);body.add(o)}
 for(const s of [-1,1]){
  for(const z of [-1.35,1.4])for(let i=0;i<=10;i++){
   const a=i*Math.PI/10;const lip=box(body,.14,.1,.19,M.carbon,s*1.036,.51+.54*Math.sin(a),z+.54*Math.cos(a));lip.rotation.x=-a;
  }
  for(const z of [-1.08,.15])panel(.97*s,.84,z,.022,.64,.023,M.steel);
  panel(.984*s,.61,-.37,.04,.045,1.48,M.chrome);
  panel(0,.52,s*2.19,2,.26,.26,M.carbon);panel(s*.75,1.94,-.57,.055,.08,2.9,M.steel);
  for(const z of [-2.02,-1.13,-.21,.95])panel(s*.9,1.5,z,.08,.62,.12,paint);
  for(const z of [-.94,.04])panel(.973*s,1.09,z,.055,.045,.23,M.carbon);
  for(const z of [-1.35,1.4])panel(s*.985,.88,z,.22,.13,1.1,M.carbon);
  panel(1.04*s,1.32,.84,.29,.16,.2,M.carbon);panel(.96*s,.43,0,.22,.09,1.68,M.steel);
  panel(s*.81,1,-2.21,.18,.44,.09,M.tail);disc(.74*s,.96,2.27,.19,.08,M.chrome);disc(.74*s,.96,2.32,.145,.04,M.head);
 }
 disc(0,1.1,-2.31,.43,.31,M.tyre);disc(0,1.1,-2.48,.345,.05,paint);disc(0,1.1,-2.52,.15,.05,M.chrome);
}
