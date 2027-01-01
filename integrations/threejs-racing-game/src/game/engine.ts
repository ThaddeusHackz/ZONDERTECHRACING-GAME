import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { Audio } from './audio';
import { VEHICLES, type Settings, type Vehicle } from './data';
import { FXShader, Particles, Rain, SkidMarks } from './fx';
import { buildCar, glowTexture, type CarModel } from './vehicles';
import { buildWorld, HW, N, type World } from './world';

export type Action = 'up' | 'down' | 'left' | 'right' | 'drift' | 'nitro' | 'hop' | 'rollL' | 'rollR' | 'slow' | 'rewind' | 'back' | 'camera' | 'horn' | 'reset';

const KEYS: Record<string, Action> = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Space: 'drift', ShiftLeft: 'nitro', ShiftRight: 'nitro', KeyN: 'nitro', KeyJ: 'hop', Enter: 'hop', KeyQ: 'rollL', KeyE: 'rollR',
  KeyF: 'slow', KeyT: 'rewind', KeyB: 'back', KeyC: 'camera', KeyH: 'horn', KeyR: 'reset',
};
const PAD: [number, Action][] = [[7, 'up'], [6, 'down'], [0, 'drift'], [2, 'nitro'], [5, 'nitro'], [1, 'hop'], [3, 'camera'], [4, 'slow'], [8, 'rewind'], [14, 'rollL'], [15, 'rollR'], [11, 'back'], [10, 'horn']];
export const CAMERAS = ['CHASE', 'HYPER LOW', 'HOOD', 'COCKPIT', 'DRONE'];

export interface Hud {
  speed: number; rpm: number; gear: string; nitro: number; marker: number; boosting: number; focus: number; rewind: number;
  lap: number; laps: number; pos: number; total: number; time: number; lapTime: number; best: number;
  drift: string; score: number; msg: string; msgColor: string; msgId: number; countdown: string; cam: number; wrongWay: boolean;
  dots: { x: number; z: number; c: string; me: boolean }[]; steer: number; paused: boolean;
}
export interface Result { place: number; time: number; bestLap: number; score: number; credits: number; record: boolean; order: { name: string; time: number; me: boolean }[] }

interface Racer {
  v: Vehicle; m: CarModel; name: string; traffic: boolean; color: string;
  s: number; lat: number; lane: number; speed: number; prog: number; finish: number; nearCd: number;
}

