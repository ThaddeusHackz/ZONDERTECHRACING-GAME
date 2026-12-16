import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { Input } from './input.js';
import { Vehicle } from './vehicle.js';
import { buildWorld } from './world.js';
import { createCarMesh } from './carMesh.js';
import { Hud } from './hud.js';
import { EngineAudio } from './audio.js';
import { DriftScorer } from './drift.js';
import { Leaderboard } from './leaderboard.js';

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.6;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xa8c0d8, 0.0018);
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 4000);

const sky = new Sky(); sky.scale.setScalar(10000); scene.add(sky);
const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(70), THREE.MathUtils.degToRad(200));
sky.material.uniforms.sunPosition.value.copy(sunDir);
sky.material.uniforms.turbidity.value = 6; sky.material.uniforms.rayleigh.value = 1.5;
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene(); envScene.add(sky.clone());
scene.environment = pmrem.fromScene(envScene).texture;

const sun = new THREE.DirectionalLight(0xfff1dd, 3.2);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 1, far: 500 });
sun.shadow.bias = -0.0004; scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x4a3b2a, 0.6));

const world = buildWorld(scene);
const car = createCarMesh(); scene.add(car.root);
const vehicle = new Vehicle(world);
vehicle.reset(world.spawn);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.6, 0.9));
composer.addPass(new OutputPass());

const input = new Input();
const hud = new Hud();
const audio = new EngineAudio();
const drift = new DriftScorer();
const board = new Leaderboard();
let camMode = 0; let running = false; let lastLap = 0;
addEventListener('keydown', e => { if (e.code === 'KeyC') camMode = (camMode + 1) % 3; if (e.code === 'KeyR') vehicle.reset(world.spawn); });
document.getElementById('start').onclick = () => {
  document.getElementById('menu').hidden = true; document.getElementById('hud').hidden = false;
  audio.start(); running = true; board.render();
};

const camPos = new THREE.Vector3(); const look = new THREE.Vector3();
function updateCamera(dt) {
  const f = vehicle.forward();
  const offsets = [[-7, 2.6], [-12, 4.5], [0.3, 1.1]];
  const [back, up] = offsets[camMode];
  const target = vehicle.pos.clone().addScaledVector(f, back).add(new THREE.Vector3(0, up, 0));
  camPos.lerp(target, camMode === 2 ? 1 : 1 - Math.exp(-dt * 8));
  camera.position.copy(camPos);
  if (vehicle.nitroActive) camera.position.add(new THREE.Vector3((Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.05, 0));
  look.copy(vehicle.pos).addScaledVector(f, 6).add(new THREE.Vector3(0, 1, 0));
  camera.lookAt(look);
  camera.fov = 65 + Math.min(vehicle.speedKmh() / 10, 25) + (vehicle.nitroActive ? 8 : 0);
  camera.updateProjectionMatrix();
  sun.position.copy(vehicle.pos).addScaledVector(sunDir, 200); sun.target.position.copy(vehicle.pos);
}

const clock = new THREE.Clock();
function loop() {
  const dt = Math.min(clock.getDelta(), 1 / 30);
  if (running) {
    const steps = 4; for (let i = 0; i < steps; i++) vehicle.update(dt / steps, input.state());
    drift.update(vehicle, dt);
    world.checkpoints.update(vehicle.pos, performance.now());
    if (world.checkpoints.lap > lastLap) { lastLap = world.checkpoints.lap; board.submit(world.checkpoints.best, drift.total); }
    hud.update(vehicle, world.checkpoints, drift);
    audio.update(vehicle.rpm, vehicle.throttle);
  }
  car.sync(vehicle, dt);
  updateCamera(dt);
  composer.render();
  requestAnimationFrame(loop);
}
loop();

addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); });
