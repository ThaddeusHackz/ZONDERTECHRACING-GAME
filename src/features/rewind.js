/*
  Instant rewind, ported from the reference build: a 6-second ring buffer of
  vehicle states sampled at 30 Hz. Hold T to scrub backwards (the sim pauses,
  the camera keeps orbiting the rewound car), release to resume from there.
  Order 14: after the sim hooks, before the HUD and the camera.
*/
export const order = 14;

const RATE = 30;
const CAP = 180;          // 6 s at 30 Hz
const PLAYBACK = 2.2;     // scrub speed multiplier

export function install(ctx) {
  const history = [];
  const state = { active: false, frames: 0, capacity: CAP };
  ctx.rewind = state;

  let acc = 0;
  let held = false;

  const snapshot = (v) => ({
    pos: v.pos.clone(),
    heading: v.heading,
    vel: v.vel.clone(),
    localV: v.localV.clone(),
    yawRate: v.yawRate,
    gear: v.gear,
    rpm: v.rpm,
    nitro: v.nitro,
    throttle: v.throttle,
    steerAngle: v.steerAngle,
    pitch: v.pitch,
    roll: v.roll,
    slipFront: v.slipFront,
    slipRear: v.slipRear,
  });

  function restore(v, s) {
    v.pos.copy(s.pos);
    v.heading = s.heading;
    v.vel.copy(s.vel);
    v.localV.copy(s.localV);
    v.yawRate = s.yawRate;
    v.gear = s.gear;
    v.rpm = s.rpm;
    v.nitro = s.nitro;
    v.throttle = s.throttle;
    v.steerAngle = s.steerAngle;
    v.pitch = s.pitch;
    v.roll = s.roll;
    v.slipFront = s.slipFront;
    v.slipRear = s.slipRear;
    const car = ctx.car;
    if (car) {
      car.root.position.copy(s.pos);
      car.root.rotation.set(0, s.heading, 0);
      const body = car.root.children[0];
      if (body) body.rotation.set(s.pitch, 0, s.roll);
    }
  }

  function begin() {
    if (state.active || ctx.paused || !history.length) return false;
    if (ctx.camMode === 3) return false;              // photo mode owns the pause
    if (ctx.world?.checkpoints && ctx.meeting?.race?.finish) return false;
    state.active = true;
    held = true;
    state.frames = history.length;
    ctx.paused = true;
    ctx.toast?.('REWIND', 'good');
    ctx.audio?.noise?.(0.3, 700, 0.28);
    return true;
  }

  function end() {
    state.active = false;
    held = false;
    ctx.paused = false;
    acc = 0;
  }

  state.begin = begin; state.end = end;

  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyT' || e.repeat) return;
    held = true;
    begin();
  });
  addEventListener('keyup', (e) => { if (e.code === 'KeyT') { held = false; if (state.active) end(); } });
  addEventListener('blur', () => { held = false; if (state.active) end(); });

  ctx.on('start', () => history.length = 0);
  ctx.on('restart', () => { history.length = 0; if (state.active) end(); });

  ctx.on('frame', (dt, v) => {
    if (!v) return;
    if (state.active) {
      const steps = Math.max(1, Math.round(PLAYBACK * (dt || 1 / 60) * RATE));
      for (let i = 0; i < steps && history.length > 1; i++) restore(v, history.pop());
      state.frames = history.length;
      if (!held || history.length <= 1) end();
      return;
    }
    if (ctx.paused) return;
    acc += dt || 0;
    if (acc < 1 / RATE) return;
    acc = 0;
    history.push(snapshot(v));
    if (history.length > CAP) history.shift();
    state.frames = history.length;
  });
}
