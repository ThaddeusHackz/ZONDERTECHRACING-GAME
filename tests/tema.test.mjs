import test from 'node:test';
import assert from 'node:assert/strict';
import {route} from '../src/harbour.js';
import {Race} from '../src/race.js';
import {Vehicle} from '../src/vehicle.js';
import {VEHICLES} from '../src/vehicles.js';
import {createCarMesh} from '../src/carMesh.js';
const r=new Race(route()),v=new Vehicle({heightAt:()=>.04},VEHICLES[0]);
function run(i,lane=0){v.pos.copy(r.pose(i*r.L/800,lane).p);r.step(1/60,v)}
test('closed track',()=>assert.ok(r.points[0].distanceTo(r.points[800])<.001));
test('tank has a complete body',()=>{
  const root=createCarMesh(VEHICLES[0]).root;
  const body=root.children[0];
  assert.ok(body&&body.children.length>=4,'body group is assembled from panels');
  let meshes=0;root.traverse(o=>{if(o.isMesh)meshes++});
  assert.ok(meshes>=10,'body panels, glass, lights and wheels are meshed');
});
test('countdown holds field',()=>{r.reset();run(0);assert.equal(r.bots[0].d,8)});
test('reverse crossing does not win',()=>{r.reset();r.time=0;run(-1);assert.ok(r.distance<0);assert.equal(r.finish,null)});
test('guard rail holds the car without taking speed',()=>{r.reset();r.time=0;v.localV.set(30,0);v.heading=r.pose(0,0).a;run(0,12);assert.ok(v.pos.x<=130.01);assert.ok(Math.abs(v.localV.x-30)<.01);v.localV.set(0,0)});
test('AI advances from grid',()=>{r.reset();r.time=0;for(let i=0;i<240;i++)run(0);assert.ok(r.bots.every(b=>b.d>30));assert.equal(r.place,8)});
test('two laps and frozen result',()=>{r.reset();r.time=0;for(let i=0;i<=1601;i++){run(i);if(i===801)assert.equal(r.finish,null)}assert.ok(r.finish>0);assert.equal(r.place,1);const t=r.time;run(0);assert.equal(t,r.time)});
test('restart clears results',()=>{r.reset();assert.equal(r.finish,null);assert.equal(r.distance,0);assert.equal(r.time,-3)});
