import { touchState } from './touch.js';
export class Input {
  constructor() {
    this.keys = new Set();
    addEventListener('keydown', e => this.keys.add(e.code));
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    this.steer = 0;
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
    const gp = navigator.getGamepads?.()[0];
    if (gp) {
      throttle = Math.max(throttle, gp.buttons[7]?.value || 0);
      brake = Math.max(brake, gp.buttons[6]?.value || 0);
      if (Math.abs(gp.axes[0]) > 0.08) steerTarget = -gp.axes[0];
      handbrake ||= gp.buttons[0]?.pressed; nitro ||= gp.buttons[1]?.pressed;
    }
    steerTarget = Math.max(-1, Math.min(1, steerTarget));
    this.steer += (steerTarget - this.steer) * 0.15;
    return { throttle, brake, steer: this.steer, handbrake, nitro };
  }
}
