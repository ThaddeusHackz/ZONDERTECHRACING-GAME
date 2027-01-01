/*
  Race HUD: SVG tacho, rolling speed, lap/position, delta to best, nitro window,
  damage, drift bank, toasts, minimap and the pause / results surfaces.
  Everything is driven from the shared drive bus so it stays in sync with the
  camera shake and the post grade.
  Order 20 — after lighting and FX, so it has final numbers.
*/
export const order = 20;

const $ = (s) => document.querySelector(s);

const fmtTime = (ms) => {
  if (!Number.isFinite(ms) || ms <= 0) return '—:——.———';
  const m = Math.floor(ms / 60000);
  const s = (ms / 1000) % 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
};

export function install(ctx) {
  const drive = ctx.drive;
  const on = (id) => document.getElementById(id);

  const el = {
    hud: on('hud'), speed: on('speed'), gear: on('gear'), lap: on('lap'),
    nitroFill: on('nitroFill'), marker: on('marker'), flash: on('flash'),
    drift: on('drift'), dmg: on('dmgfill'), posbig: on('posbig'), possub: on('possub'),
    bestlap: on('bestlap'), delta: on('delta'), minimap: on('minimap'),
    weather: on('chip-weather'), cam: on('chip-cam'), quality: on('chip-quality'), light: on('chip-light'),
    fps: on('fps'), toasts: on('toasts'),
    tachArc: on('tach-arc'), tachNeedle: on('tach-needle'),
    pause: on('pause'), results: on('results'),
    resultPlace: on('result-place'), resultTime: on('result-time'),
    resultBest: on('result-best'), resultDrift: on('result-drift'), resultXp: on('result-xp'),
  };

  /* -------------------------------------------------------------- options */
  const options = ctx.options = {
    gore: localStorage.getItem('zt_gore') !== '0',
    shake: localStorage.getItem('zt_shake') !== '0',
    fps: localStorage.getItem('zt_fps') === '1',
    blur: localStorage.getItem('zt_blur') !== '0',
    grain: localStorage.getItem('zt_grain') !== '0',
  };
  if (ctx.grade) {
    ctx.grade.uniforms.uBlur.value = options.blur ? 1 : 0;
    ctx.grade.uniforms.uGrain.value = options.grain ? 1 : 0;
  }
  if (ctx.setGore) ctx.setGore(options.gore);

  const wire = (id, key, after) => {
    const box = on(id); if (!box) return;
    box.checked = options[key];
    box.addEventListener('change', () => {
      options[key] = box.checked;
      localStorage.setItem('zt_' + key, box.checked ? '1' : '0');
      after?.(box.checked);
    });
  };
  wire('opt-gore', 'gore', (v) => ctx.setGore?.(v));
  wire('opt-shake', 'shake');
  wire('opt-fps', 'fps', (v) => { el.fps.style.display = v ? '' : 'none'; });
  wire('opt-blur', 'blur', (v) => { if (ctx.grade) ctx.grade.uniforms.uBlur.value = v ? 1 : 0; });
  wire('opt-grain', 'grain', (v) => { if (ctx.grade) ctx.grade.uniforms.uGrain.value = v ? 1 : 0; });
  const lightSel = on('opt-light');
  if (lightSel) {
    lightSel.value = ctx.light?.name || localStorage.getItem('zt_light') || 'sunset';
    lightSel.addEventListener('change', () => ctx.setLightTheme?.(lightSel.value));
  }
  el.fps.style.display = options.fps ? '' : 'none';
  el.quality.textContent = ctx.low || ctx.mobile ? 'PERF' : 'ULTRA';

  /* ---------------------------------------------------------------- pause */
  let paused = false;
  const setPause = (next) => {
    paused = next; ctx.paused = next;
    el.pause.hidden = !next;
    if (next) { el.pause.querySelector('button')?.focus(); }
  };
  on('resume')?.addEventListener('click', () => setPause(false));
  on('restart')?.addEventListener('click', () => { setPause(false); ctx.restart?.(); });
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape') { if (!el.results.hidden) return; setPause(!paused); e.preventDefault(); }
    if (e.code === 'KeyG') {
      options.gore = !options.gore; on('opt-gore').checked = options.gore;
      localStorage.setItem('zt_gore', options.gore ? '1' : '0');
      ctx.setGore?.(options.gore);
      ctx.toast?.(options.gore ? 'IMPACT BLOOD ON' : 'IMPACT BLOOD OFF', 'good');
    }
    if (e.code === 'KeyF') {
      options.fps = !options.fps; on('opt-fps').checked = options.fps;
      el.fps.style.display = options.fps ? '' : 'none';
    }
  });

  /* --------------------------------------------------------------- toasts */
  ctx.toast = (text, kind = '') => {
    const t = document.createElement('div');
    t.className = 'toast ' + kind; t.textContent = text;
    el.toasts.appendChild(t);
    setTimeout(() => t.remove(), 2600);
    while (el.toasts.children.length > 3) el.toasts.firstChild.remove();
  };
  ctx.setPause = setPause;

  /* -------------------------------------------------------------- results */
  const showResults = (payload) => {
    const { finish = 0, place = 4 } = payload || {};
    el.resultPlace.textContent = `P${place}`;
    el.resultTime.textContent = `${finish.toFixed(3)} s`;
    el.resultBest.textContent = fmtTime(ctx.world?.checkpoints?.best);
    el.resultDrift.textContent = String(ctx.drift?.total ?? 0);
    el.resultXp.textContent = `+${Math.max(0, (5 - place) * 25)} XP`;
    el.results.hidden = false;
    ctx.paused = true;
  };
  ctx.on('finish', showResults);
  on('again')?.addEventListener('click', () => {
    el.results.hidden = true; ctx.paused = false; ctx.restart?.();
  });
  ctx.on('start', () => { el.results.hidden = true; setPause(false); });
  ctx.on('restart', () => { el.results.hidden = true; });

  /* -------------------------------------------------------------- minimap */
  const map = el.minimap?.getContext('2d');
  let path = null, mapBounds = null;
  if (el.minimap) {
    // keep the 2D context in 190x190 design units on every device pixel ratio
    const dpr = Math.min(devicePixelRatio || 1, 2.5);
    el.minimap.width = 190 * dpr; el.minimap.height = 190 * dpr;
    map.scale(dpr, dpr);
  }
  const buildPath = () => {
    const curve = ctx.world?.curve;
    if (!curve || !el.minimap) return;
    const pts = curve.getSpacedPoints(220);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of pts) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
    mapBounds = { minX, maxX, minZ, maxZ };
    path = pts;
  };
  buildPath();
  ctx.on('spawn', buildPath);

  const toMap = (x, z, w, h) => {
    const { minX, maxX, minZ, maxZ } = mapBounds;
    const pad = 14;
    const sx = (w - pad * 2) / (maxX - minX), sz = (h - pad * 2) / (maxZ - minZ);
    const s = Math.min(sx, sz);
    return [pad + (x - minX) * s + (w - pad * 2 - (maxX - minX) * s) / 2,
      pad + (z - minZ) * s + (h - pad * 2 - (maxZ - minZ) * s) / 2];
  };

  let mapClock = 0;
  const drawMap = (v, dt) => {
    if (!map || !path) return;
    mapClock += dt;
    const cw = 190, ch = 190;
    map.clearRect(0, 0, cw, ch);
    // grass / sea split
    const sea = map.createLinearGradient(0, 0, cw, 0);
    sea.addColorStop(0, 'rgba(18, 76, 104, 0.55)');
    sea.addColorStop(0.55, 'rgba(8, 22, 32, 0.2)');
    sea.addColorStop(1, 'rgba(18, 20, 24, 0.25)');
    map.fillStyle = sea; map.beginPath(); map.arc(cw / 2, ch / 2, cw / 2 - 1, 0, 7); map.fill();

    map.lineJoin = 'round'; map.lineCap = 'round';
    map.beginPath();
    path.forEach((p, i) => {
      const [x, y] = toMap(p.x, p.z, cw, ch);
      i ? map.lineTo(x, y) : map.moveTo(x, y);
    });
    map.strokeStyle = 'rgba(0,0,0,0.55)'; map.lineWidth = 7; map.stroke();
    map.strokeStyle = 'rgba(255,179,71,0.9)'; map.lineWidth = 2.4; map.stroke();

    // rivals
    const race = ctx.meeting?.race;
    if (race?.bots) {
      for (const b of race.bots) {
        const { p } = race.pose(b.d, b.lane);
        const [x, y] = toMap(p.x, p.z, cw, ch);
        map.beginPath(); map.arc(x, y, 3.4, 0, 7);
        map.fillStyle = '#ff5c3d'; map.fill();
      }
    }
    // player arrow
    const [px, py] = toMap(v.pos.x, v.pos.z, cw, ch);
    const ang = v.heading ?? 0;
    map.save(); map.translate(px, py); map.rotate(-ang + Math.PI);
    map.beginPath(); map.moveTo(0, -6.5); map.lineTo(4.6, 5); map.lineTo(0, 2.6); map.lineTo(-4.6, 5); map.closePath();
    map.fillStyle = '#7df3ff'; map.shadowColor = '#35e6ff'; map.shadowBlur = 12; map.fill();
    map.restore();
    // sweeping radar
    map.beginPath();
    map.moveTo(cw / 2, ch / 2);
    map.arc(cw / 2, ch / 2, cw / 2, mapClock * 1.1 % 6.283, mapClock * 1.1 % 6.283 + 0.35);
    map.closePath();
    map.fillStyle = 'rgba(53,230,255,0.08)'; map.fill();
  };

  /* ------------------------------------------------------------- per frame */
  let shownSpeed = 0, shownRpm = 0, frameTimes = [], last = performance.now();
  const gearName = (g) => (g === 0 ? 'R' : g === 1 ? 'N' : String(g - 1));

  ctx.on('frame', (dt, v) => {
    const kmh = v.speedKmh();
    shownSpeed += (kmh - shownSpeed) * (1 - Math.exp(-12 * dt));
    el.speed.textContent = String(Math.round(shownSpeed));
    el.gear.textContent = gearName(v.gear);

    const redline = v.redline || 8200;
    const rpm = Math.min(1, (v.rpm || 0) / redline);
    shownRpm += (rpm - shownRpm) * (1 - Math.exp(-10 * dt));
    if (el.tachArc) {
      const dash = 283;
      el.tachArc.setAttribute('stroke-dashoffset', String(dash - dash * shownRpm));
    }
    if (el.tachNeedle) el.tachNeedle.setAttribute('transform', `rotate(${-90 + shownRpm * 180} 110 118)`);
    // redline flash
    el.speed.style.filter = shownRpm > 0.92 ? 'drop-shadow(0 0 18px rgba(255,75,43,.9))' : '';

    el.nitroFill.style.width = `${Math.round((v.nitro ?? 0) * 100)}%`;
    if (v.nitroWindow >= 0) { el.marker.style.display = 'block'; el.marker.style.left = `${v.nitroWindow * 100}%`; }
    else el.marker.style.display = 'none';

    const flashOn = (v.perfectFlash ?? 0) > 0;
    el.flash.classList.toggle('on', flashOn);
    el.flash.textContent = flashOn ? 'PERFECT NITRO' : '';

    el.dmg.style.width = `${Math.round((drive?.damage ?? 0) * 100)}%`;
    el.dmg.style.filter = (drive?.damage ?? 0) > 0.66 ? 'saturate(1.6) brightness(1.3)' : '';

    const race = ctx.meeting?.race;
    const cp = ctx.world?.checkpoints;
    // the legacy coastal route lets main.js own checkpoint timing; venues loaded
    // from src/tracks run their own lap clock here
    if (cp && ctx.course !== 'coastal' && typeof cp.update === 'function' && ctx.running) {
      cp.update(v.pos, performance.now());
    }
    if (race) {
      const lapNo = race.distance >= race.L ? 2 : 1;
      el.posbig.textContent = `P${race.place}`;
      el.possub.textContent = `${lapNo}/2 · ${Math.max(0, race.time).toFixed(1)}s`;
      el.lap.textContent = `LAP ${lapNo}/2 · P${race.place}/4 · ${race.finish ? 'FINISHED' : race.time < 0 ? 'LIGHTS OUT' : 'RACING'}`;
      if (cp?.best) {
        el.bestlap.textContent = fmtTime(cp.best);
        const key = ctx.course + (ctx.pace || '1');
        const pb = ctx.profile?.best?.[key];
        if (pb && Number.isFinite(pb)) {
          const d = (race.time * 1000 - pb * 1000) / 1000;
          el.delta.textContent = `${d >= 0 ? '+' : ''}${d.toFixed(2)}s vs PB`;
          el.delta.className = 'sub ' + (d < 0 ? 'delta-up' : 'delta-down');
        }
      }
    }

    const wet = ctx.wet || 0;
    el.weather.textContent = wet > 0.55 ? 'WET' : wet > 0.2 ? 'DAMP' : 'DRY';
    el.weather.classList.toggle('wet', wet > 0.2);
    el.cam.textContent = ['CHASE', 'FAR', 'COCKPIT', 'PHOTO', 'HOOD', 'HYPER LOW', 'DRONE'][ctx.camMode] || 'CHASE';
    if (el.light) el.light.textContent = ctx.light?.theme?.label || 'GOLDEN HOUR';
    if (el.flash && ctx.rewind?.active) el.flash.textContent = 'REWIND';

    drawMap(v, dt);

    if (options.fps) {
      const now = performance.now();
      frameTimes.push(now - last); last = now;
      if (frameTimes.length > 45) frameTimes.shift();
      const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
      const info = ctx.renderer.info.render;
      el.fps.textContent = `${(1000 / avg).toFixed(0)} FPS · ${avg.toFixed(1)}ms · ${info.calls} calls · ${(info.triangles / 1000).toFixed(0)}k tris`;
    }
    last = Math.max(last, performance.now() - 1000);
  });

  // first-run hint toast, once per session
  if (!sessionStorage.getItem('zt_hint')) {
    sessionStorage.setItem('zt_hint', '1');
    ctx.on('start', () => setTimeout(() => ctx.toast?.('SPACE TO DRIFT · SHIFT FOR NITRO · C FOR CAMERA', 'good'), 1200));
  }
}
