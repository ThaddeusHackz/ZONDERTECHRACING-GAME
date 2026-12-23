import {trafficMesh} from './motorway.js';
import {rain} from './atmosphere.js';
import * as T from 'three';
import {Race} from './race.js';
import {createCarMesh} from './carMesh.js';
import {VEHICLES} from './vehicles.js';
// World options: look {sun,fog} base light, mu surface grip, dry disables rain,
// fx is set by the particle feature when it replaces the basic tyre smoke.
export function event(scene,world,sun,low){
 const race=new Race(world.curve,world.motorway), rivals=race.bots.map((_,i)=>{const mesh=createCarMesh(VEHICLES[i+2]);scene.add(mesh.root);return mesh});
 const shower=rain(scene,low),traffic=race.civil.map(b=>{const m=trafficMesh(b.kind);scene.add(m);return m});
 const notice=document.createElement('button');notice.id='notice';notice.style.cssText='position:fixed;left:50%;top:34%;transform:translateX(-50%);background:#07182dee;color:#ffcf43;padding:14px 24px;border:0;border-bottom:4px solid #13c19b;font:bold italic 26px system-ui;z-index:6';document.body.append(notice);notice.hidden=true;
 const smoke=Array.from({length:14},()=>{const o=new T.Mesh(new T.IcosahedronGeometry(.3,1),new T.MeshBasicMaterial({color:0xcad7da,transparent:true,opacity:0,depthWrite:false}));o.visible=false;scene.add(o);return o});let cursor=0;
 function draw(dt,car,active){
  race.bots.forEach((b,i)=>{const {p,a,slope}=race.pose(b.d,b.lane);rivals[i].sync({pos:p,heading:a,slope,pitch:0,roll:0,steerAngle:0,localV:{x:b.v}},dt)});
  race.civil.forEach((b,i)=>{const {p,a}=race.pose(b.d,b.lane);const m=traffic[i];m.visible=p.distanceToSquared(car.pos)<(low?145:330)**2;m.position.copy(p);m.rotation.y=a});
  if(!active)return;
  const t=race.time,wet=world.dry?0:(1-Math.cos(Math.max(t,0)*.095))/2,{look}=world;
  this.wet=wet;shower(dt,car,wet);world.road.material.metalness=.06+.22*wet;
  sun.intensity=look.sun*(1-.55*wet);scene.fog.density=look.fog+wet*.003;world.road.material.roughness=(world.dry?1:.87)-wet*.62;car.grip=car.spec.grip*(world.mu??1)*(1-.12*wet);
  if(!world.fx){
   for(const o of smoke){o.material.opacity=Math.max(0,o.material.opacity-dt*.62);o.visible=o.material.opacity>0;o.position.y+=dt*.8;o.scale.addScalar(dt*2)}
   if(Math.abs(car.slipRear)>.23&&car.speedKmh()>24&&!race.finish){const o=smoke[cursor++%smoke.length];o.position.copy(car.pos).addScaledVector(car.forward(),-1.45);o.position.y+=.28;o.scale.setScalar(1);o.material.opacity=.32}
  }
  notice.hidden=t>.75&&!race.finish;notice.disabled=!race.finish;
  notice.textContent=race.finish?`P${race.place} / 4  ·  ${t.toFixed(2)} s  ↻ RACE AGAIN`:t<0?String(Math.ceil(-t)):'GO!';
  document.querySelector('#lap').textContent=`P${race.place}/4  ·  LAP ${race.distance>=race.L?2:1}/2  ·  ${Math.max(0,t).toFixed(2)} s  ·  ${wet>.55?'WET':'DRY'}`;
 }
 return {race,rivals,draw,notice};
}
