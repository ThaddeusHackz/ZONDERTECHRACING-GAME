/*
  Handling + haptics layer.
   • speed-sensitive analogue steering curve on top of the raw input
   • handbrake "drift kick": a short rear-grip window instead of a binary brake
   • trigger rumble for throttle/brake, drift, nitro, impacts and the start lights
   • rolling start assist so keyboard drivers can hold a slide
  Order 0 — first feature, so later features see the corrected input.
*/
export const order = 0;

export function install(ctx) {
  const input = ctx.input;
  if (!input) return;
  const raw = input.state.bind(input);
  let driftKick = 0, handbrakeWasDown = false, rumbleBusy = false;

  ctx.on('step', (dt, v, inp) => {
    if (!v) return;
    // drift kick: tap the handbrake while turning, get a defined rear-grip drop.
    if (inp.handbrake && !handbrakeWasDown && Math.abs(inp.steer) > 0.25 && v.speedKmh() > 32) {
      driftKick = 0.42;
      ctx.drive && (ctx.drive.flash = Math.min(1.1, (ctx.drive.flash || 0) + 0.12));
      vib(0.45, 0.16, 90);
    }
    handbrakeWasDown = !!inp.handbrake;
    driftKick = Math.max(0, driftKick - dt);
    // Rotate the car into the slide instead of fighting the tyre model.
    if (driftKick > 0 && !ctx.paused) {
      v.yawRate += Math.sign(inp.steer || 1) * dt * 1.4;
      v.slipRear = Math.min(0.85, (v.slipRear ?? 0) + dt * 0.9);
    }
  });

  /* ------------------------------------------------------------- gamepads */
  let pad = null;
  const refreshPad = () => {
    try { pad = navigator.getGamepads?.()?.find((p) => p?.connected) || null; } catch { pad = null; }
    if (pad) ctx.haptics = !!pad.vibrationActuator;
  };
  addEventListener('gamepadconnected', refreshPad);
  refreshPad();

  function vib(duration, magnitude, weak, strong) {
    if (!pad?.vibrationActuator) return;
    const actuator = pad.vibrationActuator;
    if (typeof actuator.playEffect !== 'function') return;
    try {
      const p = actuator.playEffect('dual-rumble', {
        duration, startDelay: 0,
        weakMagnitude: weak ?? magnitude ?? 0.4,
        strongMagnitude: strong ?? magnitude ?? 0.4,
      });
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch { /* older or restricted gamepad implementations */ }
  }
  ctx.vibrate = vib;
  ctx.on('impact', (power) => vib(70 + power * 260, 0.2, 0.35 + power * 0.5, 0.5 + power * 0.5));
  ctx.on('nitro', () => vib(180, 0.3, 0.5, 0.25));

  /* ---------------------------------------------- input shaping per frame */
  input.state = () => {
    const s = raw();
    const speed = ctx.vehicle?.speedKmh?.() ?? 0;
    // fine control near centre at speed, full lock at parking speeds
    const gain = 1.0 + Math.min(speed, 260) / 420;
    s.steer = Math.sign(s.steer) * Math.pow(Math.abs(s.steer), 1.18) * gain;
    s.steer = Math.max(-1, Math.min(1, s.steer));
    if (pad) {
      // right stick nudges the camera-free look and holds a slide (optional axis)
      const rx = pad.axes[2] || 0;
      if (Math.abs(rx) > 0.6) s.handbrake ||= true;
    }
    return s;
  };

  ctx.on('start', () => vib(320, 0.5, 0.7, 0.3));
  ctx.on('finish', () => vib(500, 0.6, 0.4, 0.8));
  ctx.on('frame', () => {
    if (!pad) refreshPad();
    // throttle/brake trigger rumble, like a real force-feedback wheel
    if (pad && !rumbleBusy) {
      const throttle = pad.buttons[7]?.value || 0;
      const brake = pad.buttons[6]?.value || 0;
      const drift = Math.min(1, Math.abs(ctx.vehicle?.slipRear ?? 0) * 2.2);
      const nip = ctx.drive?.boost ?? 0;
      const total = Math.max(throttle * 0.28, brake * 0.4, drift * 0.5, nip * 0.35);
      if (total > 0.05 && pad.vibrationActuator?.playEffect) {
        rumbleBusy = true;
        try {
          const p = pad.vibrationActuator.playEffect('dual-rumble', {
            duration: 120, startDelay: 0, weakMagnitude: total, strongMagnitude: total * 0.6,
          });
          if (p && typeof p.finally === 'function') p.catch(() => {}).finally(() => { rumbleBusy = false; });
          else rumbleBusy = false;
        } catch { rumbleBusy = false; }
      }
    }
  });
}
