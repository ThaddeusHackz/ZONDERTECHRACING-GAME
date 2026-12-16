import * as THREE from 'three';
// Arcade-sim hybrid: bicycle model with Pacejka-lite tyre curves, weight transfer, gearbox, nitro.
const UP = new THREE.Vector3(0, 1, 0);
const GEARS = [-3.2, 0, 3.4, 2.3, 1.7, 1.32, 1.06, 0.88];
const FINAL = 3.6, WHEEL_R = 0.34, IDLE = 900, REDLINE = 8200;

function tyre(slip, peak) { // simplified magic formula
  const B = 10 / peak, C = 1.5, D = 1, E = 0.95;
  return D * Math.sin(C * Math.atan(B * slip - E * (B * slip - Math.atan(B * slip))));
}
function torqueCurve(rpm) { const x = rpm / REDLINE; return 520 * (0.65 + 0.9 * x - 0.75 * x * x); }

export class Vehicle {
  constructor(world) {
    this.world = world; this.mass = 1450; this.inertia = 2600; this.wheelbase = 2.65; this.cgFront = 1.25;
    this.cgH = 0.48; this.pos = new THREE.Vector3(); this.heading = 0; this.vel = new THREE.Vector2();
    this.yawRate = 0; this.gear = 2; this.rpm = IDLE; this.nitro = 1; this.nitroActive = false; this.throttle = 0;
    this.steerAngle = 0; this.slipFront = 0; this.slipRear = 0; this.pitch = 0; this.roll = 0;
  }
  reset(spawn) { this.pos.copy(spawn.pos); this.heading = spawn.heading; this.vel.set(0, 0); this.yawRate = 0; this.gear = 2; }
  forward() { return new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading)); }
  speedKmh() { return Math.abs(this.vel.x) * 3.6; }
  update(dt, inp) {
    const g = 9.81, cos = Math.cos(this.heading), sin = Math.sin(this.heading);
    // world -> local (x forward, y left)
    const vx = this.localV ? this.localV.x : 0, vy = this.localV ? this.localV.y : 0;
    const speed = Math.abs(vx);
    const maxSteer = THREE.MathUtils.lerp(0.6, 0.12, Math.min(speed / 70, 1));
    this.steerAngle = inp.steer * maxSteer;
    // weight transfer
    const ax = this.lastAx || 0, wb = this.wheelbase, b = this.cgFront, c = wb - b;
    const Wf = Math.max(0.2, (c / wb) * this.mass * g - (this.cgH / wb) * this.mass * ax);
    const Wr = Math.max(0.2, (b / wb) * this.mass * g + (this.cgH / wb) * this.mass * ax);
    // slip angles
    const vxs = Math.max(speed, 1.5) * Math.sign(vx || 1);
    this.slipFront = Math.atan2(vy + this.yawRate * b, Math.abs(vxs)) - this.steerAngle * Math.sign(vxs);
    this.slipRear = Math.atan2(vy - this.yawRate * c, Math.abs(vxs));
    const gripR = inp.handbrake ? 0.45 : 1.0;
    const Fyf = -tyre(this.slipFront, 0.16) * Wf * 1.15;
    const Fyr = -tyre(this.slipRear, 0.14) * Wr * 1.1 * gripR;
    // drivetrain + auto gearbox
    this.throttle = inp.throttle;
    if (vx < 0.5 && inp.brake && !inp.throttle) this.gear = 0; else if (inp.throttle && this.gear === 0) this.gear = 2;
    const ratio = GEARS[this.gear] * FINAL;
    this.rpm = THREE.MathUtils.clamp(Math.abs(vx) / WHEEL_R * Math.abs(ratio) * 60 / (2 * Math.PI), IDLE, REDLINE);
    if (this.gear > 1 && this.rpm > 7600 && this.gear < GEARS.length - 1) this.gear++;
    if (this.gear > 2 && this.rpm < 3600) this.gear--;
    this.nitroActive = inp.nitro && this.nitro > 0 && inp.throttle > 0;
    this.nitro = THREE.MathUtils.clamp(this.nitro + (this.nitroActive ? -0.25 : 0.04) * dt, 0, 1);
    const drive = this.gear === 0 ? (inp.brake ? 1 : 0) : inp.throttle;
    let Fx = torqueCurve(this.rpm) * drive * ratio / WHEEL_R * 0.88 * (this.nitroActive ? 1.6 : 1);
    if (this.gear !== 0 && inp.brake) Fx -= Math.sign(vx) * 14000 * inp.brake;
    if (inp.handbrake) Fx -= Math.sign(vx) * 3000;
    const drag = 0.39 * vx * Math.abs(vx), rr = 12 * vx;
    Fx -= drag + rr;
    const ay_ = (Fyf * Math.cos(this.steerAngle) + Fyr) / this.mass;
    const ax_ = Fx / this.mass - Fyf * Math.sin(this.steerAngle) / this.mass;
    this.lastAx = ax_;
    const torque = Fyf * Math.cos(this.steerAngle) * b - Fyr * c;
    this.yawRate += torque / this.inertia * dt;
    let nvx = vx + (ax_ + this.yawRate * vy) * dt, nvy = vy + (ay_ - this.yawRate * vx) * dt;
    if (speed < 0.5 && !inp.throttle && !(inp.brake && this.gear === 0)) { nvx *= 0.9; nvy *= 0.9; this.yawRate *= 0.9; }
    this.localV = new THREE.Vector2(nvx, nvy); this.vel.set(nvx, nvy);
    this.heading += this.yawRate * dt;
    const wx = nvx * Math.sin(this.heading) - nvy * Math.cos(this.heading);
    const wz = nvx * Math.cos(this.heading) + nvy * Math.sin(this.heading);
    this.pos.x += wx * dt; this.pos.z += wz * dt;
    this.pos.y = this.world.heightAt(this.pos.x, this.pos.z);
    this.pitch += ((-ax_ * 0.004) - this.pitch) * 0.1; this.roll += ((ay_ * 0.006) - this.roll) * 0.1;
  }
}
