import { touchState } from './touch.js';
export class Input {
  constructor() {
    this.keys = new Set();
    addEventListener('keydown', e => this.keys.add(e.code));
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.steer = 0; this.last = undefined; });
    this.steer = 0; this.wheel = null;
  }
  state() {
    const k = c => this.keys.has(c);
    let throttle = (k('KeyW') || k('ArrowUp')) ? 1 : 0;
    let brake = (k('KeyS') || k('ArrowDown')) ? 1 : 0;
    let steerTarget = ((k('KeyA') || k('ArrowLeft')) ? 1 : 0) - ((k('KeyD') || k('ArrowRight')) ? 1 : 0);
    let handbrake = k('Space'), nitro = k('ShiftLeft') || k('ShiftRight');
    if (touchState.active) {
      if (!brake) throttle = touchState.brake ? 0 : 1;
      brake = Math.max(brake, touchState.brake);
      steerTarget += touchState.left - touchState.right;
      handbrake ||= touchState.handbrake; nitro ||= touchState.nitro;
    }
    let gp;
    try { gp = navigator.getGamepads?.()?.find(p => p?.connected); }
    catch { /* Embedded pages can deny controller access. */ }
    if (gp) {
      throttle = Math.max(throttle, gp.buttons[7]?.value || 0);
      brake = Math.max(brake, gp.buttons[6]?.value || 0);
      const x = gp.axes[0] || 0;
      if (Math.abs(x) > 0.08) steerTarget = -Math.sign(x) * (Math.abs(x) - 0.08) / 0.92;
      handbrake ||= gp.buttons[0]?.pressed; nitro ||= gp.buttons[1]?.pressed;
    }
    steerTarget = Math.max(-1, Math.min(1, steerTarget));
    const now = performance.now();
    const dt = this.last === undefined ? 1 / 60 : Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.wheel !== null) steerTarget = this.wheel; // on-screen steering wheel
    // Rate-shaped steering: quick turn-in, faster return to centre, instant counter-steer.
    const reversing = steerTarget * this.steer < 0;
    const returning = Math.abs(steerTarget) < Math.abs(this.steer);
    const rate = reversing ? 30 : returning ? 22 : 15;
    this.steer += (steerTarget - this.steer) * (1 - Math.exp(-rate * dt));
    if (!steerTarget && Math.abs(this.steer) < 0.004) this.steer = 0;
    return { throttle, brake, steer: this.steer, handbrake, nitro };
  }
}
