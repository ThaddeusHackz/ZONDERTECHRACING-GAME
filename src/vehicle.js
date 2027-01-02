import * as THREE from 'three';
// Arcade-sim hybrid: bicycle model with Pacejka-lite tyres, weight transfer, gearbox,
// and Asphalt-style perfect-timing nitro (tap, then tap again inside the window).
const DEFAULT_GEARS = [-3.2, 0, 3.4, 2.3, 1.7, 1.32, 1.06, 0.88];
const IDLE = 700, NITRO_WINDOW = 1.2, PERFECT_MIN = 0.6, PERFECT_MAX = 0.85;
// The tyre curve is swappable: src/features/native-core.js installs the wasm
// kernel when public/vehicle_core.wasm is built, and the JS path otherwise.
// Both implement the same Pacejka-lite curve (native/vehicle_core.cpp / .rs).
let tyreKernel = null;
export function setTyreKernel(fn) { tyreKernel = typeof fn === 'function' ? fn : null; }
export function tyre(slip, peak) {
  if (tyreKernel) return tyreKernel(slip, peak);
  const B = 10 / peak, C = 1.5, E = 0.95;
  return Math.sin(C * Math.atan(B * slip - E * (B * slip - Math.atan(B * slip))));
}
export class Vehicle {
  constructor(world, spec = {}) {
    this.world = world; this.spec = spec;
    this.mass = spec.mass || 1450; this.wheelbase = spec.wheelbase || 2.65; this.cgFront = this.wheelbase * 0.47;
    this.cgH = spec.cgH || 0.48; this.inertia = this.mass * this.wheelbase ** 2 / 4;
    this.peakTorque = spec.torque || 520; this.grip = spec.grip || 1; this.gears = spec.gears || DEFAULT_GEARS;
    this.final = spec.final || 3.6; this.wheelR = spec.axles?.[1]?.r || 0.34; this.redline = spec.redline || 8200; this.dragC = spec.drag || 0.39;
    this.pos = new THREE.Vector3(); this.heading = 0; this.vel = new THREE.Vector2(); this.localV = new THREE.Vector2();
    this.yawRate = 0; this.gear = 2; this.rpm = IDLE; this.throttle = 0; this.steerAngle = 0;
    this.slipFront = 0; this.slipRear = 0; this.pitch = 0; this.roll = 0; this.lastAx = 0;
    this.nitro = 1; this.nitroPhase = 0; this.nitroT = 0; this.nitroPrev = false; this.nitroActive = false; this.boost = 1; this.perfectFlash = 0; this.nitroWindow = -1;
  }
  reset(spawn) {
    this.pos.copy(spawn.pos); this.heading = spawn.heading; this.vel.set(0, 0); this.localV.set(0, 0);
    this.yawRate = this.lastAx = this.pitch = this.roll = this.slipFront = this.slipRear = this.steerAngle = 0;
    this.gear = 2; this.rpm = IDLE; this.throttle = 0;
  }
  forward() { return new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading)); }
  speedKmh() { return Math.abs(this.localV.x) * 3.6; }
  torqueCurve(rpm) { const x = rpm / this.redline; return this.peakTorque * (0.65 + 0.9 * x - 0.75 * x * x); }
  updateNitro(dt, inp) {
    const pressed = inp.nitro && !this.nitroPrev; this.nitroPrev = inp.nitro;
    this.perfectFlash = Math.max(0, this.perfectFlash - dt);
    if (pressed) {
      if (this.nitroPhase === 0 && this.nitro > 0.08) { this.nitroPhase = 1; this.nitroT = 0; }
      else if (this.nitroPhase === 1 && this.nitroT >= PERFECT_MIN && this.nitroT <= PERFECT_MAX) { this.nitroPhase = 2; this.perfectFlash = 1.2; }
    }
    if (this.nitroPhase > 0) {
      this.nitroT += dt; this.nitro -= (this.nitroPhase === 2 ? 0.3 : 0.25) * dt;
      if (this.nitro <= 0 || (!inp.nitro && this.nitroT > NITRO_WINDOW)) { this.nitroPhase = 0; this.nitro = Math.max(0, this.nitro); }
    } else this.nitro = Math.min(1, this.nitro + 0.03 * dt);
    this.nitroActive = this.nitroPhase > 0;
    this.boost = this.nitroPhase === 2 ? 2.0 : this.nitroPhase === 1 ? 1.5 : 1;
    this.nitroWindow = this.nitroPhase === 1 && this.nitroT < NITRO_WINDOW ? this.nitroT / NITRO_WINDOW : -1;
  }
  update(dt, inp) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const g = 9.81, k = this.mass / 1450;
    const vx = this.localV.x, vy = this.localV.y, speed = Math.abs(vx);
    const maxSteer = THREE.MathUtils.lerp(0.62, 0.17, Math.min(speed / 62, 1) ** 0.8) * (this.spec.steer || 1);
    // Counter-steer assist: when the tail steps out, the front wheels follow the direction of travel.
    const sliding = vx > 8 && Math.abs(this.slipRear) > 0.09;
    const assist = sliding ? THREE.MathUtils.clamp(Math.atan2(vy, vx) * 0.65, -0.35, 0.35) : 0;
    this.steerAngle = THREE.MathUtils.clamp(inp.steer * maxSteer + assist, -0.65, 0.65);
    const wb = this.wheelbase, b = this.cgFront, c = wb - b, ax = this.lastAx;
    const Wf = Math.max(0.2, (c / wb) * this.mass * g - (this.cgH / wb) * this.mass * ax);
    const Wr = Math.max(0.2, (b / wb) * this.mass * g + (this.cgH / wb) * this.mass * ax);
    // Blend out slip forces at walking speeds where slip angles become ill-conditioned.
    const dynamic = THREE.MathUtils.smoothstep(Math.hypot(vx, vy), 1, 6);
    const vxs = Math.max(speed, 1.5);
    this.slipFront = Math.atan2(vy + this.yawRate * b, vxs) - this.steerAngle * Math.sign(vx);
    this.slipRear = Math.atan2(vy - this.yawRate * c, vxs);
    const gripR = inp.handbrake ? 0.45 : 1.0;
    const Fyf = -tyre(this.slipFront, 0.16) * Wf * 1.15 * this.grip * dynamic;
    const Fyr = -tyre(this.slipRear, 0.14) * Wr * 1.1 * gripR * this.grip * dynamic;
    this.throttle = inp.throttle;
    const G = this.gears;
    if (vx <= 0 && inp.brake && !inp.throttle && !inp.handbrake) this.gear = 0;
    else if (vx >= 0 && inp.throttle && this.gear === 0) this.gear = 2;
    const ratio = G[this.gear] * this.final;
    this.rpm = THREE.MathUtils.clamp(speed / this.wheelR * Math.abs(ratio) * 60 / (2 * Math.PI), IDLE, this.redline);
    if (this.gear > 1 && this.rpm > this.redline * 0.93 && this.gear < G.length - 1) this.gear++;
    if (this.gear > 2 && this.rpm < this.redline * 0.44) this.gear--;
    this.updateNitro(dt, inp);
    const reverse = this.gear === 0;
    const brake = Number(reverse ? inp.throttle : inp.brake) || 0;
    const drive = brake ? 0 : reverse ? (inp.handbrake ? 0 : Number(inp.brake) || 0) : inp.throttle;
    let Fx = this.torqueCurve(this.rpm) * drive * ratio / this.wheelR * 0.88 * this.boost;
    Fx -= this.dragC * vx * Math.abs(vx) + 12 * k * vx;
    const ay_ = (Fyf * Math.cos(this.steerAngle) + Fyr) / this.mass;
    const ax_ = Fx / this.mass - Fyf * Math.sin(this.steerAngle) / this.mass;
    this.yawRate += (Fyf * Math.cos(this.steerAngle) * b - Fyr * c) / this.inertia * dt;
    const parking = (1 - dynamic) * (1 - Math.exp(-24 * dt));
    this.yawRate += (vx * Math.tan(this.steerAngle) / wb - this.yawRate) * parking;
    // Yaw damping with the wheel centred stops fish-tailing without dulling turn-in.
    if (!inp.handbrake) this.yawRate *= Math.exp(-1.6 * (1 - Math.min(1, Math.abs(inp.steer) * 3)) * dynamic * dt);
    // Arcade yaw assist: above walking pace the car rotates as hard as the wheel asks, up to a grip limit.
    if (!inp.handbrake && vx > 6 && inp.steer) {
      const want = inp.steer * Math.min(1.35, 12.5 * this.grip * (this.spec.steer || 1) / vx);
      if (Math.abs(want) > Math.abs(this.yawRate) || want * this.yawRate < 0) this.yawRate += (want - this.yawRate) * (1 - Math.exp(-3.2 * dt)) * dynamic;
    }
    let nvx = vx + (ax_ + this.yawRate * vy) * dt;
    let nvy = (vy + (ay_ - this.yawRate * vx) * dt) * (1 - parking);
    // Brakes remove momentum but cannot propel the car through zero.
    const decel = (14000 * brake + (inp.handbrake ? 3000 : 0)) * k / this.mass;
    const removed = Math.sign(nvx) * Math.min(Math.abs(nvx), decel * dt);
    nvx -= removed;
    this.lastAx = ax_ - removed / dt;
    if (speed < 0.5 && !drive) {
      nvx *= 0.9 ** (120 * dt);
      if (Math.abs(nvx) < 0.001) nvx = 0;
    }
    if (!nvx && Math.abs(nvy) < 0.001) { nvy = 0; this.yawRate = 0; }
    this.localV.set(nvx, nvy); this.vel.copy(this.localV);
    this.heading += this.yawRate * dt;
    const s = Math.sin(this.heading), co = Math.cos(this.heading);
    this.pos.x += (nvx * s - nvy * co) * dt; this.pos.z += (nvx * co + nvy * s) * dt;
    this.pos.y = this.world.heightAt(this.pos.x, this.pos.z);
    const response = 1 - 0.9 ** (120 * dt);
    this.pitch += (-this.lastAx * 0.004 - this.pitch) * response;
    this.roll += (ay_ * 0.006 - this.roll) * response;
  }
}
