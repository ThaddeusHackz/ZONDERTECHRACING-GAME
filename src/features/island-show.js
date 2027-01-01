import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/*
  ZonderTech Island presentation layer: lighting moods, diorama and studio
  cameras, and the extra controls (map view, mouse drive, slow-mo, underglow,
  fireworks). Order 40 so it has the final word after every other feature.
*/
export const order = 40;

const THEMES = {
  studio: { label: 'STUDIO DAY', top: '#f4f4f3', bottom: '#c9cbcd', sun: 0xfff1dc, sunI: 2.1, dir: [-0.5, 0.78, 0.38], sky: 0xdde9ff, ground: 0x8a7a66, hemi: 0.6, env: 0.42, exposure: 0.92, bloom: 0.12, threshold: 1.25, night: 0 },
  sunset: { label: 'GOLDEN SUNSET', top: '#33427a', bottom: '#f6a56a', sun: 0xff9a4a, sunI: 3.4, dir: [-0.85, 0.3, 0.42], sky: 0xffb28a, ground: 0x3a2c3c, hemi: 0.7, env: 0.4, exposure: 1.0, bloom: 0.45, threshold: 0.92, night: 0.4 },
  night: { label: 'NEON NIGHT', top: '#02040d', bottom: '#17224a', sun: 0x8aa8ff, sunI: 0.7, dir: [0.35, 0.8, -0.4], sky: 0x4660b0, ground: 0x140f22, hemi: 0.55, env: 0.16, exposure: 1.05, bloom: 0.5, threshold: 0.82, night: 1 },
};
const ORDER = Object.keys(THEMES);
const ALIAS = { noon: 'studio', day: 'studio', storm: 'night' };

function gradient(top, bottom) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d'), grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, top); grd.addColorStop(1, bottom); g.fillStyle = grd; g.fillRect(0, 0, 4, 256);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

