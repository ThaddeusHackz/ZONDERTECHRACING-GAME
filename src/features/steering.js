/*
  Live steering wheel: shows lock and counter-steer, and can be dragged with a
  mouse or finger for analogue steering. Also a drift-angle readout.
*/
export const order = 20;

export function install(ctx) {
  const wrap = document.createElement('div');
  wrap.id = 'swheel';
  wrap.innerHTML = `<b id="sdrift"></b><svg viewBox="-60 -60 120 120" aria-label="Steering wheel">
    <g id="srot"><circle r="50" fill="none" stroke="#14161a" stroke-width="13"/><circle r="50" fill="none" stroke="#ffb547" stroke-width="2.5"/>
    <path d="M-46 4 L-14 4 Q0 -10 14 4 L46 4 M0 8 L0 46" fill="none" stroke="#e9edf2" stroke-width="8" stroke-linecap="round"/>
    <rect x="-5" y="-57" width="10" height="13" rx="2" fill="#ff5a36"/><circle r="12" fill="#14161a" stroke="#ffb547" stroke-width="2"/></g></svg>`;
  document.getElementById('hud').appendChild(wrap);
  const rot = wrap.querySelector('#srot'), drift = wrap.querySelector('#sdrift'), svg = wrap.querySelector('svg');
  let id = null, startX = 0;
  const release = () => { id = null; if (ctx.input) ctx.input.wheel = null; };
  svg.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; startX = e.clientX; svg.setPointerCapture(id); ctx.input.wheel = 0; });
  svg.addEventListener('pointermove', e => { if (e.pointerId === id) ctx.input.wheel = Math.max(-1, Math.min(1, (startX - e.clientX) / 90)); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) svg.addEventListener(t, release);
  addEventListener('blur', release);
  ctx.on('restart', release);
  let angle = 0;
  ctx.on('frame', (dt, v) => {
    if (!ctx.running) return;
    const lock = ctx.input?.wheel ?? ctx.input?.steer ?? 0;
    angle += (-lock * 135 - angle) * (1 - Math.exp(-18 * dt));
    rot.setAttribute('transform', `rotate(${angle.toFixed(1)})`);
    const slip = v.speedKmh() > 35 ? Math.abs(v.slipRear) * 57.3 : 0;
    drift.textContent = slip > 9 ? `DRIFT ${Math.round(slip)}°` : '';
  });
}
