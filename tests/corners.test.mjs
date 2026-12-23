import test from 'node:test';
import assert from 'node:assert/strict';
import { corners } from '../src/corners.js';
import { route } from '../src/harbour.js';
import { motorwayRoute } from '../src/motorway.js';
const loop = (n, turn) => Array.from({ length: n + 1 }, (_, i) => ({ x: 60 * Math.sin(turn * i / n * Math.PI * 2), z: 60 * Math.cos(i / n * Math.PI * 2) }));
test('a circle is all corner with a consistent outside', () => { const c = corners(loop(100, 1)); assert.equal(c.length, 100); assert.equal(new Set(c.map(x => x.outer)).size, 1); });
test('reversing the circle flips the outside', () => assert.equal(corners(loop(100, 1))[0].outer, -corners(loop(100, -1))[0].outer));
test('both race routes have bends and straights', () => { for (const r of [route(), motorwayRoute()]) { const n = corners(r.getSpacedPoints(800)).length; assert.ok(n > 20 && n < 700, String(n)); } });
