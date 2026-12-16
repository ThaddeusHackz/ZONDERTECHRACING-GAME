// Audio is optional: unsupported or denied audio must not block starting a run.
export class EngineAudio {
  start() {
    if (this.ctx || !window.AudioContext) return;
    let ctx;
    try {
      ctx = new AudioContext();
      const gain = ctx.createGain();
      gain.gain.value = 0.12;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1800;
      this.oscs = [1, 2, 0.5].map((mult, i) => {
        const osc = ctx.createOscillator();
        osc.type = i === 0 ? 'sawtooth' : 'square';
        osc.connect(filter);
        osc.start();
        return { osc, mult };
      });
      filter.connect(gain).connect(ctx.destination);
      this.gain = gain;
      this.ctx = ctx;
    } catch {
      ctx?.close().catch(() => {});
    }
  }
  update(rpm, throttle) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const { osc, mult } of this.oscs) osc.frequency.setTargetAtTime(rpm / 60 * mult, t, 0.03);
    this.gain.gain.setTargetAtTime(0.06 + throttle * 0.1, t, 0.05);
  }
}
