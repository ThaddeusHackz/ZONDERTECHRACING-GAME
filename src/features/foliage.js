import { plant, wind } from '../flora.js';
// Scatter rules per track: [kind, count, nearest metres from road centre, spread, scale].
const RULES = {
  motorway: [['palm', 90, 13.5, 2, 1], ['shrub', 150, 13, 9, 1], ['grass', 320, 12.5, 9, 1], ['baobab', 18, 62, 90, 1.1], ['acacia', 60, 60, 160, 1.2]],
  tema: [['palm', 34, 12.6, .6, .85], ['shrub', 40, 12, .8, .5]]
};
export function install(ctx) {
  const { world, course, low, scene } = ctx, rules = world.flora || RULES[course];
  if (!rules || !world.samples) return;
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const pts = world.samples, n = pts.length - 1;
  const clear = (x, z, d) => { for (let i = 0; i < n; i += 4) if ((pts[i].x - x) ** 2 + (pts[i].z - z) ** 2 < d * d) return false; return true; };
  for (const [kind, total, near, spread, scale] of rules) {
    const count = Math.round(total * (low ? .4 : 1)), places = [];
    for (let k = 0, tries = 0; k < count && tries < count * 6; tries++) {
      // Keep clear of motorway footbridges, which cross the road every fortieth of a lap.
      const u = (Math.floor(rnd() * 40) + .3 + rnd() * .4) / 40, i = Math.floor(u * n), p = pts[i], q = pts[i + 1], l = Math.hypot(q.x - p.x, q.z - p.z) || 1;
      const side = (rnd() < .5 ? -1 : 1) * (near + rnd() * spread), x = p.x + side * (q.z - p.z) / l, z = p.z - side * (q.x - p.x) / l;
      if (!clear(x, z, near - 1)) continue;
      const y = world.heightAt(x, z); if (y < (world.waterY ?? -Infinity) + .4) continue;
      places.push({ x, y: y - .05, z, s: scale * (.75 + rnd() * .55), r: rnd() * 6.28 }); k++;
    }
    plant(scene, kind, places, !low && kind !== 'grass');
  }
  if (!ctx.reducedMotion.matches) ctx.on('frame', dt => { if (!ctx.paused) wind(dt); });
}
