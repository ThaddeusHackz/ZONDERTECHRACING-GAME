import * as THREE from 'three';
// Upgrades every flat sea plane in place. Waves are shading only, so shorelines and physics are unchanged.
export function install(ctx) {
  const time = { value: 0 }, seas = [];
  ctx.scene.traverse(o => { if (o.isMesh && o.geometry.type === 'PlaneGeometry' && o.material.isMeshPhysicalMaterial && o.position.y < -1) seas.push(o); });
  for (const sea of seas) {
    const m = sea.material; m.color = new THREE.Color(0x0a5a72); m.roughness = .09; m.metalness = 0; m.envMapIntensity = 1.25;
    m.onBeforeCompile = s => {
      s.uniforms.uTime = time;
      s.vertexShader = 'varying vec3 vSea;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSea = (modelMatrix * vec4(transformed, 1.)).xyz;');
      s.fragmentShader = `varying vec3 vSea; uniform float uTime;
        vec3 wave(vec2 p, vec2 dir, float k, float sp, float amp){ float a = dot(p, dir) * k + uTime * sp; return vec3(dir * cos(a) * amp, sin(a) * amp); }
        vec3 seaSum(vec2 p){
          vec2 w = p + 3. * vec2(sin(p.y * .031 + uTime * .2), cos(p.x * .027 - uTime * .17));
          return wave(w, vec2(.8, .6), .11, .9, .075) + wave(w, vec2(-.45, .89), .23, 1.3, .06) + wave(w, vec2(.97, -.24), .57, 2., .045)
               + wave(w, vec2(.2, .98), 1.3, 2.9, .032) + wave(w, vec2(-.86, -.51), 2.7, 4.1, .022);
        }
      ` + s.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec3 sw = seaSum(vSea.xz); float far = smoothstep(60., 900., length(vViewPosition));
          vec3 deep = vec3(.004, .055, .095), shallow = vec3(.02, .26, .27);
          diffuseColor.rgb = mix(deep, shallow, clamp(.38 + sw.z * 2.2, 0., 1.));
          float foam = smoothstep(.125, .19, sw.z) * (1. - far);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.75, .86, .88), foam * .55);`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, .32, max(far * .8, foam));`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          normal = normalize((viewMatrix * vec4(-sw.x * (1. - far * .8), 1., -sw.y * (1. - far * .8), 0.)).xyz);`);
    };
    m.needsUpdate = true;
  }
  if (seas.length) ctx.on('frame', dt => { if (!ctx.paused) time.value += dt; });
}
