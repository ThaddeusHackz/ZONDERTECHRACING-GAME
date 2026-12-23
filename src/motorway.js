import * as T from 'three';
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
export function trafficMesh(kind){
 const g=new T.Group(),cab=kind===0,truck=kind===2,len=truck?6:cab?4:4.8;
 const part=(x,y,z,w,h,d,color)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,metalness:.27,roughness:.39}));m.position.set(x,y,z);g.add(m)};
 part(0,.69,0,1.94,.82,len,cab?0xf69c16:truck?0xbd3924:0xebe9d8);
 part(0,1.28,0,1.83,cab?.42:1,cab?2.5:len-.2,0x183142);
 part(0,cab?1.52:1.81,0,1.9,.13,cab?2.6:len,cab?0x343539:0xfbf8ed);
 if(truck)part(0,1.9,-.9,2.13,2.4,4.25,0x567a97);
 if(!kind)part(0,1.65,0,.63,.2,.24,0xffcb22);
 for(const s of [-1,1]){
  if(kind===1){part(.98*s,.96,0,.04,.16,len,0xf9ae25);for(let z=-2;z<=2;z++)part(.92*s,1.4,z,.06,.8,.08,0xffffff)}
  part(.72*s,.82,-len/2,.4,.2,.06,0xff3028);
  for(const z of [-1,1]){const tyre=new T.Mesh(new T.CylinderGeometry(.4,.4,.28,14),new T.MeshStandardMaterial({color:0x17191b}));tyre.rotation.z=Math.PI/2;tyre.position.set(.9*s,.4,z*len*.32);g.add(tyre)}
 }return g;
}
