const LINK = 1.2;
export class DriftScorer {
  combo = 0; mult = 1; total = 0; idle = 0; label = ''; best = 0;
  notice = 0;

  update(v, dt) {
    const slip = Math.abs(v.slipRear), speed = v.speedKmh();
    if (slip > 0.18 && speed > 40) {
      this.combo += slip * speed * dt * 10;
      this.idle = 0;
      this.mult = Math.min(5, 1 + Math.floor(this.combo / 1500));
      v.nitro = Math.min(1, v.nitro + slip * dt * 0.25);
      this.label = `DRIFT ${Math.round(this.combo)} x${this.mult}`;
    } else if (this.combo > 0) {
      this.idle += dt;
      const points = Math.round(this.combo * this.mult);
      if (this.idle + 1e-9 < LINK) {
        const tenths = Math.ceil((LINK - this.idle - 1e-9) * 10);
        this.label = `LINK ${(tenths / 10).toFixed(1)}s · ${points}`;
        return;
      }
      this.total += points;
      this.label = `${points > this.best ? 'NEW BEST' : 'BANKED'} +${points}`;
      this.best = Math.max(this.best, points);
      this.notice = 1.5;
      this.combo = this.idle = 0;
      this.mult = 1;
    } else if ((this.notice -= dt) <= 0) {
      this.label = '';
    }
  }
}
