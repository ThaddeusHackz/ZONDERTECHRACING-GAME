import * as T from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/*
  The look. Four things stacked in the right colour space:
   1. bloom in HDR (before tone mapping) for the sun, lamps, containers and paint
   2. screen-space crepuscular rays from the real sun direction (god rays)
   3. after OutputPass: chromatic aberration, anamorphic streaks, S-curve grade,
      speed-driven radial blur, vignette, film grain, lens water, impact blood
   4. a per-frame drive bus so HUD/FX/camera all read the same values
  Every uniform is smoothed, so scrubbing speed never pops.
*/
export const order = 5;

const GodRaysShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSun: { value: new T.Vector2(0.5, 0.8) },
    uVisible: { value: 0 },
    uStrength: { value: 0.9 },
    uTint: { value: new T.Color(1.0, 0.78, 0.52) },
    uDecay: { value: 0.955 },
    uDensity: { value: 0.55 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform vec2 uSun; uniform float uVisible, uStrength, uDecay, uDensity;
    uniform vec3 uTint; varying vec2 vUv;
    const int TAPS = 34;
    void main() {
      vec3 base = texture2D(tDiffuse, vUv).rgb;
      if (uVisible <= 0.001) { gl_FragColor = vec4(base, 1.0); return; }
      vec2 delta = (vUv - uSun) * (uDensity / float(TAPS));
      vec2 uv = vUv;
      float illum = 0.0; float decay = 1.0;
      // Sample toward the sun; bright sky pixels near it feed the shafts.
      for (int i = 0; i < TAPS; i++) {
        uv -= delta;
        vec3 s = texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).rgb;
        float lum = dot(s, vec3(0.299, 0.587, 0.114));
        illum += smoothstep(0.62, 1.6, lum) * decay;
        decay *= uDecay;
      }
      illum /= float(TAPS);
      vec3 rays = uTint * illum * uStrength * uVisible;
      gl_FragColor = vec4(base + rays, 1.0);
    }`,
};

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    tSplat: { value: null },
    uTime: { value: 0 },
    uSpeed: { value: 0 },
    uBoost: { value: 0 },
    uWet: { value: 0 },
    uBlood: { value: 0 },
    uHurt: { value: 0 },
    uSun: { value: new T.Vector2(0.5, 0.85) },
    uSunVis: { value: 0 },
    uSat: { value: 1.06 },
    uVignette: { value: 0.34 },
    uFlash: { value: 0 },
    uBlur: { value: 1 },
    uGrain: { value: 1 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform sampler2D tSplat;
    uniform float uTime, uSpeed, uBoost, uWet, uBlood, uHurt, uSunVis, uSat, uVignette, uFlash, uBlur, uGrain;
    uniform vec2 uSun;
    varying vec2 vUv;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

    void main() {
      vec2 uv = vUv;
      vec2 d = uv - 0.5;
      float r2 = dot(d, d);
      float sep = (0.0009 + uSpeed * 0.0042 + uBoost * 0.006) * r2;

      // speed-driven radial blur, six taps, chromatic split folded in
      vec3 col = vec3(0.0);
      float jitter = hash(gl_FragCoord.xy + uTime) * 0.2;
      for (int i = 0; i < 6; i++) {
        float k = float(i) / 6.0;
        vec2 o = d * r2 * (uSpeed * 0.055 + uBoost * 0.05) * uBlur * (k + jitter * 0.15);
        col.r += texture2D(tDiffuse, uv - o + d * sep).r;
        col.g += texture2D(tDiffuse, uv - o).g;
        col.b += texture2D(tDiffuse, uv - o - d * sep).b;
      }
      col /= 6.0;

      // anamorphic streak across the frame from the solar point
      vec2 toSun = uv - uSun;
      float band = exp(-pow(abs(toSun.y) * 26.0, 2.0)) * exp(-abs(toSun.x) * 1.4);
      vec3 streak = vec3(1.0, 0.72, 0.45) * band * uSunVis * 0.28;
      col += streak;
      // a cool counter-flare below the horizon keeps the ocean from going flat
      col += vec3(0.22, 0.4, 0.6) * exp(-pow(abs(toSun.y + 0.45) * 22.0, 2.0)) * uSunVis * 0.06;

      // grade: teal shadows, amber highlights, gentle S-curve, then saturation
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col += vec3(-0.014, 0.004, 0.02) * pow(1.0 - l, 2.0);
      col += vec3(0.035, 0.016, -0.022) * pow(l, 2.2);
      col = clamp(col, 0.0, 1.0);
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.26);
      col = mix(vec3(l), col, uSat);

      // lens water when the weather turns
      if (uWet > 0.02) {
        vec2 w = uv * vec2(9.0, 6.0);
        float n = hash(floor(w + vec2(0.0, uTime * 0.35)));
        float drop = smoothstep(0.85, 1.0, n) * uWet;
        col += vec3(0.55, 0.68, 0.8) * drop * 0.16;
      }

      // blood on the visor: impact splatter that clings and slides
      if (uBlood > 0.001) {
        vec2 suv = uv;
        suv.y -= uTime * 0.012 * uBlood;
        float s = texture2D(tSplat, suv * 1.02).r;
        float s2 = texture2D(tSplat, suv * 2.6 + vec2(0.31, 0.77)).r;
        float m = clamp(s * 1.15 + s2 * 0.5, 0.0, 1.0) * uBlood;
        col = mix(col, vec3(0.32, 0.012, 0.02), smoothstep(0.34, 0.92, m));
        col = mix(col, vec3(0.62, 0.03, 0.04), smoothstep(0.62, 1.0, m) * 0.5);
        col *= 1.0 - smoothstep(0.1, 0.8, m) * 0.35;
      }
      // damage vignette
      col = mix(col, vec3(0.42, 0.02, 0.02), uHurt * smoothstep(0.15, 0.62, r2) * 0.75);

      // exposure pops: nitro ignition, impacts, crossing the line
      col *= 1.0 + uFlash * 0.6;

      // vignette + grain + dither
      col *= 1.0 - uVignette * smoothstep(0.06, 0.62, r2);
      col += (hash(gl_FragCoord.xy + fract(uTime) * 91.7) - 0.5) * 0.022 * uGrain;
      col += (hash(gl_FragCoord.xy * 1.7 - fract(uTime) * 13.1) - 0.5) * 0.008 * uGrain;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }`,
};

