import test from 'node:test';
import assert from 'node:assert/strict';

/*
  Pipeline smoke test.
  The feature modules and the new track touch canvas 2D, DOM and the render
  pipeline, none of which node provides. This installs the smallest DOM that is
  honest about the API surface, builds the real coastal world, installs every
  src/features/*.js module against a stub ctx, and drives all the lifecycle
  hooks for a simulated race. It catches install-time and per-frame TypeErrors
  that a build alone would miss.
*/

/* ------------------------------------------------------------- DOM stub --- */
const gradient = { addColorStop() {} };
function ctx2d() {
  return new Proxy({}, {
    get(_t, k) {
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => gradient;
      if (k === 'measureText') return () => ({ width: 10 });
      if (k === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
      if (k === 'canvas') return { width: 190, height: 190 };
      return () => {};
    },
    set() { return true; },
  });
}
function element(id = '') {
  const el = {
    id, textContent: '', hidden: false, checked: true, value: '1', dataset: {}, children: [],
    style: new Proxy({}, { get: () => '', set: () => true }),
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute() {}, getAttribute: () => null, removeAttribute() {},
    addEventListener() {}, removeEventListener() {}, focus() {}, blur() {},
    appendChild(c) { this.children.push(c); return c; },
    removeChild() {}, remove() {},
    querySelector: () => element(), querySelectorAll: () => [],
    getContext: () => ctx2d(),
    width: 190, height: 190,
  };
  el.firstChild = null;
  return el;
}
globalThis.document = {
  createElement: (tag) => element(tag),
  createElementNS: () => element(),
  getElementById: (id) => element(id),
  querySelector: () => element(),
  querySelectorAll: () => [],
  body: { appendChild() {}, append() {}, classList: { add() {}, remove() {} } },
  addEventListener() {}, removeEventListener() {},
  documentElement: { requestFullscreen: () => Promise.resolve(), style: {} },
};
globalThis.window = globalThis;
globalThis.devicePixelRatio = 1;
globalThis.sessionStorage = { getItem: () => null, setItem() {} };
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
globalThis.addEventListener = () => {};
globalThis.requestAnimationFrame = (fn) => 0;
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
globalThis.innerWidth = 1280; globalThis.innerHeight = 720;
globalThis.performance ??= { now: () => Date.now() };

/* --------------------------------------------------------------- harness --- */
const THREE = await import('three');
const { buildCoastal } = await import('../src/tracks/coastal.js');
const { track } = await import('../src/tracks/coastal.js');
const { Vehicle } = await import('../src/vehicle.js');
const { VEHICLES } = await import('../src/vehicles.js');
const { setTyreKernel, tyre } = await import('../src/vehicle.js');
const { pacejka, loadNativeKernel } = await import('../src/core/kernel.js');
const { Race } = await import('../src/race.js');
// Resolve every feature module synchronously via import.meta.glob's behaviour.
const modules = await Promise.all([
  import('../src/features/golden-hour.js'),
  import('../src/features/native-core.js'),
  import('../src/features/controls.js'),
  import('../src/features/postfx.js'),
  import('../src/features/fx.js'),
  import('../src/features/hudpro.js'),
  import('../src/features/cinematic.js'),
  import('../src/features/stunts.js'),
  import('../src/features/rewind.js'),
  import('../src/features/light-theme.js'),
]);

function makeContext() {
  const hooks = {};
  const scene = new THREE.Scene();
  const world = buildCoastal(scene, { low: false });
  const camera = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 5000);
  camera.position.set(0, 5, -20);
  camera.updateMatrixWorld();
  const vehicle = new Vehicle(world, VEHICLES[0]);
  vehicle.reset(world.spawn);
  vehicle.nitroActive = false;

  const sun = new THREE.DirectionalLight(0xffffff, 3);
  const skyUniforms = {
    sunPosition: { value: new THREE.Vector3(0, 1, 0) },
    turbidity: { value: 1 }, rayleigh: { value: 1 },
    mieCoefficient: { value: 0 }, mieDirectionalG: { value: 0 },
  };
  const race = new Race(world.curve, world.motorway);
  race.time = 0;

  const composer = {
    passes: [{ constructor: { name: 'RenderPass' }, render() {} }, { constructor: { name: 'OutputPass' }, render() {} }],
    setSize() {}, render() {},
  };

  const ctx = {
    scene, camera, world, sun, sunDir: new THREE.Vector3(-0.9, 0.1, 0.4),
    sky: { material: { uniforms: skyUniforms } },
    hemi: new THREE.HemisphereLight(),
    renderer: {
      toneMappingExposure: 0.6,
      info: { render: { calls: 0, triangles: 0 } },
      setSize() {}, render() {},
    },
    composer, bloom: { strength: 0.3, radius: 0.5, threshold: 0.9 },
    low: false, mobile: false, running: true, paused: false, wet: 0, camMode: 0,
    course: 'coast', profile: { points: 0, best: {} }, pace: '1',
    reducedMotion: { matches: false },
    drift: { total: 0, label: '' },
    meeting: { race, draw() {}, notice: element(), wet: 0 },
    refreshEnv() {}, restart() {},
    get vehicle() { return vehicle; }, get car() { return null; },
    get selected() { return VEHICLES[0]; },
    on(name, fn) { (hooks[name] ??= []).push(fn); },
    emit(name, ...args) { for (const fn of hooks[name] || []) fn(...args); },
    input: { state: () => ({ throttle: 1, brake: 0, steer: 0.2, handbrake: false, nitro: false }) },
    options: undefined,
  };
  return { ctx, scene, vehicle, race, hooks };
}

