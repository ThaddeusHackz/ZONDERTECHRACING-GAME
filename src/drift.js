// Asphalt-style drift scoring: slip angle x speed builds a combo; banking it refills nitro.
export class DriftScorer {
  constructor() { this.combo = 0; this.mult = 1; this.total = 0; this.idle = 0; this.label = ''; }
  update(v, dt) {
    const slip = Math.abs(v.slipRear), kmh = v.speedKmh();
    if (slip > 0.18 && kmh > 40) {
      this.combo += slip * kmh * dt * 10; this.idle = 0;
      this.mult = Math.min(5, 1 + Math.floor(this.combo / 1500));
      v.nitro = Math.min(1, v.nitro + slip * dt * 0.25);
      this.label = `DRIFT ${Math.round(this.combo)} x${this.mult}`;
    } else if (this.combo > 0) {
      this.idle += dt;
      if (this.idle > 1.2) { this.total += Math.round(this.combo * this.mult); this.combo = 0; this.mult = 1; this.label = ''; }
    }
  }
}
