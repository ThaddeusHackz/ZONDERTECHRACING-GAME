export class Hud {
  constructor() {
    this.s = document.getElementById('speed'); this.g = document.getElementById('gear'); this.n = document.getElementById('nitroFill'); this.l = document.getElementById('lap');
    this.marker = document.getElementById('marker'); this.flash = document.getElementById('flash');
    this.d = document.createElement('div'); this.d.id = 'drift'; document.body.appendChild(this.d);
  }
  update(v, cp, drift) {
    this.s.textContent = Math.round(v.speedKmh());
    this.g.textContent = v.gear === 0 ? 'R' : v.gear === 1 ? 'N' : v.gear - 1;
    this.n.style.width = (v.nitro * 100) + '%';
    if (v.nitroWindow >= 0) { this.marker.style.display = 'block'; this.marker.style.left = (v.nitroWindow * 100) + '%'; } else this.marker.style.display = 'none';
    this.flash.textContent = v.perfectFlash > 0 ? 'PERFECT NITRO!' : '';
    const f = ms => { const m = Math.floor(ms / 60000), s = (ms / 1000) % 60; return `${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`; };
    this.l.textContent = `LAP ${cp.lap} \u00b7 ${f(cp.lapTime)}` + (cp.best ? ` \u00b7 BEST ${f(cp.best)}` : '') + (drift ? ` \u00b7 SCORE ${drift.total}` : '');
    if (drift) this.d.textContent = drift.label;
  }
}