interface Player {
  pos: THREE.Vector3; vel: THREE.Vector3; heading: number; s: number; lat: number; prog: number; vy: number; air: boolean;
  steer: number; nitro: number; boost: number; blue: boolean; marker: number; drift: boolean; yaw: number; airTime: number;
  roll: number; rollTo: number; pitch: number; spin: number;
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp;
const damp = THREE.MathUtils.damp;
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class Game {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private renderPass: RenderPass;
  private bloom: UnrealBloomPass;
  private fx: ShaderPass;
  private camera = new THREE.PerspectiveCamera(60, 1, .2, 4000);
  private raf = 0;
  private last = performance.now();
  private time = 0;
  audio = new Audio();
  keys = new Set<Action>();
  private padKeys = new Set<Action>();
  private padSteer = 0;
  private prevDown = new Set<Action>();
  private padPause = false;
  touch = false;

  // garage
  private garage = new THREE.Scene();
  private turntable = new THREE.Group();
  private showCar: CarModel | null = null;
  private rings: THREE.Mesh[] = [];
  private orbit = { a: .65, h: .22, drag: false, x: 0, y: 0, idle: 0 };
  private swapT = 0;

  // race
  mode: 'garage' | 'race' = 'garage';
  paused = false;
  private world: World | null = null;
  private cfg!: Settings;
  private me!: Player;
  private mine!: Racer;
  private racers: Racer[] = [];
  private smoke!: Particles;
  private sparks!: Particles;
  private skids!: SkidMarks;
  private rain: Rain | null = null;
  private heads: THREE.SpotLight[] = [];
  private glowLight!: THREE.PointLight;
  private nitroLight!: THREE.PointLight;
  private lastSkid: THREE.Vector3[] | null = null;
  private clock = 0;
  private countdown = 3.99;
  private lastCount = 4;
  private lapStart = 0;
  private lapN = 1;
  private bestLap = 0;
  private finished = false;
  private finishT = 0;
  private cam = 0;
  private camYaw = 0;
  private camPos = V();
  private shake = 0;
  private hit = 0;
  private msg = { text: '', color: '#fff', id: 0 };
  private score = 0;
  private combo = 0;
  private comboIdle = 0;
  private focus = 1;
  private slow = false;
  private rewinding = false;
  private history: { me: Player; r: number[][]; clock: number }[] = [];
  private histT = 0;
  private padCd = 0;
  private startHold = 0;
  private wrong = 0;

  onHud: (h: Hud) => void = () => {};
  onFinish: (r: Result) => void = () => {};
  onPause: (p: boolean) => void = () => {};

  private host: HTMLElement;
  private low: boolean;

  constructor(host: HTMLElement, low: boolean) {
    this.host = host;
    this.low = low;
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(low ? 1 : Math.min(devicePixelRatio, 1.6));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = !low;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    host.appendChild(this.renderer.domElement);
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: low ? 0 : 4 });
    this.composer = new EffectComposer(this.renderer, rt);
    this.renderPass = new RenderPass(this.garage, this.camera);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .7, .55, .9);
    this.bloom.enabled = !low;
    this.fx = new ShaderPass(FXShader);
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.composer.addPass(this.fx);
    this.buildGarage();
    this.resize();
    addEventListener('resize', this.resize);
    addEventListener('keydown', this.keydown);
    addEventListener('keyup', this.keyup);
    addEventListener('blur', this.blur);
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.pdown);
    addEventListener('pointermove', this.pmove);
    addEventListener('pointerup', this.pup);
    this.raf = requestAnimationFrame(this.loop);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    removeEventListener('resize', this.resize);
    removeEventListener('keydown', this.keydown);
    removeEventListener('keyup', this.keyup);
    removeEventListener('blur', this.blur);
    removeEventListener('pointermove', this.pmove);
    removeEventListener('pointerup', this.pup);
    if (this.world) this.disposeScene(this.world.scene);
    this.disposeScene(this.garage);
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.audio.dispose();
  }

  private disposeScene(s: THREE.Scene) {
    s.traverse(o => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
      mats.forEach(x => { (x as THREE.MeshStandardMaterial).map?.dispose(); x.dispose(); });
    });
    s.environment?.dispose();
  }

  private resize = () => {
    const w = this.host.clientWidth || innerWidth, h = this.host.clientHeight || innerHeight;
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  // ---------- input ----------
  private keydown = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    if (this.mode !== 'race') return;
    if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) { this.setPaused(!this.paused); return; }
    const a = KEYS[e.code];
    if (!a || this.paused || this.finished) return;
    e.preventDefault();
    if (!e.repeat) this.press(a);
  };
  private keyup = (e: KeyboardEvent) => { const a = KEYS[e.code]; if (a) this.keys.delete(a); };
  private blur = () => { this.keys.clear(); if (this.mode === 'race' && !this.finished) this.setPaused(true); };
  private pdown = (e: PointerEvent) => { this.orbit.drag = true; this.orbit.x = e.clientX; this.orbit.y = e.clientY; };
  private pmove = (e: PointerEvent) => {
    if (!this.orbit.drag || this.mode !== 'garage') return;
    this.orbit.a -= (e.clientX - this.orbit.x) * .008;
    this.orbit.h = clamp(this.orbit.h + (e.clientY - this.orbit.y) * .004, .03, .9);
    this.orbit.x = e.clientX; this.orbit.y = e.clientY; this.orbit.idle = 2.5;
  };
  private pup = () => { this.orbit.drag = false; };

  press(a: Action) {
    this.keys.add(a);
    if (this.mode === 'race' && !this.paused) this.tap(a);
  }
  release(a: Action) { this.keys.delete(a); }

  private down(a: Action) { return this.keys.has(a) || this.padKeys.has(a); }

  private tap(a: Action) {
    if (a === 'camera') { this.cam = (this.cam + 1) % CAMERAS.length; this.flash(CAMERAS[this.cam] + ' CAM', '#ffffff'); }
    if (a === 'horn') this.audio.horn();
    if (this.countdown > 0 || this.finished) return;
    const p = this.me;
    if (a === 'reset') this.resetCar();
    if (a === 'nitro') this.tapNitro();
    if (a === 'hop' && !p.air) { p.vy = 8.5; p.air = true; p.airTime = 0; this.audio.beep(180, .2, 'sine', .2, 300); }
    if ((a === 'rollL' || a === 'rollR')) {
      if (!p.air) { p.vy = 9.5; p.air = true; p.airTime = 0; }
      p.rollTo += (a === 'rollL' ? -1 : 1) * Math.PI * 2;
      this.audio.noise(.4, 2500, .3);
    }
  }

  private tapNitro() {
    const p = this.me;
    if (p.boost > 0) {
      if (p.marker >= .5 && p.marker <= .71 && !p.blue) {
        p.blue = true; p.boost = 2.6; p.marker = -1;
        this.flash('PERFECT NITRO!', '#3fd8ff'); this.audio.beep(600, .35, 'sawtooth', .25, 900); this.shake = .6;
      } else p.marker = -1;
    } else if (p.nitro > .12) {
      p.boost = 2; p.blue = false; p.marker = 0;
      this.audio.noise(.7, 1400, .6); this.shake = .35;
    } else this.audio.beep(120, .12);
  }

  setPaused(p: boolean) {
    if (this.mode !== 'race' || this.finished) return;
    this.paused = p; this.keys.clear(); this.onPause(p);
    if (p) void this.audio.ctx?.suspend(); else void this.audio.ctx?.resume();
  }

  private pollPad() {
    this.padKeys.clear(); this.padSteer = 0;
    const g = navigator.getGamepads?.().find(x => x);
    if (!g) return;
    PAD.forEach(([i, a]) => { if (g.buttons[i]?.pressed) this.padKeys.add(a); });
    const x = g.axes[0] ?? 0;
    if (Math.abs(x) > .12) this.padSteer = -x;
    const start = !!g.buttons[9]?.pressed;
    if (start && !this.padPause) this.setPaused(!this.paused);
    this.padPause = start;
    if (this.mode === 'race' && !this.paused) this.padKeys.forEach(a => { if (!this.prevDown.has(a)) this.tap(a); });
    this.prevDown = new Set(this.padKeys);
  }

  // ---------- garage ----------
  private buildGarage() {
    const s = this.garage;
    s.background = new THREE.Color(0x05060d);
    s.fog = new THREE.FogExp2(0x05060d, .018);
    const env = new THREE.Scene();
    env.background = new THREE.Color(0x0b0e1c);
    const panel = (c: number, i: number, x: number, y: number, z: number, w: number, h: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
    };
    panel(0xffffff, 3, 0, 12, 0, 14, 4); panel(0xffffff, 1.5, 0, 12, 8, 14, 1.5); panel(0xffffff, 1.5, 0, 12, -8, 14, 1.5);
    panel(0xff2e63, 4, -12, 3, 2, 14, 1.2); panel(0x19c8ff, 4, 12, 4, -2, 14, 1.2); panel(0xffb347, 2, 0, 2, -14, 8, 2);
    const pm = new THREE.PMREMGenerator(this.renderer);
    s.environment = pm.fromScene(env, .02).texture;
    pm.dispose();

    const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshStandardMaterial({ color: 0x090b12, roughness: .58, metalness: .6 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -.26; floor.receiveShadow = true; s.add(floor);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(7, 7.3, .25, 96), new THREE.MeshStandardMaterial({ color: 0x151925, roughness: .5, metalness: .65 }));
    disc.position.y = -.135; disc.receiveShadow = true; s.add(disc);
    [[7.15, 0xff3b1f], [9.2, 0x19c8ff], [12.5, 0xff2e93]].forEach(([r, c]) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(r, .045, 8, 160, Math.PI * 1.7), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(3) }));
      m.rotation.x = -Math.PI / 2; m.position.y = -.01; s.add(m); this.rings.push(m);
    });
    for (let i = 0; i < 22; i++) {
      const a = i / 22 * Math.PI * 2;
      const m = new THREE.Mesh(new THREE.BoxGeometry(.14, 9 + (i % 3) * 3, .14), new THREE.MeshBasicMaterial({ color: new THREE.Color(i % 2 ? 0x19c8ff : 0xff3b5c).multiplyScalar(1.8) }));
      m.position.set(Math.cos(a) * 24, 4, Math.sin(a) * 24); s.add(m);
    }
    const spot = (c: number, i: number, x: number, y: number, z: number) => {
      const l = new THREE.SpotLight(c, i, 60, .6, .7, 1.5);
      l.position.set(x, y, z); l.castShadow = !this.low; l.shadow.bias = -.0003; s.add(l);
    };
    spot(0xffffff, 170, 2, 12, 5); spot(0xff3b1f, 80, -11, 8, -5); spot(0x19c8ff, 90, 11, 8, -5);
    s.add(new THREE.HemisphereLight(0x8899ff, 0x110a18, .5), this.turntable);
    const dust = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 500 }, () => V((Math.random() - .5) * 40, Math.random() * 12, (Math.random() - .5) * 40)));
    const pts = new THREE.Points(dust, new THREE.PointsMaterial({ map: glowTexture(), color: 0x88bbff, size: .12, transparent: true, opacity: .6, depthWrite: false, blending: THREE.AdditiveBlending }));
    pts.name = 'dust'; s.add(pts);
  }

  showVehicle(id: string, paint: string) {
    const v = VEHICLES.find(x => x.id === id)!;
    if (this.showCar) {
      if (this.showCar.root.name === id) { this.showCar.paint.color.set(paint); return; }
      this.turntable.remove(this.showCar.root);
    }
    this.showCar = buildCar(v, paint, '#19c8ff');
    this.showCar.root.name = id;
    this.showCar.underglow.position.y = .02;
    this.turntable.add(this.showCar.root);
    this.swapT = 0;
  }

  private updateGarage(dt: number) {
    const o = this.orbit;
    o.idle -= dt;
    if (!o.drag && o.idle <= 0) o.a += dt * .18;
    this.swapT = Math.min(1, this.swapT + dt * 1.8);
    const e = 1 - Math.pow(1 - this.swapT, 3);
    const c = this.showCar;
    if (c) {
      c.root.position.z = -(1 - e) * 16;
      c.wheels.forEach(w => { w.spin.rotation.x += (1 - e) * dt * 40; if (w.front) w.steer.rotation.y = -.3 + Math.sin(this.time * .6) * .08; });
      c.body.position.y = Math.sin(this.time * 2) * .008;
    }
    this.rings.forEach((r, i) => { r.rotation.z += dt * (i % 2 ? -.4 : .25) * (i + 1) * .5; });
    const dust = this.garage.getObjectByName('dust')!;
    dust.rotation.y += dt * .02;
    const v = VEHICLES.find(x => x.id === c?.root.name);
    const portrait = this.camera.aspect < 1;
    const d = (6 + (v?.L ?? 4.5) * .95) * (portrait ? 1.55 : 1);
    this.camera.position.set(Math.sin(o.a) * Math.cos(o.h) * d, .7 + Math.sin(o.h) * d, Math.cos(o.a) * Math.cos(o.h) * d);
    this.camera.lookAt(0, (v?.H ?? 1.7) * .25, 0);
    const w = this.host.clientWidth, h = this.host.clientHeight;
    this.camera.fov = 40;
    this.camera.setViewOffset(w, h, 0, h * (portrait ? .12 : .07), w, h);
    this.bloom.strength = .5; this.bloom.threshold = 1.05;
    this.renderer.toneMappingExposure = 1;
    const u = this.fx.uniforms;
    u.speed.value = u.nitro.value = u.slow.value = u.rewind.value = u.hit.value = u.rain.value = 0;
  }

  // ---------- race setup ----------
  startRace(cfg: Settings) {
    this.cfg = cfg;
    this.audio.start();
    if (this.world) this.disposeScene(this.world.scene);
    const world = buildWorld(this.renderer, cfg.route, cfg.sky, this.low);
    this.world = world;
    const scene = world.scene;
    const chosen = VEHICLES.find(v => v.id === cfg.vehicle)!;
    const make = (v: Vehicle, color: string, glow: string, name: string, traffic: boolean, s: number, lat: number): Racer => {
      const m = buildCar(v, color, glow);
      m.root.rotation.order = 'YXZ';
      scene.add(m.root);
      return { v, m, name, traffic, color, s, lat, lane: lat, speed: 0, prog: s > N / 2 && !traffic ? s - N : s, finish: 0, nearCd: 0 };
    };
    this.mine = make(chosen, cfg.paint, '#19c8ff', 'YOU', false, N - 14, -4);
    const rivals: [string, string, string][] = [['tiggo9', '#d7102a', 'Kofi'], ['icaur03', '#ffd000', 'Ama'], ['tank', '#f4f4f4', 'Kwame'], ['jolion', '#7b2ff7', 'Efua'], ['v23', '#00b894', 'Yaw']];
    this.racers = rivals.map(([id, c, n], i) => make(VEHICLES.find(v => v.id === id)!, c, '#ff2e93', n, false, N - 3 - i * 2.6 | 0, [4, -4, 4, 0, 0][i]));
    const traffic: [string, string][] = [['yutong', '#f2b705'], ['poer', '#dfe4ea'], ['howo-tipper', '#c0392b'], ['tiggo2', '#2980b9'], ['howo-tractor', '#27ae60'], ['poer', '#1d1d22']];
    traffic.slice(0, this.low ? 3 : 6).forEach(([id, c], i) => {
      const r = make(VEHICLES.find(v => v.id === id)!, c, '#ffaa22', '', true, 90 + i * 150, i % 2 ? 7.5 : -7.5);
      r.speed = 17 + (i % 3) * 3;
      this.racers.push(r);
    });

    const s0 = world.track.s[this.mine.s];
    this.me = {
      pos: s0.p.clone().addScaledVector(s0.r, this.mine.lat), vel: V(), heading: Math.atan2(s0.t.x, s0.t.z), s: this.mine.s, lat: this.mine.lat, prog: this.mine.s - N, vy: 0, air: false,
      steer: 0, nitro: .7, boost: 0, blue: false, marker: -1, drift: false, yaw: 0, airTime: 0, roll: 0, rollTo: 0, pitch: 0, spin: 0,
    };

    this.smoke = new Particles(500, false);
    this.sparks = new Particles(900, true);
    this.skids = new SkidMarks();
    scene.add(this.smoke.points, this.sparks.points, this.skids.mesh);
    this.rain = cfg.sky === 'storm' ? new Rain() : null;
    if (this.rain) scene.add(this.rain.lines);

    const lampy = world.theme.lamps;
    this.heads = [-1, 1].map(() => {
      const l = new THREE.SpotLight(0xdcecff, lampy * 500, 120, .48, .65, 1.45);
      scene.add(l, l.target); return l;
    });
    this.glowLight = new THREE.PointLight(0x19c8ff, 14 + lampy * 16, 14, 1.6);
    this.nitroLight = new THREE.PointLight(0xff7a18, 0, 26, 1.5);
    scene.add(this.glowLight, this.nitroLight);

    this.bloom.strength = world.theme.bloom;
    this.bloom.threshold = cfg.sky === 'day' ? 1.6 : 1;
    this.renderer.toneMappingExposure = world.theme.exp;
    this.camera.clearViewOffset();
    this.renderPass.scene = scene;
    this.mode = 'race';
    this.paused = false; this.finished = false; this.finishT = 0;
    this.clock = 0; this.countdown = 3.99; this.lastCount = 4; this.lapStart = 0; this.lapN = 1; this.bestLap = 0;
    this.score = 0; this.combo = 0; this.focus = 1; this.history = []; this.shake = 0; this.hit = 0; this.lastSkid = null;
    this.startHold = 0; this.wrong = 0; this.camYaw = this.me.heading;
    this.keys.clear();
    this.syncModels(0);
  }

  toGarage() {
    this.mode = 'garage';
    this.paused = false;
    this.renderPass.scene = this.garage;
    if (this.world) this.disposeScene(this.world.scene);
    this.world = null;
    this.keys.clear();
    void this.audio.ctx?.resume();
    this.audio.update(0, 0, 0, false, 0, false, false);
  }

  private flash(text: string, color: string) { this.msg = { text, color, id: this.msg.id + 1 }; }

  private sample(s: number) {
    const tr = this.world!.track;
    const i = ((Math.floor(s) % N) + N) % N, f = s - Math.floor(s);
    const a = tr.s[i], b = tr.s[(i + 1) % N];
    return { p: a.p.clone().lerp(b.p, f), t: a.t.clone().lerp(b.t, f).normalize(), r: a.r.clone().lerp(b.r, f).normalize(), curve: a.curve };
  }

  private nearest(pos: THREE.Vector3, hint: number) {
    const tr = this.world!.track;
    let best = 0, bd = 1e12;
    for (let k = -30; k <= 30; k++) {
      const i = (((Math.floor(hint) + k) % N) + N) % N, p = tr.s[i].p;
      const d = (p.x - pos.x) ** 2 + (p.z - pos.z) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    const a = tr.s[best];
    const along = (pos.x - a.p.x) * a.t.x + (pos.z - a.p.z) * a.t.z;
    return ((best + along / tr.step) % N + N) % N;
  }

  private resetCar() {
    const p = this.me, s = this.sample(p.s);
    p.pos.copy(s.p); p.vel.set(0, 0, 0); p.heading = Math.atan2(s.t.x, s.t.z);
    p.vy = 0; p.air = false; p.roll = p.rollTo = p.pitch = p.spin = 0; this.camYaw = p.heading;
    this.flash('RESET', '#fff');
  }

  // ---------- simulation ----------
  private step(dt: number) {
    const w = this.world!, tr = w.track, p = this.me, v = this.mine.v, racing = this.countdown <= 0;
    const auto = this.finished;
    let throttle = this.down('up') || (this.touch && !this.down('down')) ? 1 : 0;
    const brake = this.down('down') ? 1 : 0;
    let steerIn = (this.down('left') ? 1 : 0) - (this.down('right') ? 1 : 0) || this.padSteer;
    const here = this.sample(p.s);
    if (auto) {
      const ahead = this.sample(p.s + 7);
      const to = ahead.p.sub(p.pos);
      steerIn = clamp(wrapAngle(Math.atan2(to.x, to.z) - p.heading) * 3, -1, 1);
      throttle = p.vel.length() < 30 ? 1 : 0;
    }
    if (!racing) return;
    this.clock += dt;

    const fwd = V(Math.sin(p.heading), 0, Math.cos(p.heading));
    const right = V(-fwd.z, 0, fwd.x);
    let vf = p.vel.dot(fwd), vl = p.vel.dot(right);
    const top = 46 + v.speed * 2.6, acc = 13 + v.accel * 1.8;
    const heavy = v.kind === 'bus' || v.kind === 'tipper' || v.kind === 'tractor';
    const prevF = vf;
    p.steer = damp(p.steer, steerIn, steerIn ? 9 : 14, dt);

    // nitro
    if (p.boost > 0) {
      p.boost -= dt;
      p.nitro = Math.max(0, p.nitro - dt * (p.blue ? .2 : .3));
      if (p.marker >= 0) { p.marker += dt / 1.5; if (p.marker > 1) p.marker = -1; }
      if (p.nitro <= 0 || brake) p.boost = 0;
      if (p.boost <= 0) { p.marker = -1; p.blue = false; }
    } else p.nitro = Math.min(1, p.nitro + dt * .025);

    // slipstream
    let draft = false;
    this.racers.forEach(o => {
      const d = o.m.root.position.clone().sub(p.pos);
      const a = d.dot(fwd);
      if (a > 5 && a < 24 && Math.abs(d.dot(right)) < 2 && vf > 30) draft = true;
    });
    if (draft) { p.nitro = Math.min(1, p.nitro + dt * .09); if (Math.random() < dt * 1.2) this.flash('SLIPSTREAM', '#9ef6ff'); }

    if (!p.air) {
      const nitroOn = p.boost > 0;
      const vmax = top * (nitroOn ? (p.blue ? 1.5 : 1.32) : 1) + (draft ? 6 : 0);
      if (throttle || nitroOn) vf += (acc + (nitroOn ? (p.blue ? 30 : 18) : 0)) * Math.max(0, 1 - (Math.max(0, vf) / vmax) ** 2) * dt;
      if (brake) vf += (vf > 1 ? -46 : -12) * dt;
      vf = Math.max(vf, -15);
      if (!throttle && !brake) vf *= Math.exp(-.3 * dt);
      if (vf > vmax) vf -= (vf - vmax) * .9 * dt;

      const speed = Math.abs(vf);
      const wantDrift = this.down('drift') && speed > 12;
      if (wantDrift && Math.abs(p.steer) > .15) p.drift = true;
      if (p.drift && (speed < 10 || (!this.down('drift') && Math.abs(vl) < 4))) p.drift = false;
      let yaw = p.steer * (1.25 + v.handling * .1) * clamp(vf / 14, -1, 1) / (1 + Math.max(0, speed - 28) / 95);
      if (p.drift) yaw *= this.down('drift') ? 1.55 : 1.15;
      if (heavy) yaw *= .82;
      p.yaw = damp(p.yaw, yaw, p.drift ? 5 : 11, dt);
      p.heading += p.yaw * dt;

      // grip: rotate velocity toward the nose
      const f2 = V(Math.sin(p.heading), 0, Math.cos(p.heading)), r2 = V(-f2.z, 0, f2.x);
      const vel = fwd.clone().multiplyScalar(vf).addScaledVector(right, vl);
      vf = vel.dot(f2); vl = vel.dot(r2);
      const before = Math.hypot(vf, vl);
      let grip = p.drift ? (this.down('drift') ? 1.5 : 3) : 6 + v.handling * .7;
      if (this.cfg.sky === 'storm') grip *= .72;
      vl *= Math.exp(-grip * dt);
      vf += Math.sign(vf) * (before - Math.hypot(vf, vl)) * (p.drift ? .9 : .82);
      p.vel.copy(f2).multiplyScalar(vf).addScaledVector(r2, vl);
    } else {
      p.airTime += dt;
      p.spin += steerIn * 6.5 * dt;
      p.heading += steerIn * 6.5 * dt;
      const flip = (this.down('down') ? -1 : 0) + (this.down('up') && p.airTime > .35 ? 1 : 0);
      p.pitch += flip * 6.8 * dt;
    }
    p.roll += clamp(p.rollTo - p.roll, -12 * dt, 12 * dt);
    p.pos.addScaledVector(p.vel, dt);

    // track following
    const ns = this.nearest(p.pos, p.s);
    let ds = ns - p.s; if (ds > N / 2) ds -= N; if (ds < -N / 2) ds += N;
    p.s = ns; p.prog += ds;
    const smp = this.sample(p.s);
    p.lat = (p.pos.x - smp.p.x) * smp.r.x + (p.pos.z - smp.p.z) * smp.r.z;
    const limit = HW + 1.2 - this.mine.m.halfW;
    if (Math.abs(p.lat) > limit) {
      const sd = Math.sign(p.lat);
      p.pos.addScaledVector(smp.r, -(p.lat - sd * limit));
      const n = smp.r.clone().multiplyScalar(sd);
      const vn = p.vel.dot(n);
      if (vn > 0) {
        p.vel.addScaledVector(n, -vn * 1.35).multiplyScalar(1 - Math.min(.3, vn / 70));
        const dir = Math.atan2(smp.t.x, smp.t.z) + (p.vel.dot(smp.t) < 0 && vf < 0 ? Math.PI : 0);
        const diff = wrapAngle(dir - p.heading);
        if (Math.abs(diff) < 1.8) p.heading += diff * Math.min(.7, vn / 30);
        const c = p.pos.clone().addScaledVector(n, this.mine.m.halfW);
        const col = new THREE.Color(5, 2.6, .6);
        for (let i = 0; i < Math.min(26, vn * 2); i++) this.sparks.emit(c.x, c.y + .5, c.z, p.vel.x * .6 - n.x * Math.random() * 9 + (Math.random() - .5) * 6, Math.random() * 8, p.vel.z * .6 - n.z * Math.random() * 9 + (Math.random() - .5) * 6, col, .22, .3 + Math.random() * .4, 0, 22);
        if (vn > 5) { this.shake = Math.min(1, vn / 22); this.hit = Math.min(1, vn / 26); this.audio.noise(.3, 900, Math.min(.8, vn / 25)); this.breakCombo(); }
      }
    }

    // height, ramps, pads
    let ground = smp.p.y;
    for (const rp of w.ramps) {
      let a = p.s - rp.i; if (a > N / 2) a -= N; if (a < -N / 2) a += N;
      const z = a * tr.step;
      if (Math.abs(p.lat - rp.off) < 3.2 && z > -4 && z < 3.2) {
        ground += clamp((z + 4) / 7, 0, 1) * 1.5;
        const zPrev = z - ds * tr.step;
        if (zPrev <= 2.2 && z > 2.2 && !p.air && vf > 14) {
          p.air = true; p.airTime = 0; p.vy = 4 + vf * .17; this.flash('BIG AIR!', '#ffc400'); this.audio.beep(200, .5, 'sine', .25, 600);
        }
      }
    }
    if (p.air) {
      p.vy -= 22 * dt; p.pos.y += p.vy * dt;
      if (p.pos.y <= ground && p.vy < 0) this.land(ground);
    } else p.pos.y = ground;

    this.padCd -= dt;
    for (const pad of w.pads) {
      let a = p.s - pad.i; if (a > N / 2) a -= N; if (a < -N / 2) a += N;
      if (this.padCd <= 0 && !p.air && Math.abs(a * tr.step) < 5 && Math.abs(p.lat - pad.off) < 3.2) {
        this.padCd = 1;
        p.vel.addScaledVector(fwd, 16); p.nitro = Math.min(1, p.nitro + .2); this.shake = .4;
        this.flash('TURBO PAD', '#4ff6ff'); this.audio.beep(300, .4, 'sawtooth', .2, 900);
      }
    }

    // drift scoring
    const slip = Math.atan2(Math.abs(vl), Math.abs(vf) + .001);
    if (!p.air && slip > .16 && vf > 14) {
      this.combo += slip * vf * dt * 11; this.comboIdle = 0;
      p.nitro = Math.min(1, p.nitro + slip * dt * .3);
    } else if (this.combo > 0) {
      this.comboIdle += dt;
      if (this.comboIdle > 1.1) {
        const pts = Math.round(this.combo * this.mult());
        this.score += pts; this.flash(`DRIFT BANKED +${pts}`, '#ffc400'); this.combo = 0; this.audio.beep(880, .2, 'triangle', .2, 440);
      }
    }

    // traffic & rivals
    this.collide(dt, fwd);

    // engine feel stored on the model
    const accel = (p.vel.dot(fwd) - prevF) / dt;
    const body = this.mine.m.body;
    body.userData.roll = damp(body.userData.roll ?? 0, clamp(p.yaw * vf * .0017, -.085, .085), 7, dt);
    body.userData.pitch = damp(body.userData.pitch ?? 0, clamp(-accel * .0014, -.05, .06), 6, dt);
    body.userData.slope = -Math.atan(here.t.y);

    this.wrong = p.vel.dot(smp.t) < -5 ? this.wrong + dt : 0;

    // laps
    if (!this.finished && p.prog >= this.lapN * N) {
      const lt = this.clock - this.lapStart;
      this.lapStart = this.clock;
      if (!this.bestLap || lt < this.bestLap) this.bestLap = lt;
      this.lapN++;
      if (this.lapN > this.cfg.laps) this.finish();
      else { this.flash(this.lapN === this.cfg.laps ? 'FINAL LAP!' : `LAP ${this.lapN}`, '#ff4a2a'); this.audio.beep(660, .3, 'square', .2, 330); }
    }
  }

  private mult() { return Math.min(5, 1 + Math.floor(this.combo / 500)); }
  private breakCombo() { if (this.combo > 60) this.flash('COMBO LOST', '#ff5050'); this.combo = 0; }

  private land(ground: number) {
    const p = this.me;
    p.pos.y = ground; p.air = false;
    const TAU = Math.PI * 2;
    const flips = Math.round(p.pitch / TAU), rolls = Math.round(Math.abs(p.roll) / TAU), spins = Math.floor((Math.abs(p.spin) + .6) / TAU);
    const clean = Math.abs(p.pitch - flips * TAU) < 1 && Math.abs(p.rollTo - p.roll) < 1;
    const names: string[] = [];
    if (rolls) names.push(`${rolls > 1 ? rolls + '× ' : ''}BARREL ROLL`);
    if (flips) names.push(`${Math.abs(flips) > 1 ? Math.abs(flips) + '× ' : ''}${flips < 0 ? 'BACKFLIP' : 'FRONTFLIP'}`);
    if (spins) names.push(`${spins * 360} SPIN`);
    const f = V(Math.sin(p.heading), 0, Math.cos(p.heading));
    if (!clean) { p.vel.multiplyScalar(.45); this.hit = 1; this.flash('WIPEOUT!', '#ff3030'); this.breakCombo(); }
    else if (names.length) {
      const pts = (rolls + Math.abs(flips) + spins) * 1000;
      this.score += pts; p.nitro = Math.min(1, p.nitro + .45);
      this.flash(`${names.join(' + ')}  +${pts}`, '#ff5ec4'); this.audio.beep(520, .4, 'triangle', .3, 800);
    }
    // align momentum after spins
    const len = p.vel.length();
    if (len > 2 && f.dot(p.vel) > 0) p.vel.lerp(f.multiplyScalar(len), .7);
    p.roll = p.rollTo = p.pitch = p.spin = 0; p.vy = 0;
    this.shake = Math.max(this.shake, Math.min(.8, p.airTime * .6));
    this.audio.noise(.25, 400, .7);
    const c = new THREE.Color(.6, .55, .5);
    for (let i = 0; i < 24; i++) this.smoke.emit(p.pos.x, p.pos.y + .3, p.pos.z, (Math.random() - .5) * 14 + p.vel.x * .5, Math.random() * 2, (Math.random() - .5) * 14 + p.vel.z * .5, c, 1, .8, 3, 0, .4);
  }

  private collide(dt: number, fwd: THREE.Vector3) {
    const p = this.me, mine = this.mine;
    for (const o of this.racers) {
      o.nearCd -= dt;
      const of = V(Math.sin(o.m.root.rotation.y), 0, Math.cos(o.m.root.rotation.y)), or = V(-of.z, 0, of.x);
      const d = p.pos.clone().sub(o.m.root.position);
      if (Math.abs(d.y) > 2.2) continue;
      const dx = d.dot(or), dz = d.dot(of);
      const mw = mine.m.halfW + o.m.halfW, ml = (mine.v.L + o.v.L) / 2;
      if (Math.abs(dx) < mw && Math.abs(dz) < ml) {
        const px = mw - Math.abs(dx), pz = ml - Math.abs(dz);
        const n = px < pz ? or.multiplyScalar(Math.sign(dx) || 1) : of.clone().multiplyScalar(Math.sign(dz) || 1);
        p.pos.addScaledVector(n, Math.min(px, pz));
        const ov = V(Math.sin(o.m.root.rotation.y), 0, Math.cos(o.m.root.rotation.y)).multiplyScalar(o.speed);
        const rel = p.vel.clone().sub(ov).dot(n);
        if (rel < 0) {
          p.vel.addScaledVector(n, -rel * 1.2);
          if (!o.traffic) { o.speed = Math.max(8, o.speed + rel * n.dot(of) * .4); o.lat -= n.dot(this.sample(o.s).r) * .7; }
          if (rel < -4) {
            this.shake = Math.min(1, -rel / 25); this.hit = Math.min(.8, -rel / 35); this.audio.noise(.3, 1200, .6); this.breakCombo();
            const col = new THREE.Color(5, 2.2, .5), c = p.pos.clone().addScaledVector(n, -1);
            for (let i = 0; i < 22; i++) this.sparks.emit(c.x, c.y + .7, c.z, (Math.random() - .5) * 14 + p.vel.x * .7, Math.random() * 8, (Math.random() - .5) * 14 + p.vel.z * .7, col, .2, .5, 0, 22);
          }
        }
      } else if (o.nearCd <= 0 && Math.abs(dz) < 2 && Math.abs(dx) < mw + 1.6 && p.vel.dot(fwd) - o.speed > 18) {
        o.nearCd = 3; this.score += 250; p.nitro = Math.min(1, p.nitro + .12);
        this.flash('NEAR MISS +250', '#8dff6a'); this.audio.noise(.35, 3000, .35);
      }
    }
  }

  private updateAI(dt: number) {
    const tr = this.world!.track;
    const racing = this.countdown <= 0;
    this.racers.forEach((o, k) => {
      if (racing) {
        if (!o.traffic) {
          let c = 0;
          for (let j = 2; j < 34; j += 4) c = Math.max(c, Math.abs(tr.s[(Math.floor(o.s) + j) % N].curve));
          const top = (49 + o.v.speed * 2.4 + k * .5) * this.cfg.pace;
          const band = 1 + clamp((this.me.prog - o.prog) / 500, -.1, .14);
          const target = Math.min(top, Math.sqrt(48 * this.cfg.pace / Math.max(c, .0005))) * band;
          o.speed += clamp(target - o.speed, -34 * dt, (13 + o.v.accel) * this.cfg.pace * dt);
          // lane choice with avoidance
          let want = Math.sin(this.clock * .23 + k * 2) * 6 - Math.sign(tr.s[(Math.floor(o.s) + 20) % N].curve) * 2;
          for (const q of this.racers) {
            if (q === o) continue;
            let a = q.s - o.s; if (a > N / 2) a -= N; if (a < -N / 2) a += N;
            a *= tr.step;
            if (a > 0 && a < 30 && Math.abs(q.lat - want) < 3.5) want = q.lat > 0 ? q.lat - 5 : q.lat + 5;
          }
          const step = clamp(clamp(want, -9, 9) - o.lat, -5 * dt, 5 * dt);
          o.lat += step;
          o.lane = step / Math.max(dt, .001);
        }
        const ds = o.speed * dt / tr.step;
        o.s = (o.s + ds) % N; o.prog += ds;
        if (!o.traffic && !o.finish && o.prog >= this.cfg.laps * N) o.finish = this.clock;
      }
      o.lat = clamp(o.lat, -HW + 1.5, HW - 1.5);
      const s = this.sample(o.s);
      const root = o.m.root;
      root.position.copy(s.p).addScaledVector(s.r, o.lat);
      root.rotation.y = Math.atan2(s.t.x, s.t.z) - (o.traffic ? 0 : Math.atan2(o.lane, Math.max(10, o.speed)));
      root.rotation.x = -Math.atan(s.t.y);
      o.m.body.rotation.z = clamp(s.curve * o.speed * o.speed * .0012, -.07, .07);
      o.m.wheels.forEach(wh => { wh.spin.rotation.x += o.speed * dt / wh.r; if (wh.front) wh.steer.rotation.y = clamp(s.curve * 6, -.3, .3); });
      o.m.underglow.visible = this.world!.theme.lamps > 0;
    });
  }

  private syncModels(dt: number) {
    const p = this.me, m = this.mine.m, w = this.world!;
    const fwd = V(Math.sin(p.heading), 0, Math.cos(p.heading)), right = V(-fwd.z, 0, fwd.x);
    const vf = p.vel.dot(fwd), vl = p.vel.dot(right);
    m.root.position.copy(p.pos);
    m.root.rotation.set(p.air ? clamp(-p.vy * .02, -.3, .3) : (m.body.userData.slope ?? 0), p.heading, 0);
    const bob = !p.air ? Math.sin(this.time * 31) * .006 * Math.min(1, Math.abs(vf) / 40) : 0;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((m.body.userData.pitch ?? 0) + p.pitch, 0, (m.body.userData.roll ?? 0) + p.roll, 'ZXY'));
    const pivot = V(0, this.mine.v.H * .5, 0);
    m.body.quaternion.copy(q);
    m.body.position.copy(pivot).sub(pivot.clone().applyQuaternion(q));
    m.body.position.y += bob;
    const slip = Math.atan2(vl, Math.abs(vf) + 2);
    m.wheels.forEach(wh => {
      wh.spin.rotation.x += vf * dt / wh.r;
      if (wh.front) wh.steer.rotation.y = p.drift ? clamp(-slip + p.steer * .15, -.55, .55) : p.steer * .4;
    });
    m.underglow.position.y = .06 - (p.pos.y - this.sample(p.s).p.y);
    (m.underglow.material as THREE.MeshBasicMaterial).opacity = .35 + w.theme.lamps * .55;
    m.brake.emissiveIntensity = this.down('down') ? 7 : 1.6;
    const nitro = p.boost > 0;
    m.flames.forEach(f => {
      f.visible = nitro;
      f.scale.set(1 + Math.random() * .25, 1 + Math.random() * .25, (p.blue ? 1.9 : 1.1) + Math.random() * .5);
      (f.material as THREE.MeshBasicMaterial).color.setRGB(p.blue ? .3 : 4, p.blue ? 1.6 : 1.4, p.blue ? 5 : .25);
    });
    const L = this.mine.v.L;
    this.heads.forEach((l, i) => {
      const sd = i ? 1 : -1;
      l.position.copy(p.pos).addScaledVector(fwd, L / 2 - .2).addScaledVector(right, sd * .7).add(V(0, 1.1, 0));
      l.target.position.copy(p.pos).addScaledVector(fwd, 30).addScaledVector(right, sd * 3);
    });
    this.glowLight.position.copy(p.pos).add(V(0, .35, 0));
    this.nitroLight.position.copy(p.pos).addScaledVector(fwd, -L / 2 - 1).add(V(0, .8, 0));
    this.nitroLight.intensity = nitro ? 60 + Math.random() * 40 : 0;
    this.nitroLight.color.set(p.blue ? 0x20a0ff : 0xff7a18);

    if (dt <= 0) return;
    // tyre smoke, skid marks, spray
    const skidding = !p.air && Math.abs(vf) > 8 && (Math.abs(vl) > 5 || (this.down('down') && vf > 25));
    const rear = [-1, 1].map(sd => p.pos.clone().addScaledVector(fwd, -L * .31).addScaledVector(right, sd * (m.halfW - .2)).add(V(0, .05, 0)));
    if (skidding) {
      const smoke = w.theme.lamps > .5 ? new THREE.Color(.45, .42, .6) : new THREE.Color(.8, .78, .76);
      rear.forEach((r, i) => {
        if (this.lastSkid) this.skids.add(this.lastSkid[i], r);
        if (Math.random() < .7) this.smoke.emit(r.x, r.y + .2, r.z, p.vel.x * .25 + (Math.random() - .5) * 3, 1 + Math.random() * 2, p.vel.z * .25 + (Math.random() - .5) * 3, smoke, .8, .9, 3.5, -.5, .35);
      });
      this.lastSkid = rear;
    } else this.lastSkid = null;
    if (this.cfg.sky === 'storm' && !p.air && Math.abs(vf) > 15) {
      const spray = new THREE.Color(.6, .72, .85);
      rear.forEach(r => this.smoke.emit(r.x, r.y + .1, r.z, p.vel.x * .5 + (Math.random() - .5) * 4, 2 + Math.random() * 2, p.vel.z * .5 + (Math.random() - .5) * 4, spray, .5, .45, 2, 6, .25));
    }
    if (nitro) {
      const c = p.blue ? new THREE.Color(.3, 1.4, 5) : new THREE.Color(5, 1.6, .3);
      [-1, 1].forEach(sd => {
        const e = p.pos.clone().addScaledVector(fwd, -L / 2 - .5).addScaledVector(right, sd * this.mine.v.W * .28);
        this.sparks.emit(e.x, e.y + this.mine.v.r * .8, e.z, p.vel.x * .7 + (Math.random() - .5) * 3, Math.random() * 2, p.vel.z * .7 + (Math.random() - .5) * 3, c, .45, .25);
      });
    }
  }

  private finish() {
    this.finished = true; this.finishT = 0;
    this.score += Math.round(this.combo * this.mult()); this.combo = 0;
    const tr = this.world!.track;
    const rivals = this.racers.filter(r => !r.traffic);
    const order = [{ name: 'YOU', time: this.clock, me: true }, ...rivals.map(r => ({ name: r.name, me: false, time: r.finish || this.clock + (this.cfg.laps * N - r.prog) * tr.step / Math.max(30, r.speed) }))].sort((a, b) => a.time - b.time);
    const place = order.findIndex(o => o.me) + 1;
    const credits = [5000, 3000, 2000, 1200, 800, 500][place - 1] + Math.round(this.score / 10);
    let record = false;
    try {
      const key = `zt-best-${this.cfg.route}`;
      const old = Number(localStorage.getItem(key)) || Infinity;
      if (this.bestLap < old) { localStorage.setItem(key, String(this.bestLap)); record = true; }
      localStorage.setItem('zt-credits', String((Number(localStorage.getItem('zt-credits')) || 0) + credits));
    } catch { /* storage unavailable */ }
    this.flash(place === 1 ? 'VICTORY!' : 'FINISH!', '#ffd000');
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.audio.beep(f, .35, 'square', .2), i * 140));
    this.onFinish({ place, time: this.clock, bestLap: this.bestLap, score: this.score, credits, record, order });
  }

  // ---------- camera ----------
  private updateCamera(dt: number) {
    const p = this.me, v = this.mine.v;
    const k = Math.max(1, v.L / 4.7);
    const speed = p.vel.length();
    const fwd = V(Math.sin(p.heading), 0, Math.cos(p.heading));
    let targetYaw = p.heading;
    if (speed > 5 && p.vel.dot(fwd) > 0) targetYaw = p.heading + wrapAngle(Math.atan2(p.vel.x, p.vel.z) - p.heading) * .55;
    if (p.air) targetYaw = speed > 5 ? Math.atan2(p.vel.x, p.vel.z) : this.camYaw;
    this.camYaw += wrapAngle(targetYaw - this.camYaw) * (1 - Math.exp(-7 * dt));
    const yaw = this.camYaw + (this.down('back') ? Math.PI : 0);
    const d = V(Math.sin(yaw), 0, Math.cos(yaw));
    const boost = p.boost > 0 ? 1 : 0;
    let look = p.pos.clone(), fov = 62 + speed * .2 + boost * 13;
    const mode = this.cam;
    if (this.countdown > 0 || this.finished) {
      const intro = this.countdown > 0 ? clamp((this.countdown - .6) / 3, 0, 1) : 0;
      const e = intro * intro * (3 - 2 * intro);
      const a = this.finished ? p.heading + this.finishT * .5 : p.heading + Math.PI + e * Math.PI * .85 + Math.PI;
      const dist = (this.finished ? 10 : 8.2 + Math.sin(e * Math.PI) * 4) * k;
      this.camPos.set(p.pos.x - Math.sin(a) * dist, p.pos.y + (this.finished ? 3 : 3.1 - Math.sin(e * Math.PI) * 1.8) * k, p.pos.z - Math.cos(a) * dist);
      look.y += 1; fov = 58;
    } else if (mode === 0 || mode === 1) {
      const dist = (mode === 0 ? 8.2 : 6.2) * k + boost * 1.1, h = (mode === 0 ? 3.1 : 1.25) * k;
      this.camPos.copy(p.pos).addScaledVector(d, -dist); this.camPos.y += h;
      look.addScaledVector(d, 6); look.y += mode === 0 ? 1.1 : 1;
      if (p.air && p.airTime > .25) { this.camPos.addScaledVector(V(-d.z, 0, d.x), 3); this.camPos.y += .5; look = p.pos.clone().add(V(0, 1, 0)); }
    } else if (mode === 2 || mode === 3) {
      const truck = v.kind === 'bus' || v.kind === 'tipper' || v.kind === 'tractor';
      const back = this.down('back') ? -1 : 1;
      const z = mode === 2 ? (truck ? v.L / 2 + .2 : v.L * .24) : (truck ? v.L / 2 + .15 : v.L * .1);
      const y = truck ? v.H * .72 : v.H * (mode === 2 ? .82 : .9);
      this.camPos.copy(p.pos).addScaledVector(d, z * back); this.camPos.y += y;
      look.copy(this.camPos).addScaledVector(d, 10); look.y -= .7;
      fov += 8;
    } else {
      this.camPos.copy(p.pos).addScaledVector(d, -15 * k); this.camPos.y += 17 + speed * .08;
      look.addScaledVector(d, 9); fov = 55 + boost * 8;
    }
    const sh = this.shake * .35 + boost * .025 + Math.max(0, speed - 55) * .0006;
    this.camera.position.copy(this.camPos).add(V((Math.random() - .5) * sh, (Math.random() - .5) * sh, (Math.random() - .5) * sh));
    this.camera.lookAt(look);
    if (mode < 4 && !this.finished) this.camera.rotateZ(-p.yaw * .025);
    this.camera.fov = damp(this.camera.fov, fov + (this.camera.aspect < 1 ? 14 : 0), 5, dt);
    this.camera.near = mode === 3 ? .1 : .3;
    this.camera.updateProjectionMatrix();
    // hide own body in cockpit
    this.mine.m.root.visible = !(mode === 3 && this.countdown <= 0 && !this.finished);
  }

  // ---------- rewind ----------
  private record(dt: number) {
    this.histT += dt;
    if (this.histT < 1 / 30) return;
    this.histT = 0;
    const p = this.me;
    this.history.push({ me: { ...p, pos: p.pos.clone(), vel: p.vel.clone() }, r: this.racers.map(o => [o.s, o.lat, o.speed, o.prog, o.finish]), clock: this.clock });
    if (this.history.length > 180) this.history.shift();
  }

  private doRewind() {
    const h = this.history.pop();
    if (!h) return;
    const nitro = this.me.nitro;
    this.me = { ...h.me, pos: h.me.pos.clone(), vel: h.me.vel.clone(), nitro, boost: 0, marker: -1, blue: false };
    h.r.forEach((a, i) => { const o = this.racers[i]; [o.s, o.lat, o.speed, o.prog, o.finish] = a; });
    this.clock = h.clock;
    this.lapStart = Math.min(this.lapStart, this.clock);
    this.combo = 0;
  }

  // ---------- loop ----------
  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    const real = Math.min((now - this.last) / 1000, .05);
    this.last = now;
    this.pollPad();
    if (this.mode === 'garage') {
      this.time += real;
      this.updateGarage(real);
      this.fx.uniforms.time.value = this.time;
      this.composer.render();
      return;
    }
    if (this.paused) { this.composer.render(); return; }
    const w = this.world!, p = this.me;

    this.slow = this.down('slow') && this.focus > .02 && this.countdown <= 0 && !this.finished;
    this.focus = clamp(this.focus + real * (this.slow ? -.35 : .09), 0, 1);
    const dt = real * (this.slow ? .32 : 1);
    this.time += dt;

    if (this.countdown > 0) {
      this.countdown -= real;
      const c = Math.ceil(this.countdown);
      if (c !== this.lastCount) {
        this.lastCount = c;
        this.audio.beep(c <= 0 ? 990 : 440, c <= 0 ? .6 : .18, 'square', .25);
        w.startLights.forEach((l, i) => l.color.set(c <= 0 ? '#000' : i < (4 - c) * 2 - 1 ? '#ff1a1a' : '#220000'));
        if (c <= 0) w.startLights.forEach(l => l.color.setRGB(0, 5, .6));
      }
      this.startHold = this.down('up') ? this.startHold + real : 0;
      if (this.countdown <= 0) {
        if (this.startHold > 0 && this.startHold < .75) {
          const f = V(Math.sin(p.heading), 0, Math.cos(p.heading));
          p.vel.copy(f.multiplyScalar(24)); this.flash('PERFECT LAUNCH!', '#3fd8ff'); this.shake = .7;
        } else this.flash('GO!', '#5dff6a');
      }
    } else this.countdown -= real;
    if (this.finished) this.finishT += real;

    this.rewinding = this.down('rewind') && this.countdown <= 0 && !this.finished && this.history.length > 0;
    if (this.rewinding) {
      this.doRewind();
      this.updateAI(0);
    } else {
      const n = Math.max(1, Math.ceil(dt / (1 / 120)));
      for (let i = 0; i < n; i++) this.step(dt / n);
      this.updateAI(dt);
      if (this.countdown <= 0 && !this.finished) this.record(dt);
    }
    this.syncModels(this.rewinding ? 0 : dt);
    this.shake = Math.max(0, this.shake - real * 1.8);
    this.hit = Math.max(0, this.hit - real * 2);

    if (this.finished && Math.random() < real * 3) {
      const c = new THREE.Color().setHSL(Math.random(), 1, .55).multiplyScalar(4);
      const o = this.me.pos.clone().add(V((Math.random() - .5) * 40, 14 + Math.random() * 12, (Math.random() - .5) * 40));
      for (let i = 0; i < 70; i++) { const d = V().randomDirection().multiplyScalar(9 + Math.random() * 3); this.sparks.emit(o.x, o.y, o.z, d.x, d.y, d.z, c, .7, 1.4, 0, 5); }
      this.audio.noise(.5, 700, .35);
    }

    this.updateCamera(real);
    this.smoke.update(dt); this.sparks.update(dt);
    const scale = this.renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
    [this.smoke, this.sparks].forEach(s => { (s.points.material as THREE.ShaderMaterial).uniforms.scale.value = scale; });
    this.rain?.update(dt, this.camera.position);
    w.update(this.time, dt, this.camera.position, this.me.pos, () => this.audio.noise(2.2, 220, .9));

    const speed = this.me.vel.length();
    const boost = this.me.boost > 0;
    const u = this.fx.uniforms;
    u.time.value = now / 1000 % 100;
    u.speed.value = clamp(speed / 75, 0, 1.4);
    u.nitro.value = damp(u.nitro.value, boost ? (this.me.blue ? 1.3 : .8) : 0, 6, real);
    u.slow.value = damp(u.slow.value, this.slow ? 1 : 0, 8, real);
    u.rewind.value = this.rewinding ? 1 : 0;
    u.hit.value = this.hit;
    u.rain.value = this.cfg.sky === 'storm' ? 1 : 0;

    // audio
    const top = 46 + this.mine.v.speed * 2.6;
    const gearF = clamp(speed / top, 0, .999) * 6;
    const gear = Math.floor(gearF) + 1;
    let rpm = gear === 1 ? gearF : .35 + (gearF % 1) * .65;
    if (boost) rpm = Math.min(1.15, rpm + .15);
    if (this.countdown > 0) rpm = this.down('up') ? .75 + Math.sin(now * .03) * .08 : .12;
    const lat = Math.abs(this.me.vel.x * -Math.cos(this.me.heading) + this.me.vel.z * Math.sin(this.me.heading));
    const heavy = this.mine.v.L > 6;
    this.audio.update(rpm, this.down('up') || boost ? 1 : 0, !this.me.air && lat > 5 ? Math.min(1, lat / 18) : 0, boost, speed, heavy, true);

    this.composer.render();

    const field = this.racers.filter(r => !r.traffic);
    const pos = 1 + field.filter(r => (r.finish && !this.finished) || r.prog > this.me.prog).length;
    this.onHud({
      speed: Math.round(speed * 3.6), rpm, gear: this.me.vel.dot(V(Math.sin(this.me.heading), 0, Math.cos(this.me.heading))) < -1 ? 'R' : speed < 1 ? 'N' : String(gear),
      nitro: this.me.nitro, marker: this.me.marker, boosting: boost ? (this.me.blue ? 2 : 1) : 0, focus: this.focus, rewind: this.history.length / 180,
      lap: Math.min(this.lapN, this.cfg.laps), laps: this.cfg.laps, pos, total: field.length + 1,
      time: this.clock, lapTime: this.clock - this.lapStart, best: this.bestLap,
      drift: this.combo > 20 ? `DRIFT ${Math.round(this.combo)} ×${this.mult()}` : '', score: this.score,
      msg: this.msg.text, msgColor: this.msg.color, msgId: this.msg.id,
      countdown: this.countdown > 0 ? String(Math.ceil(this.countdown)) : '', cam: this.finished ? 0 : this.cam, wrongWay: this.wrong > 1,
      steer: this.me.steer, paused: this.paused,
      dots: [...this.racers.map(r => ({ x: r.m.root.position.x, z: r.m.root.position.z, c: r.traffic ? '#8892a0' : r.color, me: false })), { x: this.me.pos.x, z: this.me.pos.z, c: '#19e0ff', me: true }],
    });
  };

  trackOutline() { return this.world?.track.s.filter((_, i) => i % 5 === 0).map(s => [s.p.x, s.p.z] as [number, number]) ?? []; }
}
