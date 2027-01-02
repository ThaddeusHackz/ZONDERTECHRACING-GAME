import * as T from 'three';

/*
  Hype layer: co-driver corner calls, near-miss scoring, gear-shift backfire and
  turbo whistle, tail-light trails, nitro underglow, finish fireworks and a
  garage voice. Nothing here ever covers the middle of the screen.
  Order 24: after the announcer (22) so ctx.say exists.
*/
export const order = 24;

const SEG = 12;

function trail(scene, color) {
  const geo = new T.BufferGeometry();
  const pos = new Float32Array(SEG * 6), col = new Float32Array(SEG * 6), idx = [];
  for (let i = 0; i < SEG - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('color', new T.BufferAttribute(col, 3));
  geo.setIndex(idx);
  const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
  mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  const pts = [], c = new T.Color(color);
  return {
    clear() { pts.length = 0; mesh.visible = false; },
    push(p, strength) {
      pts.unshift({ p: p.clone(), s: strength }); if (pts.length > SEG) pts.pop();
      mesh.visible = pts.some(q => q.s > 0.01);
      for (let i = 0; i < SEG; i++) {
        const q = pts[Math.min(i, pts.length - 1)], f = q.s * (1 - i / SEG) ** 2;
        pos.set([q.p.x, q.p.y - 0.035, q.p.z, q.p.x, q.p.y + 0.035, q.p.z], i * 6);
        col.set([c.r * f, c.g * f, c.b * f, c.r * f, c.g * f, c.b * f], i * 6);
      }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
    },
  };
}

export function install(ctx) {
  const { scene, world } = ctx;
  const trails = [trail(scene, 0xff2412), trail(scene, 0xff2412)];

  let glowMap = null;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), grad = g.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.5, '#808080'); grad.addColorStop(1, '#000000');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128); glowMap = new T.CanvasTexture(c);
  const glow = new T.Mesh(new T.PlaneGeometry(4.2, 6.4).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ map: glowMap, color: 0x1596ff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }));
  scene.add(glow);

  const pop = document.createElement('div');
  pop.id = 'hype'; document.getElementById('hud').appendChild(pop);
  const popup = (text, kind) => {
    pop.textContent = text; pop.className = '';
    void pop.offsetWidth; pop.className = 'on ' + (kind || '');
  };

  let gear = 2, cool = 0, noteAt = -1e9, combo = 0, comboT = 0, party = 0, spool = null;
  const near = new Map(), p = new T.Vector3(), right = new T.Vector3();

  const reset = () => { trails.forEach(t => t.clear()); near.clear(); combo = comboT = party = 0; gear = 2; noteAt = -1e9; };
  ctx.on('restart', reset);
  ctx.on('start', () => {
    reset();
    const a = ctx.audio;
    if (a?.ctx && !spool) {
      spool = { osc: a.ctx.createOscillator(), gain: a.ctx.createGain() };
      spool.osc.type = 'sine'; spool.gain.gain.value = 0;
      spool.osc.connect(spool.gain).connect(a.ctx.destination); spool.osc.start();
    }
  });
  ctx.on('finish', ({ place }) => { party = place === 1 ? 5 : 2.5; });
  ctx.on('spawn', () => { trails.forEach(t => t.clear()); if (!ctx.running && navigator.userActivation?.hasBeenActive) ctx.say?.(`${ctx.selected.name}.`, true); });

  // pace notes: read the bend coming up on the racing line
  function paceNote(v, race) {
    if (!race.path || performance.now() - noteAt < 5200 || v.speedKmh() < 55) return;
    const heading = d => { const t = race.path.getTangentAt(((d / race.L) % 1 + 1) % 1); return Math.atan2(t.x, t.z); };
    const look = 35 + v.speedKmh() * 0.35;
    const turn = Math.atan2(Math.sin(heading(race.distance + look + 30) - heading(race.distance + look - 10)), Math.cos(heading(race.distance + look + 30) - heading(race.distance + look - 10)));
    if (Math.abs(turn) < 0.16) return;
    noteAt = performance.now();
    const side = turn > 0 ? 'left' : 'right', hard = Math.abs(turn) > 0.6 ? 'Hairpin' : Math.abs(turn) > 0.34 ? 'Hard' : 'Easy';
    popup(`${turn > 0 ? '◀ ' : ''}${hard.toUpperCase()} ${side.toUpperCase()}${turn < 0 ? ' ▶' : ''}`, 'note');
    ctx.say?.(`${hard} ${side}.`);
  }

  ctx.on('frame', (dt, v) => {
    const a = ctx.audio;
    if (spool) {
      const on = ctx.running && !ctx.paused ? Math.max(0, v.throttle) * Math.min(1, v.speedKmh() / 160) : 0;
      spool.osc.frequency.setTargetAtTime(900 + v.rpm * 0.22, a.ctx.currentTime, 0.1);
      spool.gain.gain.setTargetAtTime(on * (v.nitroActive ? 0.03 : 0.012), a.ctx.currentTime, 0.15);
    }
    if (!ctx.running || ctx.paused) { glow.material.opacity = 0; return; }
    const f = v.forward(); right.set(f.z, 0, -f.x);

    // a rival that gets between the camera and your car is hidden until it moves clear
    const cam = ctx.camera.position, cx = v.pos.x - cam.x, cz = v.pos.z - cam.z, len = Math.hypot(cx, cz) || 1;
    for (const rival of ctx.meeting?.rivals || []) {
      const rx = rival.root.position.x - cam.x, rz = rival.root.position.z - cam.z;
      const along = (rx * cx + rz * cz) / len, across = Math.abs(rx * cz - rz * cx) / len;
      rival.root.visible = !(along < len - 0.6 && along > -3 && across < 3);
    }

    // tail-light trails grow with speed and nitro
    const strength = Math.max(0, (v.speedKmh() - 90) / 180) * 0.45 + (v.nitroActive ? 0.55 : 0);
    const half = (ctx.selected.dimensions?.width || 1.9) * 0.38, back = (ctx.selected.dimensions?.length || 4.5) * 0.5;
    trails.forEach((t, i) => { p.copy(v.pos).addScaledVector(f, -back).addScaledVector(right, (i ? 1 : -1) * half); p.y += 1; t.push(p, strength); });

    glow.position.copy(v.pos); glow.position.y += 0.07; glow.rotation.y = v.heading;
    glow.material.opacity += ((v.nitroActive ? 0.85 : 0) - glow.material.opacity) * (1 - Math.exp(-10 * dt));

    if (v.gear > gear && v.throttle && v.speedKmh() > 30) { a?.noise?.(0.09, 900, 0.22); a?.beep?.(70, 0.08, 'sawtooth', 0.12, -30); }
    gear = v.gear;

    const race = ctx.meeting?.race;
    comboT -= dt; if (comboT <= 0) combo = 0;
    cool -= dt;
    if (race && race.time > 1 && !race.finish) {
      paceNote(v, race);
      // near miss: pass close alongside a rival or traffic without touching
      [...race.bots, ...race.civil].forEach(o => {
        const q = race.pose(o.d, o.lane).p;
        const dx = q.x - v.pos.x, dz = q.z - v.pos.z;
        const ahead = dx * f.x + dz * f.z, side = Math.abs(dx * right.x + dz * right.z);
        const was = near.get(o);
        if (was > 0 && ahead <= 0 && side > 1.5 && side < 3.8 && v.speedKmh() > 70 && cool <= 0) {
          combo++; comboT = 5; cool = 0.6;
          v.nitro = Math.min(1, v.nitro + 0.12);
          popup(`NEAR MISS ×${combo}`, 'miss');
          a?.noise?.(0.35, 1600, 0.35);
          if (combo > 1) ctx.say?.(combo > 3 ? 'Unbelievable!' : 'So close!');
        }
        near.set(o, Math.abs(ahead) < 14 ? ahead : 0);
      });
    }

    if (party > 0 && ctx.fx) {
      party -= dt;
      if (Math.random() < dt * 5) {
        p.copy(v.pos).addScaledVector(f, 8 + Math.random() * 20).addScaledVector(right, (Math.random() - 0.5) * 24); p.y += 7 + Math.random() * 8;
        const hue = new T.Color().setHSL(Math.random(), 1, 0.55);
        for (let i = 0; i < 40; i++) {
          const th = Math.random() * 6.283, ph = Math.acos(Math.random() * 2 - 1), s = 5 + Math.random() * 3;
          ctx.fx.sparks.spawn(p, { x: Math.sin(ph) * Math.cos(th) * s, y: Math.cos(ph) * s, z: Math.sin(ph) * Math.sin(th) * s }, { life: 1.1, size: 0.55, grow: -0.3, color: [hue.r * 3, hue.g * 3, hue.b * 3], alpha: 1 });
        }
        a?.noise?.(0.4, 500, 0.2);
      }
    }
  });
}
