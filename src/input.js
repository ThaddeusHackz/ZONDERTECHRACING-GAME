export class Input {
  constructor() {
    this.keys = new Set();
    addEventListener('keydown', e => this.keys.add(e.code));
    addEventListener('keyup', e => this.keys.delete(e.code));
    this.steer = 0;
  }
  state() {
    const k = c => this.keys.has(c);
    let throttle = (k('KeyW') || k('ArrowUp')) ? 1 : 0;
    let brake = (k('KeyS') || k('ArrowDown')) ? 1 : 0;
    let steerTarget = ((k('KeyA') || k('ArrowLeft')) ? 1 : 0) - ((k('KeyD') || k('ArrowRight')) ? 1 : 0);
    let handbrake = k('Space'), nitro = k('ShiftLeft') || k('ShiftRight');
    const gp = navigator.getGamepads?.()[0];
    if (gp) {
      throttle = Math.max(throttle, gp.buttons[7]?.value || 0);
      brake = Math.max(brake, gp.buttons[6]?.value || 0);
      if (Math.abs(gp.axes[0]) > 0.08) steerTarget = -gp.axes[0];
      handbrake ||= gp.buttons[0]?.pressed; nitro ||= gp.buttons[1]?.pressed;
    }
    this.steer += (steerTarget - this.steer) * 0.15;
    return { throttle, brake, steer: this.steer, handbrake, nitro };
  }
}
