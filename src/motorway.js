import * as T from 'three';
import {createCarMesh} from './carMesh.js';
import {VEHICLES} from './vehicles.js';
export function motorwayRoute(){
 const c=new T.CatmullRomCurve3([[120,0],[120,280],[105,465],[40,560],[-80,560],[-146,469],[-152,245],[-115,30],[-147,-215],[-147,-415],[-70,-529],[42,-514],[120,-420],[120,-240]].map(([x,z])=>new T.Vector3(x,0,z)),true);
 c.arcLengthDivisions=4000;return c;
}
export function corridor(box,curve){
 box(0,-1,0,3600,2,3600,0x78834d);
 for(let i=0;i<160;i++){
  const p=curve.getPointAt(i/160),t=curve.getTangentAt(i/160),a=Math.atan2(t.x,t.z),s=i%2?1:-1;
  const part=(n,y,w,h,d,c)=>box(p.x+n*t.z,y,p.z-n*t.x,w,h,d,c,a);
  part(s*11,4,.16,8,.16,0x606974);part(s*10,8,2.2,.12,.22,0xffedbb);
  part(-s*17,2.5,.48,5,.48,0x725238);
  for(let k=0;k<5;k++)box(p.x-s*17*t.z,5+.2*k,p.z+s*17*t.x,6-k*.4,.36,1.2,0x355d31,k*1.9);
  if(i%4===0){part(0,6,36,1,5,0xa6a699);for(const n of [-13,13])part(n,3,1,6,3,0x888680);part(0,6.9,36,.8,.2,0xe6a833)}
  if(i%3){const h=5+i%7*2;part(s*43,h/2,14,h,16,i%5?0xcda473:0xf8e9ca);for(let j=3;j<h;j+=3)part(s*35.9,j,.2,1,14,0x384959)}
 }
}
// Traffic drives real fleet models (taxi, SUV, light truck), not placeholder blocks.
const TRAFFIC=[['swift',0xf2a916],['vista',0x2c5f9e],['howo-t3m',0xd9d4c6]],templates=[];
export function trafficMesh(kind){
 const [id,color]=TRAFFIC[kind]??TRAFFIC[0];
 templates[kind]??=createCarMesh({...VEHICLES.find(v=>v.id===id),color}).root;
 return templates[kind].clone(); // clones share geometry and materials
}
