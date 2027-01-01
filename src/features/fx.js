import * as T from 'three';

/*
  Ground-truth effects for the coastal run:
   • tyre smoke and dust as GPU points (one draw call each)
   • sparks off the guardrail and rivals
   • fading skid decals and blood decals (instanced, per-instance alpha)
   • nitro flames and shockwave ring
   • impact detection that feeds the drive bus, camera shake and the blood pass
  Order 10 — after lighting, before post.
*/
export const order = 10;

/* ------------------------------------------------------------- point sprites */

function softSprite(hard = 0.35) {
  const s = 96; const cv = document.createElement('canvas'); cv.width = cv.height = s;
  const g = cv.getContext('2d');
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(hard, 'rgba(255,255,255,0.55)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, s, s);
  return new T.CanvasTexture(cv);
}

class Particles {
  constructor(scene, max, { additive = false, sprite, gravity = 0, drag = 1, fade = 1 } = {}) {
    this.max = max; this.n = 0; this.gravity = gravity; this.drag = drag; this.fade = fade;
    this.pos = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.size = new Float32Array(max);
    this.grow = new Float32Array(max);
    this.alpha = new Float32Array(max);
    this.color = new Float32Array(max * 3);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(this.pos, 3));
    geo.setAttribute('aAlpha', new T.BufferAttribute(this.alpha, 1));
    geo.setAttribute('aSize', new T.BufferAttribute(this.size, 1));
    geo.setAttribute('aColor', new T.BufferAttribute(this.color, 3));
    geo.setDrawRange(0, 0);
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      blending: additive ? T.AdditiveBlending : T.NormalBlending,
      uniforms: { uMap: { value: sprite }, uPixelRatio: { value: Math.min(devicePixelRatio, 2) } },
      vertexShader: /* glsl */`
        attribute float aAlpha; attribute float aSize; attribute vec3 aColor;
        varying float vAlpha; varying vec3 vColor;
        uniform float uPixelRatio;
        void main() {
          vAlpha = aAlpha; vColor = aColor;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uPixelRatio * (260.0 / max(-mv.z, 0.1));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uMap; varying float vAlpha; varying vec3 vColor;
        void main() {
          vec4 t = texture2D(uMap, gl_PointCoord);
          if (t.a * vAlpha < 0.01) discard;
          gl_FragColor = vec4(vColor * t.rgb, t.a * vAlpha);
        }`,
    });
    this.points = new T.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 4 : 3;
    scene.add(this.points);
    this.geo = geo;
  }
  spawn(p, v, { life = 1, size = 1, grow = 1, color = [1, 1, 1], alpha = 0.5 }) {
    // fill the pool, then recycle oldest-first round-robin
    let idx;
    if (this.n < this.max) idx = this.n++;
    else { idx = this.cursor || 0; this.cursor = (idx + 1) % this.max; }
    this.pos[idx * 3] = p.x; this.pos[idx * 3 + 1] = p.y; this.pos[idx * 3 + 2] = p.z;
    this.vel[idx * 3] = v.x; this.vel[idx * 3 + 1] = v.y; this.vel[idx * 3 + 2] = v.z;
    this.life[idx] = this.maxLife[idx] = life;
    this.size[idx] = size; this.grow[idx] = grow;
    this.alpha[idx] = alpha;
    this.color[idx * 3] = color[0]; this.color[idx * 3 + 1] = color[1]; this.color[idx * 3 + 2] = color[2];
  }
  update(dt, floor = () => 0) {
    const n = this.n;
    for (let i = 0; i < n; i++) {
      if (this.life[i] <= 0) { this.alpha[i] = 0; continue; }
      this.life[i] -= dt;
      const a = this.drag ** dt;
      this.vel[i * 3] *= a; this.vel[i * 3 + 2] *= a;
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * a + this.gravity * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      const y = floor(this.pos[i * 3], this.pos[i * 3 + 2]) + 0.05;
      if (this.pos[i * 3 + 1] < y) { this.pos[i * 3 + 1] = y; this.vel[i * 3 + 1] = Math.abs(this.vel[i * 3 + 1]) * 0.25; }
      this.size[i] += this.grow[i] * dt;
      this.alpha[i] = Math.max(0, (this.life[i] / this.maxLife[i]) ** this.fade);
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
    this.geo.attributes.aColor.needsUpdate = true;
    this.geo.setDrawRange(0, n);
  }
}

