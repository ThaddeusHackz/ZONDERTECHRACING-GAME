import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
// Procedural hypercar placeholder. Drop a licensed glTF at /public/models/car.glb and it is used automatically.
export function createCarMesh() {
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const paint = new THREE.MeshPhysicalMaterial({ color: 0xd4140c, metalness: 0.6, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.03 });
  const carbon = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.4, metalness: 0.3 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x111820, roughness: 0.02, metalness: 0, transmission: 0.2, clearcoat: 1 });
  const shape = new THREE.Shape();
  shape.moveTo(-2.3, 0.25); shape.lineTo(2.25, 0.25); shape.quadraticCurveTo(2.45, 0.35, 2.3, 0.6);
  shape.quadraticCurveTo(1.2, 0.85, 0.5, 1.15); shape.quadraticCurveTo(-0.5, 1.3, -1.4, 1.0);
  shape.quadraticCurveTo(-2.3, 0.95, -2.35, 0.7); shape.lineTo(-2.3, 0.25);
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 1.9, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.15, bevelSegments: 6, curveSegments: 24 }), paint);
  hull.geometry.center(); hull.rotation.y = -Math.PI / 2; hull.position.y = 0.65; hull.castShadow = true; body.add(hull);
  const cabin = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), glass);
  cabin.scale.set(0.8, 0.45, 1.4); cabin.position.set(0, 1.0, -0.1); body.add(cabin);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.05, 0.4), carbon); wing.position.set(0, 1.35, -2.1); body.add(wing);
  [-0.7, 0.7].forEach(x => { const s = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.35, 0.2), carbon); s.position.set(x, 1.15, -2.05); body.add(s); });
  const lightMat = new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 6, color: 0x000000 });
  const tailMat = new THREE.MeshStandardMaterial({ emissive: 0xff1100, emissiveIntensity: 3, color: 0x000000 });
  [-0.7, 0.7].forEach(x => { const h = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.05), lightMat); h.position.set(x, 0.75, 2.4); body.add(h);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 0.05), tailMat); t.position.set(x, 0.85, -2.42); body.add(t); });
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 1, roughness: 0.2 });
  const wheels = [];
  [[0.95, 1.4], [-0.95, 1.4], [0.95, -1.35], [-0.95, -1.35]].forEach(([x, z], i) => {
    const w = new THREE.Group(); const spin = new THREE.Group(); w.add(spin);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.3, 32), tyreMat); t.rotation.z = Math.PI / 2; t.castShadow = true; spin.add(t);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.31, 10), rimMat); r.rotation.z = Math.PI / 2; spin.add(r);
    w.position.set(x, 0.34, z); root.add(w); wheels.push({ w, spin, front: i < 2 });
  });
  new GLTFLoader().load('./models/car.glb', g => { body.clear(); g.scene.traverse(o => { if (o.isMesh) o.castShadow = true; }); body.add(g.scene); }, undefined, () => {});
  let spinAngle = 0;
  return { root, sync(v, dt) {
    root.position.copy(v.pos); root.rotation.set(0, v.heading, 0);
    body.rotation.set(v.pitch, 0, v.roll);
    spinAngle += v.vel.x / 0.34 * dt;
    wheels.forEach(o => { o.spin.rotation.x = spinAngle; if (o.front) o.w.rotation.y = v.steerAngle; });
  } };
}
