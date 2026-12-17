import * as T from 'three';
import {createCarMesh} from './carMesh.js';
import {VEHICLES} from './vehicles.js';
const scene=new T.Scene(), camera=new T.PerspectiveCamera(62,1,.1,1800);
const renderer=new T.WebGLRenderer({antialias:true});
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
document.body.append(renderer.domElement);
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)}
resize(); addEventListener('resize',resize);
scene.background=new T.Color(0xffd4ae);scene.fog=new T.FogExp2(0xffd4ae,.003);
const sun=new T.DirectionalLight(0xffdcaa,3);sun.position.set(-80,35,100);
scene.add(sun,new T.HemisphereLight(0xcceaff,0xb48258,1.8));
const cube=new T.BoxGeometry(), paints=new Map();
function box(x,y,z,w,h,d,color){
 if(!paints.has(color)) paints.set(color,new T.MeshStandardMaterial({color}));
 const mesh=new T.Mesh(cube,paints.get(color)); mesh.scale.set(w,h,d); mesh.position.set(x,y,z);scene.add(mesh);return mesh;
}
const road=z=>24*Math.sin(z/110)+12*Math.sin(z/61);
box(-100,-1,600,320,1,2400,0xe2b774);
const ocean=box(560,-1.6,600,1000,1,2400,0x087e95);ocean.material.roughness=.18;
const disc=new T.Mesh(new T.SphereGeometry(32,24,16),new T.MeshBasicMaterial({color:0xffdf93,fog:false}));disc.position.set(220,65,1300);scene.add(disc);
// Batch repeated road pieces and lane paint.
function strip(count,spacing,width,length,offset,y,color){
 const batch=new T.InstancedMesh(cube,new T.MeshStandardMaterial({color}),count),o=new T.Object3D();
 for(let i=0;i<count;i++){
  const z=i*spacing-60;o.position.set(road(z)+offset,y,z);o.rotation.y=Math.atan((road(z+1)-road(z-1))/2);o.scale.set(width,.1,length);o.updateMatrix();batch.setMatrixAt(i,o.matrix);
 }scene.add(batch);
}
strip(800,2,20,3,0,-.05,0x30343b);strip(160,10,.18,5,0,.01,0xffcf36);
for(const side of [-1,1])strip(800,2,.22,3,side*9,.01,0xffffff);
for(let i=0;i<36;i++){
 const z=i*36,x=road(z)-24;
 box(x,3,z,.55,7,.55,0x775339);
 for(let j=0;j<5;j++){
  const a=j*Math.PI*2/5+i;const leaf=box(x+2*Math.sin(a),6.4,z+2*Math.cos(a),1,.24,5,0x317347);leaf.rotation.set(.2,a,0,'YXZ');
 }
 box(-75-i%3*14,1,z,12,3,3,[0xb94829,0x266087,0xd6a643][i%3]);
}
const car=createCarMesh(VEHICLES.find(v=>v.id===localStorage.getItem('zt_car'))||VEHICLES[0]).root;scene.add(car);
const gate=new T.Group();scene.add(gate);
for(const x of [-10,10]){const post=new T.Mesh(cube,new T.MeshBasicMaterial({color:0xffb700}));post.scale.set(.5,8,.5);post.position.set(x,4,0);gate.add(post)}
const beam=new T.Mesh(cube,new T.MeshBasicMaterial({color:0xffb700}));beam.scale.set(20,.35,.5);beam.position.y=8;gate.add(beam);
const keys=new Set(),hud=document.querySelector('output');let x,z,v,next,start,finish;
function reset(){x=z=v=0;next=100;start=finish=null;gate.visible=true}
reset();addEventListener('keydown',e=>{keys.add(e.code);if(e.code==='KeyR')reset()});addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
let last=performance.now();
function frame(now){
 const dt=Math.min(.05,(now-last)/1000);last=now;
 if(start===null&&keys.has('KeyW'))start=now;
 const steer=Number(keys.has('KeyA'))-Number(keys.has('KeyD'));
 if(start!==null&&finish===null){
  const speedLimit=Math.abs(x-road(z))>10?12:60;
  v=T.MathUtils.clamp(v+dt*((keys.has('KeyW')?13:0)-(keys.has('KeyS')?27:0)-2),0,speedLimit);
  x+=steer*v*.68*dt;z+=v*dt;
  if(z>=next){if(Math.abs(x-road(next))>10){reset();hud.value='Missed gate · W to restart';return requestAnimationFrame(frame)}next+=100;if(next>1200){finish=now;gate.visible=false}}
 }
 gate.position.set(road(next),0,next);car.position.set(x,.08,z);car.rotation.y=steer*.27*Math.min(1,v/10);
 camera.position.set(x,4,z-10);camera.lookAt(x,1,z+14);
 if(start!==null)hud.value=`${finish!==null?'FINISH':Math.round(v*3.6)+' km/h'} · ${next/100-1}/12 · ${(((finish??now)-start)/1000).toFixed(2)} s`;
 else if(!hud.value||!hud.value.startsWith('Missed'))hud.value='1.2 km · W to start';
 renderer.render(scene,camera);requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