/* ------------------------------------------------------------ decal ribbons */

class Decals {
  constructor(scene, count, texture, { size = [0.3, 0.9], opacity = 0.65, color = 0x000000, additive = false } = {}) {
    const geo = new T.PlaneGeometry(size[0], size[1]);
    geo.rotateX(-Math.PI / 2);
    const alpha = new Float32Array(count);
    geo.setAttribute('aAlpha', new T.InstancedBufferAttribute(alpha, 1));
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      blending: additive ? T.AdditiveBlending : T.NormalBlending,
      uniforms: { uMap: { value: texture }, uOpacity: { value: opacity }, uColor: { value: new T.Color(color) } },
      vertexShader: /* glsl */`
        attribute float aAlpha; varying vec2 vUv; varying float vA;
        void main() { vUv = uv; vA = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uMap; uniform float uOpacity; uniform vec3 uColor;
        varying vec2 vUv; varying float vA;
        void main() {
          vec4 t = texture2D(uMap, vUv);
          float a = t.a * vA * uOpacity;
          if (a < 0.01) discard;
          gl_FragColor = vec4(uColor * t.rgb, a);
        }`,
    });
    this.mesh = new T.InstancedMesh(geo, mat, count);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const hide = new T.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < count; i++) this.mesh.setMatrixAt(i, hide);
    this.alphas = alpha; this.count = count; this.cursor = 0; this.hide = hide;
    this.mesh.instanceMatrix.needsUpdate = true;
    scene.add(this.mesh);
    this.geo = geo;
  }
  push(x, y, z, yaw, scale = 1) {
    const i = this.cursor = (this.cursor + 1) % this.count;
    const m = new T.Matrix4()
      .makeRotationY(yaw)
      .scale(new T.Vector3(scale, 1, scale))
      .setPosition(x, y, z);
    this.mesh.setMatrixAt(i, m);
    this.alphas[i] = 1;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
    return i;
  }
  update(dt, fade = 0.07) {
    let dirty = false;
    for (let i = 0; i < this.count; i++) {
      if (this.alphas[i] <= 0) continue;
      this.alphas[i] = Math.max(0, this.alphas[i] - dt * fade);
      dirty = true;
    }
    if (dirty) this.geo.attributes.aAlpha.needsUpdate = true;
  }
  clear() {
    for (let i = 0; i < this.count; i++) { this.alphas[i] = 0; this.mesh.setMatrixAt(i, this.hide); }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
  }
}

function blotTexture(red = false) {
  const s = 128; const cv = document.createElement('canvas'); cv.width = cv.height = s;
  const g = cv.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,0)'; g.fillRect(0, 0, s, s);
  g.fillStyle = red ? 'rgba(255,60,50,1)' : 'rgba(0,0,0,1)';
  for (let i = 0; i < 9; i++) {
    const x = s / 2 + (Math.random() - 0.5) * s * 0.55;
    const y = s / 2 + (Math.random() - 0.5) * s * 0.55;
    const r = 6 + Math.random() * 26;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  g.globalAlpha = 0.5;
  for (let i = 0; i < 16; i++) {
    g.beginPath(); g.arc(Math.random() * s, Math.random() * s, 1 + Math.random() * 4, 0, 7); g.fill();
  }
  const t = new T.CanvasTexture(cv);
  return t;
}

