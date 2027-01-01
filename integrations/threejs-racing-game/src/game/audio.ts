/** Fully synthesised sound: engine, nitro, tyres, impacts, horn. */
export class Audio {
  ctx: AudioContext | null = null;
  muted = false;
  private master!: GainNode;
  private o1!: OscillatorNode; private o2!: OscillatorNode; private o3!: OscillatorNode;
  private engGain!: GainNode; private filter!: BiquadFilterNode;
  private skid!: GainNode; private nitro!: GainNode; private wind!: GainNode;
  private noiseBuf!: AudioBuffer;

  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    const c = new AudioContext();
    this.ctx = c;
    this.master = c.createGain();
    this.master.gain.value = this.muted ? 0 : .6;
    this.master.connect(c.destination);
    this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    this.filter = c.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.Q.value = 6;
    this.engGain = c.createGain(); this.engGain.gain.value = 0;
    this.filter.connect(this.engGain).connect(this.master);
    const osc = (type: OscillatorType, g: number) => {
      const o = c.createOscillator(); o.type = type;
      const a = c.createGain(); a.gain.value = g;
      o.connect(a).connect(this.filter); o.start(); return o;
    };
    this.o1 = osc('sawtooth', .5); this.o2 = osc('square', .25); this.o3 = osc('triangle', .7);

    const loop = (type: BiquadFilterType, freq: number, q: number) => {
      const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = c.createGain(); g.gain.value = 0;
      s.connect(f).connect(g).connect(this.master); s.start(); return g;
    };
    this.skid = loop('bandpass', 1900, 7);
    this.nitro = loop('bandpass', 700, .8);
    this.wind = loop('lowpass', 500, .5);
  }

  setMuted(m: boolean) { this.muted = m; if (this.ctx) this.master.gain.value = m ? 0 : .6; }

  update(rpm: number, throttle: number, skid: number, nitro: boolean, speed: number, heavy: boolean, on: boolean) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const f = (heavy ? 28 : 45) + rpm * (heavy ? 85 : 165);
    this.o1.frequency.setTargetAtTime(f, t, .03);
    this.o2.frequency.setTargetAtTime(f * .503, t, .03);
    this.o3.frequency.setTargetAtTime(f * 1.51, t, .03);
    this.filter.frequency.setTargetAtTime(300 + rpm * 1500 + throttle * 700, t, .05);
    this.engGain.gain.setTargetAtTime(on ? .1 + throttle * .09 : 0, t, .08);
    this.skid.gain.setTargetAtTime(on ? Math.min(.16, skid * .16) : 0, t, .06);
    this.nitro.gain.setTargetAtTime(on && nitro ? .45 : 0, t, .07);
    this.wind.gain.setTargetAtTime(on ? Math.min(.35, speed / 250) : 0, t, .1);
  }

  beep(freq: number, dur = .15, type: OscillatorType = 'square', vol = .18, slide = 0) {
    const c = this.ctx; if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, c.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(.001, c.currentTime + dur);
    o.connect(g).connect(this.master); o.start(); o.stop(c.currentTime + dur);
  }

  noise(dur: number, freq: number, vol: number) {
    const c = this.ctx; if (!c) return;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(.001, c.currentTime + dur);
    s.connect(f).connect(g).connect(this.master); s.start(); s.stop(c.currentTime + dur);
  }

  horn() { this.beep(392, .45, 'sawtooth', .2); this.beep(494, .45, 'sawtooth', .2); }

  dispose() { void this.ctx?.close(); this.ctx = null; }
}