test('coastal world builds with all reference landmarks', () => {
  const { scene, ctx } = makeContext();
  const names = scene.children.map((o) => o.name).filter(Boolean);
  for (const expected of ['coastal-terrain', 'ocean', 'coastal-road', 'sea-wall', 'guardrail', 'breakwater', 'palms', 'containers', 'skyline']) {
    assert.ok(names.includes(expected), `missing ${expected}`);
  }
  assert.ok(ctx.world.curve.getLength() > 3000, 'circuit is at least 3 km');
  assert.equal(ctx.world.startLights.length, 5);
  assert.equal(Math.round(ctx.world.heightAt(0, 0) * 10) / 10, 2.2);
  assert.ok(ctx.world.heightAt(-140, 0) < 0, 'sea floor sits below the water line');
});

test('the native tyre kernel matches the compiler-free JS path', async () => {
  setTyreKernel(null);
  const js = tyre(0.14, 0.16);
  setTyreKernel(pacejka);
  assert.equal(tyre(0.14, 0.16), js);
  setTyreKernel(null);
  assert.ok(js > 0.5 && js <= 1, 'peak grip curve stays normalised');
  const kernel = await loadNativeKernel('./does-not-exist.wasm');
  assert.equal(kernel, null, 'missing wasm falls back cleanly');
});

test('every feature installs and survives a simulated race', () => {
  const { ctx, vehicle, race } = makeContext();
  for (const mod of modules) mod.install(ctx);
  assert.ok(ctx.drive, 'drive bus exists for HUD, FX and grade');
  assert.equal(typeof ctx.toast, 'function');
  assert.equal(typeof ctx.setGore, 'function');
  assert.ok(ctx.freeCam, 'cinematic owns the camera');
  assert.ok(ctx.grade && ctx.rays, 'post chain installed');
  assert.equal(typeof ctx.photoMode.enter, 'function');

  ctx.emit('start');
  ctx.emit('spawn', ctx.car, vehicle);
  const inp = ctx.input.state();
  for (let i = 0; i < 120; i++) {
    vehicle.update(1 / 120, inp);
    race.step(1 / 120, vehicle);
    ctx.emit('step', 1 / 120, vehicle, inp);
    ctx.emit('frame', 1 / 120, vehicle);
  }
  ctx.emit('impact', 0.8, vehicle.pos.clone());
  ctx.emit('finish', { finish: 91.2, place: 2 });
  ctx.emit('restart');
  ctx.emit('resize');
  assert.ok(Number.isFinite(vehicle.pos.x) && Number.isFinite(vehicle.pos.z), 'car stays finite');
  assert.ok(ctx.drive.speed >= 0 && ctx.drive.speed <= 1);
  assert.ok(ctx.drive.blood >= 0 && ctx.drive.blood <= 1);
});

test('track module exposes the venue contract main.js expects', () => {
  assert.equal(track.id, 'coast');
  assert.equal(track.order, 0);
  assert.ok(track.venue.includes('ACCRA'));
  const scene = new THREE.Scene();
  const world = track.build(scene, { low: true });
  for (const key of ['heightAt', 'spawn', 'checkpoints', 'curve', 'road', 'look']) {
    assert.ok(world[key], `world.${key} missing`);
  }
  assert.equal(typeof world.checkpoints.update, 'function');
  assert.ok(world.spawn.pos && Number.isFinite(world.spawn.heading));
});

