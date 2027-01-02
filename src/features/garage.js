/*
  Dealer-style garage. Picking a car shows Zonda Tec's official photograph at once
  (or the 360° turntable frames where the dealer publishes them), then the 3D model
  materialises on the forecourt. Photos are loaded from zondatec.com and belong to
  Zonda Tec Ghana; the 3D models are our own, traced from the blueprint sheets.
*/
import * as T from 'three';

export const order = 30;
const U = 'https://zondatec.com/wp-content/uploads/';
const set = (prefix, list, ext = '.png') => list.map(([name, hex, file]) => ({ name, hex, url: U + prefix + (file || name) + ext }));
const CARS = {
  swift: set('2026/01/tiggo-2-', [['white', '#e4e2dc'], ['gray', '#777b80'], ['black', '#101113'], ['red', '#a3141b'], ['orange', '#d8641c']], '-side-view.png'),
  ridge: set('2026/01/Tiggo-7-Pro-Max-', [['White', '#e4e2dc'], ['Silver', '#aeb2b7'], ['black', '#101113'], ['Red', '#a3141b']]),
  crown: set('2026/03/Tiggo-9-CSH-', [['white', '#e4e2dc'], ['Grey', '#6d7176'], ['black', '#101113'], ['Green', '#2f4a3a']]),
  pulse: set('2026/03/iCAUR-03-', [['Silver', '#b4b8bc', 'Silver'], ['black', '#121315']], '.webp'),
  spark: set('2026/03/iCAUR-V23-', [['white', '#e4e2dc'], ['silver', '#aeb2b7'], ['army-green', '#5c6444'], ['orange', '#d8641c'], ['black', '#101113']], '.webp'),
  summit: set('2025/11/tank-700-', [['Mountain', '#7d858c'], ['best', '#aeb2b7']]),
};
const TURN = { // 360° frame sets as used by the dealer's own viewer
  tank300: [['Orange', '#d8641c', 'GWM-Tank-300-Orange-', 73], ['Black', '#101113', 'Tank-300-Black-', 73], ['Red', '#a3141b', 'GWM-Tank-300-Red-', 73], ['Grey', '#6d7176', 'GWM-Tank-300-Grey-', 73], ['Sea Blue', '#2c6f86', 'GWM-Tank-300-Sea-Blue-', 50]],
};

export function install(ctx) {
  // lit turntable under the selected car
  const disc = new T.Group();
  disc.add(new T.Mesh(new T.CylinderGeometry(3.4, 3.6, 0.1, 64), new T.MeshStandardMaterial({ color: 0x15171b, roughness: 0.22, metalness: 0.7 })));
  for (const [r, c] of [[3.42, 0xffa21f], [2.9, 0x28e0ff]]) {
    const ring = new T.Mesh(new T.TorusGeometry(r, 0.035, 8, 96), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(2.2) }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.065; disc.add(ring);
  }
  disc.visible = false; ctx.scene.add(disc);
  let spin = 0.9;
  const menu = document.getElementById('menu'), paint = document.getElementById('paint');
  if (!menu) return;
  const panel = document.createElement('aside');
  panel.id = 'dealer';
  panel.innerHTML = '<header><b></b><span></span></header><figure><img alt="" referrerpolicy="no-referrer" draggable="false"/></figure><div class="swatches"></div><div class="load"><i></i></div><small></small>';
  menu.appendChild(panel);
  const q = s => panel.querySelector(s);
  const img = q('img'), title = q('b'), tag = q('header span'), sw = q('.swatches'), bar = q('.load i'), note = q('small');
  let turn = null, frame = 1, dragX = null, reveal = 1, timer;
  const show = () => { img.src = U + '2025/11/' + turn[2] + frame + '.png'; };
  img.onerror = () => { panel.classList.add('nophoto'); };
  img.onload = () => { panel.classList.remove('nophoto'); };
  img.addEventListener('pointerdown', e => { if (turn) { dragX = e.clientX; img.setPointerCapture(e.pointerId); } });
  img.addEventListener('pointermove', e => {
    if (!turn || dragX === null || Math.abs(e.clientX - dragX) < 5) return;
    frame = (frame - 1 + Math.sign(e.clientX - dragX) + turn[3]) % turn[3] + 1; dragX = e.clientX; show();
  });
  img.addEventListener('pointerup', () => { dragX = null; });

  function select() {
    const car = ctx.selected, photos = CARS[car.id], turns = TURN[car.id];
    panel.hidden = !photos && !turns;
    title.textContent = car.name; sw.textContent = ''; turn = null;
    tag.textContent = turns ? '360° · DRAG TO SPIN' : 'OFFICIAL PHOTO';
    (turns || photos || []).forEach((p, i) => {
      const b = document.createElement('button'); b.type = 'button';
      b.style.background = turns ? p[1] : p.hex; b.title = turns ? p[0] : p.name; b.setAttribute('aria-label', b.title);
      const pick = user => {
        sw.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
        if (turns) { turn = p; frame = 1; show(); } else img.src = p.url;
        if (user) { paint.value = turns ? p[1] : p.hex; paint.dispatchEvent(new Event('input')); }
      };
      b.onclick = () => pick(true); sw.appendChild(b);
      if (i === 0) pick(false);
    });
    // the 3D model arrives a moment after the photo, like the dealer's viewer
    reveal = 0; clearTimeout(timer);
    note.textContent = 'LOADING 3D MODEL…';
    bar.style.transition = 'none'; bar.style.width = '0';
    requestAnimationFrame(() => { bar.style.transition = 'width 1s ease-in'; bar.style.width = '100%'; });
    timer = setTimeout(() => { reveal = 0.001; note.textContent = '3D MODEL READY · ' + (photos ? 'Photos © Zonda Tec Ghana' : 'Frames © Zonda Tec Ghana'); }, 1000);
  }
  ctx.on('spawn', select);
  select();

  ctx.on('frame', dt => {
    const root = ctx.car?.root;
    disc.visible = !ctx.running && !!ctx.showroom && ctx.showroomYaw !== undefined;
    if (ctx.running) {
      if (ctx.camera.view) ctx.camera.clearViewOffset();
      root?.scale.setScalar(1); return;
    }
    // frame the car in the open part of the menu
    const w = innerWidth, h = innerHeight;
    ctx.camera.setViewOffset(w, h, w > 900 ? -w * 0.07 : 0, w > 900 ? h * 0.04 : h * 0.12, w, h);
    if (disc.visible && root) {
      disc.position.copy(ctx.showroom); disc.position.y -= 0.03;
      if (!ctx.reducedMotion.matches) spin += dt * 0.35;
      root.rotation.y = spin; root.position.y = ctx.showroom.y + 0.04;
    }
    if (turn && dragX === null) { turn.t = (turn.t || 0) + dt; if (turn.t > 0.09) { turn.t = 0; frame = frame % turn[3] + 1; show(); } }
    if (reveal > 0 && reveal < 1) reveal = Math.min(1, reveal + dt * 1.8);
    if (root) {
      const k = reveal === 0 ? 0.001 : 1 + Math.sin(reveal * Math.PI) * 0.08 - (1 - reveal) ** 3;
      root.scale.setScalar(Math.max(0.001, k));
    }
  });
}
