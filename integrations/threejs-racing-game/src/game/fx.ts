import * as THREE from 'three';
import { glowTexture } from './vehicles';

export class Particles {
  points: THREE.Points;
  private pos: Float32Array; private col: Float32Array; private dat: Float32Array; // size, alpha
  private vel: Float32Array; private life: Float32Array; private max: Float32Array;
  private grow: Float32Array; private grav: Float32Array; private base: Float32Array; private alpha: Float32Array;
  private head = 0;
  private n: number;
  constructor(n: number, additive: boolean) {
    this.n = n;
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3); this.dat = new Float32Array(n * 2);
    this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n);
    this.grow = new Float32Array(n); this.grav = new Float32Array(n); this.base = new Float32Array(n); this.alpha = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('dat', new THREE.BufferAttribute(this.dat, 2));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { map: { value: glowTexture() }, scale: { value: 500 } },
      vertexShader: `attribute vec2 dat; attribute vec3 color; uniform float scale; varying vec3 vC; varying float vA;
        void main(){ vC=color; vA=dat.y; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=min(400.,dat.x*scale/-mv.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D map; varying vec3 vC; varying float vA;
        void main(){ float a=texture2D(map,gl_PointCoord).a*vA; if(a<.004) discard; gl_FragColor=vec4(vC,a); }`,
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    }));
    this.points.frustumCulled = false;
  }
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: THREE.Color, size: number, life: number, grow = 0, grav = 0, alpha = 1) {
    const i = this.head; this.head = (i + 1) % this.n;
    this.pos.set([x, y, z], i * 3); this.vel.set([vx, vy, vz], i * 3); this.col.set([color.r, color.g, color.b], i * 3);
    this.life[i] = this.max[i] = life; this.base[i] = size; this.grow[i] = grow; this.grav[i] = grav; this.alpha[i] = alpha;
  }
  update(dt: number) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { this.dat[i * 2 + 1] = 0; this.dat[i * 2] = 0; continue; }
      this.life[i] -= dt;
      const k = i * 3, t = Math.max(0, this.life[i] / this.max[i]);
      this.vel[k + 1] -= this.grav[i] * dt;
      this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt;
      this.dat[i * 2] = this.base[i] + this.grow[i] * (1 - t);
      this.dat[i * 2 + 1] = t * this.alpha[i];
    }
    const a = this.points.geometry.attributes;
    a.position.needsUpdate = a.color.needsUpdate = a.dat.needsUpdate = true;
  }
}

export class SkidMarks {
  mesh: THREE.Mesh;
  private pos = new Float32Array(1200 * 18);
  private head = 0;
  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    this.mesh.frustumCulled = false;
  }
  add(a: THREE.Vector3, b: THREE.Vector3, w = .16) {
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz);
    if (l < .02 || l > 6) return;
    const nx = -dz / l * w, nz = dx / l * w;
    const v = [a.x + nx, a.y, a.z + nz, a.x - nx, a.y, a.z - nz, b.x + nx, b.y, b.z + nz, a.x - nx, a.y, a.z - nz, b.x - nx, b.y, b.z - nz, b.x + nx, b.y, b.z + nz];
    this.pos.set(v, this.head * 18);
    this.head = (this.head + 1) % 1200;
    this.mesh.geometry.attributes.position.needsUpdate = true;
  }
}

export class Rain {
  lines: THREE.LineSegments;
  private p = new Float32Array(1800 * 6);
  private s = Array.from({ length: 1800 }, () => [Math.random() * 90 - 45, Math.random() * 35, Math.random() * 90 - 45, 30 + Math.random() * 20]);
  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    this.lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xa8cfff, transparent: true, opacity: .35 }));
    this.lines.frustumCulled = false;
  }
  update(dt: number, cam: THREE.Vector3) {
    const wrap = (v: number, c: number) => c + ((((v - c + 45) % 90) + 90) % 90) - 45;
    this.s.forEach((d, i) => {
      d[1] -= d[3] * dt; if (d[1] < 0) d[1] += 35;
      const x = wrap(d[0], cam.x), z = wrap(d[2], cam.z), y = d[1] + cam.y - 8;
      this.p.set([x, y, z, x + .12, y + 1.1, z], i * 6);
    });
    this.lines.geometry.attributes.position.needsUpdate = true;
  }
}

export const FXShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, speed: { value: 0 }, nitro: { value: 0 }, slow: { value: 0 }, rewind: { value: 0 }, hit: { value: 0 }, rain: { value: 0 } },
  vertexShader: `varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time,speed,nitro,slow,rewind,hit,rain; varying vec2 vU;
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){
      vec2 uv=vU; vec2 c=uv-.5; float d=length(c);
      if(rewind>0.) uv.x+=(h(vec2(floor(uv.y*90.),floor(time*20.)))-.5)*.014*rewind;
      if(rain>0.){ vec2 g=uv*vec2(14.,8.); vec2 id=floor(g); float r=h(id); vec2 f=fract(g)-.5;
        float drop=smoothstep(.16,.02,length(f-vec2(h(id+3.)-.5,h(id+7.)-.5)*.6))*step(.93,fract(r+time*.12));
        uv-=f*drop*.05*rain; }
      float blur=(speed*.012+nitro*.035)*smoothstep(.12,.75,d);
      float ab=(nitro*.006+hit*.012+rewind*.006)*d;
      vec3 col=vec3(0.);
      for(int i=0;i<7;i++){ float k=float(i)/6.; vec2 u=uv-c*blur*k;
        col+=vec3(texture2D(tDiffuse,u+c*ab).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u-c*ab).b); }
      col/=7.;
      float a=atan(c.y,c.x); float ray=h(vec2(floor(a*90.),floor(time*24.)));
      float line=step(.93,ray)*smoothstep(.28+ray*.2,.75,d);
      col+=line*(nitro*.55+max(speed-.75,0.)*.5)*mix(vec3(1.),vec3(.4,.8,1.),nitro);
      float l=dot(col,vec3(.299,.587,.114));
      col=mix(col,vec3(l)*vec3(.75,.9,1.25),slow*.6);
      col=mix(col,vec3(l)*vec3(1.1,.95,.8),rewind*.7);
      col*=1.-smoothstep(.45,.95,d)*(.5+slow*.3);
      col+=vec3(.6,.05,0.)*hit*smoothstep(.25,.8,d);
      col+=(h(uv+fract(time))-.5)*.025;
      gl_FragColor=vec4(col,1.);
    }`,
};
