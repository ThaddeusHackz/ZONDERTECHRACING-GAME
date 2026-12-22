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

import {harbour} from './harbour.js';
import {event} from './event.js';
const params=new URLSearchParams(location.search),coastal=params.has('coastal'),low=params.has('low');
const motorway=!coastal&&!params.has('tema');
const course=coastal?'coastal':motorway?'motorway':'tema';
if(!motorway)document.querySelector('#venue').textContent=coastal?'COASTAL TRIAL':'TEMA HARBOUR · 2 LAPS';
for(const a of document.querySelectorAll('#routes a:not(#quality)')){
 if(a.search==='?'+course)a.setAttribute('aria-current','page');if(low)a.href+='&low';
}
if(low)document.querySelector('#quality').textContent='High quality';
document.querySelector('#quality').href='?'+course+'&'+(low?'':'low');
const mobile = low || matchMedia('(pointer: coarse)').matches;
const renderer = new THREE.WebGLRenderer({ antialias: !mobile, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, low ? .75 : mobile ? 1.25 : 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.6;
renderer.shadowMap.enabled = !low;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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
if(!low)scene.environment = pmrem.fromScene(envScene).texture;else scene.add(new THREE.HemisphereLight(0xfff7e0,0x8898ab,1.85));

const sun = new THREE.DirectionalLight(0xfff1dd, 3.2);
sun.castShadow = true; sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 1, far: 500 });
sun.shadow.bias = -0.0004; scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x4a3b2a, 0.6));

const world = coastal?buildWorld(scene):harbour(scene,motorway);
const meeting=coastal?null:event(scene,world,sun,mobile);
let selected = VEHICLES.find(v => v.id === localStorage.getItem('zt_car')) || VEHICLES[0];
let vehicle, car;
const paint=document.querySelector('#paint'),pace=document.querySelector('#pace'),dash=document.querySelector('#dash'),career=document.querySelector('#career');
pace.disabled=coastal;
const profile=JSON.parse(localStorage.getItem('zt_v3')||'{"points":0,"best":{}}');
function stats(){const best=profile.best[course+pace.value];career.textContent=profile.points+' XP'+(best?' · PB '+best.toFixed(2)+'s':'')}
pace.onchange=stats;stats();
paint.oninput=()=>{car.paint.color.set(paint.value);localStorage.setItem('paint:'+selected.id,paint.value)};
function spawn(spec) {
  if (car) scene.remove(car.root);
  paint.value=localStorage.getItem('paint:'+spec.id)||'#'+spec.color.toString(16).padStart(6,'0');
  car = createCarMesh({...spec,color:paint.value}); scene.add(car.root);
  vehicle = new Vehicle(world, spec); vehicle.reset(world.spawn);
}
spawn(selected);

// Garage
const garage = document.getElementById('garage');
const bar = (label, v) => `<div class="stat-l">${label}</div><div class="stat"><div style="width:${v * 10}%"></div></div>`;
VEHICLES.forEach(v => {
  const c = document.createElement('div'); c.className = 'card' + (v === selected ? ' sel' : '');
  c.innerHTML = `<i>${v.cls}</i><b>${v.name}</b>${bar('SPEED', v.stats.speed)}${bar('ACCEL', v.stats.accel)}${bar('HANDLING', v.stats.handling)}`;
  c.onclick = () => { selected = v; localStorage.setItem('zt_car', v.id); garage.querySelectorAll('.card').forEach(x => x.classList.remove('sel')); c.classList.add('sel'); spawn(v); };
  garage.appendChild(c);
});

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
if (!mobile) composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.6, 0.9));
composer.addPass(new OutputPass());

