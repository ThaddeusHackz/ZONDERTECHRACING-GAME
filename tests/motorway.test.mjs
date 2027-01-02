import test from 'node:test';
import assert from 'node:assert/strict';
import {motorwayRoute,trafficMesh} from '../src/motorway.js';
import {contact} from '../src/contact.js';
import {Race} from '../src/race.js';
import {Vehicle} from '../src/vehicle.js';
import {VEHICLES} from '../src/vehicles.js';
const curve=motorwayRoute();
test('N1 closes and starts along positive Z',()=>{assert.ok(curve.getLength()>2400);assert.ok(curve.getPointAt(0).distanceTo(curve.getPointAt(1))<.01);assert.ok(curve.getTangentAt(0).z>.999)});
test('three traffic types, twelve non-scoring vehicles',()=>{const r=new Race(curve,true);assert.equal(r.civil.length,12);assert.equal(r.bots.length,7);for(let i=0;i<3;i++){let n=0;trafficMesh(i).traverse(o=>{if(o.isMesh)n++});assert.ok(n>=8)}});
test('wraparound rear impact transfers momentum',()=>{const a={lane:0,d:99,v:30},b={lane:0,d:3,v:10};assert.ok(contact(a,b,100));assert.ok(a.v<20&&b.v>20);assert.equal(a.v+b.v,40)});
test('passing with clearance',()=>assert.equal(contact({lane:-3,d:8},{lane:0,d:8},100),false));
test('side contact separates vehicles',()=>{const a={lane:1,d:8},b={lane:0,d:8};contact(a,b,100);assert.ok(a.lane-b.lane>=2.14)});
test('restart restores traffic and pace',()=>{const r=new Race(curve,true,.74);r.civil.pop();r.reset();assert.equal(r.civil.length,12);assert.equal(r.pace,.74)});
test('Tank 300 completes two laps using throttle, brake and steering',()=>{
 const r=new Race(curve,true),v=new Vehicle({heightAt:()=>.04},VEHICLES[0]);v.reset({pos:r.pose(0,0).p,heading:0});
 for(let i=0;i<60000&&!r.finish;i++){
  const target=r.pose(r.distance+17,-3).p.sub(v.pos),err=Math.atan2(target.x,target.z)-v.heading;
  const steer=Math.max(-1,Math.min(1,Math.sin(err)*.85));
  if(r.time>=0)v.update(1/120,{steer,throttle:Number(v.localV.x<21),brake:Number(v.localV.x>23)});
  r.step(1/120,v);
 }
 console.log({length:r.L,finish:r.finish,distance:r.distance});assert.ok(r.finish&&r.distance>=2*r.L);
});
