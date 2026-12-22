# ZONDERTECH Racing — Tema Harbour v0.2.0-alpha
Extract Browser.zip, run `python -m http.server 8000` inside its directory and visit http://localhost:8000/ in a WebGL2 browser. Use ?low for performance mode or ?coastal for the previous circuit. Do not open index.html via file://.

Select a car, press Start Engine, then wait for GO. W/S throttle/brake, A/D steering, Space drift, Shift boost, C camera, R restart. Touch auto-accelerates. Standard gamepad: triggers and left stick, Start to reset. Two laps, three computer drivers. No online scores for harbour races.

Source: use Node 24, `npm install --ignore-scripts`, `npm test`, `npm run build`, `npm run preview`. Engineering archive includes source and dist. Baseline is a fresh build from fe84d2b, not a retrieved release binary.

The port layout and SUV are procedural approximations. AI uses lane following and avoidance, without physical car-to-car impacts. Wetness affects road finish, lighting, fog and player grip; no rainfall particles. Not certified for production.
