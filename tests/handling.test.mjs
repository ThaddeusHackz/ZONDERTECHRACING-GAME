import assert from 'node:assert/strict';
import test from 'node:test';
import { Vehicle } from '../src/vehicle.js';
const car = () => new Vehicle({heightAt: () => 0});
const input = {steer: 1, throttle: 0, brake: 0};
const dt = 1/120;
test('full lock at rest cannot move or rotate the chassis', () => {
  const v = car();
  for (let i=0;i<600;i++) v.update(dt,input);
  assert.equal(v.pos.length(),0); assert.equal(v.heading,0);
});
test('brake stops before reversing; throttle stops before driving forward', () => {
  const v=car(); v.localV.x=0.02;
  const stop={...input, brake:1};
  v.update(dt,stop); assert.equal(v.localV.x,0);
  v.update(dt,stop); assert.ok(v.localV.x<0);
  v.update(dt,stop); assert.ok(v.heading<0);
  const go={...input, throttle:1};
  for(let i=0;i<20 && v.localV.x<0;i++) v.update(dt,go);
  assert.equal(v.localV.x,0); v.update(dt,go); assert.ok(v.localV.x>0);
});
test('handbrake holds and body motion decays with elapsed time',()=>{
  for(const hz of [30,60,120,240]) {
    const v=car(); v.pitch=v.roll=1; v.localV.x=0.001;
    for(let i=0;i<hz/10;i++) v.update(1/hz,{...input,handbrake:true,brake:1});
    assert.equal(v.localV.x,0); assert.ok(Math.abs(v.roll-0.9**12)<1e-10);
    assert.ok(Math.abs(v.pitch-0.9**12)<0.0001);
  }
});
test('fixed-step cornering matches across refresh rates',()=>{
  function run(hz){
    const v=car(); let acc=0;
    for(let i=0;i<3*hz;i++){
      acc+=1/hz;
      while(acc+1e-12>=dt){v.update(dt,{...input,throttle:1,steer:0.1}); acc-=dt;}
    }
    assert.ok(v.speedKmh()>0 && Number.isFinite(v.heading));
    return [v.pos.x,v.pos.z,v.heading,v.speedKmh()];
  }
  for(const hz of [30,60,144]) assert.deepEqual(run(hz),run(120));
});
