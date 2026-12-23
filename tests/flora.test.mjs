import test from 'node:test';
import assert from 'node:assert/strict';
import { FLORA, plantGeometry } from '../src/flora.js';
test('every plant is one coloured mesh, rooted at ground level and within budget', () => {
  for (const kind of FLORA) {
    const g = plantGeometry(kind); g.computeBoundingBox();
    assert.ok(g.attributes.color && g.attributes.normal, kind);
    assert.ok(g.attributes.position.array.every(Number.isFinite), kind);
    assert.ok(g.boundingBox.min.y > -.6 && g.boundingBox.min.y < .3, `${kind} floats or sinks: ${g.boundingBox.min.y}`);
    assert.ok(g.attributes.position.count / 3 < 6000, kind);
  }
});
