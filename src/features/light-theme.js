import * as T from 'three';

/*
  Light themes, ported from the reference build's sky packs: golden hour
  (default), night, high day and storm. Golden hour keeps its slow sunset arc;
  the other packs take over sun direction, sky scattering, fog, exposure, bloom
  and emissive energy. Storm adds driving rain and takes 28% of the grip away.
  Cycle with L or pick one in the pause panel; the choice persists.
  Order -19: after golden-hour (-20) so these values win.
*/
export const order = -19;

export const THEMES = {
  sunset: {
    label: 'GOLDEN HOUR', sun: 0xffd0a0, sunI: 4.35, hemiSky: 0xffd9b6, hemiGround: 0x3d3a2e, hemiI: 0.55,
    fog: 0xf3cda6, fogD: 0.00072, turbidity: 7.4, rayleigh: 2.35, mie: 0.011, exposure: 0.78,
    bloom: 0.35, emissive: 1, wet: 0, grip: 1, rain: false, halo: 1, fill: 0x9fc2e8,
    elevation: 6.6, azimuth: -72,
  },
  night: {
    label: 'NIGHT RUN', sun: 0xa9c2ff, sunI: 0.85, hemiSky: 0x2b3a72, hemiGround: 0x0c0a18, hemiI: 0.5,
    fog: 0x0a1024, fogD: 0.0016, turbidity: 1.8, rayleigh: 0.5, mie: 0.006, exposure: 1.02,
    bloom: 0.85, emissive: 2.1, wet: 0.12, grip: 1, rain: false, halo: 0.22, fill: 0x2b4a9a,
    elevation: 34, azimuth: 128,
  },
  day: {
    label: 'HIGH NOON', sun: 0xfff3dc, sunI: 5.4, hemiSky: 0xcfe4ff, hemiGround: 0x6b6455, hemiI: 0.95,
    fog: 0xc3d9ea, fogD: 0.00042, turbidity: 3.1, rayleigh: 1.55, mie: 0.008, exposure: 0.72,
    bloom: 0.14, emissive: 0.55, wet: 0, grip: 1, rain: false, halo: 0.75, fill: 0xbfd8f2,
    elevation: 58, azimuth: -34,
  },
  storm: {
    label: 'STORM', sun: 0x9aa7b4, sunI: 1.15, hemiSky: 0x6d7683, hemiGround: 0x24282c, hemiI: 0.62,
    fog: 0x5b6472, fogD: 0.0031, turbidity: 9.5, rayleigh: 1.1, mie: 0.02, exposure: 0.86,
    bloom: 0.3, emissive: 1.25, wet: 0.85, grip: 0.72, rain: true, halo: 0.1, fill: 0x6c7f96,
    elevation: 24, azimuth: -104,
  },
};

export const ORDER = ['sunset', 'night', 'day', 'storm'];