export function install(ctx) {
  const { scene, world, low } = ctx;
  const heightAt = world.heightAt;
  const drive = ctx.drive;
  const smokeTex = softSprite(0.3);
  const sparkTex = softSprite(0.05);

  const smoke = new Particles(scene, low ? 90 : 260, { sprite: smokeTex, gravity: 0.35, drag: 0.955, fade: 1.5 });
  const sparks = new Particles(scene, low ? 60 : 160, { sprite: sparkTex, additive: true, gravity: -9.8, drag: 0.985, fade: 2.2 });
  const mist = new Particles(scene, 90, { sprite: smokeTex, additive: false, gravity: 0.6, drag: 0.94, fade: 1.2 });

  const skid = new Decals(scene, low ? 260 : 620, blotTexture(false), { size: [1.0, 1.15], opacity: 0.5 });
  // tint skid marks dark, not black, so they sit in the asphalt
  skid.mesh.material.uniforms.uColor.value.setHex(0x111111);
  const blood = new Decals(scene, low ? 30 : 70, blotTexture(true), { size: [2.6, 2.6], opacity: 0.95 });
  blood.mesh.material.uniforms.uColor.value.setRGB(0.55, 0.06, 0.07);

  // node-opaque blood decals sit above the asphalt
  skid.mesh.renderOrder = 2; blood.mesh.renderOrder = 2.1;

  // nitro flames: two additive cones that ride the exhausts
  const flameMat = new T.MeshBasicMaterial({
    color: new T.Color(3.2, 1.5, 0.5), transparent: true, opacity: 0.9,
    blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide,
  });
  const flameGeo = new T.ConeGeometry(0.17, 1.5, 10, 1, true);
  flameGeo.rotateX(Math.PI / 2); flameGeo.translate(0, 0, 0.75);
  const flames = [-1, 1].map((s) => {
    const m = new T.Mesh(flameGeo, flameMat.clone());
    m.visible = false; scene.add(m); m.userData.side = s; return m;
  });
  const shockwave = new T.Mesh(new T.RingGeometry(0.6, 0.9, 32),
    new T.MeshBasicMaterial({ color: new T.Color(2.2, 2.6, 3), transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
  shockwave.rotation.x = -Math.PI / 2; shockwave.visible = false; scene.add(shockwave);
  let shock = 0;

  let lastSpeed = 0, lastHeading = 0, bloodClock = 0, nitroWas = false;
  const rear = new T.Vector3(), rightV = new T.Vector3(), fwd = new T.Vector3();

  ctx.on('start', () => { skid.clear(); blood.clear(); });
  ctx.on('restart', () => { skid.clear(); blood.clear(); lastSpeed = 0; });



  // Expose for other features / HUD
  world.fx = { smoke, sparks, skid, blood, burst: (p, power = 1) => impact(p, power) };
  ctx.fx = world.fx;

  function impact(pos, power = 1) {
    const n = Math.round(6 + power * 16);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 3 + Math.random() * 9 * power;
      sparks.spawn(pos, { x: Math.cos(a) * sp, y: 1 + Math.random() * 4 * power, z: Math.sin(a) * sp },
        { life: 0.4 + Math.random() * 0.6, size: 0.16 + Math.random() * 0.2, grow: -0.1, color: [1.6, 0.9, 0.35], alpha: 1 });
    }
    if (drive?.gore && power > 0.32) {
      // stylised impact blood: mist plus a decal on the tarmac
      const n2 = Math.round(power * 14);
      for (let i = 0; i < n2; i++) {
        const a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 5 * power;
        mist.spawn(pos, { x: Math.cos(a) * sp, y: 0.6 + Math.random() * 2.4, z: Math.sin(a) * sp },
          { life: 0.5 + Math.random() * 0.7, size: 0.3 + Math.random() * 0.4, grow: 0.3, color: [0.42, 0.03, 0.05], alpha: 0.85 });
      }
      bloodClock -= 1;
      if (bloodClock <= 0) {
        bloodClock = 1;
        for (let i = 0; i < 2; i++) {
          const a = Math.random() * Math.PI * 2, r = Math.random() * 2.2;
          blood.push(pos.x + Math.cos(a) * r, heightAt(pos.x, pos.z) + 0.04, pos.z + Math.sin(a) * r,
            Math.random() * 6.28, 0.5 + Math.random() * 0.7);
        }
      }
      drive.blood = Math.min(1, drive.blood + power * 0.45);
    }
    ctx.emit?.('impact', power, pos);
  }

  ctx.on('frame', (dt, v) => {
    const speed = v.speedKmh();
    fwd.copy(v.forward()); rightV.set(fwd.z, 0, -fwd.x);
    const slipping = Math.abs(v.slipRear) > 0.16 && speed > 18;
    const braking = (v.throttle ?? 0) < 0.05 && speed > 90;

    // smoke + skid from the rear axle
    if (slipping || braking) {
      for (const side of [-1, 1]) {
        rear.copy(v.pos).addScaledVector(fwd, -1.35).addScaledVector(rightV, side * 0.78);
        rear.y = heightAt(rear.x, rear.z) + 0.12;
        if (Math.random() < (slipping ? 0.9 : 0.35)) {
          smoke.spawn(rear, {
            x: (Math.random() - 0.5) * 1.6 - fwd.x * 2.4,
            y: 0.5 + Math.random() * 0.8,
            z: (Math.random() - 0.5) * 1.6 - fwd.z * 2.4,
          }, {
            life: 0.9 + Math.random() * 0.9, size: 0.9 + Math.random() * 0.7, grow: 2.4,
            color: [0.86, 0.85, 0.82], alpha: 0.34,
          });
        }
        const distress = Math.min(1, Math.abs(v.slipRear) * 2.4 + (braking ? 0.5 : 0));
        if (distress > 0.25) {
          skid.push(rear.x, rear.y - 0.06, rear.z, Math.atan2(fwd.x, fwd.z), 0.7 + v.speed / 160);
        }
      }
    }

    // rising edge of nitro: shockwave + grade flash
    if (v.nitroActive && !nitroWas) { shock = 1; shockwave.visible = true; ctx.emit?.('nitro'); }
    nitroWas = !!v.nitroActive;

    // exhaust flames + shockwave
    for (const f of flames) {
      f.visible = !!v.nitroActive;
      if (!f.visible) continue;
      rear.copy(v.pos).addScaledVector(fwd, -2.28).addScaledVector(rightV, f.userData.side * 0.55);
      f.position.copy(rear); f.position.y += 0.62;
      f.lookAt(rear.x - fwd.x, rear.y + 0.62, rear.z - fwd.z);
      const s = 0.7 + Math.random() * 0.55;
      f.scale.set(s, s, s * (1.4 + Math.random() * 0.8));
      f.material.opacity = 0.55 + Math.random() * 0.4;
    }
    if (shock > 0) {
      shock = Math.max(0, shock - dt * 2.2);
      shockwave.visible = shock > 0;
      shockwave.position.copy(v.pos); shockwave.position.y += 0.2;
      const s = 1 + (1 - shock) * 9;
      shockwave.scale.setScalar(s);
      shockwave.material.opacity = shock * 0.6;
    }

    // impact detection: hard deceleration, rival contact or the barrier clamp
    const decel = (lastSpeed - speed) / Math.max(dt, 1e-4);
    const race = ctx.meeting?.race;
    const wallHit = race && Math.abs(race.lane) > 7.4 && speed > 40;
    const spun = Math.abs(v.heading - lastHeading) > 2.2 && speed > 30;
    if (decel > 22 || wallHit || spun) {
      const power = Math.min(1, Math.max(0.3, decel / 60 + (wallHit ? 0.5 : 0)));
      if (ctx.drive) ctx.drive.damage = Math.min(1, (ctx.drive.damage || 0) + power * 0.3);
      impact(v.pos.clone().addScaledVector(fwd, 1.2), power);
    }
    lastSpeed = speed; lastHeading = v.heading;

    smoke.update(dt, heightAt);
    sparks.update(dt, heightAt);
    mist.update(dt, heightAt);
    skid.update(dt, 0.05);
    blood.update(dt, 0.012);
  });
}
