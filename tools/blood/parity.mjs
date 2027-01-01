// Runs the JavaScript driving model (src/vehicle.js, real garage data from src/vehicles.js)
// through the same scripted inputs as blood/src/parity.blood, and prints the same trace format.
import { VEHICLES } from '../../src/vehicles.js';
import { Vehicle } from '../../src/vehicle.js';

function inputAt(step) {
  const throttle = step < 480 || step >= 720 ? 1 : 0;
  const brake = step >= 480 && step < 720 ? 1 : 0;
  const steer = step < 480 ? 0.3 : step < 720 ? -0.5 : 0;
  const nitro = (step >= 120 && step < 123) || (step >= 205 && step < 208);
  return { steer, throttle, brake, handbrake: false, nitro };
}

for (const id of ['swift', 'howo-tx', 'shantui-sg21']) {
  const spec = VEHICLES.find(v => v.id === id);
  const v = new Vehicle({ heightAt: () => 0 }, spec);
  for (let step = 0; step < 1200; step++) {
    v.update(1 / 120, inputAt(step));
    if (step % 120 === 119) {
      console.log([id, step, v.pos.x, v.pos.z, v.heading, v.localV.x, v.localV.y, v.gear, v.rpm, v.nitro, v.boost, v.pitch, v.roll].join(' '));
    }
  }
}
