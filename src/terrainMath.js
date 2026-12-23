// Reference terrain math for ZonderTech Racing. Mirrors native/terrain.cpp.
// Pure functions, no three.js import, so it runs under `node --test`.
// road points are a flat array [x0, z0, x1, z1, ...] of the spline samples.

export const smoothstep = (x, a, b) => {
  if (x <= a) return 0;
  if (x >= b) return 1;
  const t = (x - a) / (b - a);
  return t * t * (3 - 2 * t);
};

export const lerp = (x, y, t) => (1 - t) * x + t * y;

export const CITY_R = 150;

export const baseNoise = (x, z) =>
  Math.sin(x * 0.01) * Math.cos(z * 0.013) * 8 + Math.sin(x * 0.031 + z * 0.02) * 3;

export const mountains = (x, z) => {
  const r = Math.hypot(x, z);
  return smoothstep(r, 750, 1150) * (90 + Math.sin(x * 0.004) * 40 + Math.cos(z * 0.006) * 35 + Math.sin((x + z) * 0.02) * 10);
};

export const cityMask = (x, z) => 1 - smoothstep(Math.hypot(x, z), CITY_R, CITY_R + 40);

export const terrainH = (x, z) => lerp(baseNoise(x, z) + mountains(x, z), 0.2, cityMask(x, z));

export const roadH = (x, z) => baseNoise(x, z) * 0.6;

export const roadDist = (x, z, roadXZ) => {
  let best = Infinity;
  for (let i = 0; i < roadXZ.length; i += 2) {
    const dx = roadXZ[i] - x;
    const dz = roadXZ[i + 1] - z;
    const d = dx * dx + dz * dz;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
};

export const heightAt = (x, z, roadXZ) =>
  lerp(roadH(x, z), terrainH(x, z), smoothstep(roadDist(x, z, roadXZ), 8, 40));
