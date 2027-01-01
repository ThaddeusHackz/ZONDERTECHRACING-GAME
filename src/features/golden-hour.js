import * as T from 'three';

/*
  Golden hour for Biome 01. One low sun over the Atlantic, warm IBL, long shadows,
  a bloom-feeding solar disc, cool bounce fill from the city and a slow 8-minute
  sunset arc so the scene never looks static.
  Order -20: runs before the post stack so every pass sees the final lighting.
*/
export const order = -20;

const TWO_PI = Math.PI * 2;

export function install(ctx) {
  if (ctx.world?.studio || ctx.world?.cinematic) return; // ZonderTech Island brings its own lighting (island-show.js)
  const { scene, sky, sun, sunDir, hemi, world, renderer } = ctx;
  const reduced = ctx.reducedMotion?.matches;
  const low = ctx.low || ctx.mobile;

  // ---- solar arc: sits ~6.5° up, drops to ~2.5° across the session.
  let t = 0;
  const elevation = () => T.MathUtils.degToRad(6.6) - (reduced ? 0 : Math.min(t / 480, 1) * T.MathUtils.degToRad(4.1));
  const azimuth = T.MathUtils.degToRad(-72);

  function placeSun() {
    const phi = Math.PI / 2 - elevation();
    sunDir.setFromSphericalCoords(1, phi, azimuth);
    sun.position.copy(sunDir).multiplyScalar(420);
    sun.target.position.set(0, 0, 0);
  }
  placeSun();

  // ---- physical sky tuned for the reference frames: hazy marine air, warm horizon.
  sun.color.setHex(0xffd0a0);
  sun.intensity = 4.35;
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(low ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 1, far: 620 });
  sun.shadow.bias = -0.00035; sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 2.4;
  sun.shadow.camera.updateProjectionMatrix();

  hemi.color.setHex(0xffd9b6);
  hemi.groundColor.setHex(0x3d3a2e);
  hemi.intensity = 0.55;

  if (sky?.material?.uniforms) {
    const u = sky.material.uniforms;
    u.turbidity.value = 7.4;
    u.rayleigh.value = 2.35;
    u.mieCoefficient.value = 0.011;
    u.mieDirectionalG.value = 0.86;
    u.sunPosition.value.copy(sunDir);
  }

  // ---- cool rim/fill from the city side so the trucks read against the sun.
  const fill = new T.DirectionalLight(0x9fc2e8, 0.55);
  fill.position.set(160, 60, -120);
  scene.add(fill);

  // ---- fog: warm marine haze that keeps the port and skyline as silhouettes.
  scene.fog = new T.FogExp2(0xf0c9a0, world?.look?.fog ?? 0.00072);
  scene.fog.color.setHex(0xf3cda6);

  // ---- solar disc + halo, added to the scene so bloom, god rays and the grade
  //      all pick up real HDR energy instead of a painted sprite.
  const halo = (() => {
    const size = 128;
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const g = cv.getContext('2d');
    const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.16, 'rgba(255,244,214,0.95)');
    grd.addColorStop(0.42, 'rgba(255,204,140,0.35)');
    grd.addColorStop(1, 'rgba(255,170,110,0)');
    g.fillStyle = grd; g.fillRect(0, 0, size, size);
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    const sprite = new T.Sprite(new T.SpriteMaterial({
      map: tex, color: new T.Color(2.1, 1.6, 1.1), transparent: true,
      blending: T.AdditiveBlending, depthWrite: false, depthTest: false, fog: false,
    }));
    sprite.scale.setScalar(1300);
    sprite.renderOrder = -1;
    scene.add(sprite);
    return sprite;
  })();

  // ---- water, sun and sky follow the camera so the world reads as infinite.
  const sunWorld = new T.Vector3();
  let envClock = 0;

  ctx.on('frame', (dt) => {
    t += dt;
    placeSun();
    sunWorld.copy(sunDir);
    const e = elevation();
    const warm = 1 - T.MathUtils.smoothstep(e, T.MathUtils.degToRad(1.5), T.MathUtils.degToRad(9));
    sun.intensity = 4.35 - warm * 0.5;
    sun.color.setRGB(1, 0.8 - warm * 0.06, 0.62 - warm * 0.1);
    halo.position.copy(ctx.camera.position).addScaledVector(sunDir, 3200);
    halo.material.opacity = 0.85;
    if (sky?.material?.uniforms) sky.material.uniforms.sunPosition.value.copy(sunDir);
    scene.fog.color.setRGB(0.95 - warm * 0.05, 0.8 - warm * 0.04, 0.63 - warm * 0.02);
    if (world?.oceanUniforms) {
      world.oceanUniforms.uTime.value = t;
      world.oceanUniforms.uSun.value.copy(sunDir);
      world.oceanUniforms.uHorizon.value.copy(scene.fog.color);
    }
    if (world?.ocean) {
      world.ocean.position.set(ctx.camera.position.x - 600, world.ocean.position.y, ctx.camera.position.z);
    }
    // Re-bake IBL every few seconds so the reflection follows the sinking sun.
    envClock += dt;
    if (!low && envClock > 6 && ctx.refreshEnv) { envClock = 0; ctx.refreshEnv(); }
  });

  // ---- start lights: five bulbs, red-red-red, then green on GO.
  const lights = world?.startLights || [];
  let goTimer = 0;
  ctx.on('start', () => { goTimer = 3.2; });
  ctx.on('restart', () => { goTimer = 3.2; });
  ctx.on('frame', (dt) => {
    if (!lights.length) return;
    goTimer = Math.max(0, goTimer - dt);
    const green = goTimer <= 0.001;
    const seq = Math.ceil(goTimer);        // 3,2,1 countdown
    lights.forEach((bulb, i) => {
      const mat = bulb.material;
      if (green) {
        mat.color.setHex(0x062b12); mat.emissive.setHex(0x36ff7a); mat.emissiveIntensity = 3.4;
      } else {
        const on = i < (5 - seq);
        mat.color.setHex(0x2a0704);
        mat.emissive.setHex(on ? 0xff2a12 : 0x270703);
        mat.emissiveIntensity = on ? 4 : 0.05;
      }
    });
  });

  renderer.toneMappingExposure = Math.max(renderer.toneMappingExposure, 0.78);
  ctx.sunDirValue = sunDir;
  ctx.sunWorld = sunWorld;
  ctx.azimuth = azimuth;
  ctx.elevation = elevation;
  ctx.halo = halo;
  ctx.TWO_PI = TWO_PI;
}
