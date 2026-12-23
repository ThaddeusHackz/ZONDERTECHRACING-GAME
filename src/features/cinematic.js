import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
// Final colour pass in display space: warm highlights, teal shadows, soft contrast,
// lens vignette, fine grain, and a speed-driven radial blur that reduced motion disables.
const shader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, blur: { value: 0 }, wet: { value: 0 }, sat: { value: 1.12 }, vignette: { value: .3 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, blur, wet, sat, vignette; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 d = vUv - .5; float r = dot(d, d);
      vec3 c = vec3(0.);
      float j = hash(gl_FragCoord.xy + time) * .16;
      for (int i = 0; i < 6; i++) {
        vec2 u = vUv - d * r * blur * (float(i) / 6. + j);
        vec2 split = d * r * (.0035 + blur * .01);
        c += vec3(texture2D(tDiffuse, u + split).r, texture2D(tDiffuse, u).g, texture2D(tDiffuse, u - split).b);
      }
      c /= 6.;
      float l = dot(c, vec3(.2126, .7152, .0722));
      c = mix(vec3(l), c, sat - wet * .22);
      c += vec3(-.012, .004, .016) * (1. - l) * (1. - l) + vec3(.03, .012, -.022) * l * l * (1. - wet);
      c = clamp(c, 0., 1.);
      c = mix(c, c * c * (3. - 2. * c), .28);
      c *= 1. - vignette * smoothstep(.08, .55, r);
      c += (hash(gl_FragCoord.xy + fract(time) * 61.) - .5) * .018;
      gl_FragColor = vec4(c, 1.);
    }`
};
export const order = 50;
export function install(ctx) {
  ctx.renderer.toneMappingExposure = .66;
  if (!ctx.composer) return;
  const pass = ctx.grade = new ShaderPass(shader);
  ctx.composer.addPass(pass);
  if (ctx.bloom) { ctx.bloom.strength = .28; ctx.bloom.radius = .7; ctx.bloom.threshold = .92; }
  let blur = 0;
  ctx.on('frame', (dt, v) => {
    const goal = ctx.reducedMotion.matches || !ctx.running || ctx.paused ? 0 : Math.max(0, v.speedKmh() - 90) / 900 + (v.nitroActive ? .28 : 0);
    blur += (goal - blur) * (1 - Math.exp(-5 * dt));
    pass.uniforms.blur.value = blur; pass.uniforms.wet.value = ctx.wet;
    pass.uniforms.time.value = (pass.uniforms.time.value + dt) % 100;
  });
}
