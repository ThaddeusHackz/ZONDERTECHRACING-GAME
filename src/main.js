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
import { VEHICLES } from './vehicles.js';
import { initTouch } from './touch.js';
import { harbour } from './harbour.js';
import { event } from './event.js';

// Tracks and features are plug-ins: drop a module in src/tracks or src/features.
//   tracks export   track = { id, name, venue, order, build(scene, {low}) }
//   features export install(ctx), and may export order (default 0)
const tracks = Object.values(import.meta.glob('./tracks/*.js', { eager: true })).map(m => m.track).filter(Boolean).sort((a, b) => a.order - b.order);
const features = Object.values(import.meta.glob('./features/*.js', { eager: true })).filter(m => m.install).sort((a, b) => (a.order || 0) - (b.order || 0));

const $ = s => document.querySelector(s);
const params = new URLSearchParams(location.search), coastal = params.has('coastal'), low = params.has('low');
// The photo-matched Accra–Tema expressway stage is the default venue; the legacy routes stay on their own URLs.
const explicit = coastal ? null : tracks.find(t => params.has(t.id));
const picked = coastal ? null : (explicit || (params.has('motorway') || params.has('tema') ? null : tracks.find(t => t.id === 'expressway')));
const motorway = !coastal && !picked && !params.has('tema');
const course = coastal ? 'coastal' : picked ? picked.id : motorway ? 'motorway' : 'tema';
if (!motorway) $('#venue').textContent = coastal ? 'COASTAL TRIAL' : picked ? picked.venue : 'TEMA HARBOUR · 2 LAPS';
for (const t of tracks) {
  // index.html already lists every venue; only add a route that is not in the markup.
  if (t.id === 'coast' || document.querySelector(`#routes a[href="?${t.id}"]`)) continue; // ?coast stays as a legacy URL
  const a = document.createElement('a'); a.href = '?' + t.id; a.textContent = t.name;
  $('#quality').before(a, ' · ');
}
for (const a of document.querySelectorAll('#routes a:not(#quality)')) {
  if (a.search === '?' + course) a.setAttribute('aria-current', 'page');
  if (low) a.href += '&low';
}
if (low) $('#quality').textContent = 'High quality';
$('#quality').href = '?' + course + (low ? '' : '&low');

const mobile = low || matchMedia('(pointer: coarse)').matches;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const renderer = new THREE.WebGLRenderer({ antialias: low, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, low ? .75 : mobile ? 1.25 : 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.6;
renderer.shadowMap.enabled = !low;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.info.autoReset = false;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xa8c0d8, 0.0012);
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 5000);

const sky = new Sky(); sky.scale.setScalar(10000); scene.add(sky);
const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(70), THREE.MathUtils.degToRad(200));
sky.material.uniforms.sunPosition.value.copy(sunDir);
sky.material.uniforms.turbidity.value = 6; sky.material.uniforms.rayleigh.value = 1.5;
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene(); envScene.add(sky.clone());
let envTarget;
function refreshEnv() {
  if (low) return;
  const next = pmrem.fromScene(envScene); scene.environment = next.texture; envTarget?.dispose(); envTarget = next;
}
refreshEnv();
if (low) scene.add(new THREE.HemisphereLight(0xfff7e0, 0x8898ab, 1.85));

const sun = new THREE.DirectionalLight(0xfff1dd, 3.2);
sun.castShadow = true; sun.shadow.mapSize.setScalar(mobile ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 500 });
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x4a3b2a, 0.6); scene.add(hemi);

const world = coastal ? buildWorld(scene) : picked ? picked.build(scene, { low }) : harbour(scene, motorway);
world.look ??= { sun: 3.6, fog: .0016 };
const meeting = coastal ? null : event(scene, world, sun, mobile);
let selected = VEHICLES.find(v => v.id === localStorage.getItem('zt_car')) || VEHICLES[0];
let vehicle, car;
const paint = $('#paint'), pace = $('#pace'), dash = $('#dash'), career = $('#career');
pace.disabled = coastal;
const profile = JSON.parse(localStorage.getItem('zt_v3') || '{"points":0,"best":{}}');
function stats() { const best = profile.best[course + pace.value]; career.textContent = profile.points + ' XP' + (best ? ' · PB ' + best.toFixed(2) + 's' : ''); }
pace.onchange = stats; stats();
paint.oninput = () => { car.paint.color.set(paint.value); localStorage.setItem('paint:' + selected.id, paint.value); };

// Everything a feature may use. Hooks: spawn, start, restart, step, frame, finish, resize.
const hooks = {};
const emit = (name, ...args) => { for (const fn of hooks[name] || []) fn(...args); };
const ctx = {
  scene, camera, renderer, sky, sun, sunDir, hemi, world, meeting, params, low, mobile, course, reducedMotion, profile, refreshEnv, tracks,
  composer: null, bloom: null, freeCam: null, showroom: null, paused: false, camMode: 0, running: false, wet: 0,
  get vehicle() { return vehicle; }, get car() { return car; }, get selected() { return selected; }, get pace() { return pace.value; }, emit,
  on(name, fn) { (hooks[name] ??= []).push(fn); }, restart: () => restart()
};

