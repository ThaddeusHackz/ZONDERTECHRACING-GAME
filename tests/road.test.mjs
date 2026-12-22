import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { orientRoad } from '../src/trackside.js';
test('asphalt faces the driver from above; orientation is idempotent',()=>{
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([9,0,0,-9,0,0,9,.1,2,-9,.1,2],3));
  g.setIndex([0,2,1,1,2,3]); g.computeVertexNormals();
  assert.ok(g.attributes.normal.getY(0)<0);
  orientRoad(g); orientRoad(g);
  for(let i=0;i<4;i++) assert.ok(g.attributes.normal.getY(i)>.99);
});