function splatTexture() {
  const s = 512;
  const cv = document.createElement('canvas'); cv.width = cv.height = s;
  const g = cv.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, s, s);
  const blob = (x, y, r, a) => {
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, `rgba(255,255,255,${a})`);
    grd.addColorStop(0.55, `rgba(190,190,190,${a * 0.5})`);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  };
  for (let i = 0; i < 16; i++) blob(Math.random() * s, Math.random() * s * 0.7, 20 + Math.random() * 90, 0.65 + Math.random() * 0.35);
  // dripping runs
  for (let i = 0; i < 22; i++) {
    const x = Math.random() * s, y = Math.random() * s * 0.6;
    g.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.4})`;
    g.fillRect(x, y, 2 + Math.random() * 7, 40 + Math.random() * 220);
  }
  const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
  return t;
}

export function install(ctx) {
  const { composer, camera, low, mobile } = ctx;
  const sunScreen = new T.Vector2(0.5, 0.8);
  const sunWorldPos = new T.Vector3();

  // Drive bus: the rest of the game reads smoothed values from here.
  const drive = ctx.drive = {
    speed: 0, boost: 0, blood: 0, hurt: 0, flash: 0, wet: 0, damage: 0, gore: true,
  };

  if (ctx.bloom) { ctx.bloom.strength = 0.72; ctx.bloom.radius = 0.85; ctx.bloom.threshold = 0.78; }

  if (!composer) {
    // Performance mode still gets the exposure and drive bus, just no post chain.
    ctx.on('frame', (dt, v) => {
      drive.speed += (Math.min(1, v.speedKmh() / 300) - drive.speed) * (1 - Math.exp(-4 * dt));
      drive.boost += ((v.nitroActive ? 1 : 0) - drive.boost) * (1 - Math.exp(-6 * dt));
      ctx.renderer.toneMappingExposure = 0.86 + drive.speed * 0.08;
    });
    return;
  }

  const rays = new ShaderPass(GodRaysShader);
  const grade = new ShaderPass(GradeShader);
  grade.uniforms.tSplat.value = splatTexture();
  grade.uniforms.uSun.value = sunScreen;
  rays.uniforms.uSun.value = sunScreen;

  // Order: render -> bloom -> god rays -> tone map/colour space -> grade.
  const passes = composer.passes;
  // main.js always appends OutputPass last: rays go before tone mapping, grade after.
  const insertAt = Math.max(1, passes.length - 1);
  passes.splice(insertAt, 0, rays);
  passes.splice(passes.length, 0, grade);
  ctx.rays = rays; ctx.grade = grade;
  composer.setSize(innerWidth, innerHeight);

  const sunDir = ctx.sunDir || new T.Vector3(-0.9, 0.1, 0.4);
  const camDir = new T.Vector3();
  let t = 0, sunVisSmooth = 0, flashHold = 0;

  ctx.on('impact', (strength) => {
    drive.hurt = Math.min(1, drive.hurt + strength * 0.5);
    drive.flash = Math.min(1.6, drive.flash + strength * 0.9);
    if (drive.gore && strength > 0.34) drive.blood = Math.min(1, drive.blood + strength * 0.75);
  });
  ctx.on('finish', () => { flashHold = 1.2; });
  ctx.on('nitro', () => { drive.flash = Math.min(1.2, drive.flash + 0.4); });

  ctx.on('frame', (dt, v) => {
    t += dt;
    const speed = Math.min(1, v.speedKmh() / 300);
    const k = (rate) => 1 - Math.exp(-rate * dt);
    drive.speed += (speed - drive.speed) * k(3.5);
    drive.boost += ((v.nitroActive ? 1 : 0) - drive.boost) * k(5);
    drive.wet += ((ctx.wet || 0) - drive.wet) * k(1.6);
    drive.hurt = Math.max(0, drive.hurt - dt * (drive.hurt > 0.5 ? 0.35 : 0.16));
    drive.flash = Math.max(0, drive.flash - dt * 1.6);
    drive.damage = Math.min(1, (v.damage ?? 0));
    flashHold = Math.max(0, flashHold - dt);
    if (flashHold > 0) drive.flash = Math.max(drive.flash, flashHold * 0.35);

    // project the sun for rays and the anamorphic streak
    camDir.copy(camera.getWorldDirection(new T.Vector3()));
    const facing = camDir.dot(sunDir);
    sunWorldPos.copy(sunDir).multiplyScalar(5000).add(camera.position);
    const p = sunWorldPos.clone().project(camera);
    sunScreen.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5);
    const vis = T.MathUtils.smoothstep(facing, 0.02, 0.55) *
      T.MathUtils.smoothstep(1 - Math.abs(p.x), -0.15, 0.4) *
      T.MathUtils.smoothstep(1 - Math.abs(p.y), -0.2, 0.45);
    sunVisSmooth += (vis - sunVisSmooth) * k(4);

    rays.uniforms.uSun.value.copy(sunScreen);
    rays.uniforms.uVisible.value = sunVisSmooth;
    rays.uniforms.uStrength.value = 0.78 + drive.wet * 0.35;
    rays.uniforms.uTint.value.setRGB(1.0, 0.79 - drive.wet * 0.1, 0.55 - drive.wet * 0.1);

    const g = grade.uniforms;
    g.uTime.value = t;
    g.uSpeed.value = drive.speed;
    g.uBoost.value = drive.boost;
    g.uWet.value = drive.wet;
    g.uBlood.value = drive.blood;
    g.uHurt.value = drive.hurt;
    g.uFlash.value = drive.flash;
    g.uSun.value.copy(sunScreen);
    g.uSunVis.value = sunVisSmooth;
    g.uVignette.value = 0.32 + drive.speed * 0.14 + drive.boost * 0.08;
    g.uSat.value = 1.04 + drive.boost * 0.12;

    // blood slowly dries / wipes; damage keeps a permanent tint
    drive.blood = Math.max(0, drive.blood - dt * 0.035);
    ctx.renderer.toneMappingExposure = 0.86 + drive.speed * 0.06;
  });

  // keyboard + touch shortcuts handled by the HUD/controls features
  ctx.wipeBlood = () => { drive.blood = 0; drive.hurt = 0; };
  ctx.setGore = (on) => { drive.gore = !!on; if (!on) drive.blood = 0; };
}
