// Audio is optional: unsupported or denied audio must not block starting a run.
export class EngineAudio {
  start() {
    if (this.ctx || !window.AudioContext) return;
    let ctx;
    try {
      ctx = new AudioContext();
      const gain = ctx.createGain();
      gain.gain.value = 0;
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
      this.filter = filter;
      this.gain = gain;
      this.ctx = ctx;
      const nb = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      const nd = nb.getChannelData(0);
      for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      this.noiseBuf = nb;
      const buffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate),data=buffer.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      const source=ctx.createBufferSource();source.buffer=buffer;source.loop=true;
      this.road=ctx.createGain();this.road.gain.value=0;const band=ctx.createBiquadFilter();band.frequency.value=1250;
      source.connect(band).connect(this.road).connect(ctx.destination);source.start();
    } catch {
      ctx?.close().catch(() => {});
    }
  }
  update(rpm, throttle,speed=0,wet=0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    throttle = Math.max(0, Math.min(1, throttle || 0));
    rpm = Math.max(0, Math.min(12000, rpm || 0));
    this.road?.gain.setTargetAtTime(Math.min(.095,speed*.00032)+wet*.04,t,.12);
    this.filter.frequency.setTargetAtTime(320 + rpm * (0.07 + throttle * 0.22), t, 0.045);
    for (const { osc, mult } of this.oscs) osc.frequency.setTargetAtTime(rpm / 60 * mult, t, 0.03);
    this.gain.gain.setTargetAtTime(0.06 + throttle * 0.1, t, 0.05);
  }

  // Ported from the reference build: one-shots for start lights, tricks,
  // horn and impacts, all synthesised from the same audio context.
  beep(freq = 440, dur = 0.15, type = 'square', vol = 0.18, slide = 0) {
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t); osc.stop(t + dur + 0.02);
    } catch { /* Audio can be revoked mid-run. */ }
  }
  noise(dur = 0.2, freq = 800, vol = 0.3) {
    if (!this.ctx || !this.noiseBuf) return;
    try {
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const band = this.ctx.createBiquadFilter();
      band.type = 'bandpass'; band.frequency.value = freq; band.Q.value = 0.9;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(band).connect(gain).connect(this.ctx.destination);
      src.start(t); src.stop(t + dur + 0.02);
    } catch { /* ignore */ }
  }
  horn() { this.beep(392, 0.45, 'sawtooth', 0.16); this.beep(494, 0.45, 'sawtooth', 0.13); }
}
