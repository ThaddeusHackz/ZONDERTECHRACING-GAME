import * as T from 'three';

/*
  Stunt layer, ported from the reference three.js build's air physics:
  hop (J / Enter), barrel roll (Q / E), frontflip (hold J), backflip (K) and
  yaw spins from steering. Land clean for points and nitro, land crooked and
  you wipe out. Airtime lifts the visual car off the ground while the tyre
  kernel keeps solving grip underneath, so the hands-off physics stays stable.
  Order 12: after fx (10), before the HUD and the camera.
*/
export const order = 12;

const TAU = Math.PI * 2;
const GRAVITY = 19.5;
const HOP_VY = 7.6;
const ROLL_RATE = 11.5;
const PITCH_RATE = 6.8;
const SPIN_RATE = 5.6;

export function install(ctx) {
  const state = {
    air: false, airH: 0, vy: 0, airTime: 0, roll: 0, pitch: 0, spin: 0,
    score: 0, best: 0, last: '', landings: 0, wipeouts: 0,
  };
  ctx.stunt = state;

  const held = new Set();
  const noTyping = (e) => {
    const el = document.activeElement;
    return el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA');
  };

  function hop() {
    const v = ctx.vehicle;
    if (!v || state.air || ctx.paused) return;
    if (Math.abs(v.localV.x) < 2.5) return;
    state.air = true; state.vy = HOP_VY; state.airH = 0; state.airTime = 0;
    state.roll = state.pitch = state.spin = 0;
    ctx.audio?.beep?.(150, 0.12, 'sine', 0.14, 120);
  }

  state.hop = hop;   // also reachable from the touch HUD

  function land(v) {
    const rolls = Math.round(Math.abs(state.roll) / TAU);
    const flips = Math.round(state.pitch / TAU);
    const spins = Math.floor((Math.abs(state.spin) + 0.5) / TAU);
    const cleanRoll = Math.abs(Math.abs(state.roll) - rolls * TAU) < 0.95;
    const cleanPitch = Math.abs(state.pitch - flips * TAU) < 0.95;
    const tricks = [];
    if (rolls) tricks.push(`${rolls > 1 ? rolls + '× ' : ''}BARREL ROLL`);
    if (flips) tricks.push(`${Math.abs(flips) > 1 ? Math.abs(flips) + '× ' : ''}${flips < 0 ? 'BACKFLIP' : 'FRONTFLIP'}`);
    if (spins) tricks.push(`${spins * 360} SPIN`);

    state.air = false; state.airH = 0; state.vy = 0;
    const landed = { ...state };
    state.landings++;
    ctx.emit('impact', Math.min(0.55, 0.18 + state.airTime * 0.45));
    ctx.audio?.noise?.(0.22, 420, 0.5);

    if (!cleanRoll || !cleanPitch) {
      state.wipeouts++;
      v.localV.multiplyScalar(0.42);
      v.vel.multiplyScalar(0.42);
      v.yawRate = 0;
      ctx.toast?.('WIPEOUT!', 'bad');
      ctx.audio?.beep?.(90, 0.25, 'sawtooth', 0.2, -40);
      state.roll = state.pitch = state.spin = 0;
      return landed;
    }
    if (tricks.length) {
      const pts = (rolls + Math.abs(flips) + spins) * 1000;
      state.score += pts;
      state.best = Math.max(state.best, pts);
      state.last = tricks.join(' + ');
      v.nitro = Math.min(1, v.nitro + 0.45);
      ctx.toast?.(`${state.last}  +${pts}`, 'good');
      ctx.audio?.beep?.(560, 0.3, 'triangle', 0.22, 360);
    } else if (state.airTime > 0.55) {
      ctx.toast?.(`BIG AIR ${state.airTime.toFixed(2)}s`, 'good');
    }
    state.roll = state.pitch = state.spin = 0;
    return landed;
  }

  addEventListener('keydown', (e) => {
    if (noTyping(e)) return;
    if (e.code === 'KeyJ' || e.code === 'Enter') { e.preventDefault(); held.add(e.code); hop(); }
    if (e.code === 'KeyK') held.add(e.code);
    if (e.code === 'KeyQ' || e.code === 'KeyE') held.add(e.code);
    if (e.code === 'KeyH') ctx.audio?.horn?.();
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => held.clear());

  ctx.on('restart', () => {
    state.air = false; state.airH = state.vy = state.airTime = 0;
    state.roll = state.pitch = state.spin = 0;
    state.score = 0; state.landings = 0; state.wipeouts = 0;
  });

  // Airborne integration runs after the tyre kernel so the car keeps its grip
  // state for the landing frame, then we lift it out of the ground plane.
  ctx.on('step', (dt, v) => {
    if (!v || !state.air) return;
    state.airTime += dt;
    state.vy -= GRAVITY * dt;
    state.airH += state.vy * dt;

    const steer = T.MathUtils.clamp(v.steerAngle || 0, -0.6, 0.6);
    state.spin += steer * SPIN_RATE * dt;
    v.heading += steer * SPIN_RATE * dt;

    const rollDir = (held.has('KeyE') ? 1 : 0) - (held.has('KeyQ') ? 1 : 0);
    state.roll += rollDir * ROLL_RATE * dt;

    // Hold the hop key again for a frontflip, K for a backflip.
    const pitchDir = (held.has('KeyJ') || held.has('Enter') ? 1 : 0) - (held.has('KeyK') ? 1 : 0);
    state.pitch += pitchDir * PITCH_RATE * dt;

    if (state.airH <= 0) { land(v); return; }
    v.pos.y += state.airH;
  });

  // Visual roll + pitch ride on the body group after the car mesh has synced,
  // so suspension roll and stunt roll add instead of fighting each other.
  ctx.on('frame', () => {
    const car = ctx.car;
    if (!car) return;
    const body = car.root.children[0];
    if (!body) return;
    body.rotation.z += state.roll;
    body.rotation.x += state.pitch;
    body.rotation.y += state.spin * 0.4;
  });
}
