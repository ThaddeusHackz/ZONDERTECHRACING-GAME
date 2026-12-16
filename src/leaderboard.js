// Supabase leaderboard via REST. VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are set in Vercel.
const URL_ = import.meta.env.VITE_SUPABASE_URL, KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
export class Leaderboard {
  constructor() {
    this.enabled = Boolean(URL_ && KEY);
    this.name = localStorage.getItem('zt_name') || `Racer${Math.floor(Math.random() * 9999)}`;
    localStorage.setItem('zt_name', this.name);
    this.el = document.createElement('div'); this.el.id = 'board'; document.body.appendChild(this.el);
  }
  headers() { return { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }; }
  async submit(lapMs, driftScore, car = 'zr1') {
    if (!this.enabled || !lapMs) return;
    try {
      await fetch(`${URL_}/rest/v1/lap_times`, { method: 'POST', headers: this.headers(), body: JSON.stringify({ player: this.name, track: 'coastal-loop', lap_ms: Math.round(lapMs), drift_score: driftScore, car }) });
      this.render();
    } catch (e) { console.warn('leaderboard', e); }
  }
  async render() {
    if (!this.enabled) { this.el.textContent = 'Offline mode'; return; }
    try {
      const r = await fetch(`${URL_}/rest/v1/lap_times?select=player,lap_ms,car&track=eq.coastal-loop&order=lap_ms.asc&limit=5`, { headers: this.headers() });
      const rows = await r.json();
      this.el.innerHTML = '<b>TOP LAPS</b><br>' + (rows.length ? rows.map((x, i) => `${i + 1}. ${x.player} ${(x.lap_ms / 1000).toFixed(3)}s <small>${x.car}</small>`).join('<br>') : 'Be the first!');
    } catch { this.el.textContent = 'Leaderboard unavailable'; }
  }
}
