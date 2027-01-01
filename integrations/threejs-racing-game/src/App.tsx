import { useEffect, useRef, useState } from 'react';
import { Game, type Result } from './game/engine';
import { ROUTES, SKIES, VEHICLES, type Settings } from './game/data';
import Hud, { fmt } from './ui/Hud';
const logo = './logo.svg';

const PAINTS = ['#e76b24', '#d7102a', '#ffd000', '#00b894', '#19a7ff', '#1b2b55', '#7b2ff7', '#ff4fa3', '#e9eef4', '#15171c'];
const load = (): Settings => {
  const d: Settings = { vehicle: 'tiggo2', paint: '#e76b24', route: 'motorway', sky: 'sunset', pace: 1, laps: 2, low: false };
  try { return { ...d, ...JSON.parse(localStorage.getItem('zt-settings') || '{}') }; } catch { return d; }
};
const credits = () => { try { return Number(localStorage.getItem('zt-credits')) || 0; } catch { return 0; } };

export default function App() {
  const host = useRef<HTMLDivElement>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [cfg, setCfg] = useState<Settings>(load);
  const [screen, setScreen] = useState<'menu' | 'loading' | 'race'>('menu');
  const [run, setRun] = useState(0);
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState('');
  const [help, setHelp] = useState(false);
  const [touch] = useState(() => matchMedia('(pointer: coarse)').matches);
  const set = (p: Partial<Settings>) => setCfg(c => ({ ...c, ...p }));

  useEffect(() => {
    let g: Game;
    try { g = new Game(host.current!, cfg.low); } catch (e) { console.error(e); setError('Could not start the 3D view. A browser with WebGL 2 is required.'); return; }
    g.touch = touch;
    g.onPause = setPaused;
    g.onFinish = r => setTimeout(() => setResult(r), 1800);
    setGame(g);
    setScreen('menu'); setPaused(false); setResult(null);
    return () => { g.dispose(); setGame(null); };
    // engine is rebuilt only when the quality mode changes
  }, [cfg.low]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    try { localStorage.setItem('zt-settings', JSON.stringify(cfg)); } catch { /* ignore */ }
    game?.showVehicle(cfg.vehicle, cfg.paint);
  }, [game, cfg]);

  useEffect(() => { game?.audio.setMuted(muted); }, [game, muted]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.code === 'KeyM') setMuted(m => !m); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, []);

  const start = () => {
    if (!game) return;
    (document.activeElement as HTMLElement | null)?.blur();
    setScreen('loading'); setPaused(false); setResult(null);
    game.audio.start();
    setTimeout(() => {
      game.startRace(cfg);
      game.audio.setMuted(muted);
      setRun(r => r + 1);
      setScreen('race');
    }, 60);
  };
  const quit = () => { game?.toGarage(); setScreen('menu'); setPaused(false); setResult(null); };

  const v = VEHICLES.find(x => x.id === cfg.vehicle)!;
  const best = (() => { try { return Number(localStorage.getItem(`zt-best-${cfg.route}`)) || 0; } catch { return 0; } })();

  return (
    <div className="app">
      <div ref={host} className="stage" />
      {error && <div className="overlay"><p>{error}</p></div>}

      {screen === 'menu' && !error && (
        <main className="menu">
          <header>
            <img src={logo} alt="ZonderTech Racing logo" />
            <div>
              <h1>ZONDERTECH <span>RACING</span></h1>
              <p>ACCRA–TEMA / N1 · {cfg.laps} LAPS</p>
            </div>
            <div className="career">
              <span>◆ {credits().toLocaleString()} CR</span>
              <button onClick={() => setMuted(!muted)}>{muted ? '🔇' : '🔊'}</button>
              <button onClick={() => setHelp(!help)}>🎮 Controls</button>
              <button onClick={() => set({ low: !cfg.low })}>{cfg.low ? '⚡ Performance' : '✨ Ultra'}</button>
            </div>
          </header>

          <aside className="options">
            <h3>ROUTE</h3>
            {ROUTES.map(r => (
              <button key={r.id} className={cfg.route === r.id ? 'sel' : ''} onClick={() => set({ route: r.id })}><b>{r.name}</b><small>{r.sub}</small></button>
            ))}
            {best > 0 && <p className="best">Best lap {fmt(best)}</p>}
            <h3>ATMOSPHERE</h3>
            <div className="row">{SKIES.map(s => <button key={s.id} title={s.name} className={cfg.sky === s.id ? 'sel' : ''} onClick={() => set({ sky: s.id })}>{s.icon}<small>{s.name}</small></button>)}</div>
            <h3>RIVALS</h3>
            <div className="row">{([['Club', .82], ['Pro', 1], ['Elite', 1.14]] as const).map(([n, p]) => <button key={n} className={cfg.pace === p ? 'sel' : ''} onClick={() => set({ pace: p })}>{n}</button>)}</div>
            <h3>LAPS</h3>
            <div className="row">{[1, 2, 3].map(n => <button key={n} className={cfg.laps === n ? 'sel' : ''} onClick={() => set({ laps: n })}>{n}</button>)}</div>
          </aside>

          <section className="spec" key={v.id}>
            <h2>{v.name}</h2>
            <p>{v.cls}</p>
            {([['SPEED', v.speed], ['ACCEL', v.accel], ['HANDLING', v.handling]] as const).map(([n, s]) => (
              <div className="stat" key={n}><label>{n}</label><div><i style={{ width: `${s * 10}%` }} /></div></div>
            ))}
            <div className="paints">
              {PAINTS.map(c => <button key={c} aria-label={`Paint ${c}`} style={{ background: c }} className={cfg.paint === c ? 'sel' : ''} onClick={() => set({ paint: c })} />)}
              <input type="color" aria-label="Custom paint" value={cfg.paint} onChange={e => set({ paint: e.target.value })} />
            </div>
          </section>

          <footer>
            <div className="garage" aria-label="Select a vehicle">
              {VEHICLES.map(c => (
                <button key={c.id} className={`card ${c.id === cfg.vehicle ? 'sel' : ''}`} onClick={() => set({ vehicle: c.id, paint: c.color })}>
                  <i style={{ background: c.color }} /><b>{c.name}</b><small>{c.cls}</small>
                </button>
              ))}
            </div>
            <button className="start" disabled={!game} onClick={start}>START ENGINE ▸</button>
          </footer>

          {help && (
            <div className="overlay" onClick={() => setHelp(false)}>
              <div className="box">
                <h2>CONTROLS</h2>
                <dl>
                  {[['W S A D / Arrows', 'Throttle, brake, steer'], ['Space', 'Drift (hold while turning)'], ['Shift / N', 'Nitro. Tap again in the blue zone'], ['J / Enter', 'Jump'], ['Q / E', 'Barrel roll'], ['In the air', 'A/D spin · W/S flip (land flat!)'], ['F', 'Slow motion'], ['T (hold)', 'Rewind time'], ['C / B', 'Camera / look back'], ['H · R · M', 'Horn · reset · mute'], ['Esc / P', 'Pause'], ['Gamepad', 'RT gas · LT brake · A drift · X nitro · B jump · Y camera · LB slow · Back rewind']].map(([k, d]) => <div key={k}><dt>{k}</dt><dd>{d}</dd></div>)}
                </dl>
                <button className="start">GOT IT</button>
              </div>
            </div>
          )}
        </main>
      )}

      {screen === 'loading' && <div className="overlay solid"><div className="spinner" /><p>Building Accra–Tema…</p></div>}

      {screen === 'race' && game && <Hud key={run} game={game} touch={touch} />}

      {screen === 'race' && paused && (
        <div className="overlay">
          <div className="box">
            <h2>PIT STOP</h2>
            <button className="start" onClick={() => game?.setPaused(false)}>RESUME</button>
            <button onClick={start}>Restart race</button>
            <button onClick={() => setMuted(!muted)}>{muted ? 'Sound on' : 'Sound off'}</button>
            <button onClick={quit}>Back to garage</button>
            <p>Space drift · Shift nitro · J jump · Q/E roll · F slow-mo · T rewind · C camera</p>
          </div>
        </div>
      )}

      {screen === 'race' && result && (
        <div className="overlay results">
          <div className="box">
            <h2>{result.place === 1 ? '🏆 VICTORY' : `P${result.place} FINISH`}</h2>
            <p>Time <b>{fmt(result.time)}</b> · Best lap <b>{fmt(result.bestLap)}</b> {result.record && <em>NEW RECORD</em>}</p>
            <p>Style {result.score.toLocaleString()} · <b>+{result.credits.toLocaleString()} CR</b></p>
            <ol>{result.order.map((o, i) => <li key={o.name} className={o.me ? 'me' : ''}><span>{i + 1}. {o.name}</span><span>{fmt(o.time)}</span></li>)}</ol>
            <button className="start" onClick={start}>RACE AGAIN</button>
            <button onClick={quit}>Back to garage</button>
          </div>
        </div>
      )}
    </div>
  );
}