export function install(ctx) {
  const { scene, camera, renderer, sun, sunDir, hemi, sky, world, input } = ctx;
  if (!world.studio) return;
  const $ = s => document.querySelector(s);
  const reduced = () => ctx.reducedMotion.matches;

  document.body.classList.add('island');
  sky.visible = false;
  scene.fog = new T.FogExp2(0xdfe1e3, 0);
  renderer.toneMapping = T.NeutralToneMapping;
  if (!ctx.low) {
    const pmrem = new T.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  }
  ctx.refreshEnv = () => {};
  if (ctx.rays) ctx.rays.enabled = false;

  // ------------------------------------------------------------ photo studio
  const STUDIO = new T.Vector3(0, 600, 0);
  const studio = new T.Group(); studio.position.copy(STUDIO); studio.visible = false; scene.add(studio);
  const backdrop = new T.Mesh(new T.SphereGeometry(55, 32, 20), new T.MeshBasicMaterial({ map: gradient('#9da0a5', '#d6d8da'), side: T.BackSide, toneMapped: false }));
  const floor = new T.Mesh(new T.CircleGeometry(30, 72).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0xa9acb0, roughness: 0.42, metalness: 0.05 }));
  floor.receiveShadow = true;
  const ring = new T.Mesh(new T.RingGeometry(4.2, 4.26, 96).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xff6a1f }));
  ring.position.y = 0.01;
  const softbox = new T.DirectionalLight(0xffffff, 0.4); softbox.position.set(6, 4, 8);
  studio.add(backdrop, floor, ring, softbox, softbox.target);
  softbox.visible = true;

  // --------------------------------------------------------- lighting moods
  const backgrounds = Object.fromEntries(ORDER.map(k => [k, gradient(THEMES[k].top, THEMES[k].bottom)]));
  let name = 'studio';
  try { const s = localStorage.getItem('zt_island_light'); if (THEMES[s]) name = s; } catch { /* storage blocked */ }
  if (ctx.params.has('night')) name = 'night';
  if (ctx.params.has('sunset')) name = 'sunset';
  function apply() {
    const t = THEMES[name];
    scene.background = backgrounds[name];
    sunDir.set(...t.dir).normalize(); world.uniforms.uSunDir.value.copy(sunDir);
    sun.color.setHex(t.sun); world.look.sun = t.sunI; sun.intensity = t.sunI;
    hemi.color.setHex(t.sky); hemi.groundColor.setHex(t.ground); hemi.intensity = t.hemi;
    scene.environmentIntensity = t.env;
    if (ctx.bloom) { ctx.bloom.strength = t.bloom; ctx.bloom.threshold = t.threshold; ctx.bloom.radius = 0.5; }
    world.setNight(t.night);
    ctx.light = { name, theme: t }; ctx.lightTheme = name;
  }
  ctx.setLightTheme = next => {
    next = ALIAS[next] || next;
    if (!THEMES[next]) return name;
    name = next; apply();
    try { localStorage.setItem('zt_island_light', name); } catch { /* storage blocked */ }
    ctx.toast?.(`LIGHT · ${THEMES[name].label}`, 'good');
    return name;
  };
  apply();

  // ------------------------------------------------------- menu view switch
  let view = ctx.params.has('garage') ? 'garage' : 'island', map = false, mouseDrive = false, slow = false, glowOn = true;
  const orbit = { yaw: 0, pitch: 0, zoom: 1, drag: null, idle: 0 };
  const switcher = document.createElement('div'); switcher.className = 'view-switch';
  switcher.innerHTML = '<button type="button" data-v="island">THE ISLAND</button><button type="button" data-v="garage">GARAGE</button><button type="button" data-v="light">LIGHTING</button>';
  $('#menu').append(switcher);
  function setView(v) {
    view = v; orbit.yaw = orbit.pitch = 0; orbit.zoom = 1;
    studio.visible = v === 'garage';
    ctx.showroom = v === 'garage' ? STUDIO : null;
    document.body.classList.toggle('garage-view', v === 'garage');
    for (const b of switcher.children) b.setAttribute('aria-pressed', String(b.dataset.v === v));
  }
  switcher.onclick = e => {
    const v = e.target.dataset.v;
    if (v === 'light') ctx.setLightTheme(ORDER[(ORDER.indexOf(name) + 1) % ORDER.length]); else if (v) setView(v);
  };
  $('#garage').addEventListener('click', () => setView('garage'));
  setView(view);

  const canvas = renderer.domElement;
  const onDown = e => { if (e.target === canvas || e.target.closest?.('#menu') && !e.target.closest('button,a,input,select,#garage')) orbit.drag = [e.clientX, e.clientY]; };
  addEventListener('pointerdown', onDown);
  addEventListener('pointerup', () => { orbit.drag = null; });
  const mouse = { x: innerWidth / 2, buttons: 0 };
  addEventListener('pointermove', e => {
    mouse.x = e.clientX; mouse.buttons = e.buttons;
    if (!orbit.drag) return;
    orbit.yaw -= (e.clientX - orbit.drag[0]) * 0.005;
    orbit.pitch = T.MathUtils.clamp(orbit.pitch + (e.clientY - orbit.drag[1]) * 0.003, -0.3, 0.75);
    orbit.drag = [e.clientX, e.clientY]; orbit.idle = 0;
  });
  addEventListener('mousedown', e => { mouse.buttons = e.buttons; });
  addEventListener('mouseup', e => { mouse.buttons = e.buttons; });
  addEventListener('contextmenu', e => { if (mouseDrive) e.preventDefault(); });
  addEventListener('wheel', e => { if (!ctx.running || map) { if (!e.target.closest?.('#garage,.panel')) orbit.zoom = T.MathUtils.clamp(orbit.zoom * (1 + e.deltaY * 0.001), 0.3, 1.7); } }, { passive: true });

  // -------------------------------------------------------------- controls
  addEventListener('keydown', e => {
    if (e.repeat || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
    if (e.code === 'KeyL') ctx.setLightTheme(ORDER[(ORDER.indexOf(name) + 1) % ORDER.length]);
    if (e.code === 'KeyM' && ctx.running) { map = !map; orbit.zoom = 1; orbit.yaw = orbit.pitch = 0; ctx.toast?.(map ? 'ISLAND MAP · drag to orbit, scroll to zoom' : 'CHASE VIEW', 'good'); }
    if (e.code === 'KeyV') { mouseDrive = !mouseDrive; ctx.toast?.(mouseDrive ? 'MOUSE DRIVE · move to steer, left gas, right brake' : 'MOUSE DRIVE OFF', 'good'); }
    if (e.code === 'KeyU') { glowOn = !glowOn; ctx.toast?.(glowOn ? 'UNDERGLOW ON' : 'UNDERGLOW OFF'); }
    if (e.code === 'KeyX') slow = true;
  });
  addEventListener('keyup', e => { if (e.code === 'KeyX') slow = false; });
  addEventListener('blur', () => { slow = false; orbit.drag = null; });
  const shaped = input.state.bind(input);
  input.state = () => {
    const s = shaped();
    if (mouseDrive) {
      s.steer = T.MathUtils.clamp((innerWidth / 2 - mouse.x) / (innerWidth * 0.22), -1, 1);
      if (mouse.buttons & 1) s.throttle = 1;
      if (mouse.buttons & 2) s.brake = 1;
    }
    return s;
  };

  // ------------------------------------------------------------- car lights
  const rig = new T.Group(); scene.add(rig);
  const beam = new T.SpotLight(0xdde9ff, 0, 90, 0.52, 0.65, 1.2); beam.position.set(0, 1.1, 2.2); beam.target.position.set(0, 0, 24);
  const under = new T.PointLight(0x18e0ff, 0, 9, 1.6); under.position.set(0, 0.35, 0);
  rig.add(beam, beam.target, under);
  const marker = new T.Mesh(new T.ConeGeometry(5, 13, 4).rotateX(Math.PI), new T.MeshBasicMaterial({ color: 0xff6a1f, depthTest: false }));
  marker.renderOrder = 10; scene.add(marker);

  // ------------------------------------------------------ dust and fireworks
  function particles(count, size, additive) {
    const geo = new T.BufferGeometry(), pos = new Float32Array(count * 3).fill(-999), col = new Float32Array(count * 3);
    geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3));
    const dot = document.createElement('canvas'); dot.width = dot.height = 32;
    const g = dot.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32);
    const points = new T.Points(geo, new T.PointsMaterial({ size, map: new T.CanvasTexture(dot), vertexColors: true, transparent: true, depthWrite: false, opacity: additive ? 1 : 0.55, blending: additive ? T.AdditiveBlending : T.NormalBlending }));
    points.frustumCulled = false; scene.add(points);
    const items = Array.from({ length: count }, () => ({ v: new T.Vector3(), life: 0 }));
    let next = 0;
    return {
      emit(x, y, z, vx, vy, vz, life, color) {
        const i = next++ % count; pos.set([x, y, z], i * 3); color.toArray(col, i * 3); items[i].v.set(vx, vy, vz); items[i].life = life;
      },
      update(dt, gravity) {
        items.forEach((p, i) => {
          if (p.life <= 0) return;
          p.life -= dt; p.v.y -= gravity * dt;
          if (p.life <= 0) { pos[i * 3 + 1] = -999; return; }
          pos[i * 3] += p.v.x * dt; pos[i * 3 + 1] += p.v.y * dt; pos[i * 3 + 2] += p.v.z * dt;
        });
        geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
      },
    };
  }
  const dust = particles(700, 3.2, false), sparks = particles(1400, 4.5, true);
  const tint = new T.Color();
  let burstIn = 2, celebrate = 0;
  ctx.on('finish', () => { celebrate = 9; });
  ctx.on('restart', () => { celebrate = 0; map = false; });
  function firework(cx, cy, cz) {
    tint.setHSL(Math.random(), 1, 0.62);
    for (let i = 0; i < 130; i++) {
      const v = new T.Vector3().randomDirection().multiplyScalar(14 + Math.random() * 14);
      sparks.emit(cx, cy, cz, v.x, v.y, v.z, 1.1 + Math.random() * 0.9, tint);
    }
  }

  // ----------------------------------------------------------------- camera
  const previous = ctx.freeCam;
  const target = new T.Vector3();
  let clock = 0, wide = false;
  function setNear(near, fov) {
    if (camera.near === near && Math.abs(camera.fov - fov) < 0.01) return;
    camera.near = near; camera.fov = fov; camera.updateProjectionMatrix();
  }
  ctx.freeCam = dt => {
    clock += dt; orbit.idle += dt;
    const portrait = Math.max(1, 1.5 / camera.aspect);
    wide = map || (!ctx.running && view === 'island');
    if (wide) {
      const yaw = orbit.yaw - 0.2 + (reduced() ? 0 : Math.sin(clock * 0.12) * 0.1);
      const pitch = T.MathUtils.clamp(0.62 + orbit.pitch, 0.2, 1.4);
      const dist = 1170 * orbit.zoom * portrait;
      target.set(0, 0, 10);
      if (map && orbit.zoom < 0.8) target.lerp(ctx.vehicle.pos, (0.8 - orbit.zoom) * 2);
      camera.position.set(target.x + Math.sin(yaw) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(yaw) * Math.cos(pitch) * dist);
      camera.lookAt(target);
      setNear(4, 28);
      return true;
    }
    if (camera.near !== 0.1) { camera.near = 0.1; camera.updateProjectionMatrix(); }
    if (!ctx.running) { // garage: front three-quarter, as in the studio photographs
      const scale = (ctx.selected.camScale || 1) * orbit.zoom * portrait;
      const yaw = ctx.vehicle.heading + 0.72 + orbit.yaw + (reduced() || orbit.idle < 4 ? 0 : Math.sin(clock * 0.25) * 0.5);
      const dist = 12.5 * scale;
      camera.position.set(STUDIO.x + Math.sin(yaw) * dist, STUDIO.y + 2.2 * scale + orbit.pitch * 8, STUDIO.z + Math.cos(yaw) * dist);
      camera.lookAt(STUDIO.x, STUDIO.y + 0.15, STUDIO.z);
      setNear(0.1, 27);
      return true;
    }
    return previous ? previous(dt) : false;
  };

  ctx.on('start', () => { setView('island'); switcher.hidden = true; });

  let shadowWide = null;
  ctx.on('frame', (dt, v) => {
    world.animate(dt);
    ctx.timeScale = slow && ctx.running ? 0.3 : 1;
    const car = ctx.car, driving = ctx.running;

    // grip and dust change with the surface under the wheels
    const dirt = world.surfaceAt(v.pos.x, v.pos.z) === 'dirt';
    world.mu = dirt ? 0.82 : 1.04;
    if (driving || view !== 'garage') {
      const f = v.forward();
      const ahead = world.heightAt(v.pos.x + f.x * 1.6, v.pos.z + f.z * 1.6), behind = world.heightAt(v.pos.x - f.x * 1.6, v.pos.z - f.z * 1.6);
      car.root.rotation.order = 'YXZ'; car.root.rotation.x = -Math.atan2(ahead - behind, 3.2);
      if (dirt && driving && v.speedKmh() > 18) {
        tint.set(0xc66a38);
        for (let i = 0; i < 3; i++) dust.emit(v.pos.x - f.x * 2.4 + (Math.random() - 0.5) * 2, v.pos.y + 0.4, v.pos.z - f.z * 2.4 + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3 - f.x * 2, 1 + Math.random() * 2, (Math.random() - 0.5) * 3 - f.z * 2, 1.2, tint);
      }
    }

    const t = THEMES[name];
    rig.position.copy(car.root.position); rig.rotation.y = v.heading;
    rig.visible = driving || view === 'garage';
    beam.intensity = driving ? t.night * 260 : 0;
    under.intensity = glowOn && driving ? (t.night * 22 + (v.nitroActive ? 30 : 0)) : 0;
    under.color.setHSL(v.nitroActive ? 0.08 : (clock * 0.08) % 1, 1, 0.55);

    marker.visible = map || (driving && wide);
    marker.position.set(v.pos.x, v.pos.y + 22 + Math.sin(clock * 5) * 3, v.pos.z); marker.rotation.y = clock * 2;

    celebrate = Math.max(0, celebrate - dt); burstIn -= dt;
    if (burstIn <= 0 && (celebrate > 0 || name === 'night') && view !== 'garage') {
      burstIn = celebrate > 0 ? 0.28 : 2.6;
      const base = celebrate > 0 ? v.pos : { x: 396, z: 150 };
      firework(base.x + (Math.random() - 0.5) * 90, 55 + Math.random() * 35, base.z + (Math.random() - 0.5) * 90);
    }
    dust.update(dt, -0.5); sparks.update(dt, 9);

    // start lights follow the race countdown
    const time = ctx.meeting?.race.time ?? 0;
    world.startLights.forEach((bulb, i) => {
      const go = driving && time >= 0, on = driving && i < Math.ceil((time + 3) / 3 * 5);
      bulb.material.emissive.setHex(go ? 0x36ff7a : 0xff2a12);
      bulb.material.emissiveIntensity = go || on ? 3.5 : 0.15;
    });

    // one shadow frustum for the whole diorama, a tight one for driving
    const inStudio = !driving && view === 'garage';
    if (shadowWide !== wide) {
      shadowWide = wide;
      const size = wide ? 520 : 70;
      Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: wide ? 1700 : 520 });
      sun.shadow.normalBias = wide ? 1.1 : 0.035; sun.shadow.bias = -0.0004;
      sun.shadow.camera.updateProjectionMatrix();
    }
    if (wide) { sun.target.position.set(0, 0, 0); sun.position.copy(sunDir).multiplyScalar(850); }
    sun.intensity = inStudio ? 1.15 : t.sunI;
    if (inStudio) { hemi.intensity = 0.5; scene.environmentIntensity = 0.6; sun.color.setHex(0xffffff); sun.position.set(3, 10, 5).add(STUDIO); sun.target.position.copy(STUDIO); }
    else { hemi.intensity = t.hemi; scene.environmentIntensity = t.env; sun.color.setHex(t.sun); }
    renderer.toneMappingExposure = inStudio ? 0.95 : t.exposure;
    if (ctx.bloom) ctx.bloom.strength = inStudio ? 0.08 : t.bloom;
    if (ctx.grade) { ctx.grade.uniforms.uSunVis.value = 0; ctx.grade.uniforms.uVignette.value = wide || inStudio ? 0.08 : 0.24 + (ctx.drive?.speed || 0) * 0.16; }
  });
}
