import * as T from 'three';

/*
  Drift turbo + speed VFX.
  Hold a drift to charge three tiers (blue → amber → violet sparks); release for a
  boost kick that also refills nitro. Adds surface dust, screen speed lines,
  crash debris and a finish-line confetti burst.
  Order 14: after fx (particle pools) and stunts.
*/
export const order = 14;

const TIERS = [{ t: 0.6, kick: 6, color: [0.5, 1.6, 3] }, { t: 1.4, kick: 10, color: [3, 1.5, 0.3] }, { t: 2.4, kick: 15, color: [2.4, 0.6, 3] }];

export function install(ctx) {
  const { scene, camera } = ctx;
  const fx = ctx.fx;
  let charge = 0, tier = 0, shake = 0;
  const p = new T.Vector3(), right = new T.Vector3();

  const lines = document.createElement('canvas');
  lines.id = 'speedlines'; lines.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1';
  document.body.appendChild(lines);
  const g = lines.getContext('2d');

  // confetti + debris share one instanced pool of little flakes
  const N = 260, flakes = new T.InstancedMesh(new T.PlaneGeometry(0.28, 0.16), new T.MeshBasicMaterial({ side: T.DoubleSide }), N);
  flakes.frustumCulled = false; scene.add(flakes);
  const state = Array.from({ length: N }, () => ({ p: new T.Vector3(0, -999, 0), v: new T.Vector3(), life: 0, spin: 0 }));
  const o = new T.Object3D(), c = new T.Color();
  let next = 0;
  function burst(at, n, colors, power) {
    for (let i = 0; i < n; i++) {
      const id = next++ % N, s = state[id];
      s.p.copy(at); s.p.y += 1; s.life = 1.4 + Math.random() * 1.8; s.spin = Math.random() * 12;
      s.v.set(Math.random() - 0.5, Math.random() * 0.9 + 0.2, Math.random() - 0.5).multiplyScalar(power);
      flakes.setColorAt(id, c.setHex(colors[i % colors.length]));
    }
    if (flakes.instanceColor) flakes.instanceColor.needsUpdate = true;
  }
  burst(p.set(0, -999, 0), N, [0x000000], 0);

  ctx.on('impact', s => { shake = Math.max(shake, s); burst(ctx.vehicle.pos, Math.round(12 + s * 30), [0x202326, 0x9aa2a8, 0xd9dde0], 7 * s + 3); });
  ctx.on('finish', () => burst(ctx.vehicle.pos, 240, [0xff6a1f, 0x36f1cd, 0xffd166, 0xffffff, 0xc77dff], 14));
  ctx.on('restart', () => { charge = tier = shake = 0; });

  let elapsed = 0;
  ctx.on('frame', (dt, v) => {
    if (ctx.paused) return;
    elapsed += dt;
    const speed = v.speedKmh(), f = v.forward();
    right.set(f.z, 0, -f.x);
    const drifting = ctx.running && speed > 45 && (Math.abs(v.slipRear) > 0.17 || (ctx.input?.keys.has('Space') && Math.abs(v.steerAngle) > 0.08));
    if (drifting) {
      charge += dt;
      tier = TIERS.reduce((n, q, i) => (charge >= q.t ? i + 1 : n), 0);
      if (tier && fx) for (const s of [-1, 1]) {
        p.copy(v.pos).addScaledVector(f, -1.5).addScaledVector(right, s * 0.85); p.y += 0.25;
        fx.sparks.spawn(p, { x: -f.x * 5 + (Math.random() - 0.5) * 4, y: 1.5 + Math.random() * 2.5, z: -f.z * 5 + (Math.random() - 0.5) * 4 }, { life: 0.3, size: 0.2, grow: -0.2, color: TIERS[tier - 1].color, alpha: 1 });
      }
    } else if (charge > 0) {
      if (tier) {
        v.localV.x += TIERS[tier - 1].kick;
        v.nitro = Math.min(1, v.nitro + tier * 0.18);
        ctx.emit('turbo', tier);
        ctx.toast?.(['DRIFT TURBO', 'SUPER TURBO', 'ULTRA TURBO'][tier - 1], 'good');
        shake = Math.max(shake, 0.18 * tier);
        if (ctx.drive) ctx.drive.flash = Math.min(1.2, ctx.drive.flash + 0.2 * tier);
      }
      charge = tier = 0;
    }

    // dust plume on loose surfaces
    if (fx && ctx.running && speed > 25 && ctx.world.surfaceAt?.(v.pos.x, v.pos.z) === 'dirt') for (const s of [-1, 1]) {
      p.copy(v.pos).addScaledVector(f, -1.8).addScaledVector(right, s * 0.8); p.y += 0.2;
      fx.smoke.spawn(p, { x: -f.x * 2 + (Math.random() - 0.5) * 2, y: 0.8 + Math.random(), z: -f.z * 2 + (Math.random() - 0.5) * 2 }, { life: 1.2, size: 1.1, grow: 3.4, color: [0.86, 0.48, 0.28], alpha: 0.4 });
    }

    // camera shake on hits and boosts
    if (shake > 0.01 && !ctx.reducedMotion.matches) {
      camera.position.x += (Math.random() - 0.5) * shake * 0.7; camera.position.y += (Math.random() - 0.5) * shake * 0.5;
      shake *= Math.exp(-5 * dt);
    }

    const amount = ctx.reducedMotion.matches || !ctx.running ? 0 : Math.max(0, (speed - 110) / 160) + (v.nitroActive ? 0.5 : 0);
    const w = (lines.width = innerWidth >> 1), h = (lines.height = innerHeight >> 1);
    if (amount > 0.03) for (let i = 0; i < 90 * Math.min(1, amount); i++) {
      const a = Math.random() * 6.283, r0 = 0.62 + Math.random() * 0.35, r1 = r0 + 0.08 + Math.random() * 0.3 * amount;
      g.strokeStyle = `rgba(255,248,235,${0.08 + Math.random() * 0.2 * Math.min(1, amount)})`; g.lineWidth = 1 + Math.random();
      g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * r0 * w * 0.6, h / 2 + Math.sin(a) * r0 * h * 0.6); g.lineTo(w / 2 + Math.cos(a) * r1 * w * 0.6, h / 2 + Math.sin(a) * r1 * h * 0.6); g.stroke();
    }

    state.forEach((s, i) => {
      if (s.life <= 0) return;
      s.life -= dt; s.v.y -= 9 * dt; s.v.multiplyScalar(Math.exp(-0.9 * dt)); s.p.addScaledVector(s.v, dt);
      const floor = ctx.world.heightAt(s.p.x, s.p.z) + 0.08;
      if (s.p.y < floor) { s.p.y = floor; s.v.set(0, 0, 0); }
      o.position.copy(s.p); o.rotation.set(elapsed * s.spin, s.spin, elapsed * 3); o.scale.setScalar(s.life > 0 ? 1 : 0); o.updateMatrix(); flakes.setMatrixAt(i, o.matrix);
    });
    flakes.instanceMatrix.needsUpdate = true;
  });
}