function spawn(spec) {
  if (car) scene.remove(car.root);
  paint.value = localStorage.getItem('paint:' + spec.id) || '#' + spec.color.toString(16).padStart(6, '0');
  car = createCarMesh({ ...spec, color: paint.value }); scene.add(car.root);
  vehicle = new Vehicle(world, spec); vehicle.reset(world.spawn);
  emit('spawn', car, vehicle);
}
spawn(selected);

// Garage
const garage = $('#garage');
const bar = (label, v) => `<div class="stat-l">${label}</div><div class="stat"><div style="width:${v * 10}%"></div></div>`;
VEHICLES.forEach(v => {
  const c = document.createElement('div'); c.className = 'card' + (v === selected ? ' sel' : '');
  c.innerHTML = `<i>${v.cls}</i><b>${v.name}</b>${bar('SPEED', v.stats.speed)}${bar('ACCEL', v.stats.accel)}${bar('HANDLING', v.stats.handling)}`;
  c.onclick = () => { selected = v; localStorage.setItem('zt_car', v.id); garage.querySelectorAll('.card').forEach(x => x.classList.remove('sel')); c.classList.add('sel'); spawn(v); };
  garage.appendChild(c);
});

if (!low) {
  // Multisampled HDR target: without it the composer discards the canvas antialiasing.
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: mobile ? 0 : 4 });
  ctx.composer = new EffectComposer(renderer, target);
  ctx.composer.setPixelRatio(renderer.getPixelRatio()); ctx.composer.setSize(innerWidth, innerHeight);
  ctx.composer.addPass(new RenderPass(scene, camera));
  if (!mobile) { ctx.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.6, 0.9); ctx.composer.addPass(ctx.bloom); }
  ctx.composer.addPass(new OutputPass());
}