test('stunt layer hops, scores a barrel roll and wipes out on a crooked landing', () => {
  const { ctx, vehicle } = makeContext();
  for (const mod of modules) mod.install(ctx);
  ctx.running = true;
  const inp = ctx.input.state();
  vehicle.localV.x = 26; vehicle.vel.set(26, 0);

  assert.equal(typeof ctx.stunt.hop, 'function');
  ctx.stunt.hop();
  assert.ok(ctx.stunt.air, 'hop lifts the car');
  const ground = vehicle.pos.y;
  for (let i = 0; i < 8; i++) { vehicle.pos.y = ground; ctx.emit('step', 1 / 120, vehicle, inp); }
  assert.ok(vehicle.pos.y > ground, 'airborne car leaves the road plane');

  // A full barrel roll landed clean should bank points and nitro.
  ctx.stunt.roll = Math.PI * 2;
  vehicle.nitro = 0.2;
  for (let i = 0; i < 400 && ctx.stunt.air; i++) { vehicle.pos.y = ground; ctx.emit('step', 1 / 120, vehicle, inp); assert.ok(ctx.stunt.airTime < 3); }
  assert.equal(ctx.stunt.air, false, 'car lands');
  assert.equal(ctx.stunt.score, 1000, 'single barrel roll is worth 1000');
  assert.ok(vehicle.nitro > 0.2, 'clean landing feeds nitro');

  // A crooked roll is a wipeout: no score and a big speed loss.
  vehicle.localV.x = 26; vehicle.vel.set(26, 0);
  ctx.stunt.hop();
  ctx.stunt.roll = Math.PI * 0.55;
  for (let i = 0; i < 400 && ctx.stunt.air; i++) { vehicle.pos.y = ground; ctx.emit('step', 1 / 120, vehicle, inp); }
  assert.equal(ctx.stunt.score, 1000, 'wipeout banks nothing');
  assert.equal(ctx.stunt.wipeouts, 1);
  assert.ok(Math.abs(vehicle.localV.x) < 14, 'wipeout scrubs speed');

  ctx.emit('restart');
  assert.equal(ctx.stunt.score, 0, 'restart clears the trick score');
});

test('rewind scrubs the car back through its own history', () => {
  const { ctx, vehicle } = makeContext();
  for (const mod of modules) mod.install(ctx);
  ctx.running = true; ctx.paused = false;
  ctx.emit('start');
  const inp = ctx.input.state();
  const marks = [];
  for (let i = 0; i < 90; i++) {
    vehicle.update(1 / 120, inp);
    ctx.emit('step', 1 / 120, vehicle, inp);
    ctx.emit('frame', 1 / 60, vehicle);
    if (i % 10 === 0) marks.push(vehicle.pos.z);
  }
  assert.ok(ctx.rewind.frames > 20, 'history buffer fills');
  const before = vehicle.pos.clone();
  const buffered = ctx.rewind.frames;
  assert.equal(ctx.rewind.begin(), true, 'holding T starts a rewind');
  assert.equal(ctx.paused, true, 'the sim pauses while scrubbing');
  for (let i = 0; i < 40; i++) ctx.emit('frame', 1 / 60, vehicle);
  assert.ok(vehicle.pos.distanceTo(before) > 0.5, 'car moves back down the road');
  assert.ok(ctx.rewind.frames < buffered, 'buffer is consumed');
  ctx.rewind.end();
  assert.equal(ctx.paused, false, 'releasing resumes the sim');
  assert.ok(Number.isFinite(vehicle.pos.z) && Number.isFinite(vehicle.heading));
});

test('light themes swap sky, fog, exposure and storm grip', () => {
  const { ctx, vehicle } = makeContext();
  for (const mod of modules) mod.install(ctx);
  ctx.toast = () => {};   // hudpro's toast needs a live DOM; the pack switch does not
  assert.equal(ctx.light.name, 'sunset', 'golden hour is the default pack');
  assert.equal(typeof ctx.setLightTheme, 'function');

  ctx.setLightTheme('storm');
  assert.equal(ctx.light.name, 'storm');
  assert.ok(ctx.wet > 0.8, 'storm wets the track for the HUD and grade');
  assert.ok(ctx.scene.fog.density > 0.002, 'fog thickens');
  ctx.emit('frame', 1 / 60, vehicle);
  assert.ok(Math.abs(vehicle.grip - vehicle.spec.grip * 0.72) < 1e-6, 'storm takes 28% of the grip');
  assert.equal(ctx.scene.children.some((o) => o.isLineSegments && o.visible), true, 'rain draws');

  ctx.setLightTheme('night');
  assert.ok(ctx.renderer.toneMappingExposure > 0.9, 'night lifts exposure');
  assert.ok(ctx.sun.intensity < 1.2, 'moonlight replaces the sun');
  ctx.emit('frame', 1 / 60, vehicle);
  assert.ok(Math.abs(vehicle.grip - vehicle.spec.grip) < 1e-6, 'dry grip returns');

  ctx.setLightTheme('day');
  assert.ok(ctx.scene.fog.density < 0.001, 'day air is clear');
  assert.deepEqual(ctx.light.name, 'day');
  ctx.setLightTheme('sunset');
  assert.equal(ctx.light.name, 'sunset');
});
