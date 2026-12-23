// World-space detail on the existing road material: stone aggregate, patched repairs,
// darkened braking lines, and puddles that pool and ripple as the track gets wet.
export function install(ctx) {
  const mat = ctx.world.road?.material;
  if (!mat || ctx.world.surface === 'dirt') return;
  const wet = { value: 0 }, time = { value: 0 };
  mat.onBeforeCompile = s => {
    s.uniforms.uWet = wet; s.uniforms.uTime = time;
    s.vertexShader = 'varying vec3 vRoad;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRoad = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = `varying vec3 vRoad; uniform float uWet, uTime;
      float rHash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float rNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(rHash(i), rHash(i+vec2(1,0)), f.x), mix(rHash(i+vec2(0,1)), rHash(i+vec2(1,1)), f.x), f.y); }
    ` + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        float near = 1. - smoothstep(12., 55., length(vViewPosition));
        float grit = rNoise(vRoad.xz * 38.) * .6 + rNoise(vRoad.xz * 90.) * .4;
        float stain = rNoise(vRoad.xz * .35) * .6 + rNoise(vRoad.xz * 1.7) * .4;
        diffuseColor.rgb *= mix(1., .72 + .56 * grit, near) * (.82 + .32 * stain);
        float repair = smoothstep(.70, .72, rNoise(floor(vRoad.xz * vec2(.22, .11)) * 7.3));
        diffuseColor.rgb *= 1. - .16 * repair;
        float puddle = smoothstep(.50, .66, rNoise(vRoad.xz * .16 + 9.) * .75 + rNoise(vRoad.xz * .6) * .25) * smoothstep(.25, .8, uWet);
        diffuseColor.rgb *= 1. - uWet * .32 - puddle * .3;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (grit - .5) * .18 * near * (1. - uWet), .04, 1.);
        roughnessFactor = mix(roughnessFactor, .035, puddle);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 flatN = normalize(vNormal);
        vec2 cell = vRoad.xz * 2.4, id = floor(cell), q = fract(cell) - .5;
        float ph = fract(uTime * 1.4 + rHash(id)), dd = length(q);
        float ring = sin((dd - ph * .5) * 42.) * smoothstep(.12, .0, abs(dd - ph * .5)) * (1. - ph) * near;
        vec3 rip = (viewMatrix * vec4(q.x / max(dd, .01) * ring * .22, 0., q.y / max(dd, .01) * ring * .22, 0.)).xyz;
        normal = normalize(mix(normal, flatN + rip, puddle));`);
  };
  mat.needsUpdate = true;
  ctx.on('frame', dt => { wet.value = ctx.wet; time.value = (time.value + dt) % 1000; });
}