const input = new Input();
const hud = new Hud();
const audio = new EngineAudio();
const drift = new DriftScorer();
const board = new Leaderboard();
let camMode = 0, running = false, lastLap = 0, orbit = 0;
addEventListener('keydown', e => { if (e.code === 'KeyC') camMode = (camMode + 1) % 3; if (e.code === 'KeyR') restart(); });
document.getElementById('start').onclick = () => {
  document.getElementById('menu').hidden = true; document.getElementById('hud').hidden = false;
  if(meeting)meeting.race.pace=Number(pace.value);
  initTouch(); audio.start(); running = true; if(coastal)board.render();
  if (mobile && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
};

function restart(){vehicle=new Vehicle(world,selected);vehicle.reset(world.spawn);meeting?.race.reset();remainder=0;}
if(meeting)meeting.notice.onclick=restart;
let padDown=false;
const camPos = new THREE.Vector3(); const look = new THREE.Vector3();
function updateCamera(dt) {
  const cs = selected.camScale || 1;
  if (!running) {
    orbit += dt * 0.3;
    camera.position.set(vehicle.pos.x + Math.sin(orbit) * 8 * cs, vehicle.pos.y + 2.2 * cs, vehicle.pos.z + Math.cos(orbit) * 8 * cs);
    camera.lookAt(vehicle.pos.x, vehicle.pos.y + 0.8 * cs, vehicle.pos.z); camPos.copy(camera.position);
  } else {
    const f = vehicle.forward();
    const cockpit=camMode===2;car.root.visible=!cockpit;dash.hidden=!cockpit;
    if(cockpit){document.querySelector('#wheel').style.transform=`rotate(${vehicle.steerAngle*180}deg)`;document.querySelector('#readout').textContent=`${Math.round(vehicle.speedKmh())} km/h  •  ${Math.round(vehicle.rpm)} RPM  •  ${vehicle.gear===0?'R':vehicle.gear-1}`}
    const offsets = [[-7 * cs, 2.6 * cs], [-12 * cs, 4.5 * cs], [0.3, 1.4 * cs]];
    const [back, up] = offsets[camMode];
    const target = vehicle.pos.clone().addScaledVector(f, back).add(new THREE.Vector3(0, up, 0));
    camPos.lerp(target, camMode === 2 ? 1 : 1 - Math.exp(-dt * 8));
    camera.position.copy(camPos);
    if (!reducedMotion.matches && vehicle.nitroActive) { const a = vehicle.boost > 1.6 ? 0.1 : 0.05; camera.position.add(new THREE.Vector3((Math.random() - 0.5) * a, (Math.random() - 0.5) * a, 0)); }
    look.copy(vehicle.pos).addScaledVector(f, 6).add(new THREE.Vector3(0, 1 * cs, 0));
    camera.lookAt(look);
  }
  const desiredFov = reducedMotion.matches ? 65 : 65 + Math.min(vehicle.speedKmh() / 10, 25) + (vehicle.nitroActive ? (vehicle.boost > 1.6 ? 14 : 8) : 0);
  camera.fov += (desiredFov - camera.fov) * (1 - Math.exp(-6 * dt));
  camera.updateProjectionMatrix();
  sun.position.copy(vehicle.pos).addScaledVector(sunDir, 200); sun.target.position.copy(vehicle.pos);
}

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const step = 1 / 120;
let remainder = 0;
const clock = new THREE.Clock();
function loop() {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (running) {
    const inp = input.state();
    let pad;
    try{pad=navigator.getGamepads?.()?.find(p=>p?.connected)}catch{}
    const pressed=!!pad?.buttons[9]?.pressed;if(pressed&&!padDown)restart();padDown=pressed;
    remainder += dt;
    while (remainder + 1e-12 >= step) {
      if(!meeting||(meeting.race.time>=0&&!meeting.race.finish))vehicle.update(step, inp);
      const racing=meeting&&!meeting.race.finish;
      meeting?.race.step(step,vehicle);
      if(racing&&meeting.race.finish){
       const {finish,place}=meeting.race,key=course+pace.value;
       profile.points+=(5-place)*25;profile.best[key]=Math.min(profile.best[key]??Infinity,finish);
       try{localStorage.setItem('zt_v3',JSON.stringify(profile))}catch{}stats();
      }
      remainder -= step;
    }
    drift.update(vehicle, dt);
    if(coastal)world.checkpoints.update(vehicle.pos, performance.now());
    if (world.checkpoints.lap > lastLap) { lastLap = world.checkpoints.lap; board.submit(world.checkpoints.best, drift.total, selected.id); }
    hud.update(vehicle, world.checkpoints, drift);
    audio.update(vehicle.rpm / (vehicle.redline / 8200), vehicle.throttle,vehicle.speedKmh(),meeting?.wet||0);
  }
  meeting?.draw(dt,vehicle,running);
  car.sync(vehicle, meeting?.race.finish?0:dt);
  updateCamera(dt);
  if(low)renderer.render(scene,camera);else composer.render();
  requestAnimationFrame(loop);
}
loop();

addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); });