function rainLines(count = 1400) {
  const pos = new Float32Array(count * 6);
  const seeds = Array.from({ length: count }, () => [
    Math.random() * 90 - 45, Math.random() * 34, Math.random() * 90 - 45, 32 + Math.random() * 22,
  ]);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  const mesh = new T.LineSegments(geo, new T.LineBasicMaterial({
    color: 0xa8cfff, transparent: true, opacity: 0.34, depthWrite: false, fog: false,
  }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 2;
  const wrap = (v, c) => c + ((((v - c + 45) % 90) + 90) % 90) - 45;
  return {
    mesh,
    update(dt, cam) {
      seeds.forEach((d, i) => {
        d[1] -= d[3] * dt;
        if (d[1] < 0) d[1] += 34;
        const x = wrap(d[0], cam.x), z = wrap(d[2], cam.z), y = d[1] + cam.y - 9;
        pos[i * 6] = x; pos[i * 6 + 1] = y; pos[i * 6 + 2] = z;
        pos[i * 6 + 3] = x + 0.14; pos[i * 6 + 4] = y + 1.15; pos[i * 6 + 5] = z + 0.05;
      });
      geo.attributes.position.needsUpdate = true;
    },
  };
}

export function install(ctx) {
  if (ctx.world?.studio || ctx.world?.cinematic) return; // ZonderTech Island brings its own lighting (island-show.js)
  const { scene, sun, sunDir, hemi, sky, renderer } = ctx;
  const stored = (() => { try { return localStorage.getItem('zt_light'); } catch { return null; } })();
  let name = THEMES[stored] ? stored : 'sunset';
  const state = { name, get theme() { return THEMES[name]; } };
  ctx.light = state;

  const rain = ctx.low || ctx.mobile ? null : rainLines(1200);
  if (rain) scene.add(rain.mesh);

  const halo = scene.children.find((o) => o.isSprite) || null;
  const fill = scene.children.find((o) => o.isDirectionalLight && o !== sun && o.position.x > 0) || null;

  // Emissive boost for night/storm. Start lights animate themselves, so skip them.
  const startMats = new Set((ctx.world?.startLights || []).map((l) => l.material));
  const emissives = [];
  scene.traverse((o) => {
    const m = o.material;
    if (!m || startMats.has(m) || !m.emissive || m.userData?.ztLightBase != null) return;
    m.userData = m.userData || {};
    m.userData.ztLightBase = m.emissiveIntensity ?? 1;
    emissives.push(m);
  });

  let gripCar = null;
  let gripBase = 1;

  function apply(theme) {
    const elev = T.MathUtils.degToRad(theme.elevation);
    sunDir.setFromSphericalCoords(1, Math.PI / 2 - elev, T.MathUtils.degToRad(theme.azimuth));
    sun.color.setHex(theme.sun);
    sun.intensity = theme.sunI;
    hemi.color.setHex(theme.hemiSky);
    hemi.groundColor.setHex(theme.hemiGround);
    hemi.intensity = theme.hemiI;
    if (fill) fill.color.setHex(theme.fill);
    scene.fog = scene.fog || new T.FogExp2(theme.fog, theme.fogD);
    scene.fog.color.setHex(theme.fog);
    scene.fog.density = theme.fogD;
    if (sky?.material?.uniforms) {
      const u = sky.material.uniforms;
      if (u.turbidity) u.turbidity.value = theme.turbidity;
      if (u.rayleigh) u.rayleigh.value = theme.rayleigh;
      if (u.mieCoefficient) u.mieCoefficient.value = theme.mie;
      if (u.sunPosition) u.sunPosition.value.copy(sunDir);
    }
    renderer.toneMappingExposure = theme.exposure;
    if (ctx.bloom) ctx.bloom.strength = theme.bloom;
    if (halo) halo.material.opacity = 0.85 * theme.halo;
    for (const m of emissives) m.emissiveIntensity = m.userData.ztLightBase * theme.emissive;
    if (rain) rain.mesh.visible = theme.rain;
    state.name = name;
    ctx.lightTheme = name;
    ctx.wet = theme.wet;
    ctx.refreshEnv?.();
  }

  function set(next) {
    if (!THEMES[next] || next === name) return name;
    name = next;
    apply(THEMES[name]);
    try { localStorage.setItem('zt_light', name); } catch { /* storage may be blocked */ }
    ctx.toast?.(`LIGHT · ${THEMES[name].label}`, 'good');
    const sel = document.getElementById('opt-light');
    if (sel) sel.value = name;
    return name;
  }
  ctx.setLightTheme = set;

  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyL' || e.repeat) return;
    const el = document.activeElement;
    if (el && /INPUT|SELECT|TEXTAREA/.test(el.tagName)) return;
    set(ORDER[(ORDER.indexOf(name) + 1) % ORDER.length]);
  });

  apply(THEMES[name]);

  ctx.on('frame', (dt, v) => {
    const theme = THEMES[name];
    if (rain && theme.rain) { rain.update(dt || 1 / 60, ctx.camera.position); ctx.wet = theme.wet; }
    if (!v) return;
    if (theme.grip !== 1) {
      if (gripCar !== v) { gripCar = v; gripBase = v.grip || 1; }
      v.grip = gripBase * theme.grip;
    } else if (gripCar === v) {
      v.grip = gripBase;
      gripCar = null;
    }
  });

  // Golden hour repositions the sun every frame from its own arc; keep our pack
  // authoritative by re-asserting the direction after that hook has run.
  ctx.on('frame', () => {
    const theme = THEMES[name];
    if (name === 'sunset') return;
    sunDir.setFromSphericalCoords(1, Math.PI / 2 - T.MathUtils.degToRad(theme.elevation), T.MathUtils.degToRad(theme.azimuth));
    if (sky?.material?.uniforms?.sunPosition) sky.material.uniforms.sunPosition.value.copy(sunDir);
    if (ctx.world?.oceanUniforms) {
      ctx.world.oceanUniforms.uSun?.value.copy(sunDir);
      ctx.world.oceanUniforms.uHorizon?.value.copy(scene.fog.color);
    }
  });
}
