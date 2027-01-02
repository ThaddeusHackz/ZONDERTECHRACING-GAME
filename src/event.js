import {trafficMesh} from './motorway.js';
import {rain} from './atmosphere.js';
import * as T from 'three';
import {Race} from './race.js';
import {createCarMesh} from './carMesh.js';
import {VEHICLES} from './vehicles.js';
const GRID=[['ridge',0x1456c8],['crown',0x8e0f1f],['tank300',0xe76b24],['vista',0xf0f2f4],['spark',0x1f7a5a],['summit',0x14161a],['pulse',0xe5b81e]];
export const NAMES=['Kwame','Ama','Kofi','Esi','Yaw','Abena','Kojo'];
function nameTag(name){
 if(typeof document==='undefined')return null;
 const c=document.createElement('canvas');c.width=256;c.height=64;const g=c.getContext('2d');
 g.fillStyle='rgba(8,10,14,.72)';g.fillRect(40,8,176,48);g.fillStyle='#ffb547';g.fillRect(40,8,6,48);
 g.fillStyle='#fff';g.font='700 30px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(name.toUpperCase(),134,33);
 const tag=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}));
 tag.position.y=2.75;tag.scale.set(2.4,.6,1);return tag;
}
// World options: look {sun,fog} base light, mu surface grip, dry disables rain,
// fx is set by the particle feature when it replaces the basic tyre smoke.
export function event(scene,world,sun,low){
 const race=new Race(world.curve,world.motorway), rivals=race.bots.map((b,i)=>{const [id,color]=GRID[i],mesh=createCarMesh({...VEHICLES.find(v=>v.id===id),color});b.name=NAMES[i];const tag=nameTag(NAMES[i]);if(tag)mesh.root.add(tag);scene.add(mesh.root);return mesh});
 const shower=rain(scene,low),traffic=race.civil.map(b=>{const m=trafficMesh(b.kind);scene.add(m);return m});
 const notice=document.createElement('button');notice.id='notice';notice.className='notice';document.body.append(notice);notice.hidden=true;
 const smoke=Array.from({length:14},()=>{const o=new T.Mesh(new T.IcosahedronGeometry(.3,1),new T.MeshBasicMaterial({color:0xcad7da,transparent:true,opacity:0,depthWrite:false}));o.visible=false;scene.add(o);return o});let cursor=0;
 function draw(dt,car,active){
  race.bots.forEach((b,i)=>{const {p,a,slope}=race.pose(b.d,b.lane);rivals[i].sync({pos:p,heading:a,slope,pitch:0,roll:0,steerAngle:0,localV:{x:b.v},nitroActive:!!b.boost},dt)});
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
  notice.textContent=race.finish?`P${race.place} / 8  ·  ${t.toFixed(2)} s  ↻ RACE AGAIN`:t<0?String(Math.ceil(-t)):'GO!';
  document.querySelector('#lap').textContent=`P${race.place}/8  ·  LAP ${race.distance>=race.L?2:1}/2  ·  ${Math.max(0,t).toFixed(2)} s  ·  ${wet>.55?'WET':'DRY'}`;
 }
 return {race,rivals,draw,notice};
}