const input = new Input();
const hud = new Hud();
const audio = new EngineAudio();
const drift = new DriftScorer();
const board = new Leaderboard();
ctx.drift = drift; ctx.input = input; ctx.audio = audio;
let running = false, lastLap = 0, orbit = 0, remainder = 0, padDown = false;
const CAM_CYCLE = [0, 1, 2, 4, 5, 6]; // photo mode (3) is owned by the P key
addEventListener('keydown', e => {
  if (e.code === 'KeyC') ctx.camMode = CAM_CYCLE[(CAM_CYCLE.indexOf(ctx.camMode) + 1) % CAM_CYCLE.length];
  if (e.code === 'KeyR') restart();
});
$('#start').onclick = () => {
  $('#menu').hidden = true; $('#hud').hidden = false;
  if (meeting) meeting.race.pace = Number(pace.value);
  initTouch(); audio.start(); running = ctx.running = true; if (coastal) board.render();
  emit('start');
  if (mobile && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
};
function restart() { vehicle = new Vehicle(world, selected); vehicle.reset(world.spawn); meeting?.race.reset(); remainder = 0; emit('restart'); }
// ?auto drops straight into the race (handy for previews and screenshots).
if (params.has('auto')) setTimeout(() => { if (!running) $('#start').click(); }, 500);
if (meeting) meeting.notice.onclick = restart;

const camPos = new THREE.Vector3(), look = new THREE.Vector3(), up = new THREE.Vector3();
function updateCamera(dt) {
  // keep the chase camera in step so handing back never flies in from a stale spot
  if (ctx.freeCam && ctx.freeCam(dt)) { camPos.copy(camera.position); return; }
  const cs = selected.camScale || 1;
  if (!running) {
    const at = ctx.showroom || vehicle.pos;
    orbit += dt * (reducedMotion.matches ? 0 : 0.3);
    if (ctx.showroomYaw !== undefined && ctx.showroom) { // fixed forecourt view: the car turns, not the world
      const yaw = ctx.showroomYaw + Math.sin(orbit * 0.4) * 0.22, d = 10.5 * cs;
      camera.position.set(at.x + Math.sin(yaw) * d, at.y + 3.1 * cs, at.z + Math.cos(yaw) * d);
      camera.lookAt(at.x, at.y + 0.6 * cs, at.z); camPos.copy(vehicle.pos).add(up.set(0, 3, 0));
    } else {
    camera.position.set(at.x + Math.sin(orbit) * 7 * cs, at.y + 1.9 * cs, at.z + Math.cos(orbit) * 7 * cs);
    camera.lookAt(at.x, at.y + 0.6 * cs, at.z); camPos.copy(vehicle.pos).add(up.set(0, 3, 0));
    }
  } else {
    const f = vehicle.forward(), cockpit = ctx.camMode === 2;
    car.root.visible = !cockpit; dash.hidden = !cockpit;
    if (cockpit) { $('#wheel').style.transform = `rotate(${vehicle.steerAngle * 180}deg)`; $('#readout').textContent = `${Math.round(vehicle.speedKmh())} km/h  •  ${Math.round(vehicle.rpm)} RPM  •  ${vehicle.gear === 0 ? 'R' : vehicle.gear - 1}`; }
    const [back, rise] = [[-7 * cs, 2.6 * cs], [-12 * cs, 4.5 * cs], [0.3, 1.4 * cs]][ctx.camMode];
    const target = vehicle.pos.clone().addScaledVector(f, back); target.y += rise;
    camPos.lerp(target, cockpit ? 1 : 1 - Math.exp(-dt * 8));
    if (!cockpit && ctx.camMode < 3) { // spins and crashes must never pull the camera into the car
      const dx = camPos.x - vehicle.pos.x, dz = camPos.z - vehicle.pos.z, gap = Math.hypot(dx, dz) || 0.001, min = Math.abs(back) * 0.85;
      if (gap < min) { camPos.x = vehicle.pos.x + dx / gap * min; camPos.z = vehicle.pos.z + dz / gap * min; }
      camPos.y = Math.max(camPos.y, vehicle.pos.y + rise * 0.9);
    }
    if (!cockpit) camPos.y = Math.max(camPos.y, world.heightAt(camPos.x, camPos.z) + 0.9);
    camera.position.copy(camPos);
    if (!reducedMotion.matches && vehicle.nitroActive) { const a = vehicle.boost > 1.6 ? 0.1 : 0.05; camera.position.x += (Math.random() - 0.5) * a; camera.position.y += (Math.random() - 0.5) * a; }
    look.copy(vehicle.pos).addScaledVector(f, 6); look.y = world.heightAt(look.x, look.z) + cs;
    camera.lookAt(look);
    // lean the horizon into the corner
    if (!cockpit && !reducedMotion.matches) camera.rotateZ(vehicle.steerAngle * Math.min(1, vehicle.speedKmh() / 120) * 0.11);
  }
  const desiredFov = reducedMotion.matches ? 65 : 62 + Math.min(vehicle.speedKmh() / 14, 17) + (vehicle.nitroActive ? (vehicle.boost > 1.6 ? 9 : 5) : 0);
  camera.fov += ((running ? desiredFov : 48) - camera.fov) * (1 - Math.exp(-6 * dt));
  camera.updateProjectionMatrix();
}

// One broken optional feature must never stop the race from loading.
for (const f of features) { try { f.install(ctx); } catch (e) { console.error('Feature failed to install', e); } }
emit('spawn', car, vehicle);

const step = 1 / 120, clock = new THREE.Clock();
const probe = window.__zt = { frames: 0, stats: {}, ctx };
function loop() {
  const dt = Math.min(clock.getDelta(), 0.1) * (ctx.timeScale ?? 1);
  if (running && !ctx.paused) {
    const inp = input.state();
    let pad;
    try { pad = navigator.getGamepads?.()?.find(p => p?.connected); } catch { /* Controller access denied. */ }
    const pressed = !!pad?.buttons[9]?.pressed; if (pressed && !padDown) restart(); padDown = pressed;
    remainder += dt;
    while (remainder + 1e-12 >= step) {
      const race = meeting?.race;
      if (!race || (race.time >= 0 && !race.finish)) vehicle.update(step, inp);
      const racing = race && !race.finish;
      race?.step(step, vehicle);
      emit('step', step, vehicle, inp);
      if (racing && race.finish) {
        const { finish, place } = race, key = course + pace.value, previous = profile.best[key];
        profile.points += (9 - place) * 15; profile.best[key] = Math.min(previous ?? Infinity, finish);
        try { localStorage.setItem('zt_v3', JSON.stringify(profile)); } catch { /* Storage can be full or blocked. */ }
        stats(); emit('finish', { finish, place, key, previous });
      }
      remainder -= step;
    }
    drift.update(vehicle, dt);
    if (coastal) world.checkpoints.update(vehicle.pos, performance.now());
    if (world.checkpoints.lap > lastLap) { lastLap = world.checkpoints.lap; board.submit(world.checkpoints.best, drift.total, selected.id); }
    hud.update(vehicle, world.checkpoints, drift);
    ctx.wet = meeting?.wet || 0;
    audio.update(vehicle.rpm / (vehicle.redline / 8200), vehicle.throttle, vehicle.speedKmh(), ctx.wet);
  }
  if (!ctx.paused) { meeting?.draw(dt, vehicle, running); car.sync(vehicle, meeting?.race.finish ? 0 : dt); }
  if (!running && ctx.showroom) car.root.position.copy(ctx.showroom);
  updateCamera(dt);
  const focus = !running && ctx.showroom ? ctx.showroom : vehicle.pos;
  sun.position.copy(focus).addScaledVector(sunDir, 200); sun.target.position.copy(focus);
  emit('frame', dt, vehicle);
  renderer.info.reset();
  if (ctx.composer) ctx.composer.render(dt); else renderer.render(scene, camera);
  probe.frames++; probe.stats = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
  requestAnimationFrame(loop);
}
loop();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); ctx.composer?.setSize(innerWidth, innerHeight); emit('resize');
});
