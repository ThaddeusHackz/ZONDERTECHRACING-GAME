import test from 'node:test';
import assert from 'node:assert/strict';
import { QualityScaler } from '../src/quality.js';
const feed = (q, ms, n) => { for (let i = 0; i < n; i++) q.sample(ms / 1000); return q.scale; };
test('slow frames lower resolution but never below the floor', () => { const q = new QualityScaler(); assert.ok(feed(q, 40, 60) < 1); assert.equal(feed(q, 40, 6000), .55); });
test('fast frames recover to full resolution', () => { const q = new QualityScaler(); feed(q, 40, 600); assert.equal(feed(q, 12, 9000), 1); });
test('steady 60 fps leaves quality alone', () => { const q = new QualityScaler(); assert.equal(feed(q, 18, 6000), 1); });
