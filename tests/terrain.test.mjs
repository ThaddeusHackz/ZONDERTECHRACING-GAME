import { test } from 'node:test';
import assert from 'node:assert/strict';
import { smoothstep, lerp, baseNoise, roadH, cityMask, terrainH, heightAt } from '../src/terrainMath.js';

// Circular road, same shape as the spline in src/world.js.
const road = [];
for (let i = 0; i < 300; i++) {
  const a = (i / 300) * Math.PI * 2;
  const r = 380 + Math.sin(a * 3) * 120 + Math.cos(a * 5) * 50;
  road.push(Math.cos(a) * r, Math.sin(a) * r);
}

test('smoothstep clamps and is monotonic between edges', () => {
  assert.equal(smoothstep(-5, 0, 10), 0);
  assert.equal(smoothstep(15, 0, 10), 1);
  assert.equal(smoothstep(5, 0, 10), 0.5);
  assert.ok(smoothstep(2, 0, 10) < smoothstep(3, 0, 10));
});

test('lerp hits both endpoints', () => {
  assert.equal(lerp(3, 7, 0), 3);
  assert.equal(lerp(3, 7, 1), 7);
});

test('city mask is 1 at the centre and 0 well outside the city', () => {
  assert.equal(cityMask(0, 0), 1);
  assert.equal(cityMask(500, 0), 0);
});

test('road height is a fixed fraction of the base noise', () => {
  assert.equal(roadH(123, -45), baseNoise(123, -45) * 0.6);
});

test('inside the city the terrain sits at the flat 0.2 plateau', () => {
  assert.equal(terrainH(0, 0), 0.2);
});

test('on the road centreline the height follows the road, not the terrain', () => {
  const x = road[0];
  const z = road[1];
  assert.equal(heightAt(x, z, road), roadH(x, z));
});

test('city centre height is the plateau (road is far away)', () => {
  assert.equal(heightAt(0, 0, road), 0.2);
});
