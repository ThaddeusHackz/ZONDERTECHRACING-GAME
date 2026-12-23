// Pure controller so the scaling rules can be tested without a GPU.
// Feed it frame times; it returns a new scale only when the resolution should change.
export class QualityScaler {
  constructor({ min = .55, max = 1, window = 60 } = {}) { this.min = min; this.max = max; this.window = window; this.scale = max; this.reset(); }
  reset() { this.sum = 0; this.n = 0; this.good = 0; }
  sample(dt) {
    this.sum += dt; if (++this.n < this.window) return null;
    const ms = this.sum / this.n * 1000; this.sum = 0; this.n = 0;
    let next = this.scale;
    if (ms > 21) { next = this.scale * (ms > 32 ? .82 : .92); this.good = 0; }
    else if (ms < 17.5 && ++this.good >= 5) { next = this.scale * 1.06; this.good = 0; }
    next = Math.max(this.min, Math.min(this.max, next));
    if (Math.abs(next - this.scale) < .015) return null;
    return this.scale = next;
  }
}
