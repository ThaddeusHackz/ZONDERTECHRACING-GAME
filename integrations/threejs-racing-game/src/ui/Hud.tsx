import { useEffect, useRef, useState } from 'react';
import type { Action, Game, Hud as H } from '../game/engine';

export const fmt = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;

function MiniMap({ outline, dots }: { outline: [number, number][]; dots: H['dots'] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!;
    if (!outline.length) return;
    const xs = outline.map(p => p[0]), zs = outline.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const s = 180 / Math.max(x1 - x0, z1 - z0);
    // mirrored so left turns read as left
    const P = (x: number, z: number): [number, number] => [100 - (x - (x0 + x1) / 2) * s, 100 - (z - (z0 + z1) / 2) * s];
    g.clearRect(0, 0, 200, 200);
    g.beginPath(); outline.forEach(([x, z], i) => (i ? g.lineTo(...P(x, z)) : g.moveTo(...P(x, z)))); g.closePath();
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 9; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; g.stroke();
    dots.forEach(d => {
      g.beginPath(); g.arc(...P(d.x, d.z), d.me ? 7 : 4.5, 0, 7);
      g.fillStyle = d.c; g.fill();
      if (d.me) { g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke(); }
    });
  }, [outline, dots]);
  return <canvas ref={ref} width={200} height={200} className="minimap" />;
}

function Gauge({ h }: { h: H }) {
  const R = 86, C = 2 * Math.PI * R, arc = .75;
  const rpm = Math.min(1, h.rpm);
  return (
    <svg viewBox="0 0 200 200" className="gauge">
      <circle cx="100" cy="100" r="98" fill="rgba(5,8,18,.62)" />
      <g transform="rotate(135 100 100)" fill="none">
        <circle cx="100" cy="100" r={R} stroke="#ffffff18" strokeWidth="10" strokeDasharray={`${C * arc} ${C}`} />
        <circle cx="100" cy="100" r={R} stroke={rpm > .86 ? '#ff3b1f' : '#19e0ff'} strokeWidth="10" strokeDasharray={`${C * arc * rpm} ${C}`} style={{ filter: 'drop-shadow(0 0 6px currentColor)' }} />
        <circle cx="100" cy="100" r="71" stroke="#ffffff14" strokeWidth="7" strokeDasharray={`${2 * Math.PI * 71 * arc} 999`} />
        <circle cx="100" cy="100" r="71" stroke={h.boosting === 2 ? '#3fd8ff' : h.boosting ? '#ff8a1f' : '#8b6bff'} strokeWidth="7" strokeDasharray={`${2 * Math.PI * 71 * arc * h.nitro} 999`} />
      </g>
      <text x="100" y="108" textAnchor="middle" className="g-speed">{h.speed}</text>
      <text x="100" y="129" textAnchor="middle" className="g-unit">KM/H</text>
      <text x="100" y="172" textAnchor="middle" className="g-gear">{h.gear}</text>
      <text x="100" y="60" textAnchor="middle" className="g-unit">NITRO {Math.round(h.nitro * 100)}%</text>
    </svg>
  );
}

const TouchBtn = ({ game, a, label, cls = '' }: { game: Game; a: Action; label: string; cls?: string }) => (
  <button
    className={cls}
    onPointerDown={e => { e.preventDefault(); game.press(a); }}
    onPointerUp={() => game.release(a)}
    onPointerLeave={() => game.release(a)}
    onPointerCancel={() => game.release(a)}
    onContextMenu={e => e.preventDefault()}
  >{label}</button>
);

