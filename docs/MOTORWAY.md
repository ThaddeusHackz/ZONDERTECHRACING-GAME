# Accra–Tema · v0.3.0-alpha candidate

Extract Browser.zip. In the extracted directory run `python -m http.server 8000 --bind 127.0.0.1`. Visit http://127.0.0.1:8000/ with WebGL2. Use ?low for reduced rendering cost. ?tema and ?coastal select the earlier tracks. Do not use file://.

Pick one of 12 cars, choose paint and Club/Pro/Elite rival speed, then Start Engine. After the countdown use W/S for throttle/brake, A/D to steer, Space to drift, Shift for nitro. C cycles chase, distant and instrument views. R resets. Touch auto-accelerates. A gamepad is supported by existing code but not hardware-tested. Reload for the garage.

The motorway is a fictional 2.518 km closed circuit inspired by the N1, not a map replica. Two laps; pass three rivals. Twelve additional vehicles are traffic, not competitors. Avoid contact: the motorway uses simplified longitudinal impulses and lateral separation, not rigid-body damage. Weather cycles over time; grip and road gloss change with rain. The instrument view is a shared overlay, not vehicle-specific interiors. No planar reflections or windscreen simulation. Paint, XP and best times by track/difficulty use browser storage only. Finishing P1/P2/P3/P4 awards 100/75/50/25 XP. Coastal Trial retains separate timing.

Source: Node 24, `npm install --ignore-scripts`, `npm test`, `npm run build`, `npm run preview`. The existing WebAssembly grain module is included, not recompiled. Vite may warn about the size of the main Three.js bundle. No online services required for motorway races.
