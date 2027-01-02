import * as T from 'three';
import { skyDome } from '../stages/kit.js';

/*
  Lighting and cinematography for the photo-matched stages:
  painted sky + matching IBL, per-stage sun, L cycles time of day,
  the menu holds the reference photo's camera angle, and the countdown
  swoops from that shot down into the chase camera.
  Order 31: wraps the photo-mode camera installed earlier.
*/
export const order = 31;

const TIMES = {
  photo: { label: 'PHOTO LIGHT' },
  sunset: { label: 'DEEP SUNSET', sun: 0xff9a55, sunI: 3.6, hemiSky: 0xffb59a, hemiI: 0.6, zenith: 0x55639a, horizon: 0xf7a46e, sunGlow: 0xff8a3a, fog: 0xd8906c, exposure: 0.86, bloom: 0.5, elev: 0.1 },
  night: { label: 'NIGHT RUN', sun: 0x9db4ff, sunI: 0.9, hemiSky: 0x33447f, hemiI: 0.65, zenith: 0x040818, horizon: 0x1b2750, sunGlow: 0x8aa0ff, fog: 0x101a38, exposure: 1.05, bloom: 0.85, elev: 0.55, stars: 1 },
};

export function install(ctx) {
  const { world, scene, sky, sun, sunDir, hemi, renderer, camera } = ctx;
  if (!world.cinematic) return;
  const base = world.preset, u = world.uniforms;
  sky.visible = false;
  document.body.classList.add('cinematic');
  const dome = skyDome(u); scene.add(dome);
  sun.castShadow = !ctx.low;
  sun.shadow.mapSize.setScalar(ctx.low || ctx.mobile ? 1024 : 4096);
  Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 1, far: 520 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06; sun.shadow.camera.updateProjectionMatrix();

  const pmrem = ctx.low ? null : new T.PMREMGenerator(renderer);
  let env;
  const refresh = () => {
    if (!pmrem) return;
    const s = new T.Scene(); s.add(skyDome(u));
    const next = pmrem.fromScene(s, 0, 1, 1200);
    scene.environment = next.texture; scene.environmentIntensity = 0.55; env?.dispose(); env = next;
  };

  const names = Object.keys(TIMES);
  let time = 'photo';
  function apply() {
    const t = { ...base, elev: base.dir[1], stars: 0, ...TIMES[time] };
    sunDir.set(base.dir[0], t.elev, base.dir[2]).normalize();
    u.uSunDir.value.copy(sunDir); u.uSunColor.value.set(t.sunGlow); u.uZenith.value.set(t.zenith); u.uHorizon.value.set(t.horizon); u.uStars.value = t.stars;
    sun.color.set(t.sun); sun.intensity = world.look.sun = t.sunI;
    hemi.color.set(t.hemiSky); hemi.groundColor.set(base.hemiGround); hemi.intensity = t.hemiI;
    scene.fog.color.set(t.fog); scene.fog.density = world.look.fog = base.fogD;
    renderer.toneMappingExposure = t.exposure;
    if (ctx.bloom) { ctx.bloom.strength = t.bloom; ctx.bloom.threshold = 0.86; ctx.bloom.radius = 0.6; }
    ctx.lightTheme = time;
    refresh();
    const chip = document.getElementById('chip-light'); if (chip) chip.textContent = TIMES[time].label;
  }
  apply();
  ctx.setLightTheme = name => { if (TIMES[name]) { time = name; apply(); ctx.toast?.(TIMES[time].label, 'good'); } };
  addEventListener('keydown', e => { if (e.code === 'KeyL' && !e.repeat) ctx.setLightTheme(names[(names.indexOf(time) + 1) % names.length]); });

  // ---- cameras
  if (world.showroom) { ctx.showroom = world.showroom; ctx.showroomYaw = -Math.PI / 2 - 0.25; }
  const heroPos = new T.Vector3(...world.hero.pos), heroLook = new T.Vector3(...world.hero.look);
  const chasePos = new T.Vector3(), chaseLook = new T.Vector3(), tmp = new T.Vector3();
  let clock = 0;
  const previous = ctx.freeCam;
  ctx.freeCam = dt => {
    if (previous?.(dt)) return true;
    if (!ctx.running && ctx.showroom) return false; // orbit the selected car on the forecourt
    const race = ctx.meeting?.race, v = ctx.vehicle;
    clock += dt;
    let k = 0;
    if (ctx.running) {
      if (!race || race.time >= 0 || ctx.reducedMotion.matches) return false;
      k = T.MathUtils.smootherstep(1 + race.time / 2.7, 0, 1); // countdown -3 … 0
    }
    const f = v.forward();
    chasePos.copy(v.pos).addScaledVector(f, -7.5); chasePos.y += 2.8;
    chaseLook.copy(v.pos).addScaledVector(f, 6); chaseLook.y += 1;
    const drift = ctx.reducedMotion.matches ? 0 : Math.sin(clock * 0.16);
    tmp.set(heroPos.x + drift * 9, heroPos.y + drift * 2, heroPos.z - drift * 5);
    camera.position.lerpVectors(tmp, chasePos, k);
    camera.lookAt(tmp.lerpVectors(heroLook, chaseLook, k));
    camera.fov = T.MathUtils.lerp(52, 65, k); camera.updateProjectionMatrix();
    return true;
  };

  const ambient = scene.getObjectByName('showcase');
  ctx.on('frame', dt => { if (ambient) ambient.visible = !ctx.running; world.animate(ctx.paused ? 0 : dt); dome.position.copy(camera.position); });
  ctx.on('frame', () => {
    (world.startLights || []).forEach((bulb, i) => {
      const t = ctx.meeting?.race.time ?? -3;
      const m = bulb.material;
      m.emissive.setHex(t >= 0 ? 0x22ff55 : 0xff2200);
      m.emissiveIntensity = t >= 0 ? (t < 3 ? 4 : 0.2) : ctx.running && t > -3 + i * 0.55 ? 5 : 0.1;
    });
  });
}
