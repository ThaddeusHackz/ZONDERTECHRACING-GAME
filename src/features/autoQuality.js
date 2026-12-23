import { QualityScaler } from '../quality.js';
export const order = 90;
export function install(ctx) {
  const base = ctx.renderer.getPixelRatio(), scaler = new QualityScaler();
  let last = 0;
  document.addEventListener('visibilitychange', () => { last = 0; scaler.reset(); });
  ctx.on('frame', () => {
    const now = performance.now(), dt = (now - last) / 1000, valid = last && dt < .5; last = now;
    if (!valid || !ctx.running || ctx.paused) return;
    const scale = scaler.sample(dt); if (scale === null) return;
    ctx.renderer.setPixelRatio(base * scale); ctx.composer?.setPixelRatio(base * scale);
  });
}