export default function Hud({ game, touch }: { game: Game; touch: boolean }) {
  const [h, setH] = useState<H | null>(null);
  const [outline, setOutline] = useState<[number, number][]>([]);
  useEffect(() => {
    setOutline(game.trackOutline());
    game.onHud = setH;
    return () => { game.onHud = () => {}; };
  }, [game]);
  if (!h) return null;
  return (
    <div className="hud">
      {h.cam === 3 && !h.countdown && (
        <div className="cockpit">
          <div className="pillar l" /><div className="pillar r" />
          <div className="dashboard"><span>{h.speed} KM/H · GEAR {h.gear}</span></div>
          <svg viewBox="0 0 200 200" className="wheel" style={{ transform: `translateX(-50%) rotate(${-h.steer * 100}deg)` }}>
            <circle cx="100" cy="100" r="86" fill="none" stroke="#10131a" strokeWidth="22" />
            <circle cx="100" cy="100" r="97" fill="none" stroke="#3b4556" strokeWidth="2" />
            <path d="M20 100H180M100 100V180" stroke="#2a313e" strokeWidth="18" />
            <circle cx="100" cy="100" r="30" fill="#171b24" stroke="#ff3b1f" strokeWidth="3" />
            <text x="100" y="109" textAnchor="middle" fill="#fff" fontWeight="900" fontStyle="italic" fontSize="26">Z</text>
            <path d="M100 4V24" stroke="#ff3b1f" strokeWidth="8" />
          </svg>
        </div>
      )}

      <div className="panel tl">
        <div className="pos"><b>{h.pos}</b><span>/{h.total}</span></div>
        <div className="lapinfo">LAP <b>{h.lap}/{h.laps}</b></div>
        <div className="times">
          <span>TOTAL</span><b>{fmt(h.time)}</b>
          <span>LAP</span><b>{fmt(h.lapTime)}</b>
          <span>BEST</span><b>{h.best ? fmt(h.best) : '—'}</b>
          <span>STYLE</span><b className="gold">{h.score.toLocaleString()}</b>
        </div>
      </div>

      <MiniMap outline={outline} dots={h.dots} />

      <div className="meters">
        <label>SLOW-MO <kbd>F</kbd></label><div><i style={{ width: `${h.focus * 100}%`, background: '#ff5ec4' }} /></div>
        <label>REWIND <kbd>T</kbd></label><div><i style={{ width: `${h.rewind * 100}%`, background: '#ffc400' }} /></div>
      </div>

      <div className="speedo">
        {h.marker >= 0 && (
          <div className="perfect">
            <span>TAP NITRO IN BLUE</span>
            <div><i className="sweet" /><i className="marker" style={{ left: `${h.marker * 100}%` }} /></div>
          </div>
        )}
        <Gauge h={h} />
      </div>

      {h.msgId > 0 && <div key={h.msgId} className="flash" style={{ color: h.msgColor }}>{h.msg}</div>}
      {h.drift && <div className="drift">{h.drift}</div>}
      {h.countdown && <div key={h.countdown} className="count">{h.countdown}<small>Hold throttle just before GO for a perfect launch</small></div>}
      {h.wrongWay && <div className="wrong">⚠ WRONG WAY — press R</div>}

      {!touch && <button className="pausebtn" onClick={e => { e.currentTarget.blur(); game.setPaused(true); }}>❚❚ ESC</button>}

      {touch && (
        <div className="touch">
          <div className="t-l">
            <TouchBtn game={game} a="left" label="◀" />
            <TouchBtn game={game} a="right" label="▶" />
          </div>
          <div className="t-top">
            <TouchBtn game={game} a="camera" label="CAM" />
            <TouchBtn game={game} a="slow" label="SLOW" />
            <TouchBtn game={game} a="rewind" label="REW" />
            <TouchBtn game={game} a="reset" label="RESET" />
            <button onClick={() => game.setPaused(true)}>❚❚</button>
          </div>
          <div className="t-r">
            <TouchBtn game={game} a="nitro" label="NITRO" cls="n" />
            <TouchBtn game={game} a="drift" label="DRIFT" />
            <TouchBtn game={game} a="down" label="BRAKE" />
            <TouchBtn game={game} a="hop" label="JUMP" />
            <TouchBtn game={game} a="rollR" label="ROLL" />
          </div>
        </div>
      )}
    </div>
  );
}
