/*
  Race-engineer voice via the browser's built-in speech synthesis (no audio files,
  no network, no keys). N toggles it. Silently does nothing where unsupported.
*/
export const order = 22;

export function install(ctx) {
  const synth = window.speechSynthesis;
  let on = localStorage.getItem('zt_voice') !== '0', voice, lastAt = 0, place = 0, lap = 1, count = 4, wasDamaged = 0, airWas = false, driftAt = 0;
  const pick = () => {
    const all = synth?.getVoices() || [];
    voice = all.find(v => /en-(GH|NG|ZA)/i.test(v.lang)) || all.find(v => /Google UK English Male|Daniel|Arthur/i.test(v.name)) || all.find(v => /^en/i.test(v.lang));
  };
  pick(); synth?.addEventListener?.('voiceschanged', pick);

  /** urgent lines interrupt; chatter is rate limited. */
  function say(text, urgent = false) {
    ctx.lastCallout = text;
    const now = performance.now();
    if (!on || !synth || (!urgent && (now - lastAt < 2600 || synth.speaking))) return;
    lastAt = now;
    if (urgent) synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    if (voice) u.voice = voice;
    u.rate = 1.12; u.pitch = 0.95; u.volume = 1;
    synth.speak(u);
  }
  ctx.say = say;

  addEventListener('keydown', e => {
    if (e.code !== 'KeyN' || e.repeat) return;
    on = !on; localStorage.setItem('zt_voice', on ? '1' : '0');
    if (!on) synth?.cancel();
    ctx.toast?.(on ? 'VOICE ON' : 'VOICE OFF', 'good');
  });

  const reset = () => { place = 0; lap = 1; count = 4; synth?.cancel(); };
  ctx.on('start', () => { reset(); say(`Welcome to the ${ctx.tracks.find(t => t.id === ctx.course)?.name || 'race'}.`, true); });
  ctx.on('restart', reset);
  ctx.on('finish', ({ place: p }) => say(p === 1 ? 'Chequered flag! You win! Brilliant drive!' : `Chequered flag. You finished P ${p}.`, true));
  ctx.on('turbo', level => say(['Nice drift!', 'Big boost!', 'Insane! Maximum turbo!'][level - 1]));
  ctx.on('nitro', () => say('Nitro!'));
  ctx.on('impact', strength => { if (strength > 0.55 && performance.now() - wasDamaged > 5000) { wasDamaged = performance.now(); say(Math.random() > 0.5 ? 'Careful! Watch the barrier.' : 'Big hit. Stay on it.'); } });

  ctx.on('frame', () => {
    const race = ctx.meeting?.race;
    if (!ctx.running || !race || race.finish) return;
    if (race.time < 0) {
      const c = Math.ceil(-race.time);
      if (c < count && c <= 3) { count = c; say(['One', 'Two', 'Three'][c - 1], true); }
      return;
    }
    if (count > 0 && race.time < 1) { count = 0; place = race.place; say('Go go go!', true); }
    if (race.time < 4) return;
    if (place && race.place !== place) {
      const gained = race.place < place;
      const near = race.bots.filter(b => b.name && (b.d > race.distance) !== gained).sort((a, b) => Math.abs(a.d - race.distance) - Math.abs(b.d - race.distance))[0];
      const who = near?.name || 'a rival';
      if (gained) say(race.place === 1 ? 'You take the lead!' : `You passed ${who}. P ${race.place}.`);
      else say(`${who} got past you. P ${race.place}.`);
    }
    place = race.place;
    if (lap === 1 && race.distance >= race.L) { lap = 2; say('Final lap! Push now.', true); }
    const air = !!ctx.stunt?.air;
    if (airWas && !air) say('What a jump!');
    airWas = air;
    const v = ctx.vehicle;
    if (Math.abs(v.slipRear) > 0.35 && v.speedKmh() > 90 && performance.now() - driftAt > 14000) { driftAt = performance.now(); say('Sideways! Hold it.'); }
  });
}
