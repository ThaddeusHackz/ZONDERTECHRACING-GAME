// Synthesised engine (no samples needed). Replace with granular RPM samples later.
export class EngineAudio {
  start() {
    const ctx = this.ctx = new AudioContext();
    this.gain = ctx.createGain(); this.gain.gain.value = 0.12;
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 1800;
    this.oscs = [1, 2, 0.5].map((m, i) => { const o = ctx.createOscillator(); o.type = i === 0 ? 'sawtooth' : 'square'; o.mult = m; o.connect(filt); o.start(); return o; });
    filt.connect(this.gain).connect(ctx.destination);
  }
  update(rpm, throttle) {
    if (!this.ctx) return; const f = rpm / 60 * 4; // V8: 4 firings per rev
    this.oscs.forEach(o => o.frequency.setTargetAtTime(f * o.mult / 4, this.ctx.currentTime, 0.03));
    this.gain.gain.setTargetAtTime(0.06 + throttle * 0.1, this.ctx.currentTime, 0.05);
  }
}
